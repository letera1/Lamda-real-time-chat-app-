import { apiClient } from './client';
import { UserConversation, Conversation, User } from '../types';

interface CreateConversationResponse {
    conversation: Conversation;
    userConversation: UserConversation;
}

interface ListConversationsResponse {
    conversations: UserConversation[];
    lastKey: string | null;
    hasMore: boolean;
}

interface GetConversationResponse {
    conversation: Conversation;
    otherUser: User | null;
}

export const conversationsApi = {
    create: async (participantId: string): Promise<CreateConversationResponse> => {
        return apiClient.post<CreateConversationResponse>('/conversations', { participantId });
    },

    list: async (limit = 50, lastKey?: string): Promise<ListConversationsResponse> => {
        return apiClient.get<ListConversationsResponse>('/conversations', { limit, lastKey });
    },

    get: async (conversationId: string): Promise<GetConversationResponse> => {
        return apiClient.get<GetConversationResponse>(`/conversations/${conversationId}`);
    },
};
