import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChatStore, useAuthStore } from '../../stores';
import { usePresenceStore } from '../../stores/presenceStore';
import { formatTime, getInitials } from '../../hooks';
import { MessageCircle, Users, Plus, LogOut, Search, Settings, ChevronDown, CheckCheck, ChevronLeft, Menu, X, Moon, Sun } from 'lucide-react';
import ThemeSelector from '../ThemeSelector';
import NotificationBell from './NotificationBell';
import { useThemeStore } from '../../stores/themeStore';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onNewConversation: () => void;
  onOpenFriends: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onToggle, onNewConversation, onOpenFriends }) => {
  const navigate = useNavigate();
  const { conversations, activeConversationId, setActiveConversation, isLoadingConversations } = useChatStore();
  const { logout, user } = useAuthStore();
  const { isUserOnline } = usePresenceStore();
  const { theme, setTheme } = useThemeStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile/desktop
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversation(conversationId);
    navigate(`/chat/${conversationId}`);
    // Close sidebar on mobile after selecting a conversation
    if (isMobile) {
      onToggle();
    }
  };

  // Toggle dark/light theme
  const toggleDarkMode = () => {
    const darkThemes = ['dark', 'night', 'coffee', 'forest', 'black', 'luxury', 'dracula', 'business', 'halloween', 'dim', 'sunset'];
    const isDark = darkThemes.includes(theme);
    setTheme(isDark ? 'light' : 'dark');
  };

  // Filter conversations by search
  const filteredConversations = searchQuery
    ? conversations.filter(c => c.otherUserName.toLowerCase().includes(searchQuery.toLowerCase()))
    : conversations;

  // Collapsed sidebar for desktop
  if (isCollapsed && !isMobile) {
    return (
      <aside className="hidden lg:flex flex-col w-[72px] bg-base-200/95 backdrop-blur-xl border-r border-base-300/50 h-full flex-shrink-0">
        {/* Collapsed Header */}
        <div className="p-3 border-b border-base-300/50 flex flex-col items-center gap-2">
          <button 
            onClick={() => setIsCollapsed(false)}
            className="btn btn-ghost btn-circle btn-sm"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-secondary rounded-2xl flex items-center justify-center">
            <MessageCircle className="h-5 w-5 text-primary-content" />
          </div>
        </div>

        {/* Collapsed Actions */}
        <div className="p-2 border-b border-base-300/50 flex flex-col gap-2">
          <button className="btn btn-ghost btn-circle btn-sm mx-auto" onClick={onOpenFriends}>
            <Users className="h-5 w-5" />
          </button>
          <button className="btn btn-primary btn-circle btn-sm mx-auto" onClick={onNewConversation}>
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Collapsed Conversation List */}
        <div className="flex-1 overflow-y-auto py-2">
          {filteredConversations.map((conv) => {
            const isActive = activeConversationId === conv.conversationId;
            const isOnline = isUserOnline(conv.otherUserId);
            
            return (
              <div
                key={conv.conversationId}
                className={`relative mx-2 mb-2 cursor-pointer ${isActive ? '' : 'hover:opacity-80'}`}
                onClick={() => handleSelectConversation(conv.conversationId)}
                title={conv.otherUserName}
              >
                <div className={`
                  w-12 h-12 rounded-2xl flex items-center justify-center mx-auto
                  ${isActive 
                    ? 'bg-primary text-primary-content ring-2 ring-primary' 
                    : 'bg-base-300'
                  }
                `}>
                  {conv.otherUserAvatar ? (
                    <img src={conv.otherUserAvatar} alt="" className="w-full h-full object-cover rounded-2xl" />
                  ) : (
                    <span className="font-semibold">{getInitials(conv.otherUserName)}</span>
                  )}
                </div>
                {isOnline && (
                  <span className="absolute bottom-0 right-2 w-3 h-3 bg-success rounded-full border-2 border-base-200"></span>
                )}
                {conv.unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 badge badge-primary badge-xs">
                    {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Collapsed User */}
        <div className="p-2 border-t border-base-300/50">
          <div className="w-10 h-10 mx-auto bg-gradient-to-br from-primary to-secondary rounded-2xl flex items-center justify-center relative">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="w-full h-full object-cover rounded-2xl" />
            ) : (
              <span className="font-bold text-xs text-primary-content">{getInitials(user?.name || '')}</span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-success rounded-full border-2 border-base-200"></span>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`
        fixed lg:relative inset-y-0 left-0 z-40
        w-[88vw] xs:w-[85vw] sm:w-80 md:w-[340px] lg:w-[320px] xl:w-[360px] 2xl:w-[400px]
        bg-base-200/95 backdrop-blur-xl
        border-r border-base-300/50
        flex flex-col h-full flex-shrink-0
        transform transition-all duration-300 ease-out
        ${isOpen ? 'translate-x-0 shadow-2xl lg:shadow-none' : '-translate-x-full lg:translate-x-0'}
      `}
    >
      {/* Header */}
      <div className="px-2 sm:px-3 py-2.5 sm:py-3 border-b border-base-300/50 bg-base-200/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {/* Close button for mobile */}
            <button 
              onClick={onToggle}
              className="btn btn-ghost btn-circle btn-sm lg:hidden flex-shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-primary via-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20 flex-shrink-0">
              <MessageCircle className="h-4 w-4 text-primary-content" />
            </div>
            <div className="min-w-0 hidden xs:block">
              <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">ChatApp</h1>
            </div>
          </div>
          <div className="flex items-center gap-0 sm:gap-0.5 flex-shrink-0">
            {/* Quick dark mode toggle */}
            <button 
              onClick={toggleDarkMode}
              className="btn btn-ghost btn-circle btn-sm"
              title="Toggle dark mode"
            >
              {['dark', 'night', 'coffee', 'forest', 'black', 'luxury', 'dracula', 'business', 'halloween', 'dim', 'sunset'].includes(theme) 
                ? <Sun className="h-4 w-4" /> 
                : <Moon className="h-4 w-4" />
              }
            </button>
            <ThemeSelector />
            <NotificationBell onViewRequests={onOpenFriends} />
            <button 
              onClick={() => setIsCollapsed(true)}
              className="btn btn-ghost btn-circle btn-sm hidden lg:flex"
              title="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Search & Actions */}
      <div className="p-2 sm:p-3 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-content/40" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input input-sm w-full pl-9 pr-8 bg-base-100/80 border-base-300/50 focus:border-primary focus:bg-base-100 transition-all rounded-xl text-sm"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 btn btn-ghost btn-circle btn-xs"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="flex gap-1.5 sm:gap-2">
          <button
            className="btn btn-sm btn-ghost flex-1 gap-1.5 sm:gap-2 rounded-xl hover:bg-base-300/50 text-xs sm:text-sm"
            onClick={onOpenFriends}
          >
            <Users className="h-4 w-4" />
            <span className="hidden xs:inline">Friends</span>
          </button>
          <button
            className="btn btn-sm btn-primary flex-1 gap-1.5 sm:gap-2 rounded-xl shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 transition-shadow text-xs sm:text-sm"
            onClick={onNewConversation}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden xs:inline">New Chat</span>
          </button>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-base-300 to-transparent" />

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-base-300 scrollbar-track-transparent">
        {isLoadingConversations ? (
          <div className="flex flex-col items-center justify-center py-12">
            <span className="loading loading-spinner loading-lg text-primary"></span>
            <p className="text-sm text-base-content/50 mt-3">Loading chats...</p>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="w-24 h-24 bg-gradient-to-br from-base-300 to-base-200 rounded-3xl flex items-center justify-center mb-5 shadow-inner">
              <MessageCircle className="h-12 w-12 text-base-content/20" />
            </div>
            <h3 className="font-semibold text-lg mb-2">
              {searchQuery ? 'No results found' : 'No conversations yet'}
            </h3>
            <p className="text-sm text-base-content/50 mb-5 max-w-[200px]">
              {searchQuery ? 'Try a different search term' : 'Start chatting with your friends!'}
            </p>
            {!searchQuery && (
              <button className="btn btn-primary btn-sm gap-2 rounded-xl shadow-md" onClick={onOpenFriends}>
                <Users className="h-4 w-4" />
                Find Friends
              </button>
            )}
          </div>
        ) : (
          <div className="py-1.5 sm:py-2">
            {filteredConversations.map((conv) => {
              const isActive = activeConversationId === conv.conversationId;
              const isOnline = isUserOnline(conv.otherUserId);
              
              return (
                <div
                  key={conv.conversationId}
                  className={`
                    flex items-center gap-2.5 sm:gap-3 px-2.5 sm:px-3 py-2 sm:py-2.5 mx-1.5 sm:mx-2 cursor-pointer rounded-xl sm:rounded-2xl
                    transition-all duration-200 group active:scale-[0.98]
                    ${isActive 
                      ? 'bg-primary text-primary-content shadow-lg shadow-primary/20' 
                      : 'hover:bg-base-300/60 active:bg-base-300/80'}
                  `}
                  onClick={() => handleSelectConversation(conv.conversationId)}
                >
                  {/* Avatar with online indicator */}
                  <div className="relative flex-shrink-0">
                    <div className={`
                      w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center overflow-hidden
                      ${isActive 
                        ? 'bg-primary-content/20 ring-2 ring-primary-content/30' 
                        : 'bg-gradient-to-br from-base-300 to-base-200'
                      }
                    `}>
                      {conv.otherUserAvatar ? (
                        <img src={conv.otherUserAvatar} alt={conv.otherUserName} className="w-full h-full object-cover" />
                      ) : (
                        <span className={`text-base sm:text-lg font-semibold ${isActive ? 'text-primary-content' : 'text-base-content/70'}`}>
                          {getInitials(conv.otherUserName)}
                        </span>
                      )}
                    </div>
                    {isOnline && (
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border-2 ${isActive ? 'border-primary bg-success' : 'border-base-200 bg-success'}`}>
                        <span className="absolute inset-0 rounded-full bg-success animate-ping opacity-50"></span>
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                      <span className={`font-semibold truncate text-sm sm:text-base ${isActive ? '' : 'text-base-content'}`}>
                        {conv.otherUserName}
                      </span>
                      {conv.lastMessage && (
                        <span className={`text-[10px] sm:text-[11px] flex-shrink-0 ${isActive ? 'text-primary-content/70' : 'text-base-content/40'}`}>
                          {formatTime(conv.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 sm:gap-1.5 mt-0.5">
                      {/* Message status icon for sent messages */}
                      {conv.lastMessage?.senderId === user?.userId && (
                        <span className={`flex-shrink-0 ${isActive ? 'text-primary-content/60' : 'text-base-content/40'}`}>
                          <CheckCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </span>
                      )}
                      <p className={`text-xs sm:text-[13px] truncate flex-1 ${isActive ? 'text-primary-content/80' : 'text-base-content/60'}`}>
                        {conv.lastMessage ? (
                          conv.lastMessage.type === 'text'
                            ? conv.lastMessage.content
                            : conv.lastMessage.type === 'image' 
                              ? '📷 Photo'
                              : '📎 File'
                        ) : (
                          <span className="italic text-base-content/40">No messages yet</span>
                        )}
                      </p>
                      {/* Unread Badge */}
                      {conv.unreadCount > 0 && !isActive && (
                        <span className="badge badge-primary badge-xs sm:badge-sm min-w-[18px] sm:min-w-[20px] font-bold animate-pulse">
                          {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* User Profile Footer */}
      <div className="p-2 sm:p-3 border-t border-base-300/50 bg-gradient-to-t from-base-300/30 to-transparent">
        <div className="dropdown dropdown-top w-full">
          <div 
            tabIndex={0} 
            role="button" 
            className="flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded-xl sm:rounded-2xl hover:bg-base-300/50 transition-all cursor-pointer w-full group"
          >
            <div className="relative">
              <div className="w-10 h-10 sm:w-11 sm:h-11 bg-gradient-to-br from-primary via-primary to-secondary rounded-xl sm:rounded-2xl flex items-center justify-center shadow-md shadow-primary/20 overflow-hidden">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold text-xs sm:text-sm text-primary-content">{getInitials(user?.name || '')}</span>
                )}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 sm:w-3.5 sm:h-3.5 bg-success rounded-full border-2 border-base-200">
                <span className="absolute inset-0 rounded-full bg-success animate-ping opacity-50"></span>
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs sm:text-sm truncate">{user?.name}</p>
              <p className="text-[10px] sm:text-xs text-success flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
                Online
              </p>
            </div>
            <ChevronDown className="h-4 w-4 text-base-content/40 group-hover:text-base-content transition-colors" />
          </div>
          <ul tabIndex={0} className="dropdown-content menu bg-base-200/95 backdrop-blur-xl rounded-xl sm:rounded-2xl w-full p-1.5 sm:p-2 shadow-2xl border border-base-300/50 mb-2">
            <li className="menu-title px-2 sm:px-3 py-1.5 sm:py-2">
              <span className="text-[9px] sm:text-[10px] text-base-content/40 uppercase tracking-widest font-semibold">Account</span>
            </li>
            <li>
              <a className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm rounded-lg sm:rounded-xl py-2 sm:py-2.5">
                <div className="w-2 h-2 rounded-full bg-success shadow-sm shadow-success/50"></div>
                Online
              </a>
            </li>
            <li>
              <a className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm rounded-lg sm:rounded-xl py-2 sm:py-2.5">
                <Settings className="h-4 w-4" />
                Settings
              </a>
            </li>
            <div className="h-px bg-base-300/50 my-1 mx-2"></div>
            <li>
              <a 
                onClick={logout} 
                className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-error hover:bg-error/10 rounded-lg sm:rounded-xl py-2 sm:py-2.5"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </a>
            </li>
          </ul>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
