import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { success, error, unauthorized, serverError } from '../utils/response';
import { validateInput, sendMessageSchema } from '../utils/validation';
import {
    createMessage as createMsg,
    getMessages,
    getMessagesSince,
    getConversationById,
    updateConversationLastMessage,
    getUserConversations,
    createUserConversation,
} from '../services/dynamodb';
import { authenticate } from '../middleware/auth';
import { Message, MessagePreview } from '../types';

export const send = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const body = JSON.parse(event.body || '{}');
        const validation = validateInput(sendMessageSchema, body);

        if (!validation.success) {
            return error(validation.error);
        }

        const { conversationId, content, mediaUrl, fileName } = validation.data;
        const type = validation.data.type || 'text';

        // Verify user is part of conversation
        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return error('Conversation not found', 404);
        }

        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        const now = new Date().toISOString();
        const messageId = uuidv4();

        const message: Message = {
            messageId,
            conversationId,
            senderId: auth.user.userId,
            content,
            type,
            mediaUrl,
            fileName,
            status: 'sent',
            createdAt: now,
        };

        await createMsg(message);

        // Update conversation's last message
        const lastMessage: MessagePreview = {
            content: type === 'text' ? content : `[${type}]`,
            senderId: auth.user.userId,
            type,
            createdAt: now,
        };

        await updateConversationLastMessage(conversationId, lastMessage);

        // Update UserConversations for all participants
        for (const participantId of conversation.participants) {
            const userConvs = await getUserConversations(participantId, 100);
            const existingConv = userConvs.items.find(uc => uc.conversationId === conversationId);

            if (existingConv) {
                // Create new record with updated timestamp (DynamoDB sort key pattern)
                const newUserConv = {
                    ...existingConv,
                    lastMessage,
                    unreadCount: participantId === auth.user.userId ? 0 : (existingConv.unreadCount || 0) + 1,
                    updatedAt: now,
                };
                await createUserConversation(newUserConv);
            }
        }

        return success({ message }, 201);
    } catch (err) {
        console.error('Send message error:', err);
        return serverError('Failed to send message');
    }
};

export const list = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const conversationId = event.queryStringParameters?.conversationId;
        if (!conversationId) {
            return error('conversationId is required');
        }

        // Verify user is part of conversation
        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return error('Conversation not found', 404);
        }

        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        const limit = parseInt(event.queryStringParameters?.limit || '50', 10);
        const lastKeyStr = event.queryStringParameters?.lastKey;
        const lastKey = lastKeyStr ? JSON.parse(Buffer.from(lastKeyStr, 'base64').toString()) : undefined;

        const result = await getMessages(conversationId, limit, lastKey);

        // Reverse to get chronological order for display
        const messages = result.items.reverse();

        return success({
            messages,
            lastKey: result.lastKey ? Buffer.from(JSON.stringify(result.lastKey)).toString('base64') : null,
            hasMore: !!result.lastKey,
        });
    } catch (err) {
        console.error('List messages error:', err);
        return serverError('Failed to list messages');
    }
};

export const poll = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const conversationId = event.queryStringParameters?.conversationId;
        const since = event.queryStringParameters?.since;

        if (!conversationId) {
            return error('conversationId is required');
        }

        // Verify user is part of conversation
        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return error('Conversation not found', 404);
        }

        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        // Default to last 30 seconds if no since provided
        const sinceTime = since || new Date(Date.now() - 30000).toISOString();

        const messages = await getMessagesSince(conversationId, sinceTime);

        return success({
            messages,
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        console.error('Poll messages error:', err);
        return serverError('Failed to poll messages');
    }
};

export const markAsRead = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const auth = authenticate(event);
        if (!auth.success) {
            return unauthorized(auth.error);
        }

        const conversationId = event.pathParameters?.conversationId;
        if (!conversationId) {
            return error('conversationId is required');
        }

        // Verify user is part of conversation
        const conversation = await getConversationById(conversationId);
        if (!conversation) {
            return error('Conversation not found', 404);
        }

        if (!conversation.participants.includes(auth.user.userId)) {
            return unauthorized('Not a participant of this conversation');
        }

        // Reset unread count for this user's conversation
        const userConvs = await getUserConversations(auth.user.userId, 100);
        const existingConv = userConvs.items.find(uc => uc.conversationId === conversationId);

        if (existingConv && existingConv.unreadCount > 0) {
            const updatedConv = {
                ...existingConv,
                unreadCount: 0,
                updatedAt: new Date().toISOString(),
            };
            await createUserConversation(updatedConv);
        }

        return success({ success: true });
    } catch (err) {
        console.error('Mark as read error:', err);
        return serverError('Failed to mark as read');
    }
};
