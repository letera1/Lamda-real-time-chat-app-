import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { wsClient } from '../../websocket/WebSocketClient';
import { useAuthStore } from '../../stores';
import { getInitials } from '../../hooks';

interface VideoCallProps {
  conversationId: string;
  otherUser: { userId: string; name: string; avatarUrl?: string } | null;
  onClose: () => void;
  isIncoming?: boolean;
  callerId?: string;
  initialOffer?: RTCSessionDescriptionInit;
}

// ICE servers for WebRTC (STUN/TURN servers for NAT traversal)
const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 10,
};

type CallState = 'idle' | 'calling' | 'ringing' | 'connecting' | 'connected' | 'ended';

const VideoCall: React.FC<VideoCallProps> = ({
  conversationId,
  otherUser,
  onClose,
  isIncoming = false,
  callerId,
  initialOffer,
}) => {
  const { user } = useAuthStore();
  const [callState, setCallState] = useState<CallState>(isIncoming ? 'ringing' : 'idle');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isRemoteAudioEnabled, setIsRemoteAudioEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [connectionQuality, setConnectionQuality] = useState<'good' | 'medium' | 'poor'>('good');
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const isCallEndedRef = useRef(false);

  // Get the target user ID for signaling
  const getTargetUserId = useCallback(() => {
    return isIncoming ? callerId : otherUser?.userId;
  }, [isIncoming, callerId, otherUser?.userId]);

  // Format call duration
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Initialize local media stream
  const initLocalStream = useCallback(async () => {
    try {
      console.log('[VideoCall] Requesting media devices...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      console.log('[VideoCall] Local stream initialized with tracks:', stream.getTracks().map(t => t.kind));
      return stream;
    } catch (error) {
      console.error('[VideoCall] Error accessing media devices:', error);
      // Try audio only if video fails
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        localStreamRef.current = audioStream;
        setIsVideoEnabled(false);
        return audioStream;
      } catch (audioError) {
        console.error('[VideoCall] Error accessing audio:', audioError);
        throw audioError;
      }
    }
  }, []);

  // Create and configure peer connection
  const createPeerConnection = useCallback(() => {
    console.log('[VideoCall] Creating peer connection...');
    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('[VideoCall] Sending ICE candidate');
        wsClient.send({
          action: 'videoCall',
          type: 'ice-candidate',
          conversationId,
          targetUserId: getTargetUserId(),
          candidate: event.candidate.toJSON(),
        });
      }
    };

    // Handle incoming tracks (remote video/audio)
    pc.ontrack = (event) => {
      console.log('[VideoCall] 🎥 ontrack event fired!');
      console.log('[VideoCall] Track kind:', event.track.kind);
      console.log('[VideoCall] Track id:', event.track.id);
      console.log('[VideoCall] Track readyState:', event.track.readyState);
      console.log('[VideoCall] Streams count:', event.streams.length);
      
      let stream: MediaStream;
      
      if (event.streams && event.streams[0]) {
        stream = event.streams[0];
        console.log('[VideoCall] Using stream from event, tracks:', stream.getTracks().map(t => `${t.kind}:${t.readyState}`));
      } else {
        // Fallback: create a new MediaStream if not provided
        console.log('[VideoCall] No streams in event, creating new MediaStream');
        if (!remoteStreamRef.current) {
          remoteStreamRef.current = new MediaStream();
        }
        stream = remoteStreamRef.current;
        stream.addTrack(event.track);
      }
      
      remoteStreamRef.current = stream;
      
      if (remoteVideoRef.current) {
        console.log('[VideoCall] Setting remote video srcObject with stream id:', stream.id);
        remoteVideoRef.current.srcObject = stream;
        setHasRemoteStream(true);
        
        // Ensure video plays (handle autoplay restrictions)
        const playPromise = remoteVideoRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('[VideoCall] Remote video playing successfully');
            })
            .catch(err => {
              console.log('[VideoCall] Auto-play issue:', err.message);
            });
        }
      } else {
        console.warn('[VideoCall] remoteVideoRef.current is null!');
      }
    };

    // Monitor connection state
    pc.onconnectionstatechange = () => {
      console.log('[VideoCall] Connection state changed to:', pc.connectionState);
      switch (pc.connectionState) {
        case 'connected':
          console.log('[VideoCall] 🎉 Connection established!');
          setCallState('connected');
          // Start call timer
          if (!callTimerRef.current) {
            callTimerRef.current = setInterval(() => {
              setCallDuration((prev) => prev + 1);
            }, 1000);
          }
          break;
        case 'connecting':
          console.log('[VideoCall] Connecting...');
          setCallState('connecting');
          break;
        case 'disconnected':
          console.log('[VideoCall] Connection disconnected');
          setConnectionQuality('poor');
          break;
        case 'failed':
          console.log('[VideoCall] Connection failed!');
          if (!isCallEndedRef.current) {
            endCall();
          }
          break;
        case 'closed':
          console.log('[VideoCall] Connection closed');
          if (!isCallEndedRef.current) {
            endCall();
          }
          break;
      }
    };

    // Monitor ICE connection state
    pc.oniceconnectionstatechange = () => {
      console.log('[VideoCall] ICE connection state changed to:', pc.iceConnectionState);
      const state = pc.iceConnectionState;
      switch (state) {
        case 'checking':
          console.log('[VideoCall] ICE checking...');
          setConnectionQuality('medium');
          setCallState('connecting');
          break;
        case 'connected':
          console.log('[VideoCall] ICE connected!');
          setConnectionQuality('good');
          break;
        case 'completed':
          console.log('[VideoCall] ICE completed!');
          setConnectionQuality('good');
          break;
        case 'disconnected':
          console.log('[VideoCall] ICE disconnected');
          setConnectionQuality('poor');
          break;
        case 'failed':
          console.log('[VideoCall] ICE failed!');
          setConnectionQuality('poor');
          break;
      }
    };

    // Monitor ICE gathering state
    pc.onicegatheringstatechange = () => {
      console.log('[VideoCall] ICE gathering state:', pc.iceGatheringState);
    };

    // Handle negotiation needed (important for renegotiation)
    pc.onnegotiationneeded = () => {
      console.log('[VideoCall] Negotiation needed, signaling state:', pc.signalingState);
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [conversationId, getTargetUserId]);

  // Process pending ICE candidates
  const processPendingIceCandidates = useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc || !pc.remoteDescription) return;

    console.log('[VideoCall] Processing', pendingIceCandidatesRef.current.length, 'pending ICE candidates');
    for (const candidate of pendingIceCandidatesRef.current) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error('[VideoCall] Error adding pending ICE candidate:', error);
      }
    }
    pendingIceCandidatesRef.current = [];
  }, []);

  // End call
  const endCall = useCallback(() => {
    if (isCallEndedRef.current) return;
    isCallEndedRef.current = true;

    console.log('[VideoCall] Ending call...');

    // Stop all local tracks
    localStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
      console.log('[VideoCall] Stopped track:', track.kind);
    });

    // Close peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Clear timer
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }

    // Notify other user
    wsClient.send({
      action: 'videoCall',
      type: 'end',
      conversationId,
      targetUserId: getTargetUserId(),
    });

    setCallState('ended');
    setTimeout(onClose, 1500);
  }, [conversationId, getTargetUserId, onClose]);

  // Start outgoing call (caller)
  const startCall = useCallback(async () => {
    try {
      console.log('[VideoCall] Starting outgoing call to:', otherUser?.userId);
      setCallState('calling');
      
      const stream = await initLocalStream();
      console.log('[VideoCall] Local stream ready');
      
      const pc = createPeerConnection();
      console.log('[VideoCall] Peer connection created');

      // Add local tracks to peer connection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
        console.log('[VideoCall] Added local track:', track.kind);
      });

      // Create and send offer
      console.log('[VideoCall] Creating offer...');
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      
      console.log('[VideoCall] Offer created:', {
        type: offer.type,
        sdpLength: offer.sdp?.length,
        sdpPreview: offer.sdp?.substring(0, 200),
      });
      
      await pc.setLocalDescription(offer);
      console.log('[VideoCall] Local description set, signaling state:', pc.signalingState);

      console.log('[VideoCall] Sending offer to:', otherUser?.userId);
      wsClient.send({
        action: 'videoCall',
        type: 'offer',
        conversationId,
        targetUserId: otherUser?.userId,
        offer: {
          type: offer.type,
          sdp: offer.sdp,
        },
      });
      
      console.log('[VideoCall] Offer sent, waiting for answer...');
    } catch (error) {
      console.error('[VideoCall] Error starting call:', error);
      setCallState('ended');
      setTimeout(onClose, 1500);
    }
  }, [conversationId, otherUser?.userId, initLocalStream, createPeerConnection, onClose]);

  // Answer incoming call (receiver)
  const answerCall = useCallback(async () => {
    try {
      console.log('[VideoCall] Answering incoming call...');
      setCallState('connecting');
      
      // Use the initialOffer passed from ChatLayout, or fallback to pendingOfferRef
      const offerToUse = initialOffer || pendingOfferRef.current;
      
      if (!offerToUse) {
        console.error('[VideoCall] No offer available to answer!');
        setCallState('ended');
        setTimeout(onClose, 1500);
        return;
      }
      
      console.log('[VideoCall] Offer to use:', {
        type: offerToUse.type,
        sdpLength: offerToUse.sdp?.length,
        sdpPreview: offerToUse.sdp?.substring(0, 200),
      });
      
      console.log('[VideoCall] Creating peer connection first...');
      const pc = createPeerConnection();
      
      // IMPORTANT: Set remote description FIRST before adding local tracks
      // This allows the peer connection to know what tracks to expect
      console.log('[VideoCall] Setting remote description (offer)...');
      await pc.setRemoteDescription(new RTCSessionDescription(offerToUse));
      console.log('[VideoCall] Remote description set successfully, signaling state:', pc.signalingState);
      
      // Check what transceivers/receivers we have after setting remote description
      const receivers = pc.getReceivers();
      console.log('[VideoCall] Receivers after setRemoteDescription:', receivers.length);
      receivers.forEach((receiver, i) => {
        console.log(`[VideoCall] Receiver ${i}: kind=${receiver.track?.kind}, readyState=${receiver.track?.readyState}`);
      });
      
      const transceivers = pc.getTransceivers();
      console.log('[VideoCall] Transceivers after setRemoteDescription:', transceivers.length);
      transceivers.forEach((transceiver, i) => {
        console.log(`[VideoCall] Transceiver ${i}: direction=${transceiver.direction}, currentDirection=${transceiver.currentDirection}`);
      });
      
      // Now get local stream and add tracks
      console.log('[VideoCall] Getting local media stream...');
      const stream = await initLocalStream();

      // Add local tracks to peer connection AFTER setting remote description
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
        console.log('[VideoCall] Added local track:', track.kind);
      });
      
      // Process any pending ICE candidates now that we have remote description
      await processPendingIceCandidates();
      
      // Create and send answer
      console.log('[VideoCall] Creating answer...');
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('[VideoCall] Created and set local answer, signaling state:', pc.signalingState);
      console.log('[VideoCall] Answer created:', {
        type: answer.type,
        sdpLength: answer.sdp?.length,
      });

      console.log('[VideoCall] Sending answer to caller:', callerId);
      wsClient.send({
        action: 'videoCall',
        type: 'answer',
        conversationId,
        targetUserId: callerId,
        answer: {
          type: answer.type,
          sdp: answer.sdp,
        },
      });
      
      pendingOfferRef.current = null;
      console.log('[VideoCall] Answer sent successfully');
    } catch (error) {
      console.error('[VideoCall] Error answering call:', error);
      endCall();
    }
  }, [conversationId, callerId, initialOffer, initLocalStream, createPeerConnection, processPendingIceCandidates, endCall, onClose]);

  // Decline incoming call
  const declineCall = useCallback(() => {
    console.log('[VideoCall] Declining call...');
    wsClient.send({
      action: 'videoCall',
      type: 'decline',
      conversationId,
      targetUserId: callerId,
    });
    onClose();
  }, [conversationId, callerId, onClose]);

  // Toggle video
  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  };

  // Toggle audio
  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  };

  // Toggle remote audio
  const toggleRemoteAudio = () => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.muted = !remoteVideoRef.current.muted;
      setIsRemoteAudioEnabled(!remoteVideoRef.current.muted);
    }
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Switch camera (for mobile)
  const switchCamera = async () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        const constraints = videoTrack.getConstraints();
        const currentFacingMode = (constraints.facingMode as string) || 'user';
        const newFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
        
        try {
          const newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: newFacingMode },
            audio: false,
          });
          
          const newVideoTrack = newStream.getVideoTracks()[0];
          const sender = peerConnectionRef.current?.getSenders().find(s => s.track?.kind === 'video');
          
          if (sender) {
            await sender.replaceTrack(newVideoTrack);
          }
          
          videoTrack.stop();
          localStreamRef.current.removeTrack(videoTrack);
          localStreamRef.current.addTrack(newVideoTrack);
          
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
        } catch (error) {
          console.error('[VideoCall] Error switching camera:', error);
        }
      }
    }
  };

  // Handle WebSocket messages for video call signaling
  useEffect(() => {
    const handleVideoCallMessage = (message: { type: string; data: unknown }) => {
      const data = message.data as Record<string, unknown>;
      console.log('[VideoCall] Received signal:', data.type);
      
      switch (data.type) {
        case 'offer':
          handleOffer(data.offer as RTCSessionDescriptionInit);
          break;
        case 'answer':
          handleAnswer(data.answer as RTCSessionDescriptionInit);
          break;
        case 'ice-candidate':
          handleIceCandidate(data.candidate as RTCIceCandidateInit);
          break;
        case 'end':
        case 'decline':
          if (!isCallEndedRef.current) {
            isCallEndedRef.current = true;
            setCallState('ended');
            setTimeout(onClose, 1500);
          }
          break;
      }
    };

    const handleOffer = async (offer: RTCSessionDescriptionInit) => {
      console.log('[VideoCall] Received offer');
      // Store the offer for when user answers
      pendingOfferRef.current = offer;
    };

    const handleAnswer = async (answer: RTCSessionDescriptionInit) => {
      console.log('[VideoCall] Received answer, current signaling state:', peerConnectionRef.current?.signalingState);
      const pc = peerConnectionRef.current;
      if (!pc) {
        console.warn('[VideoCall] No peer connection for answer');
        return;
      }
      
      // Only set remote description if we're in the right state
      if (pc.signalingState !== 'have-local-offer') {
        console.warn('[VideoCall] Cannot set answer, wrong signaling state:', pc.signalingState);
        return;
      }
      
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        console.log('[VideoCall] Set remote description (answer) successfully');
        // Process any pending ICE candidates
        await processPendingIceCandidates();
      } catch (error) {
        console.error('[VideoCall] Error setting remote description:', error);
      }
    };

    const handleIceCandidate = async (candidate: RTCIceCandidateInit) => {
      const pc = peerConnectionRef.current;
      
      // If no peer connection or no remote description yet, queue the candidate
      if (!pc) {
        console.log('[VideoCall] Queuing ICE candidate (no peer connection yet)');
        pendingIceCandidatesRef.current.push(candidate);
        return;
      }
      
      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        console.log('[VideoCall] Queuing ICE candidate (no remote description yet)');
        pendingIceCandidatesRef.current.push(candidate);
        return;
      }
      
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('[VideoCall] Added ICE candidate successfully');
      } catch (error) {
        console.error('[VideoCall] Error adding ICE candidate:', error);
        // Queue it for later retry
        pendingIceCandidatesRef.current.push(candidate);
      }
    };

    const unsubscribe = wsClient.on('VIDEO_CALL', handleVideoCallMessage);

    return () => {
      unsubscribe();
    };
  }, [onClose, processPendingIceCandidates]);

  // Auto-start call if outgoing (not incoming), or auto-answer if incoming with initialOffer
  useEffect(() => {
    if (!isIncoming && callState === 'idle') {
      startCall();
    }
  }, [isIncoming, callState, startCall]);

  // Auto-answer incoming call when we have the offer (user already clicked Answer in modal)
  useEffect(() => {
    if (isIncoming && initialOffer && callState === 'ringing') {
      console.log('[VideoCall] Auto-answering with initialOffer');
      answerCall();
    }
  }, [isIncoming, initialOffer, callState, answerCall]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      console.log('[VideoCall] Component unmounting, cleaning up...');
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      peerConnectionRef.current?.close();
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] bg-neutral-900 flex flex-col"
    >
      {/* Header - Responsive */}
      <div className="absolute top-0 left-0 right-0 z-10 p-2 sm:p-3 md:p-4 bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="avatar placeholder">
              <div className="bg-primary text-primary-content rounded-full w-9 h-9 sm:w-10 sm:h-10 md:w-12 md:h-12">
                {otherUser?.avatarUrl ? (
                  <img src={otherUser.avatarUrl} alt={otherUser.name} className="rounded-full" />
                ) : (
                  <span className="text-sm sm:text-base md:text-lg">{otherUser && getInitials(otherUser.name)}</span>
                )}
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-white text-sm sm:text-base md:text-lg truncate max-w-[120px] xs:max-w-[150px] sm:max-w-none">{otherUser?.name || 'Unknown'}</h3>
              <p className="text-xs sm:text-sm text-white/70">
                {callState === 'calling' && 'Calling...'}
                {callState === 'ringing' && 'Incoming call...'}
                {callState === 'connecting' && 'Connecting...'}
                {callState === 'connected' && formatDuration(callDuration)}
                {callState === 'ended' && 'Call ended'}
              </p>
            </div>
          </div>
          
          {/* Connection quality indicator */}
          {(callState === 'connected' || callState === 'connecting') && (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className={`flex gap-0.5 ${
                connectionQuality === 'good' ? 'text-success' :
                connectionQuality === 'medium' ? 'text-warning' : 'text-error'
              }`}>
                <div className={`w-1 h-2 rounded-full ${connectionQuality !== 'poor' ? 'bg-current' : 'bg-current/30'}`}></div>
                <div className={`w-1 h-3 rounded-full ${connectionQuality === 'good' ? 'bg-current' : 'bg-current/30'}`}></div>
                <div className={`w-1 h-4 rounded-full ${connectionQuality === 'good' ? 'bg-current' : 'bg-current/30'}`}></div>
              </div>
              <button
                onClick={toggleFullscreen}
                className="btn btn-ghost btn-xs sm:btn-sm btn-circle text-white hover:bg-white/20 hidden sm:flex"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" /> : <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Video Area */}
      <div className="flex-1 relative bg-neutral-900">
        {/* Remote Video (Full screen) - show as soon as we have a stream */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-cover ${!hasRemoteStream ? 'hidden' : ''}`}
        />

        {/* Placeholder when no remote video - only hide when we have remote stream */}
        {!hasRemoteStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-neutral-800 to-neutral-900 px-4">
            <div className="relative mb-4 sm:mb-6">
              <div className="avatar placeholder">
                <div className="bg-gradient-to-br from-primary to-secondary text-primary-content rounded-full w-24 h-24 sm:w-28 sm:h-28 md:w-36 md:h-36 shadow-2xl">
                  {otherUser?.avatarUrl ? (
                    <img src={otherUser.avatarUrl} alt={otherUser.name} className="rounded-full" />
                  ) : (
                    <span className="text-3xl sm:text-4xl md:text-5xl font-bold">{otherUser && getInitials(otherUser.name)}</span>
                  )}
                </div>
              </div>
              {/* Pulsing rings for calling state */}
              {(callState === 'calling' || callState === 'connecting') && (
                <>
                  <div className="absolute inset-0 rounded-full border-4 border-primary/30 animate-ping"></div>
                  <div className="absolute -inset-4 rounded-full border-2 border-primary/20 animate-pulse"></div>
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-1 sm:mb-2 text-center truncate max-w-[80vw]">{otherUser?.name}</h2>
            <p className="text-white/60 text-sm sm:text-base md:text-lg">
              {callState === 'calling' && (
                <span className="flex items-center gap-2 sm:gap-3">
                  <span className="loading loading-ring loading-md sm:loading-lg"></span>
                  Calling...
                </span>
              )}
              {callState === 'ringing' && 'Incoming video call'}
              {callState === 'connecting' && (
                <span className="flex items-center gap-2 sm:gap-3">
                  <span className="loading loading-spinner loading-sm sm:loading-md"></span>
                  Connecting...
                </span>
              )}
              {callState === 'ended' && 'Call ended'}
            </p>
          </div>
        )}

        {/* Local Video (Picture-in-picture) - Responsive */}
        <div className={`absolute bottom-24 sm:bottom-28 right-2 sm:right-4 w-20 h-28 xs:w-24 xs:h-32 sm:w-32 sm:h-44 md:w-40 md:h-56 rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 transition-all ${callState === 'ringing' ? 'hidden' : ''}`}>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover mirror ${!isVideoEnabled ? 'hidden' : ''}`}
            style={{ transform: 'scaleX(-1)' }}
          />
          {!isVideoEnabled && (
            <div className="w-full h-full bg-neutral-800 flex items-center justify-center">
              <div className="avatar placeholder">
                <div className="bg-primary text-primary-content rounded-full w-10 h-10 sm:w-12 sm:h-12 md:w-16 md:h-16">
                  <span className="text-sm sm:text-base md:text-xl">{user && getInitials(user.name)}</span>
                </div>
              </div>
            </div>
          )}
          {/* Video off indicator */}
          {!isVideoEnabled && (
            <div className="absolute bottom-1 left-1 sm:bottom-2 sm:left-2 bg-error/80 rounded-full p-0.5 sm:p-1">
              <VideoOff className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-white" />
            </div>
          )}
        </div>
      </div>

      {/* Controls - Responsive */}
      <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 md:p-6 bg-gradient-to-t from-black/80 via-black/50 to-transparent">
        {callState === 'ringing' ? (
          /* Incoming call controls - Responsive */
          <div className="flex items-center justify-center gap-8 sm:gap-10 md:gap-12">
            <div className="flex flex-col items-center gap-1.5 sm:gap-2">
              <button
                onClick={declineCall}
                className="btn btn-circle w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-error hover:bg-error/80 border-none text-white shadow-lg shadow-error/30"
              >
                <PhoneOff className="h-5 w-5 sm:h-6 sm:w-6 md:h-8 md:w-8" />
              </button>
              <span className="text-white/70 text-xs sm:text-sm">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 sm:gap-2">
              <button
                onClick={answerCall}
                className="btn btn-circle w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-success hover:bg-success/80 border-none text-white shadow-lg shadow-success/30 animate-pulse"
              >
                <Phone className="h-5 w-5 sm:h-6 sm:w-6 md:h-8 md:w-8" />
              </button>
              <span className="text-white/70 text-xs sm:text-sm">Accept</span>
            </div>
          </div>
        ) : (
          /* In-call controls - Responsive */
          <div className="flex items-center justify-center gap-2 xs:gap-3 sm:gap-4">
            <button
              onClick={toggleAudio}
              className={`btn btn-circle w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 ${
                isAudioEnabled ? 'bg-white/20 hover:bg-white/30' : 'bg-error hover:bg-error/80'
              } border-none text-white backdrop-blur-sm`}
              title={isAudioEnabled ? 'Mute' : 'Unmute'}
            >
              {isAudioEnabled ? <Mic className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" /> : <MicOff className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />}
            </button>
            
            <button
              onClick={toggleVideo}
              className={`btn btn-circle w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 ${
                isVideoEnabled ? 'bg-white/20 hover:bg-white/30' : 'bg-error hover:bg-error/80'
              } border-none text-white backdrop-blur-sm`}
              title={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
            >
              {isVideoEnabled ? <Video className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" /> : <VideoOff className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />}
            </button>

            <button
              onClick={endCall}
              className="btn btn-circle w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-error hover:bg-error/80 border-none text-white shadow-lg shadow-error/30"
              title="End call"
            >
              <PhoneOff className="h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7" />
            </button>

            <button
              onClick={toggleRemoteAudio}
              className={`btn btn-circle w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 ${
                isRemoteAudioEnabled ? 'bg-white/20 hover:bg-white/30' : 'bg-warning hover:bg-warning/80'
              } border-none text-white backdrop-blur-sm hidden xs:flex`}
              title={isRemoteAudioEnabled ? 'Mute speaker' : 'Unmute speaker'}
            >
              {isRemoteAudioEnabled ? <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" /> : <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />}
            </button>

            <button
              onClick={switchCamera}
              className="btn btn-circle w-10 h-10 sm:w-12 sm:h-12 bg-white/20 hover:bg-white/30 border-none text-white backdrop-blur-sm sm:hidden"
              title="Switch camera"
            >
              <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoCall;
