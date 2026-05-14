import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { 
  History, 
  TrendingUp, 
  AlertTriangle, 
  Calendar,
  ChevronRight,
  ShieldCheck,
  Zap,
  Activity,
  Flame,
  PhoneCall,
  Clock,
  ExternalLink,
  Target
} from "lucide-react";
import { RiskMeter } from "@/src/components/dashboard/RiskMeter";
import { StressTrendChart } from "@/src/components/charts/StressTrendChart";
import { cn } from "@/src/lib/utils";
import { Link } from "react-router-dom";
import { checkHealth, getDashboardStats, type DashboardStats, type RelapseAnalysisResponse, type VoiceAnalysisResponse } from "@/src/lib/api";
import { useAuth } from "@/src/lib/auth";

type StoredCrisisMessage = {
  message: string;
  response: string;
  risk_level: "low" | "medium" | "high";
  emotions: string[];
  needs_escalation: boolean;
  created_at: string;
};

type StoredJournalReflection = {
  reflection: string;
  risk_level: "low" | "medium" | "high";
  created_at: string;
};

function hasUsableTranscript(voice: VoiceAnalysisResponse | null) {
  if (!voice?.transcript) return false;
  return !voice.transcript.toLowerCase().includes("transcription unavailable");
}

const stats = [
  { label: "Stability Score", value: "88%", delta: "+4%", icon: ShieldCheck, color: "text-primary", bg: "bg-primary/10" },
  { label: "Mindful Minutes", value: "420", delta: "+12%", icon: Flame, color: "text-orange-600", bg: "bg-orange-50" },
  { label: "AI Support Hits", value: "12", delta: "-2", icon: Zap, color: "text-blue-600", bg: "bg-blue-50" },
  { label: "Community Rank", value: "Top 5%", delta: "—", icon: Target, color: "text-purple-600", bg: "bg-purple-50" },
];

