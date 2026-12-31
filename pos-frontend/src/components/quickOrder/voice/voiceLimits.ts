export const MIN_DURATION_S = 2; // skip the request if the recording is shorter
export const MAX_DURATION_S = 45; // auto-stop
export const WARN_AT_S = 40; // countdown warning from here
export const MIN_BLOB_KB = 5; // smaller means silence or no mic
export const MAX_BLOB_MB = 3; // bigger is abnormal
export const SILENCE_THRESHOLD = 0.008; // minimum RMS floor (quiet rooms)
export const NOISE_MULTIPLIER = 1.5; // dynamic threshold = ambient RMS × this
export const MAX_THRESHOLD = 0.05; // cap so busy rooms don't block normal speech
export const CALIB_SAMPLES = 15; // intervals that sample ambient noise (1.5s)
export const SAMPLE_MS = 100;
export const SPEECH_MS = 300; // this much sustained sound counts as speech
export const CHUNK_MS = 250;
export const SILENCE_WARN_MS = 5_000; // "still listening" hint
export const SILENCE_STOP_MS = 10_000; // auto-stop after continuous silence
export const SILENCE_LAST_MS = 2_000; // final countdown before that stop
export const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
