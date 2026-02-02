// User types
export interface User {
    userId: string;
    email: string;
    name: string;
    avatarUrl?: string;
    status: 'online' | 'offline';
    lastSeen: string;
    createdAt: string;
}

export interface UserCreateInput {
    email: string;
    password: string;
    name: string;
}

export interface UserLoginInput {
    email: string;
    password: string;
}

// Conversation types
export interface Conversation {
    conversationId: string;
    participants: string[];
    lastMessage?: MessagePreview;
    updatedAt: string;
    createdAt: string;
}

export interface MessagePreview {
    content: string;
    senderId: string;
    type: MessageType;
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

// Message types
export type MessageType = 'text' | 'image' | 'file';
export type MessageStatus = 'sent' | 'delivered' | 'seen';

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
}

export interface MessageCreateInput {
    conversationId: string;
    content: string;
    type: MessageType;
    mediaUrl?: string;
    fileName?: string;
}

// Auth types
export interface AuthResponse {
    user: User;
    token: string;
    refreshToken?: string;
}

export interface TokenPayload {
    userId: string;
    email: string;
    iat: number;
    exp: number;
}

// API Response types
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

// Pagination
export interface PaginatedResponse<T> {
    items: T[];
    lastKey?: string;
    hasMore: boolean;
}

// Upload types
export interface PresignedUrlRequest {
    fileName: string;
    fileType: string;
    conversationId: string;
}

export interface PresignedUrlResponse {
    uploadUrl: string;
    downloadUrl: string;
    key: string;
}

// Presence types
export interface PresenceUpdate {
    status: 'online' | 'offline';
}

// Friend Request types
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendRequest {
    requestId: string;
    fromUserId: string;
    toUserId: string;
    fromUserName: string;
    fromUserAvatar?: string;
    status: FriendRequestStatus;
    createdAt: string;
    updatedAt: string;
}

export interface Friendship {
    odId: string;
    friendId: string;
    friendName: string;
    friendAvatar?: string;
    friendEmail: string;
    createdAt: string;
}

// Notification types
export type NotificationType = 'friend_request' | 'friend_accepted' | 'new_message';

export interface Notification {
    notificationId: string;
    odId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, string>;
    read: boolean;
    createdAt: string;
}
