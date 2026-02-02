import { useEffect, useCallback, useState } from 'react';
import { wsClient, WebSocketMessage, NewMessageData } from './WebSocketClient';
import { useAuthStore, useChatStore } from '../stores';

export const useWebSocket = () => {
  const { token } = useAuthStore();
  const { activeConversationId, loadConversations } = useChatStore();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Connect when token is available
  useEffect(() => {
    if (!token) {
      wsClient.disconnect();
      setIsConnected(false);
      return;
    }

    const connect = async () => {
      try {
        await wsClient.connect(token);
        setIsConnected(true);
        setConnectionError(null);
      } catch (error) {
        console.error('WebSocket connection failed:', error);
        setConnectionError('Failed to connect to real-time server');
        setIsConnected(false);
      }
    };

    connect();

    return () => {
      // Don't disconnect on unmount, keep connection alive
    };
  }, [token]);

  // Handle incoming messages
  useEffect(() => {
    const handleNewMessage = (message: WebSocketMessage) => {
      const data = message.data as NewMessageData;
      console.log('[useWebSocket] New message:', data);

      // Add message to store if it's for the active conversation
      const store = useChatStore.getState();
      if (data.conversationId === store.activeConversationId) {
        // Check if message already exists (avoid duplicates)
        const exists = store.messages.some((m) => m.messageId === data.messageId);
        if (!exists) {
          store.addOptimisticMessage({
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

      // Refresh conversations list to update last message
      loadConversations();
    };

    const handleTyping = (message: WebSocketMessage) => {
      const data = message.data as { conversationId: string; userId: string };
      console.log('[useWebSocket] Typing:', data);
      // Could update a typing indicator state here
    };

    const unsubscribeMessage = wsClient.on('NEW_MESSAGE', handleNewMessage);
    const unsubscribeTyping = wsClient.on('TYPING', handleTyping);

    return () => {
      unsubscribeMessage();
      unsubscribeTyping();
    };
  }, [activeConversationId, loadConversations]);

  // Send message via WebSocket
  const sendMessage = useCallback(
    (content: string, type: 'text' | 'image' | 'file' = 'text', mediaUrl?: string, fileName?: string) => {
      if (!activeConversationId) {
        console.warn('No active conversation');
        return false;
      }

      if (!wsClient.isConnected) {
        console.warn('WebSocket not connected, falling back to REST');
        return false;
      }

      wsClient.sendMessage(activeConversationId, content, type, mediaUrl, fileName);
      return true;
    },
    [activeConversationId]
  );

  // Send typing indicator
  const sendTyping = useCallback(() => {
    if (activeConversationId && wsClient.isConnected) {
      wsClient.sendTyping(activeConversationId);
    }
  }, [activeConversationId]);

  return {
    isConnected,
    connectionError,
    sendMessage,
    sendTyping,
  };
};

export default useWebSocket;
