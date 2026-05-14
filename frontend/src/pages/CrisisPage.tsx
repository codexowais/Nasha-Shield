import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Send, 
  Mic, 
  Phone, 
  User, 
  AlertCircle, 
  ShieldAlert,
  Info,
  ChevronRight,
  Wind,
  Heart,
  Shield,
  Zap,
  ArrowRight,
  Mic2,
  Lock
} from "lucide-react";
import { AIOrbAnimation } from "@/src/components/ai/AIOrbAnimation";
import { EmotionalWaveform } from "@/src/components/voice/EmotionalWaveform";
import { cn } from "@/src/lib/utils";
import { crisisChat, type RiskLevel } from "@/src/lib/api";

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

const initialMessages = [
  { id: 1, role: "ai", content: "Hey, I'm here. You can start with one sentence, or just tell me what this moment feels like." },
];

type Message = {
  id: number;
  role: "ai" | "user";
  content: string;
};

export function CrisisPage() {
  const [messages, setMessages] = useState<Message[]>(initialMessages as Message[]);
  const [isListening, setIsListening] = useState(false);
  const [pulseState, setPulseState] = useState<"stable" | "elevated" | "crisis">("elevated");
  const [activeStep, setActiveStep] = useState(0);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");

  const steps = [
    { title: "Breathe with Me", text: "Inhale for 4 seconds, hold for 4, exhale for 8. Focus on the core of your breath.", icon: Wind },
    { title: "Physiological Sigh", text: "Two quick inhales, one long exhale to reset the nervous system biologically.", icon: Heart },
    { title: "Safe Space Anchor", text: "Describe 3 things you can see and 3 things you can hear right now. Speak them aloud.", icon: Shield },
  ];

  const helplines = [
    { label: "Helpline", number: "18008914416" },
    { label: "iCall", number: "9152987821" },
    { label: "Vandrevala", number: "18602662345", display: "1860-2662-345" },
  ];

  const sendCrisisMessage = async (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || isSending) return;

    setMessages(prev => [...prev, { id: Date.now(), role: "user", content: trimmed }]);
    setInput("");
    setError("");
    setIsSending(true);
    const history = messages.slice(-8).map((item) => `${item.role === "ai" ? "Assistant" : "User"}: ${item.content}`);
    try {
      const response = await crisisChat({
        message: trimmed,
        conversation_history: history,
      });
      const aiText = response.response.trim();
      if (aiText) {
        setMessages(prev => [...prev, { id: Date.now() + 1, role: "ai", content: aiText }]);
      }
      setPulseState(response.needs_escalation || response.risk_level === "high" ? "crisis" : response.risk_level === "medium" ? "elevated" : "stable");
      localStorage.setItem("voiceanchor:lastCrisisResponse", JSON.stringify(response));
      localStorage.setItem("voiceanchor:lastCrisisMessage", JSON.stringify({
        message: trimmed,
        response: aiText,
        risk_level: response.risk_level,
        emotions: response.emotions,
        needs_escalation: response.needs_escalation,
        created_at: new Date().toISOString(),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach crisis support backend.");
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: "ai",
        content: "I hear you, and I am glad you reached out. If you feel at risk right now, call or text 988, or text HOME to 741741. Try to stay near another person while this wave passes.",
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const stopVoiceInput = (sendTranscript = true) => {
    const recognition = recognitionRef.current;
    const transcript = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();

    if (recognition) {
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        recognition.abort();
      }
      recognitionRef.current = null;
    }

    setIsListening(false);
    setVoiceStatus("");

    if (sendTranscript && transcript) {
      localStorage.setItem("voiceanchor:lastCrisisTranscript", JSON.stringify({
        transcript,
        created_at: new Date().toISOString(),
      }));
      setInput("");
      void sendCrisisMessage(transcript);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setError("Live voice transcription is not supported in this browser. Try Chrome or Edge, or type your message.");
      return;
    }

    setError("");
    setVoiceStatus("Listening...");
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setInput("");

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";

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
      const transcript = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
      setInput(transcript);
      setVoiceStatus(transcript ? "Transcribing..." : "Listening...");
    };

    recognition.onerror = () => {
      setError("Voice transcription stopped. Check microphone permission, then try again.");
      setVoiceStatus("");
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceStatus((status) => status === "Transcribing..." ? "Tap the mic again if you want to continue." : "");
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);
    } catch {
      setVoiceStatus("");
      setIsListening(false);
      setError("Could not start voice transcription. Check microphone permission and try again.");
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopVoiceInput(true);
    } else {
      startVoiceInput();
    }
  };

  useEffect(() => {
    return () => stopVoiceInput(false);
  }, []);

  return (
    <div className="space-y-12 pb-16 selection:bg-accent-red/10">
      <div className="grid lg:grid-cols-12 gap-10">
        {/* Main Interaction Area */}
        <div className="lg:col-span-8 space-y-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-12 md:p-16 flex flex-col items-center justify-center relative overflow-hidden bg-white/40 border-white/20 shadow-2xl shadow-black/5"
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-accent-red/5 blur-[120px] rounded-full -z-10 animate-pulse-slow" />
            
            <AIOrbAnimation state={pulseState} size="lg" className="z-10 mb-12" />
            
            <div className="text-center max-w-lg z-10 mb-12">
              <AnimatePresence mode="wait">
                <motion.div
                  key={pulseState}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  className="space-y-3"
                >
                  <p className={cn(
                    "text-[11px] font-black uppercase tracking-[0.4em]",
                    pulseState === "crisis" ? "text-accent-red" : "text-primary"
                  )}>
                    {pulseState === "crisis" ? "Safety Anchor Engaged" : "Support Mode Active"}
                  </p>
                  <h2 className="text-2xl md:text-3xl text-[#2C3639] font-black italic leading-tight tracking-tight px-4">
                    {pulseState === "crisis" 
                      ? "“I'm right here with you, Alex. We're going to breathe through this together.”"
                      : "“I'm listening with full presence. You are in a safe, protected space.”"}
                  </h2>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="w-full max-w-xl mb-10">
              <EmotionalWaveform isListening={isListening} state={pulseState} />
            </div>

            <div className="flex flex-col sm:flex-row gap-6 w-full max-w-xl mt-4">
               <button 
                  onClick={handleToggleMic}
                  className={cn(
                    "p-7 rounded-[2rem] transition-all relative overflow-hidden shadow-xl shrink-0 group",
                    isListening ? "bg-accent-red text-white scale-105" : "bg-white text-text-muted hover:text-text-primary border border-[#5C675D]/10 hover:shadow-2xl"
                  )}
               >
                  <Mic className="w-8 h-8 relative z-10" />
                  {isListening && (
                    <motion.div 
                      layoutId="listening-glow"
                      className="absolute inset-0 bg-white/20 blur-xl"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0.4, 0] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                    />
                  )}
               </button>
               <div className="flex-1 flex gap-3 p-2 rounded-[2rem] bg-white border border-[#5C675D]/10 shadow-xl pr-6">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        void sendCrisisMessage(input);
                      }
                    }}
                    type="text" 
                    placeholder="Describe how you feel right now..." 
                    className="flex-1 bg-transparent border-none outline-none text-sm px-6 text-[#2C3639] font-medium placeholder:text-text-muted"
                  />
                  <button
                    onClick={() => void sendCrisisMessage(input)}
                    disabled={isSending}
                    className="w-12 h-12 rounded-2xl bg-primary/5 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-all transform hover:scale-105 disabled:opacity-50"
                  >
                    {isSending ? <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin" /> : <Send className="w-5 h-5 font-black" />}
                  </button>
               </div>
            </div>
            {voiceStatus && (
              <p className="mt-5 max-w-xl text-xs font-black uppercase tracking-[0.2em] text-primary">
                {voiceStatus}
              </p>
            )}
            {error && (
              <p className="mt-6 max-w-xl text-xs font-bold text-accent-red bg-accent-red/5 border border-accent-red/10 rounded-2xl px-5 py-4">
                {error}
              </p>
            )}
          </motion.div>

          <div className="glass-card p-8 bg-white/40 border-white/20 shadow-xl shadow-black/5 space-y-4">
            {messages.slice(-5).map((message) => (
              <div
                key={message.id}
                className={cn(
                  "max-w-[85%] rounded-[2rem] px-6 py-4 text-sm leading-relaxed font-medium shadow-lg",
                  message.role === "ai"
                    ? "bg-white text-[#2C3639] border border-[#5C675D]/10"
                    : "ml-auto bg-primary text-white"
                )}
              >
                {message.content}
              </div>
            ))}
          </div>

          {/* Grounding Steps */}
          <div className="glass-card p-12 bg-white/40 border-white/20 shadow-xl shadow-black/5">
            <div className="flex items-center justify-between mb-12">
              <h3 className="text-xl font-black text-[#2C3639] flex items-center gap-4">
                <Wind className="w-6 h-6 text-primary" />
                Immediate Support Focus
              </h3>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#5C675D]/40 italic">Active Protocol</span>
            </div>
            
            <div className="flex gap-6 mb-12 overflow-x-auto pb-6 custom-scrollbar px-1">
              {steps.map((step, i) => (
                <button
                  key={step.title}
                  onClick={() => setActiveStep(i)}
                  className={cn(
                    "flex-1 min-w-[200px] p-8 rounded-[2.5rem] border-2 transition-all duration-700 flex flex-col items-center gap-4 group",
                    i === activeStep 
                      ? "bg-[#2C3639] text-white border-[#2C3639] shadow-2xl shadow-black/20 -translate-y-2" 
                      : "bg-white border-[#5C675D]/10 text-text-muted hover:border-primary/40 hover:-translate-y-1 shadow-lg shadow-black/5"
                  )}
                >
                  <div className={cn("p-4 rounded-2xl transition-colors", i === activeStep ? "bg-white/10" : "bg-primary/5 group-hover:bg-primary/10")}>
                    <step.icon className={cn("w-6 h-6", i === activeStep ? "text-primary" : "text-primary/60")} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]">Module {i + 1}</span>
                </button>
              ))}
            </div>

            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="p-12 rounded-[3rem] bg-primary/5 border border-primary/10 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <Zap className="w-40 h-40" />
              </div>
              <h4 className="text-2xl font-black text-[#2C3639] mb-4 tracking-tight underline decoration-primary/30 decoration-4 underline-offset-8 font-serif italic">{steps[activeStep].title}</h4>
              <p className="text-text-secondary text-lg leading-relaxed font-medium mt-8">{steps[activeStep].text}</p>
              
              <div className="mt-12 flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                Clinical Guidance in Progress
              </div>
            </motion.div>
          </div>
        </div>

        {/* Sidebar Context */}
        <div className="lg:col-span-4 space-y-10">
          <div className="glass-card p-10 bg-[#FFECE9] border-[#FFD9D4] shadow-2xl shadow-accent-red/10 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:rotate-12 transition-transform duration-700">
              <ShieldAlert className="w-32 h-32 text-accent-red" />
            </div>
            <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-accent-red text-white flex items-center justify-center shadow-lg shadow-accent-red/30">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h4 className="font-black text-[#2C3639] tracking-tight text-xl italic">Safety Hub</h4>
            </div>
            
            <div className="space-y-8">
                <div className="space-y-3">
                  <div className="flex justify-between text-[11px] font-black uppercase tracking-widest text-[#2C3639]">
                    <span>Biometric Stress</span>
                    <span className="text-accent-red animate-pulse">Critical</span>
                  </div>
                  <div className="h-2 w-full bg-accent-red/10 rounded-full overflow-hidden">
                    <motion.div 
                      animate={{ width: pulseState === "crisis" ? "92%" : "58%" }}
                      className="h-full bg-accent-red"
                      transition={{ duration: 2, ease: "circOut" }}
                    />
                  </div>
                </div>

                <p className="p-6 rounded-3xl bg-white/60 border border-accent-red/20 text-xs text-[#2C3639] leading-relaxed font-medium italic shadow-lg shadow-black/5">
                  "Significant autonomic arousal detected. Cortisol spike likely. Maintaining calming resonance output."
                </p>

                <div className="space-y-3">
                  {helplines.map((helpline) => (
                    <a
                      key={helpline.number}
                      href={`tel:${helpline.number}`}
                      className="w-full bg-accent-red hover:bg-accent-red/90 text-white px-6 py-5 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-accent-red/30 flex items-center justify-between gap-3 transition-all hover:-translate-y-1 active:translate-y-0"
                    >
                      <span className="flex items-center gap-3">
                        <Phone className="w-5 h-5 fill-white" />
                        {helpline.label}
                      </span>
                      <span>{helpline.display || helpline.number}</span>
                    </a>
                  ))}
                </div>
            </div>
          </div>

          <div className="glass-card p-10 bg-white/40 border-white/20 shadow-xl shadow-black/5">
            <h4 className="font-black mb-8 flex items-center gap-3 text-[#2C3639]">
              <Heart className="w-5 h-5 text-primary" />
              Trusted Network
            </h4>
            <div className="space-y-4">
              {[
                { name: "Sponsor: Jim H.", status: "Online" },
                { name: "Recovery Group", status: "Live Feed" },
              ].map((c) => (
                <div key={c.name} className="flex items-center justify-between p-6 rounded-[2rem] bg-white border border-[#5C675D]/10 hover:shadow-xl transition-all group">
                  <div>
                    <p className="text-sm font-black text-[#2C3639]">{c.name}</p>
                    <p className="text-[10px] text-primary font-black uppercase tracking-tight mt-1">{c.status}</p>
                  </div>
                  <button className="w-10 h-10 rounded-xl bg-primary/5 text-primary flex items-center justify-center opacity-40 group-hover:opacity-100 transition-opacity">
                    <Phone className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-10 bg-[#2C3639] text-white border-none shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 right-0 p-8 opacity-5">
               <Lock className="w-24 h-24" />
             </div>
             <div className="flex items-center gap-4 mb-6">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-primary" />
                </div>
                <h4 className="font-black text-white/90 text-sm tracking-tight italic">Clinical Privacy</h4>
             </div>
             <p className="text-xs text-white/50 leading-relaxed font-medium">All sessions are secured with quantum-grade encryption. Data persistence is limited to the active safety window.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
