import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useChatStore } from '../../stores';
import { uploadApi } from '../../api/upload';
import { Send, Paperclip, Image, Smile, Loader2, Mic, X, Sticker, Square, Trash2, Play, Pause } from 'lucide-react';
import toast from 'react-hot-toast';
import { Message } from '../../types';
import { wsClient } from '../../websocket/WebSocketClient';

const EMOJI_CATEGORIES = {
  'Smileys': ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥'],
  'Gestures': ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👋', '🤚', '🖐️', '✋', '🖖', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💪', '🦾', '🦿'],
  'Hearts': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️'],
  'Objects': ['🎁', '🎈', '🎉', '🎊', '🎂', '🍰', '☕', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧃', '📱', '💻', '⌨️', '🖥️', '🖨️', '📷', '📸', '📹', '🎥', '📞', '☎️', '📺', '📻', '🎧', '🎤'],
  'Nature': ['🌸', '💐', '🌷', '🌹', '🥀', '🌺', '🌻', '🌼', '🌱', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿', '☘️', '🍀', '🍁', '🍂', '🍃', '🌍', '🌎', '🌏', '🌕', '🌙', '⭐', '🌟', '✨', '⚡', '🔥'],
  'Animals': ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋'],
};

const STICKERS = ['🎉', '🎊', '🥳', '🎁', '💝', '🌟', '✨', '💫', '🔥', '💯', '👑', '🏆', '🎯', '💪', '🙌', '👏'];

// Voice Preview Player Component
const VoicePreviewPlayer: React.FC<{ audioUrl: string; duration: string }> = ({ audioUrl, duration }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const togglePlay = () => {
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

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = audioDuration > 0 ? (currentTime / audioDuration) * 100 : 0;

  return (
    <div className="flex items-center gap-2 sm:gap-3 flex-1">
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        preload="metadata"
      />
      
      {/* Play/Pause Button */}
      <button
        onClick={togglePlay}
        className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-primary/20 hover:bg-primary/30 flex items-center justify-center flex-shrink-0 transition-all active:scale-95 text-primary"
      >
        {isPlaying ? (
          <Pause className="h-5 w-5 sm:h-6 sm:w-6 fill-current" />
        ) : (
          <Play className="h-5 w-5 sm:h-6 sm:w-6 fill-current ml-0.5" />
        )}
      </button>

      {/* Waveform visualization */}
      <div className="flex-1 flex flex-col gap-1">
        <div className="flex items-center gap-[2px] h-6 sm:h-8">
          {[...Array(25)].map((_, i) => {
            const barProgress = (i / 25) * 100;
            const isActive = barProgress <= progress;
            const height = Math.sin((i / 25) * Math.PI * 2 + 1) * 0.5 + 0.5;
            return (
              <div
                key={i}
                className={`w-[3px] sm:w-1 rounded-full transition-all ${isActive ? 'bg-primary' : 'bg-primary/30'}`}
                style={{ height: `${Math.max(20, height * 100)}%` }}
              />
            );
          })}
        </div>
        
        {/* Duration */}
        <div className="text-[10px] sm:text-xs text-base-content/60">
          {formatTime(currentTime)} / {audioDuration > 0 ? formatTime(audioDuration) : duration}
        </div>
      </div>

      {/* Mic icon */}
      <Mic className="h-4 w-4 flex-shrink-0 text-base-content/40" />
    </div>
  );
};

interface MessageInputProps {
  replyTo?: Message | null;
  onCancelReply?: () => void;
  isBlocked?: boolean;
}

const MessageInput: React.FC<MessageInputProps> = ({ replyTo, onCancelReply, isBlocked = false }) => {
  const [message, setMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [activeEmojiCategory, setActiveEmojiCategory] = useState('Smileys');
  const [previewImage, setPreviewImage] = useState<{ file: File; url: string } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const { sendMessage, isSending, activeConversationId } = useChatStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  const sendTypingIndicator = useCallback(() => {
    if (!activeConversationId || !wsClient.isConnected) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    wsClient.sendTyping(activeConversationId);
    typingTimeoutRef.current = setTimeout(() => { typingTimeoutRef.current = null; }, 2000);
  }, [activeConversationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBlocked) {
      toast.error('You have been blocked and cannot send messages');
      return;
    }
    if (!message.trim() || !activeConversationId) return;
    await sendMessage(message.trim());
    setMessage('');
    setShowEmoji(false);
    onCancelReply?.();
  };

  const handleFileUpload = async (file: File, type: 'image' | 'file') => {
    if (isBlocked) {
      toast.error('You have been blocked and cannot send files');
      return;
    }
    if (!activeConversationId) { toast.error('Please select a conversation first'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('File size must be less than 5MB'); return; }
    try {
      setIsUploading(true);
      const base64Url = await uploadApi.fileToDataUrl(file);
      await sendMessage(type === 'image' ? '📷 Image' : `📎 ${file.name}`, type, base64Url, file.name);
      toast.success(`${type === 'image' ? 'Image' : 'File'} sent!`);
      setPreviewImage(null);
      onCancelReply?.();
    } catch (error: unknown) {
      toast.error(`Failed to send ${type}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
      setPreviewImage({ file, url: URL.createObjectURL(file) });
    }
    e.target.value = '';
  };

  const handleCancelPreview = () => {
    if (previewImage) { URL.revokeObjectURL(previewImage.url); setPreviewImage(null); }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file, 'file');
    e.target.value = '';
  };

  const addEmoji = (emoji: string) => { setMessage((prev) => prev + emoji); inputRef.current?.focus(); };

  const sendSticker = async (sticker: string) => {
    if (!activeConversationId) return;
    await sendMessage(sticker);
    setShowEmoji(false);
  };

  // Voice recording functions
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      
      // Start duration timer
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (error) {
      console.error('Failed to start recording:', error);
      toast.error('Could not access microphone');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setAudioBlob(null);
    setRecordingDuration(0);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const sendVoiceMessage = async () => {
    if (isBlocked) {
      toast.error('You have been blocked and cannot send voice messages');
      return;
    }
    if (!audioBlob || !activeConversationId) return;
    
    try {
      setIsUploading(true);
      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        await sendMessage(`🎤 Voice message (${formatRecordingDuration(recordingDuration)})`, 'file', base64Audio, 'voice-message.webm');
        setAudioBlob(null);
        setRecordingDuration(0);
        setIsUploading(false);
      };
    } catch (error) {
      console.error('Failed to send voice message:', error);
      toast.error('Failed to send voice message');
      setIsUploading(false);
    }
  };

  const formatRecordingDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, []);

  // Voice message preview with playback
  if (audioBlob) {
    const audioUrl = URL.createObjectURL(audioBlob);
    return (
      <div className="p-2 sm:p-3 md:p-4 bg-base-200/80 backdrop-blur-sm border-t border-base-300/50">
        <div className="flex items-center gap-2 sm:gap-3 bg-base-300/50 rounded-xl sm:rounded-2xl p-2 sm:p-3">
          {/* Play button with audio element */}
          <VoicePreviewPlayer audioUrl={audioUrl} duration={formatRecordingDuration(recordingDuration)} />
          
          {/* Delete button */}
          <button 
            className="btn btn-ghost btn-circle btn-sm text-error" 
            onClick={() => { 
              URL.revokeObjectURL(audioUrl);
              setAudioBlob(null); 
              setRecordingDuration(0); 
            }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
          
          {/* Send button */}
          <button 
            className="btn btn-primary btn-circle btn-sm" 
            onClick={sendVoiceMessage}
            disabled={isUploading}
          >
            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }

  // Recording state
  if (isRecording) {
    return (
      <div className="p-2 sm:p-3 md:p-4 bg-base-200/80 backdrop-blur-sm border-t border-base-300/50">
        <div className="flex items-center gap-3 bg-error/10 rounded-xl sm:rounded-2xl p-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 rounded-full bg-error/20 flex items-center justify-center animate-pulse">
              <div className="w-3 h-3 rounded-full bg-error"></div>
            </div>
            <div>
              <p className="text-sm font-medium text-error">Recording...</p>
              <p className="text-xs text-base-content/60">{formatRecordingDuration(recordingDuration)}</p>
            </div>
          </div>
          <button 
            className="btn btn-ghost btn-circle btn-sm text-error" 
            onClick={cancelRecording}
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button 
            className="btn btn-error btn-circle btn-sm" 
            onClick={stopRecording}
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  if (previewImage) {
    return (
      <div className="p-4 bg-base-200 border-t border-base-300">
        <div className="relative bg-base-300 rounded-xl p-4">
          <button className="absolute top-2 right-2 btn btn-circle btn-sm btn-ghost" onClick={handleCancelPreview}>
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-4">
            <img src={previewImage.url} alt="Preview" className="w-24 h-24 object-cover rounded-lg" />
            <div className="flex-1">
              <p className="font-medium text-sm mb-1">Send Image</p>
              <p className="text-xs text-base-content/60">{previewImage.file.name}</p>
              <p className="text-xs text-base-content/40 mt-1">{(previewImage.file.size / 1024).toFixed(1)} KB</p>
            </div>
            <button className="btn btn-primary btn-circle" onClick={() => handleFileUpload(previewImage.file, 'image')} disabled={isUploading}>
              {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show blocked message if user is blocked BY the other user
  if (isBlocked) {
    return (
      <div className="p-3 sm:p-4 bg-error/5 backdrop-blur-sm border-t border-error/20">
        <div className="flex items-center justify-center gap-2 text-error/70 py-2">
          <span className="text-sm">You have been blocked by this user and cannot send messages.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-base-200/80 backdrop-blur-sm border-t border-base-300/50">
      {/* Emoji/Sticker Picker */}
      {showEmoji && (
        <div className="border-b border-base-300/50 bg-base-100/95 backdrop-blur-sm animate-in slide-in-from-bottom-2 duration-200">
          <div className="flex border-b border-base-300/50">
            <button 
              className={`flex-1 py-2.5 sm:py-3 text-xs sm:text-sm font-medium transition-all ${activeEmojiCategory !== 'Stickers' ? 'text-primary border-b-2 border-primary bg-primary/5' : 'text-base-content/50 hover:text-base-content/70'}`} 
              onClick={() => setActiveEmojiCategory('Smileys')}
            >
              <Smile className="h-4 w-4 inline mr-1.5 sm:mr-2" /> Emoji
            </button>
            <button 
              className={`flex-1 py-2.5 sm:py-3 text-xs sm:text-sm font-medium transition-all ${activeEmojiCategory === 'Stickers' ? 'text-primary border-b-2 border-primary bg-primary/5' : 'text-base-content/50 hover:text-base-content/70'}`} 
              onClick={() => setActiveEmojiCategory('Stickers')}
            >
              <Sticker className="h-4 w-4 inline mr-1.5 sm:mr-2" /> Stickers
            </button>
          </div>
          {activeEmojiCategory === 'Stickers' ? (
            <div className="p-3 sm:p-4 h-48 sm:h-56 overflow-y-auto">
              <div className="grid grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 gap-2 sm:gap-3">
                {STICKERS.map((sticker, idx) => (
                  <button 
                    key={idx} 
                    className="text-3xl sm:text-4xl hover:bg-base-300/50 hover:scale-110 p-2 sm:p-3 rounded-xl sm:rounded-2xl aspect-square transition-all duration-200 active:scale-95" 
                    onClick={() => sendSticker(sticker)}
                  >
                    {sticker}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-1 sm:gap-1.5 p-2 sm:p-2.5 border-b border-base-300/50 overflow-x-auto scrollbar-none">
                {Object.keys(EMOJI_CATEGORIES).map((category) => (
                  <button 
                    key={category} 
                    className={`btn btn-xs whitespace-nowrap rounded-full px-2 sm:px-3 text-[10px] sm:text-xs ${activeEmojiCategory === category ? 'btn-primary' : 'btn-ghost'}`} 
                    onClick={() => setActiveEmojiCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <div className="p-2 sm:p-3 h-48 sm:h-56 overflow-y-auto">
                <div className="grid grid-cols-7 xs:grid-cols-8 sm:grid-cols-10 md:grid-cols-12 gap-0.5">
                  {EMOJI_CATEGORIES[activeEmojiCategory as keyof typeof EMOJI_CATEGORIES]?.map((emoji, idx) => (
                    <button 
                      key={idx} 
                      className="text-xl sm:text-2xl hover:bg-base-300/50 hover:scale-110 p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all duration-150 active:scale-95" 
                      onClick={() => addEmoji(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
      
      {/* Input Area */}
      <div className="p-2 sm:p-3 md:p-4">
        <form onSubmit={handleSubmit} className="flex items-end gap-1.5 sm:gap-2 md:gap-3">
          {/* Emoji Button */}
          <button 
            type="button" 
            className={`btn btn-ghost btn-circle btn-sm sm:btn-md flex-shrink-0 transition-all ${showEmoji ? 'text-primary bg-primary/10 rotate-12' : 'hover:bg-base-300/50'}`} 
            onClick={() => setShowEmoji(!showEmoji)}
          >
            <Smile className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>
          
          {/* Text Input */}
          <div className="flex-1 relative">
            <input 
              ref={inputRef} 
              type="text" 
              value={message} 
              onChange={(e) => { setMessage(e.target.value); if (e.target.value.trim()) sendTypingIndicator(); }} 
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }}
              placeholder={replyTo ? "Reply..." : "Message..."} 
              className="input input-sm sm:input-md w-full bg-base-100/80 border-base-300/50 focus:border-primary focus:bg-base-100 rounded-xl sm:rounded-2xl pr-4 transition-all text-sm sm:text-base" 
              disabled={isSending || isUploading} 
            />
          </div>
          
          {/* Send or Attachment Buttons */}
          {message.trim() ? (
            <button 
              type="submit" 
              className="btn btn-primary btn-circle btn-sm sm:btn-md flex-shrink-0 shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 transition-all active:scale-95" 
              disabled={isSending || isUploading}
            >
              {isSending ? <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" /> : <Send className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
          ) : (
            <div className="flex gap-0 sm:gap-0.5 flex-shrink-0">
              <input type="file" ref={imageInputRef} onChange={handleImageSelect} accept="image/*" className="hidden" />
              <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" />
              <button 
                type="button" 
                className="btn btn-ghost btn-circle btn-xs sm:btn-sm hover:bg-base-300/50 transition-colors" 
                onClick={() => imageInputRef.current?.click()} 
                disabled={isUploading}
                title="Send image"
              >
                <Image className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button 
                type="button" 
                className="btn btn-ghost btn-circle btn-xs sm:btn-sm hover:bg-base-300/50 transition-colors hidden xs:flex" 
                onClick={() => fileInputRef.current?.click()} 
                disabled={isUploading}
                title="Send file"
              >
                <Paperclip className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button 
                type="button" 
                className="btn btn-ghost btn-circle btn-xs sm:btn-sm hover:bg-base-300/50 transition-colors hidden sm:flex" 
                onClick={startRecording}
                disabled={isUploading}
                title="Voice message"
              >
                <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default MessageInput;
