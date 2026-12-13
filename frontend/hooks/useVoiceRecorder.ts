"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderStatus =
  | "idle"
  | "requesting_permission"
  | "recording"
  | "stopping"
  | "error";

export interface RecorderError {
  code: string;
  message: string;
}

const PREFERRED_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

function selectSupportedMimeType(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

export function useVoiceRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const levelTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioLevelRef = useRef(0);
  const cancelledRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (levelTimerRef.current) {
      clearInterval(levelTimerRef.current);
      levelTimerRef.current = null;
    }
    audioLevelRef.current = 0;
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const startRecording = useCallback(async () => {
    if (status === "recording" || status === "requesting_permission") {
      return;
    }

    setError(null);
    setDurationSeconds(0);
    cancelledRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("error");
      setError({
        code: "RECORDER_UNSUPPORTED",
        message: "Voice recording is not supported in this browser. Please type your response below.",
      });
      return;
    }

    const mimeType = selectSupportedMimeType();
    if (mimeType === null) {
      setStatus("error");
      setError({
        code: "UNSUPPORTED_AUDIO_FORMAT",
        message: "No supported audio recording format found in this browser.",
      });
      return;
    }

    try {
      setStatus("requesting_permission");
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasMic = devices.some((d) => d.kind === "audioinput");
      if (devices.length > 0 && !hasMic) {
        setStatus("error");
        setError({
          code: "NO_MICROPHONE",
          message: "No microphone was detected on this device.",
        });
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Read a small local mic level for the logo waveform; no audio is recorded or transmitted here.
      try {
        if (window.AudioContext) {
          const audioContext = new AudioContext();
          const analyser = audioContext.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.65;
          audioContext.createMediaStreamSource(stream).connect(analyser);
          audioContextRef.current = audioContext;
          const samples = new Uint8Array(analyser.fftSize);
          levelTimerRef.current = setInterval(() => {
            analyser.getByteTimeDomainData(samples);
            let squareSum = 0;
            for (const sample of samples) {
              const value = (sample - 128) / 128;
              squareSum += value * value;
            }
            audioLevelRef.current = Math.min(1, Math.sqrt(squareSum / samples.length) * 7.5);
          }, 40);
          void audioContext.resume().catch(() => {});
        }
      } catch {
        audioLevelRef.current = 0;
      }

      const options: MediaRecorderOptions = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMedia();
        setStatus("error");
        setError({
          code: "RECORDER_ERROR",
          message: "Microphone recording was interrupted. Please try again.",
        });
      };

      recorder.start(250);
      setStatus("recording");

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        setDurationSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 500);
    } catch (err: unknown) {
      cleanupMedia();
      setStatus("error");
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError({
          code: "MICROPHONE_PERMISSION_DENIED",
          message: "Microphone permission was denied. Allow microphone access in your browser or type your response.",
        });
      } else {
        setError({
          code: "MICROPHONE_UNAVAILABLE",
          message: "Could not access microphone. Please check your device settings.",
        });
      }
    }
  }, [cleanupMedia, status]);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        cleanupMedia();
        setStatus("idle");
        resolve(null);
        return;
      }

      setStatus("stopping");
      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        const chunks = [...chunksRef.current];
        const wasCancelled = cancelledRef.current;
        cleanupMedia();
        setStatus("idle");

        if (wasCancelled) {
          resolve(null);
          return;
        }

        const blob = new Blob(chunks, { type: mime });
        if (blob.size < 256) {
          setError({
            code: "AUDIO_EMPTY",
            message: "The recording was empty. Please speak clearly for at least 1 second.",
          });
          resolve(null);
          return;
        }
        resolve(blob);
      };

      recorder.stop();
    });
  }, [cleanupMedia]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      cleanupMedia();
      setStatus("idle");
    }
    setDurationSeconds(0);
    setError(null);
  }, [cleanupMedia]);

  return {
    status,
    durationSeconds,
    audioLevelRef,
    error,
    clearError: () => setError(null),
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
