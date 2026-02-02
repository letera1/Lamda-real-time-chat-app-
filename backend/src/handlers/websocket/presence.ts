import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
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
const FRIENDSHIPS_TABLE = process.env.FRIENDSHIPS_TABLE || 'chat-app-friendships-local';

interface PresencePayload {
  action: 'presence';
  status: 'online' | 'offline';
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket presence event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: PresencePayload = JSON.parse(event.body || '{}');
    const { status } = body;

    if (!status || !['online', 'offline'].includes(status)) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Invalid status' }) };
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

    // Get user's friends to broadcast presence
    const friendsResult = await docClient.send(
      new QueryCommand({
        TableName: FRIENDSHIPS_TABLE,
        FilterExpression: 'contains(odId_friendId, :userId)',
        ExpressionAttributeValues: { ':userId': userId },
      })
    );

    // Extract friend IDs
    const friendIds: string[] = [];
    if (friendsResult.Items) {
      friendsResult.Items.forEach((item) => {
        const parts = item.odId_friendId.split('#');
        const friendId = parts[0] === userId ? parts[1] : parts[0];
        if (friendId !== userId) {
          friendIds.push(friendId);
        }
      });
    }

    // Broadcast presence to friends
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const presenceMessage = {
      type: 'PRESENCE',
      data: {
        userId,
        status,
        lastSeen: status === 'offline' ? now : undefined,
      },
    };

    // Get all connections for friends
    const connectionPromises = friendIds.map(async (friendId) => {
      const userConns = await docClient.send(
        new QueryCommand({
          TableName: CONNECTIONS_TABLE,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `USER#${friendId}` },
        })
      );
      return userConns.Items || [];
    });

    const allConnections = (await Promise.all(connectionPromises)).flat();

    // Send presence to all friend connections
    const sendPromises = allConnections.map(async (conn) => {
      try {
        await apiGwClient.send(
          new PostToConnectionCommand({
            ConnectionId: conn.connectionId,
            Data: Buffer.from(JSON.stringify(presenceMessage)),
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
        console.error(`Failed to send presence to ${conn.connectionId}:`, error);
      }
    });

    await Promise.all(sendPromises);

    return success({ status: 'presence_updated' });
  } catch (error) {
    console.error('Presence error:', error);
    return serverError('Failed to update presence');
  }
};
