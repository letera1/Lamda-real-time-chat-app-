import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

/**
 * Default WebSocket handler for unrecognized actions
 */
export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('WebSocket default handler:', JSON.stringify(event, null, 2));

  const body = JSON.parse(event.body || '{}');
  const action = body.action;

  return {
    statusCode: 400,
    body: JSON.stringify({
      error: 'Unknown action',
      action,
      message: 'Supported actions: sendMessage, typing, markRead',
    }),
  };
};
