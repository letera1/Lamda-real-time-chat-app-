import React, { useEffect, useState } from 'react';
import { X, UserPlus, Check, Clock, MessageCircle, Users, Search, Loader2 } from 'lucide-react';
import { friendsApi, Friendship, FriendRequest as ApiFriendRequest } from '../../api/friends';
import { getInitials } from '../../hooks';
import toast from 'react-hot-toast';
import { User } from '../../types';

interface FriendsPanelProps {
  onClose: () => void;
  onStartChat: (friendId: string) => void;
}

const FriendsPanel: React.FC<FriendsPanelProps> = ({ onClose, onStartChat }) => {
  const [activeTab, setActiveTab] = useState<'friends' | 'requests' | 'discover'>('friends');
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [requests, setRequests] = useState<ApiFriendRequest[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set());

  // Load data when tab changes or panel opens
  useEffect(() => {
    loadData();
  }, [activeTab]);

  // Also load all data on mount to have fresh counts
  useEffect(() => {
    const loadAllData = async () => {
      try {
        const [friendsData, requestsData] = await Promise.all([
          friendsApi.listFriends(),
          friendsApi.listRequests(),
        ]);
        setFriends(friendsData.friends || []);
        setRequests(requestsData.requests || []);
      } catch (error) {
        console.error('Failed to load initial data:', error);
      }
    };
    loadAllData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'friends') {
        const data = await friendsApi.listFriends();
        setFriends(data.friends || []);
      } else if (activeTab === 'requests') {
        const data = await friendsApi.listRequests();
        setRequests(data.requests || []);
      } else {
        // Load both users and friends to properly filter discover list
        const [usersData, friendsData] = await Promise.all([
          friendsApi.listAllUsers(),
          friendsApi.listFriends(),
        ]);
        setAllUsers(usersData.users || []);
        setFriends(friendsData.friends || []);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async (userId: string) => {
    setActionLoading(userId);
    try {
      await friendsApi.sendRequest(userId);
      toast.success('Friend request sent!');
      // Add to sent requests to update button state
      setSentRequests((prev) => new Set(prev).add(userId));
    } catch (error) {
      toast.error('Failed to send request');
    } finally {
      setActionLoading(null);
    }
  };

  // Check if user is already a friend
  const isFriend = (userId: string) => {
    return friends.some((f) => f.friendId === userId);
  };

  // Check if request was sent to this user
  const isRequestSent = (userId: string) => {
    return sentRequests.has(userId);
  };

  const handleAcceptRequest = async (request: ApiFriendRequest) => {
    setActionLoading(request.requestId);
    try {
      await friendsApi.acceptRequest(request.requestId);
      toast.success('Friend request accepted! Starting conversation...');
      // Reload requests to remove the accepted one
      const data = await friendsApi.listRequests();
      setRequests(data.requests || []);
      // Also reload friends list
      const friendsData = await friendsApi.listFriends();
      setFriends(friendsData.friends || []);
      // Start conversation with the new friend immediately
      onStartChat(request.fromUserId);
    } catch (error) {
      toast.error('Failed to accept request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      await friendsApi.rejectRequest(requestId);
      toast.success('Friend request rejected');
      loadData();
    } catch (error) {
      toast.error('Failed to reject request');
    } finally {
      setActionLoading(null);
    }
  };

  // Filter users: exclude friends and apply search query
  const filteredUsers = allUsers.filter((u) => {
    // Exclude users who are already friends
    if (isFriend(u.userId)) return false;
    // Apply search filter
    if (!searchQuery) return true;
    return (
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-base-200 rounded-xl sm:rounded-2xl w-full max-w-[95vw] sm:max-w-lg max-h-[90vh] sm:max-h-[80vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-3 sm:p-4 border-b border-base-300">
          <h2 className="text-lg sm:text-xl font-bold">Friends</h2>
          <button className="btn btn-ghost btn-sm btn-circle" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs - Responsive */}
        <div className="tabs tabs-boxed bg-base-300 m-2 sm:m-4 mb-0 p-1">
          <button
            className={`tab flex-1 text-xs sm:text-sm gap-1 sm:gap-2 ${activeTab === 'friends' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('friends')}
          >
            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline">Friends</span>
          </button>
          <button
            className={`tab flex-1 text-xs sm:text-sm gap-1 sm:gap-2 ${activeTab === 'requests' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline">Requests</span>
            {requests.length > 0 && (
              <span className="badge badge-primary badge-xs sm:badge-sm">{requests.length}</span>
            )}
          </button>
          <button
            className={`tab flex-1 text-xs sm:text-sm gap-1 sm:gap-2 ${activeTab === 'discover' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('discover')}
          >
            <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline">Discover</span>
          </button>
        </div>

        {/* Search (for discover tab) */}
        {activeTab === 'discover' && (
          <div className="p-2 sm:p-4 pb-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-content/40" />
              <input
                type="text"
                placeholder="Search users..."
                className="input input-sm sm:input-md input-bordered w-full pl-9 sm:pl-10 text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-4">
          {loading ? (
            <div className="flex justify-center py-6 sm:py-8">
              <span className="loading loading-spinner loading-md sm:loading-lg text-primary"></span>
            </div>
          ) : (
            <>
              {/* Friends Tab */}
              {activeTab === 'friends' && (
                <div className="space-y-1.5 sm:space-y-2">
                  {friends.length === 0 ? (
                    <div className="text-center py-6 sm:py-8 text-base-content/60">
                      <Users className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
                      <p className="text-sm sm:text-base">No friends yet</p>
                      <p className="text-xs sm:text-sm">Discover new people to connect with!</p>
                    </div>
                  ) : (
                    friends.map((friend) => (
                      <div
                        key={`${friend.odId}-${friend.friendId}`}
                        className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 bg-base-100 rounded-lg active:bg-base-300"
                      >
                        <div className="avatar placeholder">
                          <div className="bg-primary text-primary-content rounded-full w-9 h-9 sm:w-10 sm:h-10">
                            {friend.friendAvatar ? (
                              <img src={friend.friendAvatar} alt={friend.friendName} />
                            ) : (
                              <span className="text-sm sm:text-base">{getInitials(friend.friendName)}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate text-sm sm:text-base">{friend.friendName}</p>
                          <p className="text-xs sm:text-sm text-base-content/60 truncate">{friend.friendEmail}</p>
                        </div>
                        <button
                          className="btn btn-primary btn-xs sm:btn-sm"
                          onClick={() => onStartChat(friend.friendId)}
                        >
                          <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Requests Tab */}
              {activeTab === 'requests' && (
                <div className="space-y-1.5 sm:space-y-2">
                  {requests.length === 0 ? (
                    <div className="text-center py-6 sm:py-8 text-base-content/60">
                      <Clock className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
                      <p className="text-sm sm:text-base">No pending requests</p>
                    </div>
                  ) : (
                    requests.map((req) => (
                      <div key={req.requestId} className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 bg-base-100 rounded-lg">
                        <div className="avatar placeholder">
                          <div className="bg-secondary text-secondary-content rounded-full w-9 h-9 sm:w-10 sm:h-10">
                            {req.fromUserAvatar ? (
                              <img src={req.fromUserAvatar} alt={req.fromUserName} />
                            ) : (
                              <span className="text-sm sm:text-base">{getInitials(req.fromUserName)}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate text-sm sm:text-base">{req.fromUserName}</p>
                          <p className="text-xs sm:text-sm text-base-content/60 truncate">Wants to be friends</p>
                        </div>
                        <div className="flex gap-1.5 sm:gap-2">
                          <button
                            className="btn btn-success btn-xs sm:btn-sm btn-circle"
                            onClick={() => handleAcceptRequest(req)}
                            disabled={actionLoading === req.requestId}
                          >
                            {actionLoading === req.requestId ? (
                              <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            )}
                          </button>
                          <button
                            className="btn btn-error btn-xs sm:btn-sm btn-circle"
                            onClick={() => handleRejectRequest(req.requestId)}
                            disabled={actionLoading === req.requestId}
                          >
                            <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Discover Tab */}
              {activeTab === 'discover' && (
                <div className="space-y-1.5 sm:space-y-2">
                  {filteredUsers.length === 0 ? (
                    <div className="text-center py-6 sm:py-8 text-base-content/60">
                      <Search className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
                      <p className="text-sm sm:text-base">No users found</p>
                    </div>
                  ) : (
                    filteredUsers.map((user) => {
                      const requestPending = isRequestSent(user.userId);

                      return (
                        <div key={user.userId} className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 bg-base-100 rounded-lg">
                          <div className="avatar placeholder">
                            <div className="bg-accent text-accent-content rounded-full w-9 h-9 sm:w-10 sm:h-10">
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
                          {requestPending ? (
                            <button className="btn btn-disabled btn-xs sm:btn-sm gap-1" disabled>
                              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                              <span className="hidden xs:inline">Pending</span>
                            </button>
                          ) : (
                            <button
                              className="btn btn-outline btn-xs sm:btn-sm gap-1"
                              onClick={() => handleSendRequest(user.userId)}
                              disabled={actionLoading === user.userId}
                            >
                              {actionLoading === user.userId ? (
                                <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                              ) : (
                                <>
                                  <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                  <span className="hidden xs:inline">Add</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default FriendsPanel;
