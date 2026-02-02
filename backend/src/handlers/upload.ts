import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { success, error, unauthorized, serverError } from '../utils/response';
import { validateInput, presignedUrlSchema } from '../utils/validation';
import { generatePresignedUploadUrl } from '../services/s3';
import { getConversationById } from '../services/dynamodb';
import { authenticate } from '../middleware/auth';

export const getPresignedUrl = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(presignedUrlSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { fileName, fileType, conversationId } = validation.data;

        // Verify user is part of conversation
        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return error('Conversation not found', 404);
        }

        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        // Validate file type
        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'image/gif',
            'image/webp',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
        ];

        if (!allowedTypes.includes(fileType)) {
            return error('File type not allowed');
        }

        // Max file size check would be done client-side and via S3 bucket policy
        const presignedUrl = await generatePresignedUploadUrl(
            conversationId,
            fileName,
            fileType,
            auth.user.userId
        );

        return success(presignedUrl);
    } catch (err) {
        console.error('Get presigned URL error:', err);
        return serverError('Failed to get presigned URL');
    }
};
