import { apiClient } from './client';
import { User } from '../types';

// Friend Request types
export interface FriendRequest {
    requestId: string;
    fromUserId: string;
    toUserId: string;
    fromUserName: string;
    fromUserAvatar?: string;
    status: 'pending' | 'accepted' | 'rejected';
    createdAt: string;
}

export interface Friendship {
    odId: string;
    friendId: string;
    friendName: string;
    friendAvatar?: string;
    friendEmail: string;
    createdAt: string;
}

export interface Notification {
    notificationId: string;
    odId: string;
    type: 'friend_request' | 'friend_accepted' | 'new_message';
    title: string;
    message: string;
    data?: Record<string, string>;
    read: boolean;
    createdAt: string;
}

export const friendsApi = {
    // Get all users (for discovery)
    listAllUsers: async (): Promise<{ users: User[] }> => {
        return apiClient.get<{ users: User[] }>('/users/all');
    },

    // Send friend request
    sendRequest: async (toUserId: string): Promise<{ request: FriendRequest }> => {
        return apiClient.post<{ request: FriendRequest }>('/friends/request', { toUserId });
    },

    // Get pending friend requests
    listRequests: async (): Promise<{ requests: FriendRequest[] }> => {
        return apiClient.get<{ requests: FriendRequest[] }>('/friends/requests');
    },

    // Accept friend request
    acceptRequest: async (requestId: string): Promise<void> => {
        await apiClient.post(`/friends/request/${requestId}/accept`);
    },

    // Reject friend request
    rejectRequest: async (requestId: string): Promise<void> => {
        await apiClient.post(`/friends/request/${requestId}/reject`);
    },

    // Get friends list
    listFriends: async (): Promise<{ friends: Friendship[] }> => {
        return apiClient.get<{ friends: Friendship[] }>('/friends');
    },

    // Get notifications
    listNotifications: async (): Promise<{ notifications: Notification[] }> => {
        return apiClient.get<{ notifications: Notification[] }>('/notifications');
    },

    // Mark notification as read
    markNotificationRead: async (notificationId: string): Promise<void> => {
        await apiClient.post(`/notifications/${notificationId}/read`);
    },
};
