import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, UpdateCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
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
const MESSAGES_TABLE = process.env.MESSAGES_TABLE || 'chat-app-messages-local';

interface MarkReadPayload {
  action: 'markRead';
  conversationId: string;
  messageIds: string[];
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket markRead event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: MarkReadPayload = JSON.parse(event.body || '{}');
    const { conversationId, messageIds } = body;

    if (!conversationId || !messageIds || messageIds.length === 0) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    // Get user from connection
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

    const userId = connResult.Items[0].userId;
    const now = new Date().toISOString();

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

    if (!participants.includes(userId)) {
      return { statusCode: 403, body: JSON.stringify({ error: 'Not a participant' }) };
    }

    // Update messages status to 'seen'
    const messagesResult = await docClient.send(
      new QueryCommand({
        TableName: MESSAGES_TABLE,
        KeyConditionExpression: 'conversationId = :convId',
        ExpressionAttributeValues: { ':convId': conversationId },
      })
    );

    if (messagesResult.Items) {
      const updatePromises = messagesResult.Items
        .filter((msg) => messageIds.includes(msg.messageId) && msg.senderId !== userId)
        .map((msg) =>
          docClient.send(
            new UpdateCommand({
              TableName: MESSAGES_TABLE,
              Key: { conversationId, createdAt: msg.createdAt },
              UpdateExpression: 'SET #status = :status, seenAt = :seenAt, seenBy = :seenBy',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':status': 'seen',
                ':seenAt': now,
                ':seenBy': userId,
              },
            })
          )
        );

      await Promise.all(updatePromises);
    }

    // Broadcast seen status to other participants
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const seenMessage = {
      type: 'MESSAGE_SEEN',
      data: {
        conversationId,
        messageIds,
        seenBy: userId,
        seenAt: now,
      },
    };

    // Get connections for other participants
    const otherParticipants = participants.filter((p) => p !== userId);
    const connectionPromises = otherParticipants.map(async (participantId) => {
      const userConns = await docClient.send(
        new QueryCommand({
          TableName: CONNECTIONS_TABLE,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `USER#${participantId}` },
        })
      );
      return userConns.Items || [];
    });

    const allConnections = (await Promise.all(connectionPromises)).flat();

    // Send seen notification
    const sendPromises = allConnections.map(async (conn) => {
      try {
        await apiGwClient.send(
          new PostToConnectionCommand({
            ConnectionId: conn.connectionId,
            Data: Buffer.from(JSON.stringify(seenMessage)),
          })
        );
      } catch (error: unknown) {
        const err = error as { statusCode?: number };
        if (err.statusCode === 410) {
          await docClient.send(
            new DeleteCommand({
              TableName: CONNECTIONS_TABLE,
              Key: { PK: `USER#${conn.userId}`, SK: `CONN#${conn.connectionId}` },
            })
          );
        }
        console.error(`Failed to send seen to ${conn.connectionId}:`, error);
      }
    });

    await Promise.all(sendPromises);

    return success({ status: 'marked_read' });
  } catch (error) {
    console.error('MarkRead error:', error);
    return serverError('Failed to mark as read');
  }
};
