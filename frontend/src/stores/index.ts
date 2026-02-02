import { create } from 'zustand';
import { User, UserConversation, Message } from '../types';
import { authApi } from '../api/auth';
import { conversationsApi } from '../api/conversations';
import { messagesApi } from '../api/messages';
import { wsClient } from '../websocket/WebSocketClient';
import { playNotificationSound } from '../utils/notifications';

interface AuthState {
    user: User | null;
    token: string | null;
    isLoading: boolean;
    error: string | null;
    login: (email: string, password: string) => Promise<void>;
    register: (email: string, password: string, name: string) => Promise<void>;
    logout: () => void;
    checkAuth: () => Promise<void>;
    clearError: () => void;
}

interface ChatState {
    conversations: UserConversation[];
    activeConversationId: string | null;
    messages: Message[];
    isLoadingConversations: boolean;
    isLoadingMessages: boolean;
    isSending: boolean;
    lastPollTime: string | null;
    pinnedMessages: string[];
    loadConversations: () => Promise<void>;
    setActiveConversation: (id: string | null) => void;
    loadMessages: (conversationId: string) => Promise<void>;
    sendMessage: (content: string, type?: 'text' | 'image' | 'file', mediaUrl?: string, fileName?: string, replyToId?: string) => Promise<void>;
    pollMessages: () => Promise<void>;
    addOptimisticMessage: (message: Message) => void;
    updateMessageStatus: (messageId: string, status: Message['status']) => void;
    addReaction: (messageId: string, emoji: string) => void;
    removeReaction: (messageId: string, emoji: string) => void;
    startNewConversation: (participantId: string) => Promise<string>;
    deleteMessage: (messageId: string) => void;
    deleteMessageForEveryone: (messageId: string) => void;
    editMessage: (messageId: string, newContent: string) => void;
    pinMessage: (messageId: string) => void;
    unpinMessage: (messageId: string) => void;
    updateConversationLastMessage: (conversationId: string, message: Message) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: JSON.parse(localStorage.getItem('user') || 'null'),
    token: localStorage.getItem('token'),
    isLoading: false,
    error: null,

    login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
            const response = await authApi.login(email, password);
            localStorage.setItem('token', response.token);
            localStorage.setItem('user', JSON.stringify(response.user));
            set({ user: response.user, token: response.token, isLoading: false });

            // Connect WebSocket
            wsClient.connect(response.token).catch(console.error);

            // Set online status
            await authApi.updatePresence('online');
        } catch (err) {
            set({ error: (err as Error).message, isLoading: false });
            throw err;
        }
    },

    register: async (email: string, password: string, name: string) => {
        set({ isLoading: true, error: null });
        try {
            const response = await authApi.register(email, password, name);
            localStorage.setItem('token', response.token);
            localStorage.setItem('user', JSON.stringify(response.user));
            set({ user: response.user, token: response.token, isLoading: false });
        } catch (err) {
            set({ error: (err as Error).message, isLoading: false });
            throw err;
        }
    },

    logout: () => {
        // Disconnect WebSocket
        wsClient.disconnect();
        // Set offline status before logging out
        authApi.updatePresence('offline').catch(() => { });
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, token: null });
    },

    checkAuth: async () => {
        const token = get().token;
        if (!token) return;

        set({ isLoading: true });
        try {
            const response = await authApi.getMe();
            set({ user: response.user, isLoading: false });
            localStorage.setItem('user', JSON.stringify(response.user));
        } catch {
            get().logout();
            set({ isLoading: false });
        }
    },

    clearError: () => set({ error: null }),
}));

