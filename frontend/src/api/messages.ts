import { apiClient } from './client';
import { Message, MessageType } from '../types';

interface ListMessagesResponse {
    messages: Message[];
    lastKey: string | null;
    hasMore: boolean;
}

interface PollMessagesResponse {
    messages: Message[];
    timestamp: string;
}

interface SendMessageResponse {
    message: Message;
}

export const messagesApi = {
    send: async (
        conversationId: string,
        content: string,
        type: MessageType = 'text',
        mediaUrl?: string,
        fileName?: string
    ): Promise<SendMessageResponse> => {
        return apiClient.post<SendMessageResponse>('/messages', {
            conversationId,
            content,
            type,
            mediaUrl,
            fileName,
        });
    },

    list: async (conversationId: string, limit = 50, lastKey?: string): Promise<ListMessagesResponse> => {
        return apiClient.get<ListMessagesResponse>('/messages', { conversationId, limit, lastKey });
    },

    poll: async (conversationId: string, since?: string): Promise<PollMessagesResponse> => {
        return apiClient.get<PollMessagesResponse>('/messages/poll', { conversationId, since });
    },

    markAsRead: async (conversationId: string): Promise<void> => {
        await apiClient.post(`/conversations/${conversationId}/read`);
    },
};
