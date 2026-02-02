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

interface VideoCallPayload {
  action: 'videoCall';
  type: 'offer' | 'answer' | 'ice-candidate' | 'end' | 'decline' | 'answer-ready';
  conversationId: string;
  targetUserId: string;
  offer?: unknown;
  answer?: unknown;
  candidate?: unknown;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  const connectionId = event.requestContext.connectionId;
  const { domainName, stage } = event.requestContext;

  try {
    const body: VideoCallPayload = JSON.parse(event.body || '{}');
    const { type, conversationId, targetUserId, offer, answer, candidate } = body;

    console.log(`[VideoCall] Received ${type} signal for conversation ${conversationId}, target: ${targetUserId}`);
    console.log(`[VideoCall] Has offer: ${!!offer}, Has answer: ${!!answer}, Has candidate: ${!!candidate}`);

    if (!type || !conversationId || !targetUserId) {
      console.log('[VideoCall] Missing required fields');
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

    // Get target user's connections
    const targetConns = await docClient.send(
      new QueryCommand({
        TableName: CONNECTIONS_TABLE,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `USER#${targetUserId}` },
      })
    );

    if (!targetConns.Items || targetConns.Items.length === 0) {
      return { statusCode: 404, body: JSON.stringify({ error: 'Target user not connected' }) };
    }

    // Create WebSocket API client
    const wsEndpoint = isOffline
      ? 'http://localhost:3003'
      : `https://${domainName}/${stage}`;

    const apiGwClient = new ApiGatewayManagementApiClient({
      endpoint: wsEndpoint,
      region: process.env.AWS_REGION || 'us-east-1',
    });

    // Build the message to send
    const messageData: Record<string, unknown> = {
      type,
      conversationId,
      senderId,
    };
    
    if (offer) messageData.offer = offer;
    if (answer) messageData.answer = answer;
    if (candidate) messageData.candidate = candidate;

    const message = {
      type: 'VIDEO_CALL',
      data: messageData,
    };

    console.log(`[VideoCall] Sending ${type} to ${targetConns.Items.length} connection(s)`);

    // Send to all target user's connections
    const sendPromises = targetConns.Items.map(async (conn) => {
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
    });

    await Promise.all(sendPromises);

    console.log(`[VideoCall] ${type} signal sent successfully`);
    return success({ sent: true });
  } catch (error) {
    console.error('VideoCall error:', error);
    return serverError('Failed to process video call signal');
  }
};
