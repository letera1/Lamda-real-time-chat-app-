import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from '@aws-sdk/client-apigatewaymanagementapi';
import { success, serverError } from '../../utils/response';
import { verifyToken } from '../../middleware/auth';

const isOffline = process.env.IS_OFFLINE === 'true';
const client = new DynamoDBClient(
  isOffline
    ? { region: 'us-east-1', endpoint: 'http://localhost:8000' }
    : { region: process.env.AWS_REGION || 'us-east-1' }
);
const docClient = DynamoDBDocumentClient.from(client);

const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE || 'chat-app-connections-local';
const FRIENDSHIPS_TABLE = process.env.FRIENDSHIPS_TABLE || 'chat-app-friendships-local';

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket $connect event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;
  const token = event.queryStringParameters?.token;
  
  if (!token) {
    console.log('No token provided');
    return { statusCode: 401, body: 'Unauthorized' };
  }

  try {
    const decoded = verifyToken(token);
    if (!decoded) {
      return { statusCode: 401, body: 'Invalid token' };
    }

    const userId = decoded.userId;
    const ttl = Math.floor(Date.now() / 1000) + 86400; // 24 hours TTL

    // Store connection: USER -> CONN mapping
    await docClient.send(
      new PutCommand({
        TableName: CONNECTIONS_TABLE,
        Item: {
          PK: `USER#${userId}`,
          SK: `CONN#${connectionId}`,
          connectionId,
          userId,
          connectedAt: new Date().toISOString(),
          ttl,
        },
      })
    );

    // Store reverse lookup: CONN -> USER mapping
    await docClient.send(
      new PutCommand({
        TableName: CONNECTIONS_TABLE,
        Item: {
          PK: `CONN#${connectionId}`,
          SK: `USER#${userId}`,
          connectionId,
          userId,
          ttl,
        },
      })
    );

    console.log(`User ${userId} connected with connectionId ${connectionId}`);

    // Broadcast online presence to friends
    const friendsResult = await docClient.send(
      new ScanCommand({
        TableName: FRIENDSHIPS_TABLE,
        FilterExpression: 'contains(odId_friendId, :userId)',
        ExpressionAttributeValues: { ':userId': userId },
      })
    );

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

    if (friendIds.length > 0) {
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
          status: 'online',
        },
      };

      // Get connections for friends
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

      // Send online presence to friends (don't await to not block connection)
      Promise.all(
        allConnections.map(async (conn) => {
          try {
            await apiGwClient.send(
              new PostToConnectionCommand({
                ConnectionId: conn.connectionId,
                Data: Buffer.from(JSON.stringify(presenceMessage)),
              })
            );
          } catch (error) {
            console.error(`Failed to send presence to ${conn.connectionId}:`, error);
          }
        })
      ).catch(console.error);
    }

    return success({ message: 'Connected' });
  } catch (error) {
    console.error('Connect error:', error);
    return serverError('Failed to connect');
  }
};
