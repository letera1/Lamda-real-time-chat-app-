import { create } from 'zustand';

interface UserPresence {
  status: 'online' | 'offline';
  lastSeen?: string;
}

interface PresenceState {
  onlineUsers: Map<string, UserPresence>;
  setUserOnline: (userId: string) => void;
  setUserOffline: (userId: string, lastSeen?: string) => void;
  isUserOnline: (userId: string) => boolean;
  getLastSeen: (userId: string) => string | undefined;
  getOnlineCount: () => number;
}

export const usePresenceStore = create<PresenceState>((set, get) => ({
  onlineUsers: new Map(),

  setUserOnline: (userId: string) => {
    set((state) => {
      const newMap = new Map(state.onlineUsers);
      newMap.set(userId, { status: 'online' });
      return { onlineUsers: newMap };
    });
  },

  setUserOffline: (userId: string, lastSeen?: string) => {
    set((state) => {
      const newMap = new Map(state.onlineUsers);
      newMap.set(userId, { status: 'offline', lastSeen: lastSeen || new Date().toISOString() });
      return { onlineUsers: newMap };
    });
  },

  isUserOnline: (userId: string) => {
    return get().onlineUsers.get(userId)?.status === 'online';
  },

  getLastSeen: (userId: string) => {
    return get().onlineUsers.get(userId)?.lastSeen;
  },

  getOnlineCount: () => {
    let count = 0;
    get().onlineUsers.forEach((presence) => {
      if (presence.status === 'online') count++;
    });
    return count;
  },
}));
