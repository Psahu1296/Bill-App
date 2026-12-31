import { useCallback, useEffect, useRef, useState } from "react";
import { voiceParseDishes } from "../../../https";
import type { Dish, DishVariant } from "../../../types";
import {
  CALIB_SAMPLES, CHUNK_MS, MAX_BLOB_MB, MAX_DURATION_S, MAX_THRESHOLD, MIME_TYPES, MIN_BLOB_KB, MIN_DURATION_S,
  NOISE_MULTIPLIER, SAMPLE_MS, SILENCE_STOP_MS, SILENCE_THRESHOLD, SPEECH_MS,
} from "./voiceLimits";

export interface ResolvedItem { dish: Dish; variant: DishVariant; quantity: number }
export interface AmbiguousItem { query: string; quantity: number; candidates: Dish[] }
export interface VoiceParseResult {
  resolved: ResolvedItem[];
  ambiguous: AmbiguousItem[];
  unmatched: string[];
}

export type RecorderPhase = "idle" | "recording" | "loading";

/** Microphone, silence detection and the upload of one recording. Leaving stops the mic and sends nothing. */
export function useVoiceRecorder(onResult: (result: VoiceParseResult) => void) {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [silenceMs, setSilenceMs] = useState(0); // current continuous silence streak
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const durationRef = useRef(0);
  const silenceMsRef = useRef(0); // mirrors silenceMs, readable inside intervals
  const hasSpeechRef = useRef(false);
  const speechMsRef = useRef(0); // consecutive ms above threshold (noise guard)
  const noiseFloorRef = useRef(SILENCE_THRESHOLD); // calibrated ambient RMS threshold
  const calibSamplesRef = useRef<number[]>([]);
  const calibDoneRef = useRef(false);
  const cancelledRef = useRef(false);
  const closedRef = useRef(false);

  const stopTimers = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (silenceRef.current) { clearInterval(silenceRef.current); silenceRef.current = null; }
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
  };

  useEffect(() => {
    closedRef.current = false;
    return () => {
      closedRef.current = true;
      // stop() below still fires onstop, which must not send.
      cancelledRef.current = true;
      stopTimers();
      mediaRecorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setSeconds(0);
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access denied. Allow mic in browser / OS settings.");
      return;
    }
    // Closed while the browser was still asking for the mic.
    if (closedRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    streamRef.current = stream;

    const mimeType = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      stopTimers();
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;

      if (cancelledRef.current) {
        cancelledRef.current = false;
        setPhase("idle");
        return;
      }

      const duration = durationRef.current;
      const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
      chunksRef.current = [];

      if (!hasSpeechRef.current) {
        setPhase("idle");
        return;
      }
      if (duration < MIN_DURATION_S) {
        setPhase("idle");
        setError(`Too short — record for at least ${MIN_DURATION_S} seconds.`);
        return;
      }
      if (blob.size / 1024 < MIN_BLOB_KB) {
        setPhase("idle");
        setError("No audio captured — check your microphone.");
        return;
      }
      if (blob.size > MAX_BLOB_MB * 1024 * 1024) {
        setPhase("idle");
        setError(`Recording too large (${(blob.size / 1024 / 1024).toFixed(1)} MB). Try a shorter order.`);
        return;
      }

      setPhase("loading");
      try {
        const res = await voiceParseDishes(blob);
        onResult(res.data.data as VoiceParseResult);
        setPhase("idle");
      } catch (err: unknown) {
        setPhase("idle");
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "";
        // "No speech" from the backend resets silently.
        if (!msg.toLowerCase().includes("no speech") && !msg.toLowerCase().includes("transcript is empty")) {
          setError("Failed to process voice order. Try again.");
        }
      }
    };

    recorder.start(CHUNK_MS);
    cancelledRef.current = false;
    durationRef.current = 0;
    silenceMsRef.current = 0;
    speechMsRef.current = 0;
    hasSpeechRef.current = false;
    noiseFloorRef.current = SILENCE_THRESHOLD;
    calibSamplesRef.current = [];
    calibDoneRef.current = false;
    setSilenceMs(0);
    setIsSpeaking(false);
    setPhase("recording");

    try {
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      silenceRef.current = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);

        // The first samples set the threshold from the room's own noise.
        if (!calibDoneRef.current) {
          calibSamplesRef.current.push(rms);
          if (calibSamplesRef.current.length >= CALIB_SAMPLES) {
            const avg = calibSamplesRef.current.reduce((a, b) => a + b, 0) / CALIB_SAMPLES;
            noiseFloorRef.current = Math.min(Math.max(avg * NOISE_MULTIPLIER, SILENCE_THRESHOLD), MAX_THRESHOLD);
            calibDoneRef.current = true;
          }
          return;
        }

        const speaking = rms >= noiseFloorRef.current;
        setIsSpeaking(speaking);

        if (!speaking) {
          speechMsRef.current = 0;
          silenceMsRef.current += SAMPLE_MS;
          setSilenceMs(silenceMsRef.current);
          if (silenceMsRef.current >= SILENCE_STOP_MS) mediaRecorderRef.current?.stop();
        } else {
          speechMsRef.current += SAMPLE_MS;
          if (speechMsRef.current >= SPEECH_MS) hasSpeechRef.current = true;
          silenceMsRef.current = 0;
          setSilenceMs(0);
        }
      }, SAMPLE_MS);
    } catch {
      // No AudioContext: skip silence detection, the other guards still apply.
    }

    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        durationRef.current = next;
        if (next >= MAX_DURATION_S) mediaRecorderRef.current?.stop();
        return next;
      });
    }, 1000);
  }, [onResult]);

  const stop = useCallback(() => {
    mediaRecorderRef.current?.stop();
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    mediaRecorderRef.current?.stop();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { phase, seconds, silenceMs, isSpeaking, error, start, stop, cancel, clearError };
}
