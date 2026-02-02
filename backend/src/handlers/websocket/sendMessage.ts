import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import { v4 as uuidv4 } from 'uuid';
import { success, serverError } from '../../utils/response';

const isOffline = process.env.IS_OFFLINE === 'true';
const client = new DynamoDBClient(
  isOffline
    ? { region: 'us-east-1', endpoint: 'http://localhost:8000' }
    : { region: process.env.AWS_REGION || 'us-east-1' }
);
const docClient = DynamoDBDocumentClient.from(client);

const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE || 'chat-app-connections-local';
const MESSAGES_TABLE = process.env.MESSAGES_TABLE || 'chat-app-messages-local';
const CONVERSATIONS_TABLE = process.env.CONVERSATIONS_TABLE || 'chat-app-conversations-local';
const USER_CONVERSATIONS_TABLE = process.env.USER_CONVERSATIONS_TABLE || 'chat-app-user-conversations-local';

interface SendMessagePayload {
  action: 'sendMessage';
  conversationId: string;
  content: string;
  type?: 'text' | 'image' | 'file';
  mediaUrl?: string;
  fileName?: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket sendMessage event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: SendMessagePayload = JSON.parse(event.body || '{}');
    const { conversationId, content, type = 'text', mediaUrl, fileName } = body;

    if (!conversationId || !content) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    // Get sender's userId from connection
    const connResult = await docClient.send(
      new QueryCommand({
        TableName: CONNECTIONS_TABLE,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `CONN#${connectionId}` },
      })
    );

    if (!connResult.Items || connResult.Items.length === 0) {
      return { statusCode: 401, body: JSON.stringify({ error: 'Connection not found' }) };
    }

    const senderId = connResult.Items[0].userId;
    const now = new Date().toISOString();
    const messageId = uuidv4();

    // Get conversation to find participants
    const convResult = await docClient.send(
      new GetCommand({
        TableName: CONVERSATIONS_TABLE,
        Key: { conversationId },
      })
    );

    if (!convResult.Item) {
      return { statusCode: 404, body: JSON.stringify({ error: 'Conversation not found' }) };
    }

    const participants: string[] = convResult.Item.participants;

    if (!participants.includes(senderId)) {
      return { statusCode: 403, body: JSON.stringify({ error: 'Not a participant' }) };
    }

    // Save message to Messages table
    const message = {
      conversationId,
      createdAt: now,
      messageId,
      senderId,
      content,
      type,
      mediaUrl,
      fileName,
      status: 'sent',
    };

    await docClient.send(
      new PutCommand({
        TableName: MESSAGES_TABLE,
        Item: message,
      })
    );

    // Update UserConversations for all participants
    const lastMessage = {
      content: type === 'text' ? content : `[${type}]`,
      senderId,
      type,
      createdAt: now,
    };

    // Update UserConversations table for each participant
    for (const userId of participants) {
      // Query to find existing user conversation
      const userConvResult = await docClient.send(
        new QueryCommand({
          TableName: USER_CONVERSATIONS_TABLE,
          KeyConditionExpression: 'userId = :userId',
          FilterExpression: 'conversationId = :convId',
          ExpressionAttributeValues: {
            ':userId': userId,
            ':convId': conversationId,
          },
        })
      );

      if (userConvResult.Items && userConvResult.Items.length > 0) {
        const existingConv = userConvResult.Items[0];
        // Create updated record
        await docClient.send(
          new PutCommand({
            TableName: USER_CONVERSATIONS_TABLE,
            Item: {
              ...existingConv,
              lastMessage,
              unreadCount: userId === senderId ? 0 : (existingConv.unreadCount || 0) + 1,
              updatedAt: now,
            },
          })
        );
      }
    }

    // Broadcast message to all participants' connections
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const broadcastMessage = {
      type: 'NEW_MESSAGE',
      data: {
        messageId,
        conversationId,
        senderId,
        content,
        type,
        mediaUrl,
        fileName,
        status: 'sent',
        createdAt: now,
      },
    };

    // Get all connections for participants
    const connectionPromises = participants.map(async (userId) => {
      const userConns = await docClient.send(
        new QueryCommand({
          TableName: CONNECTIONS_TABLE,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `USER#${userId}` },
        })
      );
      return userConns.Items || [];
    });

    const allConnections = (await Promise.all(connectionPromises)).flat();

    // Send message to all connections
    const sendPromises = allConnections.map(async (conn) => {
      try {
        await apiGwClient.send(
          new PostToConnectionCommand({
            ConnectionId: conn.connectionId,
            Data: Buffer.from(JSON.stringify(broadcastMessage)),
          })
        );
      } catch (error: unknown) {
        const err = error as { statusCode?: number };
        if (err.statusCode === 410) {
          // Stale connection, delete it
          await docClient.send(
            new DeleteCommand({
              TableName: CONNECTIONS_TABLE,
              Key: { PK: `USER#${conn.userId}`, SK: `CONN#${conn.connectionId}` },
            })
          );
        }
        console.error(`Failed to send to ${conn.connectionId}:`, error);
      }
    });

    await Promise.all(sendPromises);

    return success({ messageId, status: 'sent' });
  } catch (error) {
    console.error('SendMessage error:', error);
    return serverError('Failed to send message');
  }
};
