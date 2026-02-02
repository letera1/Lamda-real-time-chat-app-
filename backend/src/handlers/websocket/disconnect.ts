import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, DeleteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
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

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket $disconnect event:', JSON.stringify(event, null, 2));

  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    // Find the user associated with this connection
    const result = await docClient.send(
      new QueryCommand({
        TableName: CONNECTIONS_TABLE,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `CONN#${connectionId}` },
      })
    );

    if (result.Items && result.Items.length > 0) {
      const { userId } = result.Items[0];
      const now = new Date().toISOString();

      // Delete both connection records
      await Promise.all([
        docClient.send(
          new DeleteCommand({
            TableName: CONNECTIONS_TABLE,
            Key: { PK: `USER#${userId}`, SK: `CONN#${connectionId}` },
          })
        ),
        docClient.send(
          new DeleteCommand({
            TableName: CONNECTIONS_TABLE,
            Key: { PK: `CONN#${connectionId}`, SK: `USER#${userId}` },
          })
        ),
      ]);

      // Check if user has any other active connections
      const otherConns = await docClient.send(
        new QueryCommand({
          TableName: CONNECTIONS_TABLE,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `USER#${userId}` },
        })
      );

      // Only broadcast offline if no other connections exist
      if (!otherConns.Items || otherConns.Items.length === 0) {
        // Get user's friends to broadcast offline presence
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
              status: 'offline',
              lastSeen: now,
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

          // Send offline presence to friends
          await Promise.all(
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
          );
        }
      }

      console.log(`User ${userId} disconnected (connectionId: ${connectionId})`);
    }

    return success({ message: 'Disconnected' });
  } catch (error) {
    console.error('Disconnect error:', error);
    return serverError('Failed to disconnect');
  }
};
