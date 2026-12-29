import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientToServerMessage, ServerToClientMessage } from '../types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

interface PeerEntry {
  peerId: string;
  pc: RTCPeerConnection;
  sender: RTCRtpSender | null;
  audioEl: HTMLAudioElement;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  webrtcConnected: boolean;
  remoteAudioPlaying: boolean;
  lastOutboundBytes: number;
  outboundFlowing: boolean;
  lastInboundBytes: number;
  inboundFlowing: boolean;
}

interface UseRoomVoiceOptions {
  roomId: string;
  userId: string;
  isSeated: boolean;
  isMuted: boolean;
  speakerOn: boolean;
  peerIds: string[];
  connectionStatus?: 'connecting' | 'connected' | 'disconnected';
  onSetSpeaking: (isSpeaking: boolean) => void;
  sendSignal: (msg: ClientToServerMessage) => void;
  subscribeRtc: (handler: (msg: ServerToClientMessage) => void) => () => void;
}

function downsampleToInt16(input: Float32Array, inputRate: number, targetRate = 16000): Int16Array {
  if (inputRate <= targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / targetRate;
  const newLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const avg = count > 0 ? sum / count : input[start] ?? 0;
    const s = Math.max(-1, Math.min(1, avg));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const out = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    out[i] = int16[i] / 0x8000;
  }
  return out;
}

