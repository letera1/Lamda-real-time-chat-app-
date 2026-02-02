import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface BlockState {
  blockedUsers: string[]; // Array of blocked user IDs
  blockedByUsers: string[]; // Array of users who blocked current user
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
  isBlocked: (userId: string) => boolean;
  isBlockedBy: (userId: string) => boolean;
  setBlockedByUsers: (userIds: string[]) => void;
  addBlockedByUser: (userId: string) => void;
  removeBlockedByUser: (userId: string) => void;
}

export const useBlockStore = create<BlockState>()(
  persist(
    (set, get) => ({
      blockedUsers: [],
      blockedByUsers: [],

      blockUser: (userId: string) => {
        const { blockedUsers } = get();
        if (!blockedUsers.includes(userId)) {
          set({ blockedUsers: [...blockedUsers, userId] });
        }
      },

      unblockUser: (userId: string) => {
        set({ blockedUsers: get().blockedUsers.filter(id => id !== userId) });
      },

      isBlocked: (userId: string) => {
        return get().blockedUsers.includes(userId);
      },

      isBlockedBy: (userId: string) => {
        return get().blockedByUsers.includes(userId);
      },

      setBlockedByUsers: (userIds: string[]) => {
        set({ blockedByUsers: userIds });
      },

      addBlockedByUser: (userId: string) => {
        const { blockedByUsers } = get();
        if (!blockedByUsers.includes(userId)) {
          set({ blockedByUsers: [...blockedByUsers, userId] });
        }
      },

      removeBlockedByUser: (userId: string) => {
        set({ blockedByUsers: get().blockedByUsers.filter(id => id !== userId) });
      },
    }),
    {
      name: 'chat-blocked-users',
    }
  )
);
