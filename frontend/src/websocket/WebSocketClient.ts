type MessageHandler = (data: WebSocketMessage) => void;

export interface WebSocketMessage {
  type: string;
  data: unknown;
}

export interface NewMessageData {
  messageId: string;
  conversationId: string;
  senderId: string;
  content: string;
  type: 'text' | 'image' | 'file';
  mediaUrl?: string;
  fileName?: string;
  status: string;
  createdAt: string;
}

export interface PresenceData {
  userId: string;
  status: 'online' | 'offline';
  lastSeen?: string;
}

export interface MessageSeenData {
  conversationId: string;
  messageIds: string[];
  seenBy: string;
  seenAt: string;
}

export interface MessageDeliveredData {
  conversationId: string;
  messageId: string;
  deliveredTo: string;
  deliveredAt: string;
}

export interface VideoCallData {
  type: 'offer' | 'answer' | 'ice-candidate' | 'end' | 'decline' | 'answer-ready';
  conversationId: string;
  senderId: string;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private messageHandlers: Map<string, Set<MessageHandler>> = new Map();
  private isConnecting = false;
  private pingInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.url = import.meta.env.VITE_WS_URL || 'ws://localhost:3003';
  }

  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        reject(new Error('Already connecting'));
        return;
      }

      this.isConnecting = true;
      this.token = token;

      try {
        this.ws = new WebSocket(`${this.url}?token=${token}`);

        this.ws.onopen = () => {
          console.log('[WebSocket] Connected');
          this.isConnecting = false;
          this.reconnectAttempts = 0;
          this.startPing();
          resolve();
        };

        this.ws.onclose = (event) => {
          console.log('[WebSocket] Disconnected:', event.code, event.reason);
          this.isConnecting = false;
          this.stopPing();
          this.handleReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('[WebSocket] Error:', error);
          this.isConnecting = false;
          reject(error);
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            console.log('[WebSocket] Received:', message);
            this.handleMessage(message);
          } catch (error) {
            console.error('[WebSocket] Failed to parse message:', error);
          }
        };
      } catch (error) {
        this.isConnecting = false;
        reject(error);
      }
    });
  }

  disconnect(): void {
    this.stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.token = null;
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnect
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[WebSocket] Max reconnect attempts reached');
      return;
    }

    if (!this.token) {
      console.log('[WebSocket] No token, skipping reconnect');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(() => {
      if (this.token) {
        this.connect(this.token).catch(console.error);
      }
    }, delay);
  }

  private startPing(): void {
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({ action: 'ping' });
      }
    }, 30000);
  }

  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private handleMessage(message: WebSocketMessage): void {
    const handlers = this.messageHandlers.get(message.type);
    if (handlers) {
      handlers.forEach((handler) => handler(message));
    }

    // Also notify 'all' handlers
    const allHandlers = this.messageHandlers.get('*');
    if (allHandlers) {
      allHandlers.forEach((handler) => handler(message));
    }
  }

  on(type: string, handler: MessageHandler): () => void {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, new Set());
    }
    this.messageHandlers.get(type)!.add(handler);

    // Return unsubscribe function
    return () => {
      this.messageHandlers.get(type)?.delete(handler);
    };
  }

  off(type: string, handler: MessageHandler): void {
    this.messageHandlers.get(type)?.delete(handler);
  }

  send(data: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    } else {
      console.warn('[WebSocket] Not connected, cannot send:', data);
    }
  }

  sendMessage(conversationId: string, content: string, type: 'text' | 'image' | 'file' = 'text', mediaUrl?: string, fileName?: string): void {
    this.send({
      action: 'sendMessage',
      conversationId,
      content,
      type,
      mediaUrl,
      fileName,
    });
  }

  sendTyping(conversationId: string): void {
    this.send({
      action: 'typing',
      conversationId,
    });
  }

  markRead(conversationId: string, messageIds: string[]): void {
    this.send({
      action: 'markRead',
      conversationId,
      messageIds,
    });
  }

  updatePresence(status: 'online' | 'offline'): void {
    this.send({
      action: 'presence',
      status,
    });
  }

  // Video call signaling
  sendVideoCallSignal(
    type: 'offer' | 'answer' | 'ice-candidate' | 'end' | 'decline' | 'answer-ready',
    conversationId: string,
    targetUserId: string,
    payload?: { offer?: RTCSessionDescriptionInit; answer?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ): void {
    this.send({
      action: 'videoCall',
      type,
      conversationId,
      targetUserId,
      ...payload,
    });
  }

  // Add reaction to message
  addReaction(conversationId: string, messageId: string, emoji: string): void {
    this.send({
      action: 'messageAction',
      type: 'addReaction',
      conversationId,
      messageId,
      emoji,
    });
  }

  // Remove reaction from message
  removeReaction(conversationId: string, messageId: string, emoji: string): void {
    this.send({
      action: 'messageAction',
      type: 'removeReaction',
      conversationId,
      messageId,
      emoji,
    });
  }

  // Delete message for everyone
  deleteMessageForEveryone(conversationId: string, messageId: string): void {
    this.send({
      action: 'messageAction',
      type: 'deleteForEveryone',
      conversationId,
      messageId,
    });
  }

  // Edit message
  editMessage(conversationId: string, messageId: string, newContent: string): void {
    this.send({
      action: 'messageAction',
      type: 'editMessage',
      conversationId,
      messageId,
      content: newContent,
    });
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  get connectionState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }
}

// Singleton instance
export const wsClient = new WebSocketClient();
export default wsClient;
