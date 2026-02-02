import { apiClient } from './client';
import { User, AuthResponse } from '../types';

export const authApi = {
    register: async (email: string, password: string, name: string): Promise<AuthResponse> => {
        return apiClient.post<AuthResponse>('/auth/register', { email, password, name });
    },

    login: async (email: string, password: string): Promise<AuthResponse> => {
        return apiClient.post<AuthResponse>('/auth/login', { email, password });
    },

    getMe: async (): Promise<{ user: User }> => {
        return apiClient.get<{ user: User }>('/users/me');
    },

    searchUsers: async (query: string): Promise<{ users: User[] }> => {
        return apiClient.get<{ users: User[] }>('/users/search', { q: query });
    },

    updatePresence: async (status: 'online' | 'offline'): Promise<void> => {
        await apiClient.post('/presence', { status });
    },
};
