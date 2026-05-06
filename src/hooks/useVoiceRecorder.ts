import { useState, useRef, useCallback, useEffect } from 'react';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { detectBestMimeType } from '../utils/mimeDetection';
import { updateExpense } from '../db/expenses';

interface UseVoiceRecorderOptions {
  expenseDeviceUuid: string;
}

type RecordingState = 'idle' | 'recording' | 'review';
type PermissionState = 'prompt' | 'granted' | 'denied';

interface UseVoiceRecorderReturn {
  state: RecordingState;
  permission: PermissionState;
  duration: number;
  error: string | null;
  audioBlob: Blob | null;
  audioMimeType: string | null;
  isPlaying: boolean;
  playbackProgress: number;
  audioLevels: number[];
  requestPermission: () => Promise<void>;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  reRecord: () => void;
  maxDurationReached: boolean;
  continueRecording: () => Promise<void>;
  togglePlayback: () => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
}

export function useVoiceRecorder({
  expenseDeviceUuid,
}: UseVoiceRecorderOptions): UseVoiceRecorderReturn {
  const { max_recording_duration_seconds } = useClientConfig();
  const [state, setState] = useState<RecordingState>('idle');
  const [permission, setPermission] = useState<PermissionState>('prompt');
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [maxDurationReached, setMaxDurationReached] = useState(false);
  const NUM_BARS = 7;
  const [audioLevels, setAudioLevels] = useState<number[]>(() => new Array(NUM_BARS).fill(0));

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mimeTypeRef = useRef<string>('');
  const chunksRef = useRef<Blob[]>([]);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const durationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const pointerIdRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const previousBlobRef = useRef<Blob | null>(null);

  const requestPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setPermission('granted');
      setError(null);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'NotAllowedError') {
        setPermission('denied');
        setError('recorder.error.permission_denied');
      } else if (err instanceof Error && err.name === 'NotFoundError') {
        setError('recorder.error.no_microphone');
      } else if (err instanceof Error && (err.name === 'NotReadableError' || err.name === 'AbortError')) {
        setError('recorder.error.mic_in_use');
      } else {
        setError('recorder.error.unsupported');
      }
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!mediaStreamRef.current) {
      await requestPermission();
      if (!mediaStreamRef.current) return;
    }

    const mimeType = mimeTypeRef.current || detectBestMimeType();
    mimeTypeRef.current = mimeType;
    chunksRef.current = [];

    try {
      const recorder = new MediaRecorder(mediaStreamRef.current, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const segmentBlob = new Blob(chunksRef.current, {
          type: mimeType || 'audio/webm',
        });
        const blob = previousBlobRef.current
          ? new Blob([previousBlobRef.current, segmentBlob], { type: mimeType || 'audio/webm' })
          : segmentBlob;
        previousBlobRef.current = null;
        const finalMimeType = mimeType || blob.type || 'audio/mp4';

        const recordingDuration = Date.now() - recordingStartTimeRef.current;
        if (recordingDuration >= 1000) {
          setAudioBlob(blob);
          setAudioMimeType(finalMimeType);

          (async () => {
            try {
              await updateExpense(expenseDeviceUuid, {
                audio_blob: blob,
                audio_mime_type: finalMimeType,
              });
            } catch (err) {
              if (err instanceof Error && err.name === 'QuotaExceeded') {
                setError('recorder.error.storage_full');
              }
            }
          })();

          setState('review');
        } else {
          setError('recorder.interrupted');
          setAudioBlob(null);
          setAudioMimeType(null);
          setState('idle');
        }
      };

      recorder.onerror = () => {
        setError('recorder.error.unsupported');
        setState('idle');
      };

      recordingStartTimeRef.current = Date.now();
      recorder.start();

      if ('vibrate' in navigator && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigator.vibrate(25);
      }

      // Set up Web Audio API AnalyserNode for real-time frequency visualization
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext();
        }
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.4;
        analyserRef.current = analyser;

        const source = ctx.createMediaStreamSource(mediaStreamRef.current!);
        source.connect(analyser);
        sourceRef.current = source;

        // frequencyBinCount = fftSize / 2 = 32 bins
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const binsPerBar = Math.floor(analyser.frequencyBinCount / NUM_BARS);

        const updateLevels = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);

          const levels = new Array(NUM_BARS);
          for (let bar = 0; bar < NUM_BARS; bar++) {
            const start = bar * binsPerBar;
            const end = start + binsPerBar;
            let sum = 0;
            for (let i = start; i < end && i < freqData.length; i++) {
              sum += freqData[i];
            }
            // Normalize 0-255 to 0-1, boost lower frequencies for voice
            const avg = sum / binsPerBar / 255;
            const boost = bar < 3 ? 2.5 : bar < 5 ? 1.8 : 1.2;
            levels[bar] = Math.min(1, avg * boost);
          }
          setAudioLevels(levels);
          animationFrameRef.current = requestAnimationFrame(updateLevels);
        };
        animationFrameRef.current = requestAnimationFrame(updateLevels);
      } catch {
        // Audio analysis is non-critical — recording works without it
      }

      if ('vibrate' in navigator && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigator.vibrate(50);
      }

      durationTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000);
        setDuration(elapsed);

        if (elapsed >= max_recording_duration_seconds) {
          setMaxDurationReached(true);
          stopRecording();
        }
      }, 1000);

      setDuration(0);
      setError(null);
      setState('recording');
    } catch {
      setError('recorder.error.unsupported');
      setState('idle');
    }
  }, [expenseDeviceUuid, requestPermission, max_recording_duration_seconds]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();

      if ('vibrate' in navigator && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigator.vibrate(25);
      }
    }

    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }

    // Stop audio level monitoring
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    analyserRef.current = null;
    setAudioLevels(new Array(NUM_BARS).fill(0));
  }, []);

  const reRecord = useCallback(async () => {
    previousBlobRef.current = null;
    setMaxDurationReached(false);
    (async () => {
      try {
        await updateExpense(expenseDeviceUuid, {
          audio_blob: null,
          audio_mime_type: null,
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'QuotaExceeded') {
          setError('recorder.error.storage_full');
          return;
        }
      }
    })();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setAudioBlob(null);
    setAudioMimeType(null);
    setDuration(0);
    setPlaybackProgress(0);
    setIsPlaying(false);
    setError(null);
    setState('idle');
  }, [expenseDeviceUuid]);

  const continueRecording = useCallback(async () => {
    if (audioBlob) {
      previousBlobRef.current = audioBlob;
    }
    setMaxDurationReached(false);
    setError(null);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
    setPlaybackProgress(0);
    setAudioBlob(null);
    setAudioMimeType(null);

    await startRecording();
  }, [audioBlob, startRecording]);

  const togglePlayback = useCallback(() => {
    if (!audioBlob) return;

    if (!audioRef.current) {
      const audio = new Audio(URL.createObjectURL(audioBlob));
      audioRef.current = audio;

      audio.ontimeupdate = () => {
        setPlaybackProgress(audio.currentTime / audio.duration);
      };

      audio.onended = () => {
        setIsPlaying(false);
        setPlaybackProgress(0);
      };
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  }, [audioBlob, isPlaying]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;

    holdTimerRef.current = setTimeout(() => {
      startRecording();
    }, 300);
  }, [startRecording]);

  const onPointerUp = useCallback(() => {
    pointerIdRef.current = null;

    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (state === 'recording') {
      stopRecording();
    }
  }, [state, stopRecording]);

  const onPointerCancel = useCallback(() => {
    pointerIdRef.current = null;

    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (state === 'recording') {
      stopRecording();
    }
  }, [state, stopRecording]);

  // One-time setup: MIME detection and permission check
  useEffect(() => {
    mimeTypeRef.current = detectBestMimeType();

    const checkPermission = async () => {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setPermission(result.state as PermissionState);
      } catch {
        setPermission('prompt');
      }
    };

    checkPermission();
  }, []);

  // Event listeners that depend on recording state
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && state === 'recording') {
        stopRecording();
      }
    };

    const handlePageHide = () => {
      if (state === 'recording') {
        stopRecording();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [state, stopRecording]);

  // Unmount-only cleanup for resources
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (durationTimerRef.current) {
        clearInterval(durationTimerRef.current);
      }
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  return {
    state,
    permission,
    duration,
    error,
    audioBlob,
    audioMimeType,
    isPlaying,
    playbackProgress,
    audioLevels,
    requestPermission,
    startRecording,
    stopRecording,
    reRecord,
    maxDurationReached,
    continueRecording,
    togglePlayback,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
  };
}
