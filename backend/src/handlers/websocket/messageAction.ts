import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, DeleteCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import { success, serverError } from '../../utils/response';

const isOffline = process.env.IS_OFFLINE === 'true';
const client = new DynamoDBClient(
  isOffline
    ? { region: 'us-east-1', endpoint: 'http://localhost:8000' }
    : { region: process.env.AWS_REGION || 'us-east-1' }
);
const docClient = DynamoDBDocumentClient.from(client);

const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE || 'chat-app-connections-local';
const CONVERSATIONS_TABLE = process.env.CONVERSATIONS_TABLE || 'chat-app-conversations-local';

interface MessageActionPayload {
  action: 'messageAction';
  type: 'addReaction' | 'removeReaction' | 'deleteForEveryone' | 'editMessage';
  conversationId: string;
  messageId: string;
  emoji?: string;
  content?: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: MessageActionPayload = JSON.parse(event.body || '{}');
    const { type, conversationId, messageId, emoji, content } = body;

    console.log(`[MessageAction] Received ${type} for message ${messageId} in conversation ${conversationId}`);

    if (!type || !conversationId || !messageId) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    // Get sender's userId from connection (CONN -> USER mapping)
    const connResult = await docClient.send(
      new QueryCommand({
        TableName: CONNECTIONS_TABLE,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `CONN#${connectionId}` },
      })
    );

    if (!connResult.Items || connResult.Items.length === 0) {
      console.log(`[MessageAction] Connection not found for ${connectionId}`);
      return { statusCode: 401, body: JSON.stringify({ error: 'Connection not found' }) };
    }

    const senderId = connResult.Items[0].userId;
    console.log(`[MessageAction] Sender: ${senderId}`);

    // Get conversation participants
    const convResult = await docClient.send(
      new GetCommand({
        TableName: CONVERSATIONS_TABLE,
        Key: { conversationId },
      })
    );

    if (!convResult.Item) {
      console.log(`[MessageAction] Conversation not found: ${conversationId}`);
      return { statusCode: 404, body: JSON.stringify({ error: 'Conversation not found' }) };
    }

    const participants: string[] = convResult.Item.participants || [];
    console.log(`[MessageAction] Participants: ${participants.join(', ')}`);

    // Create WebSocket API client
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    // Build the message to broadcast
    const messageData: Record<string, unknown> = {
      type,
      conversationId,
      messageId,
      senderId,
      timestamp: new Date().toISOString(),
    };

    if (emoji) messageData.emoji = emoji;
    if (content) messageData.content = content;

    const message = {
      type: 'MESSAGE_ACTION',
      data: messageData,
    };

    // Send to all participants' connections
    for (const participantId of participants) {
      const userConns = await docClient.send(
        new QueryCommand({
          TableName: CONNECTIONS_TABLE,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `USER#${participantId}` },
        })
      );

      if (userConns.Items) {
        for (const conn of userConns.Items) {
          try {
            await apiGwClient.send(
              new PostToConnectionCommand({
                ConnectionId: conn.connectionId,
                Data: Buffer.from(JSON.stringify(message)),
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
        }
      }
    }

    console.log(`[MessageAction] ${type} broadcast to ${participants.length} participants`);
    return success({ sent: true });
  } catch (error) {
    console.error('MessageAction error:', error);
    return serverError('Failed to process message action');
  }
};
