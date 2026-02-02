import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuthStore, useChatStore } from '../../stores';
import { useThemeStore } from '../../stores/themeStore';
import { usePresenceStore } from '../../stores/presenceStore';
import { useBlockStore } from '../../stores/blockStore';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';
import NewConversationModal from './NewConversationModal';
import FriendsPanel from './FriendsPanel';
import VideoCall from './VideoCall';
import { Toaster } from 'react-hot-toast';
import { wsClient, NewMessageData, PresenceData, MessageSeenData } from '../../websocket/WebSocketClient';
import { Video, Phone, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { playNotificationSound, requestNotificationPermission, showBrowserNotification } from '../../utils/notifications';
import { getInitials } from '../../hooks';

const ChatLayout: React.FC = () => {
  const navigate = useNavigate();
  const { conversationId } = useParams<{ conversationId?: string }>();

  const { loadConversations, activeConversationId, startNewConversation, setActiveConversation, addOptimisticMessage, updateMessageStatus, updateConversationLastMessage } = useChatStore();
  const { user, token } = useAuthStore();
  const { theme } = useThemeStore();
  const { setUserOnline, setUserOffline } = usePresenceStore();
  const { addBlockedByUser, removeBlockedByUser, isBlocked } = useBlockStore();
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [showFriendsPanel, setShowFriendsPanel] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  // Global video call state
  const [incomingCall, setIncomingCall] = useState<{
    conversationId: string;
    callerId: string;
    callerName: string;
    offer?: RTCSessionDescriptionInit;
  } | null>(null);
  const [activeCall, setActiveCall] = useState<{
    conversationId: string;
    otherUser: { userId: string; name: string; avatarUrl?: string } | null;
    isIncoming: boolean;
    callerId?: string;
    offer?: RTCSessionDescriptionInit;
  } | null>(null);

  // Initialize WebSocket connection
  useEffect(() => {
    if (!token) return;

    const connectWs = async () => {
      try {
        await wsClient.connect(token);
        // Announce we're online
        wsClient.updatePresence('online');
        console.log('[ChatLayout] WebSocket connected');
      } catch (error) {
        console.error('[ChatLayout] WebSocket connection failed:', error);
      }
    };

    connectWs();

    // Request notification permission on mount
    requestNotificationPermission();

    // Listen for new messages
    const unsubMessage = wsClient.on('NEW_MESSAGE', (message) => {
      const data = message.data as NewMessageData;
      console.log('[ChatLayout] Received message via WebSocket:', data);
      
      const currentUser = useAuthStore.getState().user;
      const currentConvId = useChatStore.getState().activeConversationId;
      
      // Skip if this is our own message (we already added it optimistically)
      if (data.senderId === currentUser?.userId) {
        // Play send sound
        playNotificationSound('send');
        loadConversations();
        return;
      }
      
      // Play receive notification sound
      playNotificationSound('receive');
      
      // Update conversation's last message in sidebar
      updateConversationLastMessage(data.conversationId, {
        messageId: data.messageId,
        conversationId: data.conversationId,
        senderId: data.senderId,
        content: data.content,
        type: data.type,
        status: 'sent',
        createdAt: data.createdAt,
      });
      
      // Show notification for messages in other conversations
      if (data.conversationId !== currentConvId) {
        toast(`New message received`, { icon: '💬', duration: 3000 });
        // Show browser notification if tab is not focused
        showBrowserNotification('New Message', data.content.substring(0, 50));
      }
      
      // Add message to current conversation if it matches
      if (data.conversationId === currentConvId) {
        const messages = useChatStore.getState().messages;
        const exists = messages.some(m => m.messageId === data.messageId);
        if (!exists) {
          addOptimisticMessage({
            messageId: data.messageId,
            conversationId: data.conversationId,
            senderId: data.senderId,
            content: data.content,
            type: data.type,
            mediaUrl: data.mediaUrl,
            fileName: data.fileName,
            status: 'sent',
            createdAt: data.createdAt,
          });
        }
      }
      
      loadConversations();
    });

    // Listen for presence updates
    const unsubPresence = wsClient.on('PRESENCE', (message) => {
      const data = message.data as PresenceData;
      console.log('[ChatLayout] Presence update:', data);
      
      if (data.status === 'online') {
        setUserOnline(data.userId);
      } else {
        setUserOffline(data.userId, data.lastSeen);
      }
    });

    // Listen for message seen updates
    const unsubSeen = wsClient.on('MESSAGE_SEEN', (message) => {
      const data = message.data as MessageSeenData;
      console.log('[ChatLayout] Message seen:', data);
      
      // Update message status to 'seen'
      data.messageIds.forEach(messageId => {
        updateMessageStatus(messageId, 'seen');
      });
    });

    // Listen for message delivered updates
    const unsubDelivered = wsClient.on('MESSAGE_DELIVERED', (message) => {
      const data = message.data as { messageId: string };
      console.log('[ChatLayout] Message delivered:', data);
      updateMessageStatus(data.messageId, 'delivered');
    });

    // Listen for message actions (reactions, delete, edit) from other users
    const unsubMessageAction = wsClient.on('MESSAGE_ACTION', (message) => {
      const data = message.data as {
        type: 'addReaction' | 'removeReaction' | 'deleteForEveryone' | 'editMessage';
        conversationId: string;
        messageId: string;
        senderId: string;
        emoji?: string;
        content?: string;
        timestamp: string;
      };
      console.log('[ChatLayout] Message action received:', data);
      
      const currentUser = useAuthStore.getState().user;
      const currentConvId = useChatStore.getState().activeConversationId;
      
      // Skip if this is our own action (we already updated locally)
      if (data.senderId === currentUser?.userId) {
        return;
      }
      
      // Only process if we're in the same conversation
      if (data.conversationId !== currentConvId) {
        return;
      }
      
      const messages = useChatStore.getState().messages;
      
      switch (data.type) {
        case 'addReaction':
          if (data.emoji) {
            // Add reaction from other user
            useChatStore.setState({
              messages: messages.map(m => {
                if (m.messageId !== data.messageId) return m;
                const reactions = m.reactions || [];
                // Check if this user already reacted with this emoji
                const existingReaction = reactions.find(r => r.userId === data.senderId && r.emoji === data.emoji);
                if (existingReaction) return m;
                return {
                  ...m,
                  reactions: [...reactions, { emoji: data.emoji!, userId: data.senderId, createdAt: data.timestamp }]
                };
              }),
            });
          }
          break;
          
        case 'removeReaction':
          if (data.emoji) {
            // Remove reaction from other user
            useChatStore.setState({
              messages: messages.map(m => {
                if (m.messageId !== data.messageId) return m;
                return {
                  ...m,
                  reactions: (m.reactions || []).filter(r => !(r.userId === data.senderId && r.emoji === data.emoji))
                };
              }),
            });
          }
          break;
          
        case 'deleteForEveryone':
          // Mark message as deleted
          useChatStore.setState({
            messages: messages.map(m =>
              m.messageId === data.messageId
                ? { ...m, isDeleted: true, content: 'This message was deleted' }
                : m
            ),
          });
          break;
          
        case 'editMessage':
          if (data.content) {
            // Update message content
            useChatStore.setState({
              messages: messages.map(m =>
                m.messageId === data.messageId
                  ? { ...m, content: data.content!, isEdited: true, updatedAt: data.timestamp }
                  : m
              ),
            });
          }
          break;
      }
    });

    // Listen for incoming video calls globally
    const unsubVideoCall = wsClient.on('VIDEO_CALL', (message) => {
      const data = message.data as { type: string; conversationId: string; senderId: string; offer?: RTCSessionDescriptionInit };
      console.log('[ChatLayout] Video call signal received:', data.type, 'from:', data.senderId);
      
      if (data.type === 'offer') {
        // Check if caller is blocked - auto-decline if so
        const blockedUsers = useBlockStore.getState().blockedUsers;
        if (blockedUsers.includes(data.senderId)) {
          console.log('[ChatLayout] Auto-declining call from blocked user:', data.senderId);
          wsClient.sendVideoCallSignal('decline', data.conversationId, data.senderId);
          return;
        }
        
        // Find the caller's name from conversations
        const conversations = useChatStore.getState().conversations;
        const conv = conversations.find(c => c.conversationId === data.conversationId);
        const callerName = conv?.otherUserName || 'Someone';
        
        console.log('[ChatLayout] Incoming call from:', callerName);
        console.log('[ChatLayout] Offer received:', {
          hasOffer: !!data.offer,
          offerType: data.offer?.type,
          sdpLength: data.offer?.sdp?.length,
        });
        
        // Show incoming call notification with the offer
        setIncomingCall({
          conversationId: data.conversationId,
          callerId: data.senderId,
          callerName,
          offer: data.offer, // Store the offer!
        });
        
        // Play ringtone
        playNotificationSound('receive');
        
        // Show browser notification
        showBrowserNotification('Incoming Video Call', `${callerName} is calling you`);
      } else if (data.type === 'end' || data.type === 'decline') {
        // Call ended or declined
        console.log('[ChatLayout] Call ended/declined');
        setIncomingCall(null);
        setActiveCall(null);
      }
    });

    // Listen for block/unblock events
    const unsubBlock = wsClient.on('USER_BLOCKED', (message) => {
      const data = message.data as { blockedBy: string; blockedUser: string };
      console.log('[ChatLayout] User blocked event:', data);
      
      const currentUser = useAuthStore.getState().user;
      if (data.blockedUser === currentUser?.userId) {
        // Current user was blocked by someone
        addBlockedByUser(data.blockedBy);
        toast.error('A user has blocked you');
        
        // If there's an active call with the blocker, end it
        if (incomingCall?.callerId === data.blockedBy) {
          setIncomingCall(null);
        }
      }
    });

    const unsubUnblock = wsClient.on('USER_UNBLOCKED', (message) => {
      const data = message.data as { unblockedBy: string; unblockedUser: string };
      console.log('[ChatLayout] User unblocked event:', data);
      
      const currentUser = useAuthStore.getState().user;
      if (data.unblockedUser === currentUser?.userId) {
        // Current user was unblocked by someone
        removeBlockedByUser(data.unblockedBy);
      }
    });

    // Set offline when leaving
    const handleBeforeUnload = () => {
      wsClient.updatePresence('offline');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubMessage();
      unsubPresence();
      unsubSeen();
      unsubDelivered();
      unsubMessageAction();
      unsubVideoCall();
      unsubBlock();
      unsubUnblock();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [token, addOptimisticMessage, loadConversations, setUserOnline, setUserOffline, updateMessageStatus, addBlockedByUser, removeBlockedByUser, incomingCall]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Sync URL param with store so /chat shows welcome and /chat/:id opens that chat
  useEffect(() => {
    if (conversationId) {
      if (activeConversationId !== conversationId) {
        setActiveConversation(conversationId);
      }
      return;
    }

    if (activeConversationId) {
      setActiveConversation(null);
    }
    setSidebarOpen(true);
  }, [conversationId, activeConversationId, setActiveConversation]);

  useEffect(() => {
    if (activeConversationId && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, [activeConversationId]);

  const handleStartChatWithFriend = async (friendId: string) => {
    try {
      const conversationId = await startNewConversation(friendId);
      setShowFriendsPanel(false);
      navigate(`/chat/${conversationId}`);
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
    } catch (error) {
      console.error('Failed to start chat:', error);
    }
  };

  // Handle answering incoming call
  const handleAnswerCall = () => {
    if (!incomingCall) return;
    
    // Check if caller is blocked
    if (isBlocked(incomingCall.callerId)) {
      toast.error('You cannot answer calls from blocked users');
      wsClient.sendVideoCallSignal('decline', incomingCall.conversationId, incomingCall.callerId);
      setIncomingCall(null);
      return;
    }
    
    console.log('[ChatLayout] Answering call');
    console.log('[ChatLayout] Offer being passed:', {
      hasOffer: !!incomingCall.offer,
      offerType: incomingCall.offer?.type,
      sdpLength: incomingCall.offer?.sdp?.length,
    });
    
    const conversations = useChatStore.getState().conversations;
    const conv = conversations.find(c => c.conversationId === incomingCall.conversationId);
    
    setActiveCall({
      conversationId: incomingCall.conversationId,
      otherUser: conv ? {
        userId: conv.otherUserId,
        name: conv.otherUserName,
        avatarUrl: conv.otherUserAvatar,
      } : null,
      isIncoming: true,
      callerId: incomingCall.callerId,
      offer: incomingCall.offer, // Pass the offer to VideoCall!
    });
    setIncomingCall(null);
  };

  // Handle declining incoming call
  const handleDeclineCall = () => {
    if (incomingCall) {
      wsClient.sendVideoCallSignal('decline', incomingCall.conversationId, incomingCall.callerId);
    }
    setIncomingCall(null);
  };

  // Handle starting a video call (called from ChatWindow)
  const handleStartVideoCall = (conversationId: string, otherUser: { userId: string; name: string; avatarUrl?: string } | null) => {
    setActiveCall({
      conversationId,
      otherUser,
      isIncoming: false,
    });
  };

  const handleBackToList = () => {
    setActiveConversation(null);
    setSidebarOpen(true);
    navigate('/chat');
  };

  if (!user) return null;

  return (
    <div className="h-screen w-screen overflow-hidden bg-base-100" data-theme={theme}>
      {/* Main Container with max width for large screens */}
      <div className="h-full w-full max-w-[1920px] mx-auto flex shadow-2xl overflow-hidden">
        {/* Sidebar - fixed width, never shrinks */}
        <Sidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          onNewConversation={() => setShowNewConversation(true)}
          onOpenFriends={() => setShowFriendsPanel(true)}
        />

        {/* Main Chat Area - takes remaining space with min-width 0 to allow shrinking */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {activeConversationId && (
            <div className="hidden lg:block px-3 pt-3">
              <button
                className="btn btn-sm gap-2 rounded-full shadow-sm border border-base-300 bg-base-200/70 hover:bg-base-200 hover:border-base-300 text-base-content"
                onClick={handleBackToList}
              >
                <ArrowLeft className="h-4 w-4" />
                Back to chats
              </button>
            </div>
          )}
          <ChatWindow onBack={handleBackToList} onStartVideoCall={handleStartVideoCall} />
        </main>

        {/* Mobile Sidebar Overlay */}
        {sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-30 transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </div>

      {/* Modals */}
      {showNewConversation && (
        <NewConversationModal onClose={() => setShowNewConversation(false)} />
      )}

      {showFriendsPanel && (
        <FriendsPanel
          onClose={() => setShowFriendsPanel(false)}
          onStartChat={handleStartChatWithFriend}
        />
      )}

      {/* Active Video Call */}
      {activeCall && (
        <VideoCall
          conversationId={activeCall.conversationId}
          otherUser={activeCall.otherUser}
          onClose={() => setActiveCall(null)}
          isIncoming={activeCall.isIncoming}
          callerId={activeCall.callerId}
          initialOffer={activeCall.offer}
        />
      )}

      {/* Incoming Call Modal - Responsive */}
      {incomingCall && !activeCall && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-base-200 rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 md:p-8 max-w-[90vw] sm:max-w-sm w-full text-center animate-in zoom-in-95">
            <div className="relative mb-3 sm:mb-4">
              <div className="avatar placeholder mx-auto">
                <div className="bg-primary text-primary-content rounded-full w-18 h-18 sm:w-20 sm:h-20 md:w-24 md:h-24 ring-4 ring-primary/30">
                  <span className="text-2xl sm:text-2xl md:text-3xl">{getInitials(incomingCall.callerName)}</span>
                </div>
              </div>
              {/* Pulsing ring animation */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-22 h-22 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full border-4 border-primary/50 animate-ping"></div>
              </div>
            </div>
            <h3 className="text-lg sm:text-xl font-bold mb-1 sm:mb-2 truncate px-2">{incomingCall.callerName}</h3>
            <p className="text-base-content/60 mb-4 sm:mb-5 md:mb-6 flex items-center justify-center gap-1.5 sm:gap-2 text-sm sm:text-base">
              <Video className="h-4 w-4 sm:h-5 sm:w-5" />
              Incoming video call...
            </p>
            <div className="flex justify-center gap-4 sm:gap-5 md:gap-6">
              <button
                onClick={handleDeclineCall}
                className="btn btn-circle btn-md sm:btn-lg bg-error hover:bg-error/80 border-none text-white shadow-lg"
                title="Decline"
              >
                <Phone className="h-5 w-5 sm:h-6 sm:w-6 rotate-[135deg]" />
              </button>
              <button
                onClick={handleAnswerCall}
                className="btn btn-circle btn-md sm:btn-lg bg-success hover:bg-success/80 border-none text-white shadow-lg animate-pulse"
                title="Answer"
              >
                <Video className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      <Toaster 
        position="top-center"
        toastOptions={{
          className: 'bg-base-200 text-base-content shadow-xl border border-base-300',
          duration: 3000,
        }}
      />
    </div>
  );
};

export default ChatLayout;
