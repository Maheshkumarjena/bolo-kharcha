'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Loader2, Mic, Send, Square } from 'lucide-react';

interface MicRecorderProps {
  onTranscript: (transcript: string) => Promise<void>;
  disabled?: boolean;
}

const MAX_RECORDING_SECONDS = 10;

function getBestSupportedMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return '';
  
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/m4a',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
  ];

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return '';
}

export function MicRecorder({ onTranscript, disabled = false }: MicRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [textInput, setTextInput] = useState('');
  const [statusText, setStatusText] = useState<string>('Hold or tap to speak');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const recordingStartedAtRef = useRef<number>(0);
  const isTouchRef = useRef<boolean>(false);

  const stopRecording = useCallback(async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        if (typeof mediaRecorderRef.current.requestData === 'function') {
          mediaRecorderRef.current.requestData();
        }
      } catch (e) {
        // Ignore if requestData not supported in some browser versions
      }
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setErrorMsg(null);
    setStatusText('Listening...');
    setRecordingTime(0);
    audioChunksRef.current = [];
    recordingStartedAtRef.current = Date.now();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getBestSupportedMimeType();

      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());

        const actualType = mediaRecorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: actualType });

        if (audioBlob.size < 1000) {
          setErrorMsg('Recording was too short or empty. Please hold the mic button while speaking.');
          setStatusText('Hold or tap to speak');
          return;
        }

        setIsProcessing(true);
        setStatusText('Transcribing audio...');

        try {
          const lowerType = actualType.toLowerCase();
          let ext = 'webm';
          if (lowerType.includes('mp4') || lowerType.includes('m4a') || lowerType.includes('aac') || lowerType.includes('3gpp')) {
            ext = 'm4a';
          } else if (lowerType.includes('wav')) {
            ext = 'wav';
          } else if (lowerType.includes('ogg')) {
            ext = 'ogg';
          }

          const durationSeconds = Math.max(1, Math.ceil((Date.now() - recordingStartedAtRef.current) / 1000));
          const formData = new FormData();
          formData.append('file', audioBlob, `speech.${ext}`);
          formData.append('duration_seconds', String(durationSeconds));

          const res = await fetch('/api/voice/transcribe', {
            method: 'POST',
            body: formData,
          });

          const json = await res.json();
          if (!res.ok || json.error) {
            throw new Error(json.error?.message || 'Failed to transcribe');
          }

          const transcript = json.data?.transcript;
          if (transcript) {
            setStatusText('Parsing expenses...');
            await onTranscript(transcript);
          } else {
            setErrorMsg("Couldn't hear clearly, please try again.");
          }
        } catch (err: any) {
          setErrorMsg(err.message || 'Transcription error occurred');
        } finally {
          setIsProcessing(false);
          setStatusText('Hold or tap to speak');
        }
      };

      mediaRecorder.start(100);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => {
          if (t >= MAX_RECORDING_SECONDS - 1) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }
          return t + 1;
        });
      }, 1000);
    } catch (err: any) {
      setErrorMsg('Microphone access denied or not available.');
      setStatusText('Mic unavailable');
    }
  }, [stopRecording, onTranscript]);

  // Spacebar Desktop Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (!isRecording && !isProcessing) {
          startRecording();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (isRecording) {
          stopRecording();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isRecording, isProcessing, startRecording, stopRecording]);

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;

    setErrorMsg(null);
    setIsProcessing(true);
    setStatusText('Parsing text...');

    try {
      await onTranscript(textInput.trim());
      setTextInput('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to process text');
    } finally {
      setIsProcessing(false);
      setStatusText('Hold or tap to speak');
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    isTouchRef.current = true;
    startRecording();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    stopRecording();
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isTouchRef.current) return;
    startRecording();
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (isTouchRef.current) return;
    stopRecording();
  };

  return (
    <div className="flex flex-col items-center space-y-5 w-full max-w-md mx-auto">
      {/* Error Message */}
      {errorMsg && (
        <div className="w-full p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Mic Button & Waveform Container */}
      <div className="flex flex-col items-center justify-center relative py-2">
        {/* Pulsing Waveform Ring when recording */}
        {isRecording && (
          <div className="absolute h-40 w-40 rounded-full bg-red-500/15 animate-pulse-wave pointer-events-none" />
        )}

        <button
          type="button"
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          disabled={disabled || isProcessing}
          className={`relative group h-28 w-28 rounded-full border transition-all duration-200 flex flex-col items-center justify-center cursor-pointer shadow-xl select-none ${
            isRecording
              ? 'mic-active-gradient border-red-400 scale-[1.03] shadow-red-500/25'
              : isProcessing
              ? 'bg-slate-900 border-brand-500/40 opacity-80'
              : 'mic-gradient border-brand-400/25 shadow-brand-500/20 hover:scale-[1.03] active:scale-[0.98]'
          }`}
        >
          <div className="h-full w-full rounded-full bg-slate-950/10 flex flex-col items-center justify-center space-y-1 text-slate-950 pointer-events-none">
            {isProcessing ? (
              <Loader2 className="h-9 w-9 text-white animate-spin" />
            ) : isRecording ? (
              <Square className="h-9 w-9 fill-white text-white animate-pulse" />
            ) : (
              <Mic className="h-9 w-9 stroke-[2.5] text-slate-950 transition-transform group-hover:scale-105" />
            )}
            <span className="text-[10px] font-black uppercase text-slate-950">
              {isRecording ? `${recordingTime}s` : isProcessing ? 'Working' : 'Speak'}
            </span>
          </div>
        </button>

        {/* Status text */}
        <p className="text-xs font-semibold text-slate-300 mt-3 flex items-center gap-1.5">
          {isRecording && <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />}
          {statusText}
        </p>
      </div>

      {/* Desktop Spacebar shortcut hint */}
      <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
        <kbd className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 text-[10px] font-mono">
          Space
        </kbd>
        <span>Hold spacebar anywhere to record</span>
      </div>

      {/* Text Fallback Box */}
      <form onSubmit={handleTextSubmit} className="w-full flex gap-2">
        <Input
          type="text"
          placeholder="Or type here: '40 ka breakfast aur 15 ka chai'"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={disabled || isRecording || isProcessing}
          className="text-sm"
        />
        <Button
          type="submit"
          disabled={disabled || !textInput.trim() || isProcessing}
          className="shrink-0"
        >
          {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}
