import React, { useEffect, useState } from 'react';
import { X, Search, MessageCircle, Loader2 } from 'lucide-react';
import { authApi } from '../../api/auth';
import { useChatStore } from '../../stores';
import { getInitials } from '../../hooks';
import toast from 'react-hot-toast';

interface User {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  status: string;
}

interface NewConversationModalProps {
  onClose: () => void;
}

const NewConversationModal: React.FC<NewConversationModalProps> = ({ onClose }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);
  const { startNewConversation, loadMessages, setActiveConversation } = useChatStore();

  useEffect(() => {
    const searchUsers = async () => {
      if (searchQuery.length < 2) {
        setUsers([]);
        return;
      }

      setLoading(true);
      try {
        const data = await authApi.searchUsers(searchQuery);
        setUsers(data.users || []);
      } catch (error) {
        console.error('Search failed:', error);
      } finally {
        setLoading(false);
      }
    };

    const debounce = setTimeout(searchUsers, 300);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  const handleStartConversation = async (userId: string) => {
    setStarting(userId);
    try {
      const conversationId = await startNewConversation(userId);
      await loadMessages(conversationId);
      setActiveConversation(conversationId);
      toast.success('Conversation started!');
      onClose();
    } catch (error) {
      toast.error('Failed to start conversation');
      console.error('Failed to start conversation:', error);
    } finally {
      setStarting(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-base-200 rounded-xl sm:rounded-2xl w-full max-w-[95vw] sm:max-w-md max-h-[85vh] sm:max-h-[70vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-3 sm:p-4 border-b border-base-300">
          <h2 className="text-base sm:text-lg font-bold">New Conversation</h2>
          <button className="btn btn-ghost btn-sm btn-circle" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-2 sm:p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-content/40" />
            <input
              type="text"
              placeholder="Search by name or email..."
              className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-2 sm:px-4 pb-2 sm:pb-4">
          {loading ? (
            <div className="flex justify-center py-6 sm:py-8">
              <span className="loading loading-spinner loading-sm sm:loading-md text-primary"></span>
            </div>
          ) : searchQuery.length < 2 ? (
            <div className="text-center py-6 sm:py-8 text-base-content/60">
              <Search className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
              <p className="text-sm sm:text-base">Type at least 2 characters to search</p>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-6 sm:py-8 text-base-content/60">
              <MessageCircle className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
              <p className="text-sm sm:text-base">No users found</p>
            </div>
          ) : (
            <div className="space-y-1.5 sm:space-y-2">
              {users.map((user) => (
                <div
                  key={user.userId}
                  className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 bg-base-100 rounded-lg hover:bg-base-300 active:bg-base-300 cursor-pointer transition-colors"
                  onClick={() => handleStartConversation(user.userId)}
                >
                  <div className="avatar placeholder">
                    <div className="bg-primary text-primary-content rounded-full w-9 h-9 sm:w-10 sm:h-10">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt={user.name} />
                      ) : (
                        <span className="text-sm sm:text-base">{getInitials(user.name)}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate text-sm sm:text-base">{user.name}</p>
                    <p className="text-xs sm:text-sm text-base-content/60 truncate">{user.email}</p>
                  </div>
                  {starting === user.userId ? (
                    <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin text-primary" />
                  ) : (
                    <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NewConversationModal;
