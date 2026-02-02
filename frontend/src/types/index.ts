// User types
export interface User {
    userId: string;
    email: string;
    name: string;
    avatarUrl?: string;
    status: 'online' | 'offline';
    lastSeen: string;
    createdAt?: string;
}

// Conversation types
export interface Conversation {
    conversationId: string;
    participants: string[];
    lastMessage?: MessagePreview;
    updatedAt: string;
    createdAt: string;
}

export interface UserConversation {
    userId: string;
    conversationId: string;
    otherUserId: string;
    otherUserName: string;
    otherUserAvatar?: string;
    lastMessage?: MessagePreview;
    unreadCount: number;
    updatedAt: string;
}

export interface MessagePreview {
    content: string;
    senderId: string;
    type: MessageType;
    createdAt: string;
}

// Message types
export type MessageType = 'text' | 'image' | 'file';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'seen' | 'failed';

export interface MessageReaction {
    emoji: string;
    userId: string;
    createdAt: string;
}

export interface Message {
    messageId: string;
    conversationId: string;
    senderId: string;
    content: string;
    type: MessageType;
    mediaUrl?: string;
    fileName?: string;
    status: MessageStatus;
    createdAt: string;
    updatedAt?: string;
    isEdited?: boolean;
    isDeleted?: boolean;
    reactions?: MessageReaction[];
    replyTo?: {
        messageId: string;
        content: string;
        senderId: string;
    };
}

// Auth types
export interface AuthResponse {
    user: User;
    token: string;
}

// API Response
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
}

// Upload types
export interface PresignedUrlResponse {
    uploadUrl: string;
    downloadUrl: string;
    key: string;
}