export const useChatStore = create<ChatState>((set, get) => ({
    conversations: [],
    activeConversationId: null,
    messages: [],
    isLoadingConversations: false,
    isLoadingMessages: false,
    isSending: false,
    lastPollTime: null,
    pinnedMessages: [],

    loadConversations: async () => {
        set({ isLoadingConversations: true });
        try {
            const response = await conversationsApi.list();
            // Deduplicate conversations by otherUserId (keep the most recent one)
            const uniqueConversations = response.conversations.reduce((acc, conv) => {
                const existing = acc.find(c => c.otherUserId === conv.otherUserId);
                if (!existing) {
                    acc.push(conv);
                } else if (conv.updatedAt > existing.updatedAt) {
                    // Replace with more recent conversation
                    const index = acc.indexOf(existing);
                    acc[index] = conv;
                }
                return acc;
            }, [] as UserConversation[]);
            set({ conversations: uniqueConversations, isLoadingConversations: false });
        } catch (err) {
            console.error('Failed to load conversations:', err);
            set({ isLoadingConversations: false });
        }
    },

    setActiveConversation: (id: string | null) => {
        set({ activeConversationId: id, messages: [], lastPollTime: null });
    },

    loadMessages: async (conversationId: string) => {
        set({ isLoadingMessages: true });
        try {
            const response = await messagesApi.list(conversationId);
            set({
                messages: response.messages,
                isLoadingMessages: false,
                lastPollTime: new Date().toISOString(),
            });
        } catch (err) {
            console.error('Failed to load messages:', err);
            set({ isLoadingMessages: false });
        }
    },

    sendMessage: async (content: string, type = 'text', mediaUrl?: string, fileName?: string) => {
        const { activeConversationId, messages } = get();
        if (!activeConversationId) return;

        const user = useAuthStore.getState().user;
        if (!user) return;

        // Create optimistic message
        const tempId = `temp-${Date.now()}`;
        const optimisticMessage: Message = {
            messageId: tempId,
            conversationId: activeConversationId,
            senderId: user.userId,
            content,
            type: type as 'text' | 'image' | 'file',
            mediaUrl,
            fileName,
            status: 'sending',
            createdAt: new Date().toISOString(),
        };

        // Add optimistic message
        set({ messages: [...messages, optimisticMessage], isSending: true });

        // Update conversation's last message immediately for sidebar
        get().updateConversationLastMessage(activeConversationId, optimisticMessage);

        // Try WebSocket first for real-time delivery
        if (wsClient.isConnected) {
            try {
                wsClient.sendMessage(activeConversationId, content, type as 'text' | 'image' | 'file', mediaUrl, fileName);
                // Play send sound
                playNotificationSound('send');
                // WebSocket will handle the response via message handler
                // Update optimistic message to sent
                set({
                    messages: get().messages.map(m =>
                        m.messageId === tempId ? { ...m, status: 'sent' as const } : m
                    ),
                    isSending: false,
                });
                get().loadConversations();
                return;
            } catch (err) {
                console.warn('WebSocket send failed, falling back to REST:', err);
            }
        }

        // Fallback to REST API
        try {
            const response = await messagesApi.send(
                activeConversationId,
                content,
                type as 'text' | 'image' | 'file',
                mediaUrl,
                fileName
            );

            // Play send sound
            playNotificationSound('send');

            // Replace optimistic message with real one
            set({
                messages: get().messages.map(m =>
                    m.messageId === tempId ? response.message : m
                ),
                isSending: false,
            });

            // Reload conversations to update last message
            get().loadConversations();
        } catch (err) {
            console.error('Failed to send message:', err);
            // Mark message as failed
            set({
                messages: get().messages.map(m =>
                    m.messageId === tempId ? { ...m, status: 'failed' as const } : m
                ),
                isSending: false,
            });
        }
    },

    pollMessages: async () => {
        const { activeConversationId, lastPollTime, messages } = get();
        if (!activeConversationId) return;

        try {
            const response = await messagesApi.poll(activeConversationId, lastPollTime || undefined);

            if (response.messages.length > 0) {
                const existingIds = new Set(messages.map(m => m.messageId));
                const newMessages = response.messages.filter(m => !existingIds.has(m.messageId));

                if (newMessages.length > 0) {
                    set({ messages: [...messages, ...newMessages] });
                }
            }

            set({ lastPollTime: response.timestamp });
        } catch (err) {
            console.error('Failed to poll messages:', err);
        }
    },

    addOptimisticMessage: (message: Message) => {
        set({ messages: [...get().messages, message] });
    },

    updateMessageStatus: (messageId: string, status: Message['status']) => {
        set({
            messages: get().messages.map(m =>
                m.messageId === messageId ? { ...m, status } : m
            ),
        });
    },

    addReaction: (messageId: string, emoji: string) => {
        const user = useAuthStore.getState().user;
        const { activeConversationId } = get();
        if (!user || !activeConversationId) return;

        // Update local state immediately
        set({
            messages: get().messages.map(m => {
                if (m.messageId !== messageId) return m;
                const reactions = m.reactions || [];
                // Check if user already reacted with this emoji
                const existingReaction = reactions.find(r => r.userId === user.userId && r.emoji === emoji);
                if (existingReaction) return m; // Already reacted
                return {
                    ...m,
                    reactions: [...reactions, { emoji, userId: user.userId, createdAt: new Date().toISOString() }]
                };
            }),
        });

        // Send via WebSocket to sync with other user
        if (wsClient.isConnected) {
            wsClient.addReaction(activeConversationId, messageId, emoji);
        }
    },

    removeReaction: (messageId: string, emoji: string) => {
        const user = useAuthStore.getState().user;
        const { activeConversationId } = get();
        if (!user || !activeConversationId) return;

        // Update local state immediately
        set({
            messages: get().messages.map(m => {
                if (m.messageId !== messageId) return m;
                return {
                    ...m,
                    reactions: (m.reactions || []).filter(r => !(r.userId === user.userId && r.emoji === emoji))
                };
            }),
        });

        // Send via WebSocket to sync with other user
        if (wsClient.isConnected) {
            wsClient.removeReaction(activeConversationId, messageId, emoji);
        }
    },

    startNewConversation: async (participantId: string): Promise<string> => {
        // Check if conversation already exists with this user
        const existingConv = get().conversations.find(c => c.otherUserId === participantId);
        if (existingConv) {
            set({ activeConversationId: existingConv.conversationId });
            return existingConv.conversationId;
        }
        // Create new conversation if none exists
        const response = await conversationsApi.create(participantId);
        await get().loadConversations();
        set({ activeConversationId: response.conversation.conversationId });
        return response.conversation.conversationId;
    },

    deleteMessage: (messageId: string) => {
        set({
            messages: get().messages.filter(m => m.messageId !== messageId),
            pinnedMessages: get().pinnedMessages.filter(id => id !== messageId),
        });
    },

    deleteMessageForEveryone: (messageId: string) => {
        const { activeConversationId } = get();
        if (!activeConversationId) return;

        // Mark message as deleted locally
        set({
            messages: get().messages.map(m =>
                m.messageId === messageId 
                    ? { ...m, isDeleted: true, content: 'This message was deleted' } 
                    : m
            ),
        });

        // Send via WebSocket to sync with other user
        if (wsClient.isConnected) {
            wsClient.deleteMessageForEveryone(activeConversationId, messageId);
        }
    },

    editMessage: (messageId: string, newContent: string) => {
        const user = useAuthStore.getState().user;
        const { activeConversationId } = get();
        if (!user || !activeConversationId) return;

        // Update locally
        set({
            messages: get().messages.map(m => {
                if (m.messageId !== messageId || m.senderId !== user.userId) return m;
                return {
                    ...m,
                    content: newContent,
                    isEdited: true,
                    updatedAt: new Date().toISOString(),
                };
            }),
        });

        // Send via WebSocket to sync with other user
        if (wsClient.isConnected) {
            wsClient.editMessage(activeConversationId, messageId, newContent);
        }
    },

    pinMessage: (messageId: string) => {
        const { pinnedMessages } = get();
        if (!pinnedMessages.includes(messageId)) {
            set({ pinnedMessages: [...pinnedMessages, messageId] });
        }
    },

    unpinMessage: (messageId: string) => {
        set({ pinnedMessages: get().pinnedMessages.filter(id => id !== messageId) });
    },

    updateConversationLastMessage: (conversationId: string, message: Message) => {
        set({
            conversations: get().conversations.map(conv => {
                if (conv.conversationId !== conversationId) return conv;
                return {
                    ...conv,
                    lastMessage: {
                        content: message.content,
                        senderId: message.senderId,
                        type: message.type,
                        createdAt: message.createdAt,
                    },
                    updatedAt: message.createdAt,
                };
            }),
        });
    },
}));
