import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { success, error, unauthorized, serverError } from '../utils/response';
import { validateInput, presenceSchema } from '../utils/validation';
import { updateUserPresence } from '../services/dynamodb';
import { authenticate } from '../middleware/auth';

export const update = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(presenceSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { status } = validation.data;

        await updateUserPresence(auth.user.userId, status);

        return success({ status, lastSeen: new Date().toISOString() });
    } catch (err) {
        console.error('Update presence error:', err);
        return serverError('Failed to update presence');
    }
};