export function DashboardPage() {
  const { user } = useAuth();
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">("checking");
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [latestRelapse, setLatestRelapse] = useState<RelapseAnalysisResponse | null>(null);
  const [latestVoice, setLatestVoice] = useState<VoiceAnalysisResponse | null>(null);
  const [latestCrisis, setLatestCrisis] = useState<StoredCrisisMessage | null>(null);
  const [latestReflection, setLatestReflection] = useState<StoredJournalReflection | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        await checkHealth();
        const statsResponse = await getDashboardStats();
        if (isMounted) {
          setApiStatus("online");
          setDashboardStats(statsResponse);
        }
      } catch {
        if (isMounted) setApiStatus("offline");
      }

      try {
        const relapse = localStorage.getItem("voiceanchor:lastRelapseAnalysis");
        const voice = localStorage.getItem("voiceanchor:lastVoiceAnalysis");
        const crisis = localStorage.getItem("voiceanchor:lastCrisisMessage");
        const reflection = localStorage.getItem("voiceanchor:lastJournalReflection");
        if (isMounted && relapse) setLatestRelapse(JSON.parse(relapse));
        if (isMounted && voice) {
          const parsedVoice = JSON.parse(voice) as VoiceAnalysisResponse;
          if (hasUsableTranscript(parsedVoice)) {
            setLatestVoice(parsedVoice);
          } else {
            localStorage.removeItem("voiceanchor:lastVoiceAnalysis");
          }
        }
        if (isMounted && crisis) setLatestCrisis(JSON.parse(crisis));
        if (isMounted && reflection) setLatestReflection(JSON.parse(reflection));
      } catch {
        // Local demo state is optional.
      }
    }

    void loadDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  const liveRiskScore = latestRelapse?.risk_score ?? latestVoice?.stress_score ?? 12;
  const liveRiskLabel = latestRelapse?.risk_level
    ? `${latestRelapse.risk_level} risk`
    : latestVoice?.voice_risk_level
      ? `${latestVoice.voice_risk_level} voice signal`
      : "Profoundly Stable";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="space-y-8 pb-16 selection:bg-primary/10"
    >
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-black text-[#2C3639] tracking-tight text-[clamp(1.5rem,4vw,2.25rem)]">Recovery Dashboard</h1>
          <p className="text-text-secondary mt-1 font-medium">Welcome back, {user?.name?.split(" ")[0] || "there"}. Your path is uniquely yours.</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <div className={cn(
            "flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border",
            apiStatus === "online"
              ? "bg-primary/10 text-primary border-primary/20"
              : apiStatus === "offline"
                ? "bg-accent-red/10 text-accent-red border-accent-red/20"
                : "bg-white text-text-muted border-[#5C675D]/10"
          )}>
            <span className={cn(
              "w-2 h-2 rounded-full",
              apiStatus === "online" ? "bg-primary" : apiStatus === "offline" ? "bg-accent-red" : "bg-accent-amber"
            )} />
            Backend {apiStatus}
          </div>
          <Link to="/crisis" className="flex items-center gap-2 px-6 py-3 rounded-xl bg-accent-red text-white text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg shadow-red-200">
            <PhoneCall className="w-3.5 h-3.5" />
            Get Emergency Support
          </Link>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
  {stats.map((stat, i) => {
    const value = stat.label === "AI Support Hits" && dashboardStats
      ? String(dashboardStats.total_analyses)
      : stat.value;
    return (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1, duration: 0.8 }}
            className="glass-card p-6 bg-white/40 border-white/20 hover:shadow-xl transition-all group"
          >
            <div className="flex justify-between items-start mb-4">
              <div className={cn("p-3 rounded-xl", stat.bg, stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
              <span className={cn("text-[9px] font-bold px-2 py-0.5 rounded-full", 
                stat.delta.startsWith('+') ? "bg-green-100 text-green-700" : 
                stat.delta === "—" ? "bg-gray-100 text-gray-500" : "bg-red-100 text-red-700"
              )}>
                {stat.delta}
              </span>
            </div>
            <div>
              <p className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-1">{stat.label}</p>
              <h3 className="text-2xl font-black text-[#2C3639] tracking-tight">{value}</h3>
            </div>
          </motion.div>
        );
  })}
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Main Analytics Hub */}
        <div className="lg:col-span-8 space-y-8">
          <motion.div
            className="glass-card p-8 bg-white/40 border-white/20 relative overflow-hidden"
          >
            <div className="flex justify-between items-center mb-10">
              <div>
                <h3 className="text-xl font-black text-[#2C3639] tracking-tight">Emotional Resilience Profile</h3>
                <p className="text-sm text-text-secondary mt-1">Vocal telemetry sync successful</p>
              </div>
              <div className="flex gap-2 p-1 bg-[#5C675D]/5 rounded-xl border border-[#5C675D]/10">
                <button className="px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest text-[#5C675D]/60 hover:text-text-primary transition-all">Week</button>
                <button className="px-4 py-1.5 rounded-lg bg-white text-[10px] font-bold uppercase tracking-widest text-primary shadow-sm border border-primary/10">Day</button>
              </div>
            </div>
            
            <div className="h-[300px] w-full">
              <StressTrendChart />
            </div>
            
            <div className="grid md:grid-cols-3 gap-6 mt-10 pt-8 border-t border-[#5C675D]/10">
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
                 <p className="text-[10px] text-[#5F6F52] uppercase tracking-[0.2em] font-black mb-2">Neural Accuracy</p>
                 <p className="text-xl font-black text-[#2C3639]">98.4%</p>
              </div>
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
                 <p className="text-[10px] text-[#5F6F52] uppercase tracking-[0.2em] font-black mb-2">Baseline Drift</p>
                 <p className="text-xl font-black text-[#2C3639]">Minimal</p>
              </div>
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
                 <p className="text-[10px] text-[#5F6F52] uppercase tracking-[0.2em] font-black mb-2">Stability Streak</p>
                 <p className="text-xl font-black text-[#2C3639]">12 Days</p>
              </div>
            </div>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Journal Snippet */}
            <div className="glass-card p-8 bg-white/40 border-white/20">
              <div className="flex items-center justify-between mb-8">
                <h4 className="font-black text-[12px] uppercase tracking-widest flex items-center gap-3 text-[#2C3639]">
                  <Clock className="w-4 h-4 text-primary" />
                  Recent Reflection
                </h4>
                <Link to="/journal" className="text-[10px] font-black uppercase tracking-widest text-primary hover:underline">Full Log</Link>
              </div>
              <div className="space-y-3">
                  {[
                  {
                    time: "Live",
                    label: latestReflection?.reflection || latestRelapse?.summary || "Submit a journal entry to sync live relapse analysis.",
                    status: latestRelapse?.risk_level || "Ready",
                    color: latestRelapse?.risk_level === "high" ? "bg-accent-red" : latestRelapse?.risk_level === "medium" ? "bg-accent-amber" : "bg-primary"
                  },
                  { time: "Voice", label: hasUsableTranscript(latestVoice) ? latestVoice?.transcript : "Run Live Capture or upload audio with transcription keys configured.", status: latestVoice?.voice_risk_level || "Ready", color: latestVoice?.voice_risk_level === "high" ? "bg-accent-red" : latestVoice?.voice_risk_level === "medium" ? "bg-accent-amber" : "bg-primary" },
                  { time: "Crisis", label: latestCrisis?.message || "Use the crisis mic to sync a voice-to-text support check-in.", status: latestCrisis?.risk_level || "Ready", color: latestCrisis?.risk_level === "high" ? "bg-accent-red" : latestCrisis?.risk_level === "medium" ? "bg-accent-amber" : "bg-primary" },
                  { time: "Backend", label: dashboardStats ? `${dashboardStats.total_analyses} aggregate analyses recorded server-side.` : "Dashboard stats will appear when the backend is online.", status: apiStatus, color: apiStatus === "online" ? "bg-primary" : "bg-accent-red" },
                ].map((s, idx) => (
                  <div key={idx} className="p-4 rounded-2xl hover:bg-white/40 transition-all cursor-pointer border border-transparent hover:border-white/20 group bg-white/20">
                    <div className="flex justify-between items-center">
                       <div>
                         <p className="text-sm font-bold text-[#2C3639] group-hover:text-primary transition-colors">{s.label}</p>
                         <p className="text-[10px] text-text-muted mt-1">{s.time}</p>
                       </div>
                       <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-full text-white uppercase tracking-tighter", s.color)}>
                         {s.status}
                       </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Insights & Coaching */}
            <div className="glass-card p-8 bg-primary text-white border-none shadow-2xl shadow-primary/30 relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:scale-110 transition-transform">
                 <Zap className="w-12 h-12" />
               </div>
               <h4 className="font-black text-[12px] uppercase tracking-[0.2em] mb-8 text-white/80">AI Insight of the Day</h4>
               <p className="text-lg font-medium leading-relaxed mb-10 italic">
                 "{latestReflection?.reflection || latestRelapse?.summary || latestCrisis?.response || (hasUsableTranscript(latestVoice) ? latestVoice?.transcript : "") || "Your live backend connection is ready. Use Journal, Crisis, or Voice Scan to bring real AI signals into this dashboard."}"
               </p>
               <div className="mt-auto">
                 <Link to="/crisis" className="block text-center w-full py-4 rounded-xl bg-white text-primary font-black text-[10px] uppercase tracking-[0.2em] shadow-lg hover:-translate-y-1 transition-all">
                   Talk to AI Specialist
                 </Link>
               </div>
            </div>
          </div>
        </div>

        {/* Sidebar Widgets */}
        <div className="lg:col-span-4 space-y-8">
          {/* Risk Meter Component */}
          <div className="glass-card p-8 flex flex-col items-center bg-white/40 border-white/20">
            <h3 className="text-[12px] font-black uppercase tracking-widest mb-10 w-full text-left text-[#2C3639]">Resilience Status</h3>
            <RiskMeter score={Math.round(liveRiskScore)} label={liveRiskLabel} />
            <div className="mt-10 pt-8 border-t border-[#5C675D]/10 w-full space-y-4">
               <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/50 border border-white/30">
                  <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#2C3639]">Vocal Anchor Locked</p>
                    <p className="text-[10px] text-text-secondary mt-1">High confidence in current emotional stability score.</p>
                  </div>
               </div>
            </div>
          </div>

          {/* Therapy Booking */}
          <div className="glass-card p-8 bg-[#2C3639] text-white border-none overflow-hidden relative">
            <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <Calendar className="w-5 h-5 text-primary" />
                <h4 className="font-bold text-sm tracking-tight">Therapy Session</h4>
              </div>
              <p className="text-xs text-white/70 mb-8 leading-relaxed">Your next guided reflection is scheduled for tomorrow.</p>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between p-4 rounded-xl bg-white/10 border border-white/10">
                  <div className="flex items-center gap-3">
                    <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah" className="w-8 h-8 rounded-lg" />
                    <div>
                      <p className="text-xs font-bold">Dr. Sarah Chen</p>
                      <p className="text-[9px] opacity-60">Neural Ph.D</p>
                    </div>
                  </div>
                  <Clock className="w-4 h-4 opacity-40" />
                </div>
                <button className="w-full py-4 rounded-xl bg-primary text-white font-black text-[10px] uppercase tracking-widest shadow-lg hover:scale-105 transition-transform">
                  Join Session
                </button>
              </div>
            </div>
          </div>

          {/* Community & Support */}
          <div className="glass-card p-8 bg-white/40 border-white/20">
            <h4 className="font-black text-[12px] uppercase tracking-widest mb-8 text-[#2C3639]">Community Pulse</h4>
            <div className="space-y-6">
              {[
                { user: "Mark R.", msg: "30 days today! Grateful for the support.", icon: "😀" },
                { user: "Elena T.", msg: "AI caught my stress spike early today.", icon: "🌱" },
              ].map((post, idx) => (
                <div key={idx} className="flex gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-xl shrink-0 border border-primary/10">
                     {post.icon}
                   </div>
                   <div>
                      <p className="text-[10px] font-black text-primary uppercase tracking-tighter">{post.user}</p>
                      <p className="text-xs text-text-secondary leading-relaxed mt-1">{post.msg}</p>
                   </div>
                </div>
              ))}
              <button className="w-full flex items-center justify-center gap-2 py-4 rounded-xl border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest hover:bg-primary/5 transition-all">
                Access Forum
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
