import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useChatStore, useAuthStore } from '../../stores';
import { usePresenceStore } from '../../stores/presenceStore';
import { useBlockStore } from '../../stores/blockStore';
import { usePolling, formatMessageTime, getInitials } from '../../hooks';
import { conversationsApi } from '../../api/conversations';
import { messagesApi } from '../../api/messages';
import MessageInput from './MessageInput';
import { User, Message } from '../../types';
import {
  ArrowLeft,
  Phone,
  Video,
  MoreVertical,
  MessageCircle,
  FileText,
  Download,
  Check,
  CheckCheck,
  X,
  Search,
  ChevronDown,
  Reply,
  Copy,
  Trash2,
  Forward,
  Pin,
  SmilePlus,
  Edit3,
  Ban,
  Mic,
  Play,
  Pause,
  BellOff,
  Bell,
  UserX,
  UserCheck,
  Image as ImageIcon,
  Link,
  ShieldOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { wsClient } from '../../websocket/WebSocketClient';

// Quick reactions
const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

// URL regex for detecting links
const URL_REGEX = /(https?:\/\/[^\s]+)/g;

// Check if file is a voice message
const isVoiceMessage = (fileName?: string): boolean => {
  return fileName?.includes('voice-message') || fileName?.endsWith('.webm') || fileName?.endsWith('.ogg') || false;
};

// Voice Message Component
const VoiceMessagePlayer: React.FC<{ 
  mediaUrl: string; 
  isSent: boolean;
  duration?: string;
}> = ({ mediaUrl, isSent, duration }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setAudioDuration(audioRef.current.duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = audioDuration > 0 ? (currentTime / audioDuration) * 100 : 0;

  return (
    <div className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 min-w-[180px] sm:min-w-[220px]">
      <audio
        ref={audioRef}
        src={mediaUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        preload="metadata"
      />
      
      {/* Play/Pause Button */}
      <button
        onClick={togglePlay}
        className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-all active:scale-95 ${
          isSent 
            ? 'bg-primary-content/20 hover:bg-primary-content/30 text-primary-content' 
            : 'bg-primary/20 hover:bg-primary/30 text-primary'
        }`}
      >
        {isPlaying ? (
          <Pause className="h-5 w-5 sm:h-6 sm:w-6 fill-current" />
        ) : (
          <Play className="h-5 w-5 sm:h-6 sm:w-6 fill-current ml-0.5" />
        )}
      </button>

      {/* Waveform / Progress */}
      <div className="flex-1 flex flex-col gap-1">
        {/* Waveform visualization (simplified bars) */}
        <div className="flex items-center gap-[2px] h-6 sm:h-8">
          {[...Array(20)].map((_, i) => {
            const barProgress = (i / 20) * 100;
            const isActive = barProgress <= progress;
            const height = Math.sin((i / 20) * Math.PI * 2 + 1) * 0.5 + 0.5;
            return (
              <div
                key={i}
                className={`w-[3px] sm:w-1 rounded-full transition-all ${
                  isActive
                    ? isSent ? 'bg-primary-content' : 'bg-primary'
                    : isSent ? 'bg-primary-content/30' : 'bg-primary/30'
                }`}
                style={{ height: `${Math.max(20, height * 100)}%` }}
              />
            );
          })}
        </div>
        
        {/* Hidden range input for seeking */}
        <input
          type="range"
          min="0"
          max={audioDuration || 100}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1 opacity-0 absolute cursor-pointer"
          onClick={(e) => e.stopPropagation()}
        />
        
        {/* Duration */}
        <div className={`text-[10px] sm:text-xs ${isSent ? 'text-primary-content/60' : 'text-base-content/50'}`}>
          {formatTime(currentTime)} / {audioDuration > 0 ? formatTime(audioDuration) : (duration || '0:00')}
        </div>
      </div>

      {/* Mic icon */}
      <Mic className={`h-4 w-4 flex-shrink-0 ${isSent ? 'text-primary-content/40' : 'text-base-content/30'}`} />
    </div>
  );
};

// Render text with clickable links
const renderTextWithLinks = (text: string, isSent: boolean) => {
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (URL_REGEX.test(part)) {
      URL_REGEX.lastIndex = 0; // Reset regex state
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline hover:opacity-80 ${isSent ? 'text-primary-content' : 'text-primary'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

// Format last seen time
const formatLastSeen = (lastSeen?: string): string => {
  if (!lastSeen) return 'Last seen recently';
  
  const date = new Date(lastSeen);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return 'Last seen just now';
  if (diffMins < 60) return `Last seen ${diffMins}m ago`;
  if (diffHours < 24) return `Last seen ${diffHours}h ago`;
  if (diffDays === 1) return 'Last seen yesterday';
  if (diffDays < 7) return `Last seen ${diffDays} days ago`;
  
  return `Last seen ${date.toLocaleDateString()}`;
};

interface ChatWindowProps {
  onBack: () => void;
  onStartVideoCall?: (conversationId: string, otherUser: { userId: string; name: string; avatarUrl?: string } | null) => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ onBack, onStartVideoCall }) => {
  const { 
    activeConversationId, 
    messages, 
    loadMessages, 
    pollMessages, 
    loadConversations, 
    isLoadingMessages,
    addReaction,
    removeReaction,
    deleteMessage,
    deleteMessageForEveryone,
    editMessage,
    pinMessage,
    unpinMessage,
    pinnedMessages
  } = useChatStore();
  const { user } = useAuthStore();
  const { isUserOnline, getLastSeen } = usePresenceStore();
  const { blockUser, unblockUser, isBlocked, isBlockedBy } = useBlockStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [otherUser, setOtherUser] = useState<User | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [forwardModalOpen, setForwardModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showReactionPicker, setShowReactionPicker] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [editText, setEditText] = useState('');
  const lastTapRef = useRef<{ messageId: string; time: number } | null>(null);
  const [heartAnimation, setHeartAnimation] = useState<string | null>(null);
  const [isChatPinned, setIsChatPinned] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showMuteOptions, setShowMuteOptions] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);

  // Check if current user has blocked the other user (can still send messages)
  const hasBlockedOtherUser = otherUser ? isBlocked(otherUser.userId) : false;
  // Check if current user is blocked BY the other user (cannot send messages)
  const isBlockedByOtherUser = otherUser ? isBlockedBy(otherUser.userId) : false;

  useEffect(() => {
    if (activeConversationId) {
      loadMessages(activeConversationId);
      conversationsApi.get(activeConversationId).then((response) => {
        setOtherUser(response.otherUser);
      });
      messagesApi
        .markAsRead(activeConversationId)
        .then(() => {
          loadConversations();
        })
        .catch(console.error);
      setReplyTo(null);
    } else {
      setOtherUser(null);
    }
  }, [activeConversationId, loadMessages, loadConversations]);

  // Mark messages as read via WebSocket when new messages arrive
  useEffect(() => {
    if (!activeConversationId || !user || messages.length === 0) return;
    
    // Get unread messages from other users
    const unreadMessageIds = messages
      .filter(m => m.senderId !== user.userId && m.status !== 'seen')
      .map(m => m.messageId);
    
    if (unreadMessageIds.length > 0 && wsClient.isConnected) {
      wsClient.markRead(activeConversationId, unreadMessageIds);
    }
  }, [activeConversationId, messages, user]);

  // Only poll if WebSocket is not connected
  usePolling(pollMessages, 3000, !!activeConversationId && !wsClient.isConnected);

  // Listen for typing indicator from WebSocket
  useEffect(() => {
    if (!activeConversationId) return;

    const unsubscribe = wsClient.on('TYPING', (message) => {
      const data = message.data as { conversationId: string; userId: string };
      if (data.conversationId === activeConversationId && data.userId !== user?.userId) {
        setIsTyping(true);
        const timer = setTimeout(() => setIsTyping(false), 3000);
        return () => clearTimeout(timer);
      }
    });

    return () => {
      unsubscribe();
      setIsTyping(false);
    };
  }, [activeConversationId, user?.userId]);

  // Handle starting a video call
  const handleStartVideoCall = () => {
    if (!otherUser || !activeConversationId || !onStartVideoCall) return;
    
    // Check if current user is blocked by the other user
    if (isBlockedByOtherUser) {
      toast.error('You cannot call this user. They have blocked you.');
      return;
    }
    
    onStartVideoCall(activeConversationId, otherUser);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleScroll = useCallback(() => {
    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      setShowScrollButton(!isNearBottom);
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleContextMenu = (e: React.MouseEvent, message: Message) => {
    e.preventDefault();
    setSelectedMessage(message);
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  const closeContextMenu = () => {
    setContextMenuPos(null);
    setSelectedMessage(null);
  };

  const handleCopy = () => {
    if (selectedMessage) {
      navigator.clipboard.writeText(selectedMessage.content);
      toast.success('Message copied!');
    }
    closeContextMenu();
  };

  const handleReply = (msg?: Message) => {
    const messageToReply = msg || selectedMessage;
    if (messageToReply) {
      setReplyTo(messageToReply);
    }
    closeContextMenu();
  };

  const handleDelete = () => {
    if (selectedMessage) {
      deleteMessage(selectedMessage.messageId);
      toast.success('Message deleted');
    }
    closeContextMenu();
  };

  const handleDeleteForEveryone = () => {
    if (selectedMessage) {
      deleteMessageForEveryone(selectedMessage.messageId);
      toast.success('Message deleted for everyone');
    }
    closeContextMenu();
  };

  const handleEdit = () => {
    if (selectedMessage && selectedMessage.senderId === user?.userId && selectedMessage.type === 'text') {
      setEditingMessage(selectedMessage);
      setEditText(selectedMessage.content);
    }
    closeContextMenu();
  };

  const handleSaveEdit = () => {
    if (editingMessage && editText.trim()) {
      editMessage(editingMessage.messageId, editText.trim());
      toast.success('Message edited');
      setEditingMessage(null);
      setEditText('');
    }
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setEditText('');
  };

  const handlePin = () => {
    if (selectedMessage) {
      const isPinned = pinnedMessages.includes(selectedMessage.messageId);
      if (isPinned) {
        unpinMessage(selectedMessage.messageId);
        toast.success('Message unpinned');
      } else {
        pinMessage(selectedMessage.messageId);
        toast.success('Message pinned');
      }
    }
    closeContextMenu();
  };

  const handleForward = () => {
    if (selectedMessage) {
      setForwardModalOpen(true);
    }
    closeContextMenu();
  };

  const handleReaction = (messageId: string, emoji: string) => {
    const message = messages.find(m => m.messageId === messageId);
    const hasReacted = message?.reactions?.some(r => r.userId === user?.userId && r.emoji === emoji);
    
    if (hasReacted) {
      removeReaction(messageId, emoji);
    } else {
      addReaction(messageId, emoji);
    }
    setShowReactionPicker(null);
  };

  // Double-tap to like on mobile
  const handleDoubleTap = (messageId: string) => {
    const now = Date.now();
    if (lastTapRef.current && lastTapRef.current.messageId === messageId && now - lastTapRef.current.time < 300) {
      // Double tap detected - add heart reaction
      handleReaction(messageId, '❤️');
      // Show heart animation
      setHeartAnimation(messageId);
      setTimeout(() => setHeartAnimation(null), 800);
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { messageId, time: now };
    }
  };

  // Pin/Unpin chat
  const handlePinChat = () => {
    setIsChatPinned(!isChatPinned);
    toast.success(isChatPinned ? 'Chat unpinned' : 'Chat pinned');
  };

  // Clear chat history
  const handleClearChat = () => {
    // Clear all messages from the current conversation (local only)
    messages.forEach(m => deleteMessage(m.messageId));
    setShowClearConfirm(false);
    toast.success('Chat cleared');
  };

  // Mute/Unmute notifications
  const handleMute = (duration?: string) => {
    setIsMuted(true);
    setShowMuteOptions(false);
    toast.success(duration ? `Notifications muted for ${duration}` : 'Notifications muted');
  };

  const handleUnmute = () => {
    setIsMuted(false);
    toast.success('Notifications unmuted');
  };

  // Block user
  const handleBlockUser = () => {
    if (otherUser) {
      blockUser(otherUser.userId);
      // Notify the other user via WebSocket
      if (wsClient.isConnected && activeConversationId) {
        wsClient.send({
          action: 'blockUser',
          targetUserId: otherUser.userId,
          conversationId: activeConversationId,
        });
      }
      toast.success(`${otherUser.name} has been blocked`);
    }
    setShowBlockConfirm(false);
  };

  // Unblock user
  const handleUnblockUser = () => {
    if (otherUser) {
      unblockUser(otherUser.userId);
      // Notify the other user via WebSocket
      if (wsClient.isConnected && activeConversationId) {
        wsClient.send({
          action: 'unblockUser',
          targetUserId: otherUser.userId,
          conversationId: activeConversationId,
        });
      }
      toast.success(`${otherUser.name} has been unblocked`);
    }
  };

  // Get media count
  const mediaMessages = messages.filter(m => m.type === 'image' || m.type === 'file');
  const linkMessages = messages.filter(m => m.type === 'text' && URL_REGEX.test(m.content));

  const filteredMessages = searchQuery
    ? messages.filter((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
    : messages;

  useEffect(() => {
    const handleClick = () => {
      closeContextMenu();
      setShowReactionPicker(null);
    };
    if (contextMenuPos || showReactionPicker) {
      document.addEventListener('click', handleClick);
      return () => document.removeEventListener('click', handleClick);
    }
  }, [contextMenuPos, showReactionPicker]);

  if (!activeConversationId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-br from-base-200 to-base-300 p-4 sm:p-8">
        <div className="text-center max-w-md">
          <div className="relative mb-6 sm:mb-8">
            <div className="w-28 h-28 sm:w-40 sm:h-40 mx-auto bg-gradient-to-br from-primary/20 to-secondary/20 rounded-full flex items-center justify-center animate-pulse">
              <MessageCircle className="h-14 w-14 sm:h-20 sm:w-20 text-primary" />
            </div>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold mb-3 sm:mb-4 bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
            Welcome to ChatApp
          </h2>
          <p className="text-base-content/60 mb-6 sm:mb-8 text-sm sm:text-lg">Select a conversation to start messaging</p>
          <button className="btn btn-primary btn-md sm:btn-lg gap-2 shadow-lg" onClick={onBack}>
            <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
            Start Chatting
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-base-100 min-w-0 h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-2 sm:py-3 bg-primary text-primary-content shadow-md flex-shrink-0">
        <button className="btn btn-ghost btn-sm btn-circle lg:hidden flex-shrink-0" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className={`avatar placeholder flex-shrink-0 ${otherUser && isUserOnline(otherUser.userId) ? 'online' : ''}`}>
          <div className="bg-primary-content/20 text-primary-content rounded-full w-9 h-9 sm:w-11 sm:h-11 ring-2 ring-primary-content/30">
            {otherUser?.avatarUrl ? (
              <img src={otherUser.avatarUrl} alt={otherUser.name} className="rounded-full" />
            ) : (
              <span className="text-sm sm:text-lg font-semibold">{otherUser && getInitials(otherUser.name)}</span>
            )}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm sm:text-lg truncate">{otherUser?.name || 'Loading...'}</h3>
          <p className="text-[10px] sm:text-xs text-primary-content/70">
            {isTyping ? (
              <span className="flex items-center gap-1">
                typing<span className="loading loading-dots loading-xs"></span>
              </span>
            ) : otherUser && isUserOnline(otherUser.userId) ? (
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-success rounded-full animate-pulse"></span>
                Online
              </span>
            ) : otherUser ? (
              formatLastSeen(getLastSeen(otherUser.userId))
            ) : (
              'Loading...'
            )}
          </p>
        </div>
        <div className="flex items-center gap-0 sm:gap-1 flex-shrink-0">
          <button
            className={`btn btn-ghost btn-xs sm:btn-sm btn-circle text-primary-content hidden xs:flex ${searchOpen ? 'bg-primary-content/20' : ''}`}
            onClick={() => setSearchOpen(!searchOpen)}
          >
            <Search className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <button className="btn btn-ghost btn-xs sm:btn-sm btn-circle text-primary-content hidden sm:flex">
            <Phone className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <button 
            className="btn btn-ghost btn-xs sm:btn-sm btn-circle text-primary-content"
            onClick={handleStartVideoCall}
            title="Start video call"
          >
            <Video className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <div className="dropdown dropdown-end">
            <button tabIndex={0} className="btn btn-ghost btn-xs sm:btn-sm btn-circle text-primary-content">
              <MoreVertical className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <ul tabIndex={0} className="dropdown-content menu bg-base-200 rounded-xl sm:rounded-box w-48 sm:w-56 p-1.5 sm:p-2 shadow-lg z-50 text-base-content text-xs sm:text-sm">
              <li>
                <a className="py-2 sm:py-2.5 rounded-lg" onClick={handlePinChat}>
                  <Pin className={`h-4 w-4 ${isChatPinned ? 'fill-primary text-primary' : ''}`} /> 
                  {isChatPinned ? 'Unpin Chat' : 'Pin Chat'}
                </a>
              </li>
              <li>
                <a className="py-2 sm:py-2.5 rounded-lg" onClick={() => setSearchOpen(true)}>
                  <Search className="h-4 w-4" /> Search in Chat
                </a>
              </li>
              <li>
                <a className="py-2 sm:py-2.5 rounded-lg" onClick={() => isMuted ? handleUnmute() : setShowMuteOptions(true)}>
                  {isMuted ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                  {isMuted ? 'Unmute' : 'Mute Notifications'}
                </a>
              </li>
              <li>
                <a className="py-2 sm:py-2.5 rounded-lg">
                  <ImageIcon className="h-4 w-4" /> Media ({mediaMessages.length})
                </a>
              </li>
              <li>
                <a className="py-2 sm:py-2.5 rounded-lg">
                  <Link className="h-4 w-4" /> Links ({linkMessages.length})
                </a>
              </li>
              <div className="divider my-1 h-px"></div>
              <li>
                {hasBlockedOtherUser ? (
                  <a className="py-2 sm:py-2.5 rounded-lg text-success" onClick={handleUnblockUser}>
                    <UserCheck className="h-4 w-4" /> Unblock User
                  </a>
                ) : (
                  <a className="py-2 sm:py-2.5 rounded-lg text-warning" onClick={() => setShowBlockConfirm(true)}>
                    <UserX className="h-4 w-4" /> Block User
                  </a>
                )}
              </li>
              <li>
                <a className="text-error py-2 sm:py-2.5 rounded-lg" onClick={() => setShowClearConfirm(true)}>
                  <Trash2 className="h-4 w-4" /> Clear Chat
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Banner when YOU blocked the other user */}
      {hasBlockedOtherUser && (
        <div className="px-4 py-2 bg-warning/10 border-b border-warning/20 flex items-center justify-between">
          <div className="flex items-center gap-2 text-warning">
            <ShieldOff className="h-4 w-4" />
            <span className="text-sm">You have blocked this user</span>
          </div>
          <button 
            className="btn btn-xs btn-ghost text-warning hover:bg-warning/20"
            onClick={handleUnblockUser}
          >
            Unblock
          </button>
        </div>
      )}

      {/* Banner when YOU are blocked by the other user */}
      {isBlockedByOtherUser && (
        <div className="px-4 py-2 bg-error/10 border-b border-error/20 flex items-center justify-center">
          <div className="flex items-center gap-2 text-error">
            <Ban className="h-4 w-4" />
            <span className="text-sm">You have been blocked by this user</span>
          </div>
        </div>
      )}

      {/* Search Bar */}
      {searchOpen && (
        <div className="px-2 sm:px-4 py-1.5 sm:py-2 bg-base-200 border-b border-base-300 flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <Search className="h-4 w-4 text-base-content/50 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search..."
            className="input input-xs sm:input-sm input-ghost flex-1 focus:outline-none text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          <span className="text-[10px] sm:text-xs text-base-content/50 hidden xs:block">
            {searchQuery && `${filteredMessages.length} found`}
          </span>
          <button className="btn btn-ghost btn-xs btn-circle flex-shrink-0" onClick={() => { setSearchOpen(false); setSearchQuery(''); }}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Messages Area - Responsive */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-2 sm:p-3 md:p-4 relative"
        onScroll={handleScroll}
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      >
        {isLoadingMessages ? (
          <div className="flex justify-center py-8">
            <span className="loading loading-spinner loading-lg text-primary"></span>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-base-content/50 px-4">
            <MessageCircle className="h-12 w-12 sm:h-16 sm:w-16 mb-3 sm:mb-4 opacity-30" />
            <p className="text-base sm:text-lg text-center">{searchQuery ? 'No messages found' : 'No messages yet'}</p>
            <p className="text-xs sm:text-sm text-center">{searchQuery ? 'Try a different search' : 'Send a message to start the conversation'}</p>
          </div>
        ) : (
          <div className="space-y-1 max-w-4xl mx-auto">
            {filteredMessages.map((message, index) => {
              const isSent = message.senderId === user?.userId;
              const showDate =
                index === 0 ||
                new Date(message.createdAt).toDateString() !==
                  new Date(filteredMessages[index - 1].createdAt).toDateString();
              const showAvatar =
                !isSent &&
                (index === filteredMessages.length - 1 || filteredMessages[index + 1]?.senderId !== message.senderId);

              // Group reactions by emoji
              const reactionGroups = (message.reactions || []).reduce((acc, r) => {
                acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                return acc;
              }, {} as Record<string, number>);

              return (
                <React.Fragment key={message.messageId}>
                  {showDate && (
                    <div className="flex justify-center my-4">
                      <span className="px-4 py-1 bg-base-300/80 backdrop-blur-sm rounded-full text-xs text-base-content/70 shadow-sm">
                        {new Date(message.createdAt).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  )}
                  <div
                    className={`flex gap-2 group ${isSent ? 'justify-end' : 'justify-start'}`}
                    onContextMenu={(e) => handleContextMenu(e, message)}
                    onClick={() => handleDoubleTap(message.messageId)}
                  >
                    {!isSent && (
                      <div className="w-6 sm:w-8 flex-shrink-0">
                        {showAvatar && (
                          <div className="avatar placeholder">
                            <div className="bg-secondary text-secondary-content rounded-full w-6 h-6 sm:w-8 sm:h-8">
                              <span className="text-[10px] sm:text-xs">{otherUser && getInitials(otherUser.name)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick reactions on hover - sent messages */}
                    {isSent && (
                      <div className="hidden group-hover:flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity self-center">
                        {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                          <button 
                            key={emoji} 
                            className="btn btn-ghost btn-xs btn-circle text-base hover:bg-base-300 hover:scale-110 transition-transform"
                            onClick={() => handleReaction(message.messageId, emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                        <button 
                          className="btn btn-ghost btn-xs btn-circle hover:bg-base-300"
                          onClick={(e) => { e.stopPropagation(); setShowReactionPicker(message.messageId); }}
                        >
                          <SmilePlus className="h-4 w-4" />
                        </button>
                        <button className="btn btn-ghost btn-xs btn-circle hover:bg-base-300" onClick={() => handleReply(message)}>
                          <Reply className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* Message Bubble - Responsive */}
                    <div className="relative">
                      <div
                        className={`max-w-[85%] xs:max-w-[80%] sm:max-w-[75%] min-w-[80px] sm:min-w-[100px] ${
                          message.isDeleted
                            ? isSent
                              ? 'bg-primary/40 text-primary-content/70 rounded-xl sm:rounded-2xl rounded-br-sm sm:rounded-br-md'
                              : 'bg-base-300/50 text-base-content/50 rounded-xl sm:rounded-2xl rounded-bl-sm sm:rounded-bl-md'
                            : isSent
                              ? 'bg-gradient-to-br from-primary to-primary/90 text-primary-content rounded-xl sm:rounded-2xl rounded-br-sm sm:rounded-br-md'
                              : 'bg-base-200 text-base-content rounded-xl sm:rounded-2xl rounded-bl-sm sm:rounded-bl-md'
                        } shadow-sm overflow-hidden`}
                      >
                        {/* Reply Preview */}
                        {message.replyTo && (
                          <div className={`px-3 pt-2 pb-1 border-l-2 ${isSent ? 'border-primary-content/40 bg-primary-content/10' : 'border-primary bg-primary/5'}`}>
                            <p className={`text-xs font-medium ${isSent ? 'text-primary-content/70' : 'text-primary'}`}>
                              Reply
                            </p>
                            <p className={`text-xs truncate ${isSent ? 'text-primary-content/60' : 'text-base-content/60'}`}>
                              {message.replyTo.content}
                            </p>
                          </div>
                        )}

                        {/* Image Message */}
                        {message.type === 'image' && message.mediaUrl && (
                          <div className="cursor-pointer" onClick={() => setImagePreview(message.mediaUrl!)}>
                            <img
                              src={message.mediaUrl}
                              alt="Shared"
                              className="max-w-full max-h-72 object-cover"
                              style={{ minWidth: '200px' }}
                            />
                            <div className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-black/30 text-white">
                              <span>{formatMessageTime(message.createdAt)}</span>
                              {isSent && <MessageStatus status={message.status} />}
                            </div>
                          </div>
                        )}

                        {/* Voice Message */}
                        {message.type === 'file' && message.mediaUrl && isVoiceMessage(message.fileName) && (
                          <VoiceMessagePlayer 
                            mediaUrl={message.mediaUrl} 
                            isSent={isSent}
                            duration={message.content.match(/\(([^)]+)\)/)?.[1]}
                          />
                        )}

                        {/* File Message (non-voice) */}
                        {message.type === 'file' && message.mediaUrl && !isVoiceMessage(message.fileName) && (
                          <a
                            href={message.mediaUrl}
                            download={message.fileName}
                            className="flex items-center gap-3 p-3 hover:opacity-80 transition-opacity"
                          >
                            <div className={`p-3 rounded-xl ${isSent ? 'bg-primary-content/20' : 'bg-primary/10'}`}>
                              <FileText className={`h-8 w-8 ${isSent ? 'text-primary-content' : 'text-primary'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{message.fileName || 'File'}</p>
                              <p className={`text-xs ${isSent ? 'text-primary-content/60' : 'text-base-content/50'}`}>
                                Click to download
                              </p>
                            </div>
                            <Download className="h-5 w-5 flex-shrink-0 opacity-60" />
                          </a>
                        )}

                        {/* Text Message - Responsive */}
                        {message.type === 'text' && (
                          <div className="px-2.5 sm:px-3 py-1.5 sm:py-2">
                            {message.isDeleted ? (
                              <p className={`break-words whitespace-pre-wrap text-[13px] sm:text-[15px] italic ${isSent ? 'text-primary-content/50' : 'text-base-content/50'}`}>
                                🚫 This message was deleted
                              </p>
                            ) : (
                              <p className="break-words whitespace-pre-wrap text-[13px] sm:text-[15px]">
                                {renderTextWithLinks(message.content, isSent)}
                              </p>
                            )}
                            <div className="flex items-center gap-1 justify-end mt-0.5 sm:mt-1 -mb-0.5 sm:-mb-1">
                              {message.isEdited && !message.isDeleted && (
                                <span className={`text-[9px] sm:text-[11px] ${isSent ? 'text-primary-content/50' : 'text-base-content/40'}`}>
                                  edited
                                </span>
                              )}
                              <span className={`text-[9px] sm:text-[11px] ${isSent ? 'text-primary-content/60' : 'text-base-content/40'}`}>
                                {formatMessageTime(message.createdAt)}
                              </span>
                              {isSent && <MessageStatus status={message.status} />}
                            </div>
                          </div>
                        )}

                        {message.type === 'file' && (
                          <div className="flex items-center gap-1 justify-end px-3 pb-2 -mt-1">
                            <span className={`text-[11px] ${isSent ? 'text-primary-content/60' : 'text-base-content/40'}`}>
                              {formatMessageTime(message.createdAt)}
                            </span>
                            {isSent && <MessageStatus status={message.status} />}
                          </div>
                        )}

                        {/* Heart Animation on Double-tap */}
                        {heartAnimation === message.messageId && (
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <span className="text-4xl animate-ping">❤️</span>
                          </div>
                        )}
                      </div>

                      {/* Reactions Display */}
                      {Object.keys(reactionGroups).length > 0 && (
                        <div className={`flex gap-1 mt-1 ${isSent ? 'justify-end' : 'justify-start'}`}>
                          {Object.entries(reactionGroups).map(([emoji, count]) => (
                            <button
                              key={emoji}
                              className="flex items-center gap-0.5 px-1.5 py-0.5 bg-base-300 rounded-full text-xs hover:bg-base-content/20 transition-colors"
                              onClick={() => handleReaction(message.messageId, emoji)}
                            >
                              <span>{emoji}</span>
                              {count > 1 && <span className="text-base-content/60">{count}</span>}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Reaction Picker */}
                      {showReactionPicker === message.messageId && (
                        <div 
                          className={`absolute ${isSent ? 'right-0' : 'left-0'} bottom-full mb-2 bg-base-200 rounded-full shadow-lg p-1 flex gap-1 z-50`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              className="btn btn-ghost btn-sm btn-circle text-lg hover:bg-base-300 hover:scale-125 transition-transform"
                              onClick={() => handleReaction(message.messageId, emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Quick reactions on hover - received messages */}
                    {!isSent && (
                      <div className="hidden group-hover:flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity self-center">
                        {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                          <button 
                            key={emoji} 
                            className="btn btn-ghost btn-xs btn-circle text-base hover:bg-base-300 hover:scale-110 transition-transform"
                            onClick={() => handleReaction(message.messageId, emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                        <button 
                          className="btn btn-ghost btn-xs btn-circle hover:bg-base-300"
                          onClick={(e) => { e.stopPropagation(); setShowReactionPicker(message.messageId); }}
                        >
                          <SmilePlus className="h-4 w-4" />
                        </button>
                        <button className="btn btn-ghost btn-xs btn-circle hover:bg-base-300" onClick={() => handleReply(message)}>
                          <Reply className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
            
            {/* Typing indicator - Responsive */}
            {isTyping && (
              <div className="flex gap-1.5 sm:gap-2 justify-start">
                <div className="w-6 sm:w-8 flex-shrink-0">
                  <div className="avatar placeholder">
                    <div className="bg-secondary text-secondary-content rounded-full w-6 h-6 sm:w-8 sm:h-8">
                      <span className="text-[10px] sm:text-xs">{otherUser && getInitials(otherUser.name)}</span>
                    </div>
                  </div>
                </div>
                <div className="bg-base-200 rounded-xl sm:rounded-2xl rounded-bl-sm sm:rounded-bl-md px-3 sm:px-4 py-2 sm:py-3 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-base-content/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-base-content/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-base-content/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Scroll to bottom button - Responsive */}
        {showScrollButton && (
          <button
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 btn btn-circle btn-xs sm:btn-sm bg-base-100 shadow-lg border border-base-300"
            onClick={scrollToBottom}
          >
            <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        )}
      </div>

      {/* Reply preview - Responsive */}
      {replyTo && (
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-base-200 border-t border-base-300 flex items-center gap-2 sm:gap-3">
          <div className="w-0.5 sm:w-1 h-8 sm:h-10 bg-primary rounded-full"></div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] sm:text-xs text-primary font-medium">
              Reply to {replyTo.senderId === user?.userId ? 'yourself' : otherUser?.name}
            </p>
            <p className="text-xs sm:text-sm text-base-content/70 truncate">{replyTo.content}</p>
          </div>
          <button className="btn btn-ghost btn-xs btn-circle flex-shrink-0" onClick={() => setReplyTo(null)}>
            <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      )}

      <MessageInput replyTo={replyTo} onCancelReply={() => setReplyTo(null)} isBlocked={isBlockedByOtherUser} />

      {/* Context Menu - Responsive */}
      {contextMenuPos && selectedMessage && (
        <div
          className="fixed bg-base-200/95 backdrop-blur-sm rounded-xl sm:rounded-2xl shadow-2xl border border-base-300/50 py-1.5 sm:py-2 z-50 min-w-44 sm:min-w-52 animate-in fade-in zoom-in-95 duration-150 text-sm sm:text-base"
          style={{ 
            left: Math.min(contextMenuPos.x, window.innerWidth - 180), 
            top: Math.min(contextMenuPos.y, window.innerHeight - 320) 
          }}
        >
          <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-base-300/50 flex items-center gap-2.5 sm:gap-3 transition-colors active:bg-base-300" onClick={() => handleReply()}>
            <Reply className="h-4 w-4 text-primary" /> Reply
          </button>
          <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-base-300/50 flex items-center gap-2.5 sm:gap-3 transition-colors active:bg-base-300" onClick={handleCopy}>
            <Copy className="h-4 w-4 text-primary" /> Copy
          </button>
          {/* Edit - only for own text messages */}
          {selectedMessage.senderId === user?.userId && selectedMessage.type === 'text' && !selectedMessage.isDeleted && (
            <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-base-300/50 flex items-center gap-2.5 sm:gap-3 transition-colors active:bg-base-300" onClick={handleEdit}>
              <Edit3 className="h-4 w-4 text-primary" /> Edit
            </button>
          )}
          <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-base-300/50 flex items-center gap-2.5 sm:gap-3 transition-colors active:bg-base-300" onClick={handleForward}>
            <Forward className="h-4 w-4 text-primary" /> Forward
          </button>
          <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-base-300/50 flex items-center gap-2.5 sm:gap-3 transition-colors active:bg-base-300" onClick={handlePin}>
            <Pin className={`h-4 w-4 ${pinnedMessages.includes(selectedMessage.messageId) ? 'text-warning fill-warning' : 'text-primary'}`} /> 
            {pinnedMessages.includes(selectedMessage.messageId) ? 'Unpin' : 'Pin'}
          </button>
          <div className="border-t border-base-300/50 my-1 mx-2"></div>
          {/* Delete for me */}
          <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-error/10 flex items-center gap-2.5 sm:gap-3 text-error transition-colors active:bg-error/20" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" /> Delete for me
          </button>
          {/* Delete for everyone - only for own messages */}
          {selectedMessage.senderId === user?.userId && !selectedMessage.isDeleted && (
            <button className="w-full px-3 sm:px-4 py-2 sm:py-2.5 text-left hover:bg-error/10 flex items-center gap-2.5 sm:gap-3 text-error transition-colors active:bg-error/20" onClick={handleDeleteForEveryone}>
              <Ban className="h-4 w-4" /> Delete for everyone
            </button>
          )}
        </div>
      )}

      {/* Edit Message Modal */}
      {editingMessage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4" onClick={handleCancelEdit}>
          <div className="bg-base-200 rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-[90vw] sm:max-w-md p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold">Edit Message</h3>
              <button className="btn btn-ghost btn-xs sm:btn-sm btn-circle" onClick={handleCancelEdit}>
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
            <textarea
              className="textarea textarea-bordered w-full min-h-[100px] text-sm"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              autoFocus
            />
            <div className="flex justify-end gap-2 mt-3">
              <button className="btn btn-ghost btn-sm" onClick={handleCancelEdit}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveEdit} disabled={!editText.trim()}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Forward Modal - Responsive */}
      {forwardModalOpen && selectedMessage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4" onClick={() => setForwardModalOpen(false)}>
          <div className="bg-base-200 rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-[90vw] sm:max-w-md p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold">Forward Message</h3>
              <button className="btn btn-ghost btn-xs sm:btn-sm btn-circle" onClick={() => setForwardModalOpen(false)}>
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
            <div className="bg-base-300/50 rounded-lg sm:rounded-xl p-2.5 sm:p-3 mb-3 sm:mb-4">
              <p className="text-xs sm:text-sm text-base-content/70 truncate">{selectedMessage.content}</p>
            </div>
            <p className="text-xs sm:text-sm text-base-content/50 text-center py-6 sm:py-8">
              Select a conversation to forward this message
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost btn-sm sm:btn-md" onClick={() => setForwardModalOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview Modal - Responsive */}
      {imagePreview && (
        <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-2 sm:p-4" onClick={() => setImagePreview(null)}>
          <button className="absolute top-2 right-2 sm:top-4 sm:right-4 btn btn-circle btn-sm sm:btn-md btn-ghost text-white" onClick={() => setImagePreview(null)}>
            <X className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
          <img src={imagePreview} alt="Preview" className="max-w-[95vw] sm:max-w-[90vw] max-h-[85vh] sm:max-h-[90vh] object-contain rounded-lg" />
          <a
            href={imagePreview}
            download
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 btn btn-primary btn-xs sm:btn-sm gap-1.5 sm:gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline">Download</span>
          </a>
        </div>
      )}

      {/* Clear Chat Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowClearConfirm(false)}>
          <div className="bg-base-200 rounded-2xl shadow-2xl p-5 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-2">Clear Chat History?</h3>
            <p className="text-base-content/70 text-sm mb-4">
              This will delete all messages in this chat. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowClearConfirm(false)}>Cancel</button>
              <button className="btn btn-error btn-sm" onClick={handleClearChat}>Clear</button>
            </div>
          </div>
        </div>
      )}

      {/* Mute Options Modal */}
      {showMuteOptions && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowMuteOptions(false)}>
          <div className="bg-base-200 rounded-2xl shadow-2xl p-5 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Mute Notifications</h3>
            <div className="space-y-2">
              <button className="btn btn-ghost btn-block justify-start" onClick={() => handleMute('1 hour')}>
                <BellOff className="h-4 w-4 mr-2" /> For 1 hour
              </button>
              <button className="btn btn-ghost btn-block justify-start" onClick={() => handleMute('8 hours')}>
                <BellOff className="h-4 w-4 mr-2" /> For 8 hours
              </button>
              <button className="btn btn-ghost btn-block justify-start" onClick={() => handleMute('1 day')}>
                <BellOff className="h-4 w-4 mr-2" /> For 1 day
              </button>
              <button className="btn btn-ghost btn-block justify-start" onClick={() => handleMute('1 week')}>
                <BellOff className="h-4 w-4 mr-2" /> For 1 week
              </button>
              <button className="btn btn-ghost btn-block justify-start" onClick={() => handleMute()}>
                <BellOff className="h-4 w-4 mr-2" /> Until I turn it back on
              </button>
            </div>
            <div className="mt-4">
              <button className="btn btn-ghost btn-sm btn-block" onClick={() => setShowMuteOptions(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Block User Confirmation Modal */}
      {showBlockConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowBlockConfirm(false)}>
          <div className="bg-base-200 rounded-2xl shadow-2xl p-5 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-2">Block {otherUser?.name}?</h3>
            <p className="text-base-content/70 text-sm mb-4">
              Blocked users cannot send you messages or see your online status.
            </p>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowBlockConfirm(false)}>Cancel</button>
              <button className="btn btn-warning btn-sm" onClick={handleBlockUser}>Block</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MessageStatus: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'sending':
      return <span className="loading loading-spinner loading-xs"></span>;
    case 'sent':
      return <Check className="h-3 w-3 inline opacity-60" />;
    case 'delivered':
      return <CheckCheck className="h-3 w-3 inline opacity-60" />;
    case 'seen':
      return <CheckCheck className="h-3 w-3 inline text-info" />;
    case 'failed':
      return <span className="text-error text-xs font-bold">!</span>;
    default:
      return null;
  }
};

export default ChatWindow;
