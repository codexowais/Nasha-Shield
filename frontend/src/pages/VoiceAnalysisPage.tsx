import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { 
  Upload, 
  Mic, 
  FileAudio, 
  Activity, 
  CheckCircle2, 
  AlertCircle,
  Play,
  RotateCcw,
  Zap,
  Info,
  Waves,
  Scan,
  Database
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import { analyzeVoice, type RiskLevel, type VoiceAnalysisResponse } from "@/src/lib/api";

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};

type SpeechRecognitionEventLike = Event & {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionLike = EventTarget & {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

function hasUsableTranscript(transcript?: string) {
  if (!transcript) return false;
  return !transcript.toLowerCase().includes("transcription unavailable");
}

async function analyzeAudioPatterns(file: File): Promise<VoiceAnalysisResponse> {
  const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) {
    throw new Error("This browser cannot analyze audio patterns. Try Chrome or Edge.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const audioContext = new AudioContextCtor();
  try {
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer.slice(0));
    const sampleRate = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;
    const channelCount = audioBuffer.numberOfChannels;
    const frameSize = Math.max(256, Math.floor(sampleRate * 0.1));
    const mixed = new Float32Array(audioBuffer.length);

    for (let channel = 0; channel < channelCount; channel += 1) {
      const data = audioBuffer.getChannelData(channel);
      for (let index = 0; index < data.length; index += 1) {
        mixed[index] += data[index] / channelCount;
      }
    }

    const frameRms: number[] = [];
    const frameZcr: number[] = [];
    let totalSquares = 0;
    let peak = 0;
    let clippingSamples = 0;

    for (let start = 0; start < mixed.length; start += frameSize) {
      let frameSquares = 0;
      let count = 0;
      let zeroCrossings = 0;
      let previous = mixed[start] || 0;
      for (let index = start; index < Math.min(start + frameSize, mixed.length); index += 1) {
        const value = mixed[index];
        const abs = Math.abs(value);
        peak = Math.max(peak, abs);
        if (abs > 0.98) clippingSamples += 1;
        frameSquares += value * value;
        totalSquares += value * value;
        if ((previous < 0 && value >= 0) || (previous >= 0 && value < 0)) {
          zeroCrossings += 1;
        }
        previous = value;
        count += 1;
      }
      frameRms.push(Math.sqrt(frameSquares / Math.max(1, count)));
      frameZcr.push(zeroCrossings / Math.max(1, count));
    }

    const globalRms = Math.sqrt(totalSquares / Math.max(1, mixed.length));
    const activeThreshold = Math.max(0.012, globalRms * 0.45);
    const silentFrames = frameRms.filter((rms) => rms < activeThreshold).length;
    const silenceRatio = silentFrames / Math.max(1, frameRms.length);
    const meanRms = frameRms.reduce((sum, rms) => sum + rms, 0) / Math.max(1, frameRms.length);
    const variance = frameRms.reduce((sum, rms) => sum + Math.pow(rms - meanRms, 2), 0) / Math.max(1, frameRms.length);
    const energyInstability = Math.min(1, Math.sqrt(variance) / Math.max(0.001, meanRms));
    const clippingRatio = clippingSamples / Math.max(1, mixed.length);
    const sortedRms = [...frameRms].sort((a, b) => a - b);
    const p10 = sortedRms[Math.floor(sortedRms.length * 0.1)] || 0;
    const p90 = sortedRms[Math.floor(sortedRms.length * 0.9)] || 0;
    const dynamicRange = Math.min(1, (p90 - p10) / Math.max(0.001, p90));
    const averageZcr = frameZcr.reduce((sum, zcr) => sum + zcr, 0) / Math.max(1, frameZcr.length);
    const roughness = Math.min(1, averageZcr / 0.18);
    let burstChanges = 0;
    for (let index = 1; index < frameRms.length; index += 1) {
      if (Math.abs(frameRms[index] - frameRms[index - 1]) > Math.max(0.015, meanRms * 0.75)) {
        burstChanges += 1;
      }
    }
    const burstiness = Math.min(1, burstChanges / Math.max(1, frameRms.length * 0.35));

    let pauseCount = 0;
    let silentRun = 0;
    let longestSilentRun = 0;
    const pauseFrames = Math.ceil(0.35 / 0.1);
    frameRms.forEach((rms) => {
      if (rms < activeThreshold) {
        silentRun += 1;
        longestSilentRun = Math.max(longestSilentRun, silentRun);
        return;
      }
      if (silentRun >= pauseFrames) pauseCount += 1;
      silentRun = 0;
    });
    if (silentRun >= pauseFrames) pauseCount += 1;
    const longestPauseSeconds = longestSilentRun * 0.1;
    const voiceActivity = 1 - silenceRatio;

    const lowVolumeStress = globalRms < 0.018 ? 18 : globalRms < 0.035 ? 8 : 0;
    const pauseStress = Math.min(28, pauseCount * 4.5 + silenceRatio * 16 + Math.min(10, longestPauseSeconds * 3));
    const instabilityStress = Math.min(28, energyInstability * 20 + dynamicRange * 8);
    const roughnessStress = Math.min(18, roughness * 10 + burstiness * 8);
    const clippingStress = Math.min(14, clippingRatio * 900);
    const durationPenalty = duration < 3 ? 12 : duration < 6 ? 6 : 0;
    const stressScore = Math.round(Math.min(100, 8 + lowVolumeStress + pauseStress + instabilityStress + roughnessStress + clippingStress + durationPenalty));

    const anxiety = Math.min(1, 0.08 + energyInstability * 0.28 + burstiness * 0.18 + pauseCount * 0.035 + roughness * 0.12);
    const fear = Math.min(1, 0.06 + silenceRatio * 0.32 + Math.min(0.18, longestPauseSeconds * 0.05) + (globalRms < 0.025 ? 0.1 : 0));
    const anger = Math.min(1, 0.04 + clippingRatio * 7 + roughness * 0.18 + (peak > 0.85 ? 0.18 : 0));
    const sadness = Math.min(1, 0.08 + silenceRatio * 0.22 + (meanRms < 0.03 ? 0.14 : 0) + (voiceActivity < 0.35 ? 0.12 : 0));
    const calmness = Math.max(0.04, Math.min(1, 0.82 - stressScore / 125 + voiceActivity * 0.08 - burstiness * 0.08));

    const riskLevel: RiskLevel = stressScore >= 65 ? "high" : stressScore >= 35 ? "medium" : "low";
    const transcript = [
      `Voice-pattern analysis only: ${duration.toFixed(1)}s sample.`,
      `${pauseCount} pause${pauseCount === 1 ? "" : "s"} detected.`,
      `Longest pause ${longestPauseSeconds.toFixed(1)}s.`,
      `${Math.round(silenceRatio * 100)}% low-energy/silent segments.`,
      `Energy instability ${Math.round(energyInstability * 100)}%.`,
      `Dynamic range ${Math.round(dynamicRange * 100)}%.`,
      `Voice roughness ${Math.round(roughness * 100)}%.`,
      `Peak level ${Math.round(peak * 100)}%.`,
    ].join(" ");

    return {
      transcript,
      stress_score: stressScore,
      emotion_scores: {
        sadness: Number(sadness.toFixed(2)),
        anxiety: Number(anxiety.toFixed(2)),
        anger: Number(anger.toFixed(2)),
        fear: Number(fear.toFixed(2)),
        calmness: Number(calmness.toFixed(2)),
      },
      voice_risk_level: riskLevel,
      confidence: duration >= 8 ? 0.72 : duration >= 4 ? 0.58 : 0.42,
    };
  } finally {
    void audioContext.close();
  }
}

export function VoiceAnalysisPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<VoiceAnalysisResponse | null>(null);
  const [error, setError] = useState("");
  const [recordingStatus, setRecordingStatus] = useState("");
  const [recordedTranscript, setRecordedTranscript] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const keepSpeechRecognitionAliveRef = useRef(false);
  const speechRestartTimerRef = useRef<number | null>(null);

  const stopMicrophone = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const stopSpeechRecognition = () => {
    keepSpeechRecognitionAliveRef.current = false;
    if (speechRestartTimerRef.current) {
      window.clearTimeout(speechRestartTimerRef.current);
      speechRestartTimerRef.current = null;
    }

    const recognition = speechRecognitionRef.current;
    if (!recognition) return;

    recognition.onend = null;
    try {
      recognition.stop();
    } catch {
      recognition.abort();
    }
    speechRecognitionRef.current = null;
  };

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder?.state === "recording") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        recorder.stop();
      }
      stopSpeechRecognition();
      stopMicrophone();
    };
  }, []);

  const getRecordingMimeType = () => {
    if (typeof MediaRecorder === "undefined") return "";

    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ];

    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
  };

  const getFileExtension = (mimeType: string) => {
    if (mimeType.includes("ogg")) return "ogg";
    if (mimeType.includes("mp4")) return "m4a";
    return "webm";
  };

  const startSpeechRecognition = (resetTranscript = true): boolean => {
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      return false;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    if (resetTranscript) {
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      setRecordedTranscript("");
    }

    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript || "";
        if (result.isFinal) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${text}`.trim();
        } else {
          interim += text;
        }
      }

      interimTranscriptRef.current = interim.trim();
      const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
      setRecordedTranscript(combined);
      if (combined) {
        setRecordingStatus("Live transcript captured. Keep speaking, then stop capture to analyze with Qwen.");
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        keepSpeechRecognitionAliveRef.current = false;
        setIsRecording(false);
        setError("Browser speech permission was blocked. Allow microphone/speech access in Chrome or Edge, then try Live Capture again.");
        return;
      }

      if (event.error !== "no-speech") {
        setRecordingStatus("Still listening. If no words appear, speak a little closer to the mic.");
      }
    };

    recognition.onend = () => {
      speechRecognitionRef.current = null;
      if (keepSpeechRecognitionAliveRef.current) {
        speechRestartTimerRef.current = window.setTimeout(() => {
          if (keepSpeechRecognitionAliveRef.current) {
            startSpeechRecognition(false);
          }
        }, 250);
      }
    };

    try {
      recognition.start();
      speechRecognitionRef.current = recognition;
      return true;
    } catch {
      return false;
    }
  };

  const startRecording = async () => {
    setError("");
    setRecordingStatus("Requesting microphone access...");
    setRecordedTranscript("");
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setShowResults(false);
    setSelectedFile(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordingStatus("");
      setError("This browser does not support in-page audio recording. Upload an audio file instead.");
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = getRecordingMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const recordedMimeType = recorder.mimeType || mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: recordedMimeType });

        if (audioBlob.size === 0) {
          setError("No audio was captured. Check your microphone permission and try again.");
          setRecordingStatus("");
          stopMicrophone();
          return;
        }

        const extension = getFileExtension(recordedMimeType);
        const audioFile = new File([audioBlob], `voiceanchor-recording-${Date.now()}.${extension}`, {
          type: recordedMimeType,
        });

        setSelectedFile(audioFile);
        setRecordingStatus(`Recorded ${Math.max(1, Math.round(audioBlob.size / 1024))} KB voice sample. Ready for voice-pattern analysis.`);
        setIsRecording(false);
        stopMicrophone();
      };

      recorder.onerror = () => {
        setError("Recording failed. Try again, or upload an audio file instead.");
        setRecordingStatus("");
        setIsRecording(false);
        stopMicrophone();
      };

      recorder.start();
      setIsRecording(true);
      setRecordingStatus("Recording voice patterns... speak naturally for 6-10 seconds, then stop capture.");
    } catch (err) {
      setRecordingStatus("");
      setError(err instanceof DOMException && err.name === "NotAllowedError"
        ? "Microphone permission was blocked. Allow microphone access in the browser, then try again."
        : "Could not start microphone recording. Check that a microphone is connected.");
      setIsRecording(false);
      stopMicrophone();
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      setRecordingStatus("Preparing voice-pattern sample...");
      recorder.stop();
      return;
    }

    setIsRecording(false);
    stopMicrophone();
  };

  const handleRecordingClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const startAnalysis = async () => {
    if (isRecording) {
      setError("Stop the recording first, then analyze the captured voice patterns.");
      return;
    }

    if (!selectedFile) {
      setError("Record or upload a voice sample first so VoiceAnchor can analyze voice patterns.");
      return;
    }

    setIsAnalyzing(true);
    setError("");
    try {
      const analysis = recordedTranscript.trim()
        ? await analyzeVoice(selectedFile, recordedTranscript)
        : await analyzeAudioPatterns(selectedFile);
      setResult(analysis);
      setShowResults(true);
      if (hasUsableTranscript(analysis.transcript)) {
        localStorage.setItem("voiceanchor:lastVoiceAnalysis", JSON.stringify(analysis));
      } else {
        localStorage.removeItem("voiceanchor:lastVoiceAnalysis");
        setError("VoiceAnchor could not analyze this sample. Try a clearer 6-10 second voice note or upload a supported audio file.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice analysis failed. Check that the backend is running.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const riskLabel = result?.voice_risk_level === "high"
    ? "High Distress"
    : result?.voice_risk_level === "medium"
      ? "Elevated Signal"
      : "Stable Signal";

  const stabilityScore = result ? Math.max(0, Math.round(100 - result.stress_score)) : 0;
  const topEmotion = result
    ? Object.entries(result.emotion_scores).sort((a, b) => b[1] - a[1])[0]
    : null;

  return (
    <div className="space-y-12 pb-16 selection:bg-primary/10">
      <div className="grid lg:grid-cols-12 gap-10">
        {/* Upload & Record Card */}
        <div className="lg:col-span-7 glass-card p-12 md:p-16 flex flex-col items-center justify-center text-center bg-white/40 border-white/20 shadow-2xl shadow-black/5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-12 opacity-5 translate-x-1/2 -translate-y-1/2">
            <Mic className="w-80 h-80" />
          </div>
          
          <div className="w-24 h-24 rounded-[2.5rem] bg-primary/5 flex items-center justify-center mb-10 border border-primary/10 shadow-xl shadow-black/5 relative">
             <div className="absolute inset-0 bg-primary/10 animate-pulse rounded-[2.5rem]" />
             <Mic className="w-10 h-10 text-primary relative z-10" />
          </div>
          
          <h2 className="text-3xl font-black mb-6 text-[#2C3639] tracking-tight italic">Voice Biomarker Scan</h2>
            <p className="text-text-secondary max-w-md mb-14 leading-relaxed font-medium">
            Record or upload a voice sample. VoiceAnchor analyzes pauses, silence, intensity, and energy shifts without transcription.
          </p>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 w-full max-w-lg">
            <button 
              onClick={handleRecordingClick}
              className={cn(
                "flex flex-col items-center justify-center gap-6 p-10 rounded-[2.5rem] border-2 transition-all duration-700 shadow-xl",
                isRecording 
                  ? "border-accent-red bg-[#FFECE9] scale-[1.05] shadow-accent-red/20" 
                  : "border-[#5C675D]/5 bg-white hover:bg-white hover:border-primary/40 hover:-translate-y-1"
              )}
            >
              <div className={cn("p-4 rounded-2xl", isRecording ? "bg-accent-red/10 animate-pulse" : "bg-primary/5")}>
                <Mic className={cn("w-8 h-8 transition-colors duration-700", isRecording ? "text-accent-red" : "text-primary")} />
              </div>
              <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2C3639]">{isRecording ? "Stop Capture" : "Live Capture"}</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-6 p-10 rounded-[2.5rem] border-2 border-dashed border-[#5C675D]/10 bg-white/40 hover:bg-white hover:border-primary/40 hover:-translate-y-1 transition-all duration-700 shadow-xl group"
            >
              <div className="p-4 rounded-2xl bg-primary/5 group-hover:bg-primary/10 transition-colors">
                <Upload className="w-8 h-8 text-primary/60 group-hover:text-primary transition-colors" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2C3639]">
                {selectedFile ? selectedFile.name.slice(0, 18) : "Upload Audio"}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,.m4a,.webm,.ogg,audio/*"
              className="hidden"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] || null);
                setRecordedTranscript("");
                setRecordingStatus(event.target.files?.[0]
                  ? "Audio selected. Ready for voice-pattern analysis."
                  : "");
                setError("");
                setShowResults(false);
              }}
            />
          </div>

          <div className="mt-14 w-full max-w-lg">
             {recordingStatus && (
               <div className="mb-6 rounded-2xl border border-primary/15 bg-primary/5 px-5 py-4 text-sm font-bold text-primary">
                 {recordingStatus}
               </div>
             )}
             {recordedTranscript && !isRecording && (
               <div className="mb-6 rounded-2xl border border-[#5C675D]/10 bg-white/60 px-5 py-4 text-left text-sm font-semibold text-[#2C3639]">
                 <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-primary mb-2">Optional spoken context</span>
                 {recordedTranscript}
               </div>
             )}
             <label className="mb-6 block rounded-2xl border border-[#5C675D]/10 bg-white/60 px-5 py-4 text-left shadow-inner">
               <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-primary mb-3">
                 Optional context
               </span>
               <textarea
                value={recordedTranscript}
                onChange={(event) => {
                  setRecordedTranscript(event.target.value);
                  setError("");
                }}
                rows={4}
                placeholder="Optional: add what the voice note was about. Leave blank to analyze only voice patterns."
                className="w-full resize-none bg-transparent text-sm font-semibold text-[#2C3639] placeholder:text-text-muted/50 outline-none"
               />
             </label>
             {error && (
               <div className="mb-6 rounded-2xl border border-accent-red/20 bg-accent-red/5 px-5 py-4 text-sm font-bold text-accent-red">
                 {error}
               </div>
             )}
             <button 
              onClick={startAnalysis}
              disabled={isAnalyzing || isRecording}
              className="w-full bg-[#2C3639] text-white py-6 rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] flex items-center justify-center gap-4 disabled:opacity-50 shadow-2xl hover:-translate-y-1 transition-all"
             >
                {isAnalyzing ? (
                   <div className="flex items-center gap-4">
                     <div className="w-2 h-2 rounded-full bg-primary animate-bounce" />
                     <div className="w-2 h-2 rounded-full bg-primary animate-bounce [animation-delay:0.2s]" />
                     <div className="w-2 h-2 rounded-full bg-primary animate-bounce [animation-delay:0.4s]" />
                     Mapping Backend Signal...
                   </div>
                ) : (
                  <>
                    <Scan className="w-5 h-5 text-primary" />
                    {isRecording ? "Stop Recording First" : selectedFile ? "Analyze Voice Patterns" : "Record Or Upload Voice"}
                  </>
                )}
             </button>
          </div>
        </div>

        {/* Results Sidebar */}
        <div className="lg:col-span-5 space-y-8">
          {!showResults ? (
            <div className="glass-card p-12 h-full flex flex-col items-center justify-center text-center bg-background-alt/30 border-white/20 border-dashed border-2 opacity-60">
              <div className="p-8 rounded-full bg-white/40 mb-10 animate-pulse-slow">
                <Waves className="w-16 h-16 text-primary/20" />
              </div>
              <p className="text-sm text-text-muted font-black uppercase tracking-widest italic leading-loose">
                Waiting for vocal input <br />
                <span className="text-[10px] text-primary/40">Secure Neural Gateway Active</span>
              </p>
            </div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1, ease: "circOut" }}
              className="space-y-8"
            >
              <div className="glass-card p-12 bg-white/40 border-white/20 shadow-2xl shadow-black/5">
                <div className="flex items-center justify-between mb-12">
                   <h3 className="text-xl font-black text-[#2C3639] tracking-tight italic">Biometric Audit</h3>
                   <div className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border",
                    result?.voice_risk_level === "high"
                      ? "bg-accent-red/10 text-accent-red border-accent-red/20"
                      : result?.voice_risk_level === "medium"
                        ? "bg-accent-amber/10 text-accent-amber border-accent-amber/20"
                        : "bg-primary/10 text-primary border-primary/20"
                   )}>
                    {riskLabel}
                   </div>
                </div>

                <div className="space-y-12">
                   <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center border border-primary/10 shadow-lg shadow-black/5 shrink-0">
                        <Activity className="w-6 h-6 text-primary" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between mb-3">
                           <span className="text-[11px] text-[#2C3639] uppercase tracking-[0.2em] font-black italic">Stability Score</span>
                           <span className="text-base font-black text-[#2C3639]">{stabilityScore}%</span>
                        </div>
                        <div className="h-2 w-full bg-primary/5 rounded-full overflow-hidden">
                           <motion.div 
                             initial={{ width: 0 }}
                             animate={{ width: `${stabilityScore}%` }}
                             transition={{ duration: 1.5, ease: "circOut" }}
                             className="h-full bg-primary" 
                           />
                        </div>
                      </div>
                   </div>
                   <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-2xl bg-accent-amber/5 flex items-center justify-center border border-accent-amber/10 shadow-lg shadow-black/5 shrink-0">
                        <Zap className="w-6 h-6 text-accent-amber" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between mb-3">
                           <span className="text-[11px] text-[#2C3639] uppercase tracking-[0.2em] font-black italic">Stress Signal</span>
                           <span className="text-base font-black text-[#2C3639]">{Math.round(result?.stress_score || 0)}%</span>
                        </div>
                        <div className="h-2 w-full bg-primary/5 rounded-full overflow-hidden">
                           <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.round(result?.stress_score || 0)}%` }}
                              transition={{ duration: 1.5, ease: "circOut", delay: 0.2 }}
                              className="h-full bg-accent-amber" 
                           />
                        </div>
                      </div>
                   </div>
                </div>
              </div>

              <div className="glass-card p-10 bg-[#2C3639] text-white border-none shadow-2xl relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-8 opacity-5">
                   <Info className="w-32 h-32" />
                 </div>
                 <h4 className="font-black flex items-center gap-4 mb-6 text-white/50 text-[12px] uppercase tracking-[0.2em]">
                   <Info className="w-5 h-5 text-primary" />
                   Voice Pattern Interpretation
                 </h4>
                 <p className="text-sm text-white/80 leading-relaxed italic pr-6 font-medium">
                   "{result?.transcript || "Record or upload a voice sample to analyze pauses, silence, intensity, and energy shifts."}"
                 </p>
                 <div className="mt-8 grid grid-cols-2 gap-3">
                  {result && Object.entries(result.emotion_scores).map(([emotion, score]) => (
                    <div key={emotion} className="rounded-2xl bg-white/10 border border-white/10 p-4">
                      <p className="text-[9px] uppercase tracking-[0.2em] text-white/40 font-black">{emotion}</p>
                      <p className="text-lg font-black text-white">{Math.round(score * 100)}%</p>
                    </div>
                  ))}
                 </div>
                 {topEmotion && (
                  <p className="mt-6 text-[10px] uppercase tracking-[0.2em] text-primary font-black">
                    Dominant signal: {topEmotion[0]}
                  </p>
                 )}
              </div>

              <div className="grid grid-cols-2 gap-6">
                 <button
                    onClick={() => {
                      if (isRecording) stopRecording();
                      setResult(null);
                      setSelectedFile(null);
                      setShowResults(false);
                      setRecordedTranscript("");
                      setRecordingStatus("");
                      setError("");
                    }}
                    className="px-6 py-5 rounded-[1.5rem] bg-white border border-[#5C675D]/10 text-[#2C3639] text-[10px] font-black uppercase tracking-[0.2em] shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-3 active:translate-y-0"
                  >
                    <RotateCcw className="w-4 h-4 text-primary/40" />
                    Reset
                 </button>
                 <button className="primary-button py-5 text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-primary/20 flex items-center justify-center gap-3 hover:-translate-y-1 transition-all">
                    Log Result
                    <CheckCircle2 className="w-4 h-4" />
                 </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* History Archive */}
      <div className="glass-card p-12 bg-white/40 border-white/20 shadow-2xl shadow-black/5">
        <div className="flex items-center justify-between mb-12">
          <h3 className="text-xl font-black text-[#2C3639] tracking-tight flex items-center gap-4 italic">
            <Database className="w-6 h-6 text-primary" />
            Neural Archive
          </h3>
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#5C675D]/40">Secured History</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[#5C675D]/40 border-b border-[#5C675D]/10 text-[11px] uppercase tracking-[0.3em] font-black">
                <th className="pb-8">Vocal Session</th>
                <th className="pb-8">Timestamp</th>
                <th className="pb-8">Stability audit</th>
                <th className="pb-8">Sentiment</th>
                <th className="pb-8"></th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {[
                { type: "Morning Baseline", date: "May 12, 2026", score: 92, emotion: "Resilient" },
                { type: "Crisis Support", date: "May 11, 2026", score: 28, emotion: "Distressed" },
                { type: "Evening Reflection", date: "May 10, 2026", score: 76, emotion: "Grounded" },
              ].map((row, i) => (
                <tr key={i} className="border-b border-[#5C675D]/5 last:border-0 hover:bg-white transition-all cursor-pointer group">
                  <td className="py-8 font-black text-[#2C3639] flex items-center gap-5">
                    <div className="w-12 h-12 rounded-2xl bg-primary/5 border border-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all duration-500">
                      <FileAudio className="w-5 h-5 text-inherit" />
                    </div>
                    <span className="tracking-tight italic">{row.type}</span>
                  </td>
                  <td className="py-8 text-text-secondary font-medium">{row.date}</td>
                  <td className="py-8 text-text-secondary">
                    <div className="flex items-center gap-4">
                      <div className="w-28 h-2 bg-primary/5 rounded-full overflow-hidden hidden md:block border border-[#5C675D]/5">
                        <div className={cn(
                          "h-full transition-all duration-1000",
                          row.score > 50 ? "bg-primary" : "bg-accent-red shadow-lg shadow-accent-red/20"
                        )} style={{ width: `${row.score}%` }} />
                      </div>
                      <span className={cn("font-black text-xs", row.score > 50 ? "text-primary" : "text-accent-red")}>{row.score}%</span>
                    </div>
                  </td>
                  <td className="py-8">
                    <span className={cn("px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border", 
                      row.score > 50 ? "bg-primary/5 border-primary/10 text-primary" : "bg-accent-red/5 border-accent-red/10 text-accent-red")}>
                      {row.emotion}
                    </span>
                  </td>
                  <td className="py-8 text-right">
                    <button className="w-10 h-10 rounded-xl bg-[#2C3639] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all transform group-hover:scale-110 shadow-lg shadow-black/20">
                      <Play className="w-4 h-4 fill-current ml-1" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
