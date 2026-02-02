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

interface BlockUserPayload {
  action: 'blockUser' | 'unblockUser';
  targetUserId: string;
  conversationId: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: BlockUserPayload = JSON.parse(event.body || '{}');
    const { action, targetUserId, conversationId } = body;

    console.log(`[BlockUser] Received ${action} for user ${targetUserId}`);

    if (!action || !targetUserId) {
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
      console.log(`[BlockUser] Connection not found for ${connectionId}`);
      return { statusCode: 401, body: JSON.stringify({ error: 'Connection not found' }) };
    }

    const senderId = connResult.Items[0].userId;
    console.log(`[BlockUser] Sender: ${senderId}, Target: ${targetUserId}`);

    // Create WebSocket API client
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    // Build the message to send to the target user
    const messageType = action === 'blockUser' ? 'USER_BLOCKED' : 'USER_UNBLOCKED';
    const messageData = action === 'blockUser' 
      ? { blockedBy: senderId, blockedUser: targetUserId }
      : { unblockedBy: senderId, unblockedUser: targetUserId };

    const message = {
      type: messageType,
      data: messageData,
    };

    // Get target user's connections and notify them
    const targetConns = await docClient.send(
      new QueryCommand({
        TableName: CONNECTIONS_TABLE,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `USER#${targetUserId}` },
      })
    );

    if (targetConns.Items) {
      for (const conn of targetConns.Items) {
        try {
          await apiGwClient.send(
            new PostToConnectionCommand({
              ConnectionId: conn.connectionId,
              Data: Buffer.from(JSON.stringify(message)),
            })
          );
          console.log(`[BlockUser] Notified ${targetUserId} via connection ${conn.connectionId}`);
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

    console.log(`[BlockUser] ${action} completed for ${targetUserId}`);
    return success({ sent: true });
  } catch (error) {
    console.error('BlockUser error:', error);
    return serverError('Failed to process block action');
  }
};