export function useRoomVoice({
  roomId,
  userId,
  isSeated,
  isMuted,
  speakerOn,
  peerIds,
  connectionStatus = 'connected',
  onSetSpeaking,
  sendSignal,
  subscribeRtc,
}: UseRoomVoiceOptions) {
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micActive, setMicActive] = useState(false);

  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const pcmScheduleRef = useRef<Map<string, number>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const localTrackRef = useRef<MediaStreamTrack | null>(null);
  const speakerOnRef = useRef(speakerOn);
  const roomIdRef = useRef(roomId);
  const userIdRef = useRef(userId);
  const sendSignalRef = useRef(sendSignal);
  const playCtxRef = useRef<AudioContext | null>(null);
  const playGainRef = useRef<GainNode | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);

  speakerOnRef.current = speakerOn;
  roomIdRef.current = roomId;
  userIdRef.current = userId;
  sendSignalRef.current = sendSignal;

  const getPlaybackCtx = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!playCtxRef.current || playCtxRef.current.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = speakerOnRef.current ? 1 : 0;
      gain.connect(ctx.destination);
      playCtxRef.current = ctx;
      playGainRef.current = gain;
    }
    return playCtxRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    let anyBlocked = false;

    const ctx = getPlaybackCtx();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              setAudioBlocked(false);
            }
          })
          .catch(() => {
            setAudioBlocked(true);
          });
        anyBlocked = true;
      }
      if (playGainRef.current) {
        playGainRef.current.gain.setTargetAtTime(
          speakerOnRef.current ? 1 : 0,
          ctx.currentTime,
          0.015
        );
      }
    }

    if (micCtxRef.current && micCtxRef.current.state === 'suspended') {
      void micCtxRef.current.resume().catch(() => {});
    }

    for (const peer of peersRef.current.values()) {
      peer.audioEl.muted = !speakerOnRef.current;
      peer.audioEl.volume = speakerOnRef.current ? 1 : 0;
      if (peer.audioEl.srcObject) {
        void peer.audioEl
          .play()
          .then(() => {
            peer.remoteAudioPlaying = true;
          })
          .catch(() => {
            peer.remoteAudioPlaying = false;
            setAudioBlocked(true);
          });
      }
    }

    if (!anyBlocked && (!ctx || ctx.state === 'running')) {
      setAudioBlocked(false);
    }
  }, [getPlaybackCtx]);

  // Continuously unlock audio on user interactions whenever any AudioContext or element needs gesture activation
  useEffect(() => {
    const handleInteraction = () => {
      const ctxSuspended = playCtxRef.current?.state === 'suspended';
      const micSuspended = micCtxRef.current?.state === 'suspended';
      let hasPausedPeerAudio = false;
      for (const peer of peersRef.current.values()) {
        if (peer.audioEl.srcObject && peer.audioEl.paused && speakerOnRef.current) {
          hasPausedPeerAudio = true;
          break;
        }
      }
      if (ctxSuspended || micSuspended || hasPausedPeerAudio || !playCtxRef.current) {
        unlockAudio();
      }
    };
    window.addEventListener('pointerdown', handleInteraction, { passive: true });
    window.addEventListener('touchstart', handleInteraction, { passive: true });
    window.addEventListener('click', handleInteraction, { passive: true });
    window.addEventListener('keydown', handleInteraction, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
  }, [unlockAudio]);

  // Apply Speaker mute/unmute across all remote WebRTC audio tags + fallback gain node
  useEffect(() => {
    for (const peer of peersRef.current.values()) {
      peer.audioEl.muted = !speakerOn;
      peer.audioEl.volume = speakerOn ? 1 : 0;
      if (speakerOn && peer.audioEl.srcObject) {
        void peer.audioEl
          .play()
          .then(() => {
            peer.remoteAudioPlaying = true;
          })
          .catch(() => {
            peer.remoteAudioPlaying = false;
            setAudioBlocked(true);
          });
      }
    }
    if (playGainRef.current && playCtxRef.current) {
      playGainRef.current.gain.setTargetAtTime(
        speakerOn ? 1 : 0,
        playCtxRef.current.currentTime,
        0.02
      );
      if (speakerOn && playCtxRef.current.state === 'suspended') {
        void playCtxRef.current
          .resume()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      }
    }
  }, [speakerOn]);

  const sendOfferForEntry = useCallback(async (entry: PeerEntry, iceRestart = false) => {
    if (userIdRef.current >= entry.peerId) return;
    if (entry.makingOffer) return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
      if (entry.pc.signalingState !== 'stable' && !iceRestart) {
        // Still try updating if we have-local-offer
        if (entry.pc.localDescription) {
          sendSignalRef.current({
            type: 'rtc:offer',
            roomId: roomIdRef.current,
            targetUserId: entry.peerId,
            sdp: {
              type: entry.pc.localDescription.type,
              sdp: entry.pc.localDescription.sdp,
            },
          });
        }
        return;
      }
      await entry.pc.setLocalDescription(offer);
      const desc = entry.pc.localDescription;
      if (desc) {
        sendSignalRef.current({
          type: 'rtc:offer',
          roomId: roomIdRef.current,
          targetUserId: entry.peerId,
          sdp: {
            type: desc.type,
            sdp: desc.sdp,
          },
        });
      }
    } catch {
      // Fallback WebSocket PCM relay handles audio seamlessly
    } finally {
      entry.makingOffer = false;
    }
  }, []);

  const createOrGetPeer = useCallback(
    (peerId: string): PeerEntry | null => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;
      if (typeof RTCPeerConnection === 'undefined' || !peerId || peerId === userIdRef.current) {
        return null;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.muted = !speakerOnRef.current;
      audioEl.volume = speakerOnRef.current ? 1 : 0;
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);

      // Keep 1 bidirectional audio transceiver so mute/unmute swaps track without renegotiation
      const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
      const sender = transceiver.sender;
      if (localTrackRef.current) {
        void sender.replaceTrack(localTrackRef.current).catch(() => {});
      }

      const entry: PeerEntry = {
        peerId,
        pc,
        sender,
        audioEl,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
        webrtcConnected: false,
        remoteAudioPlaying: false,
        lastOutboundBytes: 0,
        outboundFlowing: false,
        lastInboundBytes: 0,
        inboundFlowing: false,
      };

      const tryPlayRemote = () => {
        if (!speakerOnRef.current) return;
        audioEl.muted = false;
        audioEl.volume = 1;
        void audioEl
          .play()
          .then(() => {
            entry.remoteAudioPlaying = true;
            if (!playCtxRef.current || playCtxRef.current.state === 'running') {
              setAudioBlocked(false);
            }
          })
          .catch(() => {
            entry.remoteAudioPlaying = false;
            setAudioBlocked(true);
          });
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] || new MediaStream([event.track]);
        audioEl.srcObject = stream;
        event.track.onunmute = () => {
          tryPlayRemote();
        };
        event.track.onended = () => {
          entry.remoteAudioPlaying = false;
        };
        tryPlayRemote();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignalRef.current({
            type: 'rtc:ice',
            roomId: roomIdRef.current,
            targetUserId: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      const updateConnectedState = () => {
        const ice = pc.iceConnectionState;
        const conn = pc.connectionState;
        entry.webrtcConnected =
          ice === 'connected' || ice === 'completed' || conn === 'connected';
        if (!entry.webrtcConnected) {
          entry.outboundFlowing = false;
          entry.inboundFlowing = false;
        }
        if (ice === 'failed') {
          void sendOfferForEntry(entry, true);
        }
      };

      pc.oniceconnectionstatechange = updateConnectedState;
      pc.onconnectionstatechange = updateConnectedState;

      pc.onnegotiationneeded = () => {
        if (userIdRef.current >= peerId) return;
        if (entry.pc.signalingState !== 'stable') return;
        void sendOfferForEntry(entry, false);
      };

      peersRef.current.set(peerId, entry);
      return entry;
    },
    [sendOfferForEntry]
  );

  const triggerOfferIfInitiator = useCallback(
    async (peerId: string, forceResend = false) => {
      const entry = createOrGetPeer(peerId);
      if (!entry) return;
      if (userIdRef.current >= peerId) return;

      if (forceResend && !entry.webrtcConnected) {
        if (entry.pc.signalingState === 'have-local-offer' && entry.pc.localDescription) {
          sendSignalRef.current({
            type: 'rtc:offer',
            roomId: roomIdRef.current,
            targetUserId: peerId,
            sdp: {
              type: entry.pc.localDescription.type,
              sdp: entry.pc.localDescription.sdp,
            },
          });
          return;
        }
        if (entry.pc.signalingState === 'stable') {
          await sendOfferForEntry(entry, true);
          return;
        }
      }

      if (entry.makingOffer || entry.pc.signalingState !== 'stable') return;
      if (entry.pc.localDescription) return;
      await sendOfferForEntry(entry, false);
    },
    [createOrGetPeer, sendOfferForEntry]
  );

  // Periodically check WebRTC RTP byte counters so we know whether real audio is flowing over P2P
  useEffect(() => {
    const timer = window.setInterval(async () => {
      for (const entry of peersRef.current.values()) {
        if (!entry.webrtcConnected) {
          entry.outboundFlowing = false;
          entry.inboundFlowing = false;
          continue;
        }
        try {
          const stats = await entry.pc.getStats();
          stats.forEach((report) => {
            if (report.type === 'outbound-rtp' && report.kind === 'audio') {
              const bytes = Number(report.bytesSent || 0);
              entry.outboundFlowing = bytes > entry.lastOutboundBytes;
              entry.lastOutboundBytes = bytes;
            }
            if (report.type === 'inbound-rtp' && report.kind === 'audio') {
              const bytes = Number(report.bytesReceived || 0);
              entry.inboundFlowing = bytes > entry.lastInboundBytes;
              entry.lastInboundBytes = bytes;
            }
          });
        } catch {
          // Ignore transient stats errors
        }
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  // Maintain active peer pool synced with room seats & listeners
  const peerIdsKey = peerIds.slice().sort().join('|');
  useEffect(() => {
    const activeSet = new Set(peerIds.filter((id) => id && id !== userId));

    // Close peers who left the room
    for (const [id, entry] of peersRef.current.entries()) {
      if (!activeSet.has(id)) {
        entry.pc.close();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
        peersRef.current.delete(id);
        pcmScheduleRef.current.delete(id);
      }
    }

    // Create & initiate connections to all active peers in room
    for (const id of activeSet) {
      createOrGetPeer(id);
      void triggerOfferIfInitiator(id);
    }
  }, [roomId, userId, peerIdsKey, createOrGetPeer, triggerOfferIfInitiator]);

  // Announce readiness upon entering room or when WebSocket reconnects
  useEffect(() => {
    if (connectionStatus === 'connected') {
      sendSignal({ type: 'rtc:ready', roomId });
    }
  }, [roomId, connectionStatus, sendSignal]);

  // Handle incoming WebRTC signaling + PCM fallback audio
  useEffect(() => {
    const unsubscribe = subscribeRtc(async (msg) => {
      if (!('roomId' in msg) || msg.roomId !== roomIdRef.current) return;

      if (msg.type === 'rtc:peerReady') {
        if (msg.userId === userIdRef.current) return;
        const entry = createOrGetPeer(msg.userId);
        if (entry) {
          void triggerOfferIfInitiator(msg.userId, true);
        }
        return;
      }

      if (msg.type === 'rtc:offer') {
        const entry = createOrGetPeer(msg.fromUserId);
        if (!entry) return;
        const polite = userIdRef.current < msg.fromUserId;
        const offerCollision =
          msg.sdp.type === 'offer' &&
          (entry.makingOffer || entry.pc.signalingState !== 'stable');
        entry.ignoreOffer = !polite && offerCollision;
        if (entry.ignoreOffer) return;

        try {
          if (offerCollision && polite) {
            await entry.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
          }
          await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const cand of entry.pendingCandidates) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          entry.pendingCandidates = [];

          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          if (entry.pc.localDescription) {
            sendSignalRef.current({
              type: 'rtc:answer',
              roomId: roomIdRef.current,
              targetUserId: msg.fromUserId,
              sdp: {
                type: entry.pc.localDescription.type,
                sdp: entry.pc.localDescription.sdp,
              },
            });
          }
        } catch {
          // Ignore invalid SDP races cleanly
        }
        return;
      }

      if (msg.type === 'rtc:answer') {
        const entry = peersRef.current.get(msg.fromUserId);
        if (!entry) return;
        try {
          if (entry.pc.signalingState === 'have-local-offer') {
            await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            for (const cand of entry.pendingCandidates) {
              await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            entry.pendingCandidates = [];
          }
        } catch {
          // Ignore duplicate answers
        }
        return;
      }

      if (msg.type === 'rtc:ice') {
        const entry = createOrGetPeer(msg.fromUserId);
        if (!entry) return;
        if (entry.ignoreOffer) return;
        if (!entry.pc.remoteDescription) {
          entry.pendingCandidates.push(msg.candidate);
          return;
        }
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch {
          // Ignore benign stale ICE candidates
        }
        return;
      }

      if (msg.type === 'voice:pcm') {
        if (!speakerOnRef.current) return;
        if (msg.fromUserId === userIdRef.current) return;

        // Avoid echo: skip PCM relay only when WebRTC audio from this exact peer is verified playing
        const peer = peersRef.current.get(msg.fromUserId);
        if (
          peer &&
          peer.webrtcConnected &&
          peer.inboundFlowing &&
          peer.remoteAudioPlaying &&
          !peer.audioEl.paused &&
          !peer.audioEl.muted
        ) {
          return;
        }

        const ctx = getPlaybackCtx();
        const gain = playGainRef.current;
        if (!ctx || !gain) return;

        if (ctx.state === 'suspended') {
          setAudioBlocked(true);
          void ctx
            .resume()
            .then(() => {
              if (ctx.state === 'running') {
                setAudioBlocked(false);
              }
            })
            .catch(() => {
              setAudioBlocked(true);
            });
          return;
        }
        setAudioBlocked(false);

        try {
          const samples = base64ToFloat32(msg.pcmBase64);
          if (samples.length === 0) return;
          const buffer = ctx.createBuffer(1, samples.length, msg.sampleRate || 16000);
          buffer.copyToChannel(new Float32Array(samples), 0);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(gain);

          const now = ctx.currentTime;
          const prevNext = pcmScheduleRef.current.get(msg.fromUserId) ?? 0;
          // Keep jitter buffer tight (20ms..320ms ahead) so voices stay live and never overlap
          let startAt = prevNext;
          if (startAt < now + 0.015 || startAt > now + 0.35) {
            startAt = now + 0.03;
          }
          source.start(startAt);
          pcmScheduleRef.current.set(msg.fromUserId, startAt + buffer.duration);
        } catch {
          // Ignore malformed audio packets safely
        }
      }
    });

    return unsubscribe;
  }, [subscribeRtc, createOrGetPeer, triggerOfferIfInitiator, getPlaybackCtx]);

  // Capture local microphone, stream via WebRTC + PCM fallback, and animate speaking ring
  useEffect(() => {
    if (!isSeated || isMuted) {
      onSetSpeaking(false);
      setMicActive(false);
      setMicError(null);
      localTrackRef.current = null;
      for (const peer of peersRef.current.values()) {
        if (peer.sender) {
          void peer.sender.replaceTrack(null).catch(() => {});
        }
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let micCtx: AudioContext | null = null;
    let processor: ScriptProcessorNode | null = null;
    let zeroGain: GainNode | null = null;
    let rafId = 0;
    let lastSpeaking = false;
    let hangoverUntil = 0;

    const startMic = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicError('Microphone is not supported in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const micTrack = stream.getAudioTracks()[0] ?? null;
        localStreamRef.current = stream;
        localTrackRef.current = micTrack;
        setMicError(null);
        setMicActive(true);

        // Attach live mic track immediately onto all active peer senders
        if (micTrack) {
          for (const peer of peersRef.current.values()) {
            if (peer.sender) {
              void peer.sender.replaceTrack(micTrack).catch(() => {});
            }
          }
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        micCtx = new AudioCtx();
        micCtxRef.current = micCtx;
        if (micCtx.state === 'suspended') {
          void micCtx.resume().catch(() => {});
        }

        const source = micCtx.createMediaStreamSource(stream);
        const analyser = micCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        // ScriptProcessor sends real-time 16kHz PCM whenever any room peer lacks confirmed P2P WebRTC audio
        processor = micCtx.createScriptProcessor(2048, 1, 1);
        zeroGain = micCtx.createGain();
        zeroGain.gain.value = 0;
        source.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(micCtx.destination);

        processor.onaudioprocess = (ev) => {
          if (cancelled || !micCtx) return;

          // Ensure PCM relay stays active unless every connected peer has confirmed WebRTC audio flowing
          let allPeersWebRtcFlowing = peersRef.current.size > 0;
          for (const peer of peersRef.current.values()) {
            if (!peer.webrtcConnected || !peer.outboundFlowing) {
              allPeersWebRtcFlowing = false;
              break;
            }
          }
          if (allPeersWebRtcFlowing) return;

          const input = ev.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < input.length; i++) {
            sumSq += input[i] * input[i];
          }
          const rms = Math.sqrt(sumSq / input.length);
          const nowMs = performance.now();
          if (rms >= 0.0012) {
            hangoverUntil = nowMs + 350;
          } else if (nowMs > hangoverUntil) {
            return;
          }

          const int16 = downsampleToInt16(input, micCtx.sampleRate, 16000);
          const b64 = int16ToBase64(int16);
          sendSignalRef.current({
            type: 'voice:pcm',
            roomId: roomIdRef.current,
            sampleRate: 16000,
            pcmBase64: b64,
          });
        };

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const speaking = avg > 8;
          if (speaking !== lastSpeaking) {
            lastSpeaking = speaking;
            onSetSpeaking(speaking);
          }
          rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch (err) {
        setMicActive(false);
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicError('Allow microphone permission in browser settings so others can hear you.');
        } else if (name === 'NotFoundError') {
          setMicError('No microphone detected on this device.');
        } else {
          setMicError('Could not access microphone. Tap Mute/Mic to retry.');
        }
      }
    };

    void startMic();

    return () => {
      cancelled = true;
      onSetSpeaking(false);
      setMicActive(false);
      if (rafId) cancelAnimationFrame(rafId);
      if (processor) {
        processor.onaudioprocess = null;
        processor.disconnect();
      }
      if (zeroGain) zeroGain.disconnect();
      localTrackRef.current = null;
      for (const peer of peersRef.current.values()) {
        if (peer.sender) {
          void peer.sender.replaceTrack(null).catch(() => {});
        }
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (micCtx) {
        if (micCtxRef.current === micCtx) micCtxRef.current = null;
        void micCtx.close();
      }
    };
  }, [isSeated, isMuted, onSetSpeaking]);

  // Final cleanup on room unmount
  useEffect(() => {
    return () => {
      for (const peer of peersRef.current.values()) {
        peer.pc.close();
        peer.audioEl.srcObject = null;
        peer.audioEl.remove();
      }
      peersRef.current.clear();
      pcmScheduleRef.current.clear();
      if (playCtxRef.current) {
        void playCtxRef.current.close();
        playCtxRef.current = null;
        playGainRef.current = null;
      }
    };
  }, []);

  return {
    audioBlocked,
    micError,
    micActive,
    unlockAudio,
  };
}
