import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { success, error, unauthorized, notFound, serverError } from '../utils/response';
import { validateInput, createConversationSchema } from '../utils/validation';
import {
    createConversation as createConv,
    createUserConversation,
    getUserConversations,
    getConversationById,
    getUserById,
    findUserConversationByParticipant,
} from '../services/dynamodb';
import { authenticate } from '../middleware/auth';
import { Conversation, UserConversation } from '../types';

export const create = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(createConversationSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { participantId } = validation.data;
        const currentUserId = auth.user.userId;

        // Can't create conversation with yourself
        if (participantId === currentUserId) {
            return error('Cannot create conversation with yourself');
        }

        // Check if participant exists
        const participant = await getUserById(participantId);
        if (!participant) {
            return error('Participant not found', 404);
        }

        // Check if conversation already exists
        const existingConv = await findUserConversationByParticipant(currentUserId, participantId);
        if (existingConv) {
            const conversation = await getConversationById(existingConv.conversationId);
            return success({ conversation, userConversation: existingConv });
        }

        const currentUser = await getUserById(currentUserId);
        if (!currentUser) {
            return error('Current user not found', 404);
        }

        const conversationId = uuidv4();
        const now = new Date().toISOString();

        // Create conversation
        const conversation: Conversation = {
            conversationId,
            participants: [currentUserId, participantId],
            updatedAt: now,
            createdAt: now,
        };

        await createConv(conversation);

        // Create UserConversation for current user
        const userConv1: UserConversation = {
            userId: currentUserId,
            conversationId,
            otherUserId: participantId,
            otherUserName: participant.name,
            otherUserAvatar: participant.avatarUrl,
            unreadCount: 0,
            updatedAt: now,
        };

        // Create UserConversation for participant
        const userConv2: UserConversation = {
            userId: participantId,
            conversationId,
            otherUserId: currentUserId,
            otherUserName: currentUser.name,
            otherUserAvatar: currentUser.avatarUrl,
            unreadCount: 0,
            updatedAt: now,
        };

        await Promise.all([
            createUserConversation(userConv1),
            createUserConversation(userConv2),
        ]);

        return success({ conversation, userConversation: userConv1 }, 201);
    } catch (err) {
        console.error('Create conversation error:', err);
        return serverError('Failed to create conversation');
    }
};

export const list = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const limit = parseInt(event.queryStringParameters?.limit || '50', 10);
        const lastKeyStr = event.queryStringParameters?.lastKey;
        const lastKey = lastKeyStr ? JSON.parse(Buffer.from(lastKeyStr, 'base64').toString()) : undefined;

        const result = await getUserConversations(auth.user.userId, limit, lastKey);

        return success({
            conversations: result.items,
            lastKey: result.lastKey ? Buffer.from(JSON.stringify(result.lastKey)).toString('base64') : null,
            hasMore: !!result.lastKey,
        });
    } catch (err) {
        console.error('List conversations error:', err);
        return serverError('Failed to list conversations');
    }
};

export const get = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const conversationId = event.pathParameters?.conversationId;
        if (!conversationId) {
            return error('Conversation ID is required');
        }

        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return notFound('Conversation not found');
        }

        // Check if user is a participant
        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        // Get participant details
        const otherUserId = conversation.participants.find(id => id !== auth.user.userId);
        const otherUser = otherUserId ? await getUserById(otherUserId) : null;

        return success({
            conversation,
            otherUser: otherUser ? {
                userId: otherUser.userId,
                name: otherUser.name,
                avatarUrl: otherUser.avatarUrl,
                status: otherUser.status,
                lastSeen: otherUser.lastSeen,
            } : null,
        });
    } catch (err) {
        console.error('Get conversation error:', err);
        return serverError('Failed to get conversation');
    }
};
