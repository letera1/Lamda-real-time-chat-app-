import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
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

interface TypingPayload {
  action: 'typing';
  conversationId: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket typing event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: TypingPayload = JSON.parse(event.body || '{}');
    const { conversationId } = body;

    if (!conversationId) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Missing conversationId' }) };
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

    // Broadcast typing indicator to other participants
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const typingMessage = {
      type: 'TYPING',
      data: {
        conversationId,
        userId: senderId,
        timestamp: new Date().toISOString(),
      },
    };

    // Get connections for other participants (not sender)
    const otherParticipants = participants.filter(id => id !== senderId);
    
    const connectionPromises = otherParticipants.map(async (userId) => {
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

    // Send typing indicator to all connections
    const sendPromises = allConnections.map(async (conn) => {
      try {
        await apiGwClient.send(
          new PostToConnectionCommand({
            ConnectionId: conn.connectionId,
            Data: Buffer.from(JSON.stringify(typingMessage)),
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
        console.error(`Failed to send typing to ${conn.connectionId}:`, error);
      }
    });

    await Promise.all(sendPromises);

    return success({ sent: true });
  } catch (error) {
    console.error('Typing error:', error);
    return serverError('Failed to send typing indicator');
  }
};
