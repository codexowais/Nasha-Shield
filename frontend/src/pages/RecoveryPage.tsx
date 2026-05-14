import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { 
  Trophy, 
  Target, 
  Zap, 
  TrendingUp,
  Award,
  Star,
  History,
  Flame,
  Mic2
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import type { RelapseAnalysisResponse, VoiceAnalysisResponse } from "@/src/lib/api";

type StoredJournalEntry = {
  text: string;
  stress_level: number;
  sleep_hours: number;
  craving_level: number;
  analysis?: RelapseAnalysisResponse;
  created_at: string;
};

type StoredCrisisMessage = {
  message: string;
  response: string;
  risk_level: "low" | "medium" | "high";
  emotions: string[];
  needs_escalation: boolean;
  created_at: string;
};

type Milestone = {
  title: string;
  date: string;
  desc: string;
  status: "complete" | "upcoming";
};

function hasUsableTranscript(voice: VoiceAnalysisResponse | null) {
  if (!voice?.transcript) return false;
  return !voice.transcript.toLowerCase().includes("transcription unavailable");
}

export function RecoveryPage() {
  const [latestJournal, setLatestJournal] = useState<StoredJournalEntry | null>(null);
  const [latestVoice, setLatestVoice] = useState<VoiceAnalysisResponse | null>(null);
  const [latestCrisis, setLatestCrisis] = useState<StoredCrisisMessage | null>(null);
  const [customMilestones, setCustomMilestones] = useState<Milestone[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const journal = localStorage.getItem("voiceanchor:lastJournalEntry");
      const voice = localStorage.getItem("voiceanchor:lastVoiceAnalysis");
      const crisis = localStorage.getItem("voiceanchor:lastCrisisMessage");
      const milestones = localStorage.getItem("voiceanchor:recoveryMilestones");

      if (journal) setLatestJournal(JSON.parse(journal));
      if (voice) {
        const parsedVoice = JSON.parse(voice) as VoiceAnalysisResponse;
        if (hasUsableTranscript(parsedVoice)) {
          setLatestVoice(parsedVoice);
        } else {
          localStorage.removeItem("voiceanchor:lastVoiceAnalysis");
        }
      }
      if (crisis) setLatestCrisis(JSON.parse(crisis));
      if (milestones) setCustomMilestones(JSON.parse(milestones));
    } catch {
      // Local demo state is optional.
    }
  }, []);

  const baseMilestones: Milestone[] = [
    { title: "Point of Anchor", date: "May 01, 2026", desc: "Successfully completed first 24 hours of voice monitoring and baseline neural mapping.", status: "complete" },
    { title: "Vocal Stability Baseline", date: "May 07, 2026", desc: latestVoice ? `Latest voice scan returned a ${latestVoice.voice_risk_level} signal with ${Math.round(latestVoice.confidence * 100)}% confidence.` : "Use Live Capture in Voice Scan, or speak through Crisis Support, to sync a real transcript here.", status: latestVoice ? "complete" : "upcoming" },
    { title: "Journal Reflection Synced", date: latestJournal ? new Date(latestJournal.created_at).toLocaleDateString() : "Pending", desc: latestJournal?.analysis ? `Latest journal risk signal is ${latestJournal.analysis.risk_level} at ${Math.round(latestJournal.analysis.risk_score)} / 100.` : "Submit a journal entry to add relapse analysis to this timeline.", status: latestJournal ? "complete" : "upcoming" },
    { title: "Crisis Voice Anchor", date: latestCrisis ? new Date(latestCrisis.created_at).toLocaleDateString() : "Pending", desc: latestCrisis ? `Latest support check-in was marked ${latestCrisis.risk_level}; transcript and response are connected to this recovery map.` : "Use the crisis mic to transcribe a support check-in.", status: latestCrisis ? "complete" : "upcoming" },
    { title: "First Moon Cycle", date: "Target: June 01", desc: "Achieve 30 days of consistent emotional tracking and AI-assisted reflection.", status: "upcoming" },
  ];

  const milestones = useMemo(() => [...baseMilestones, ...customMilestones], [latestVoice, latestJournal, latestCrisis, customMilestones]);
  const completedCount = milestones.filter((milestone) => milestone.status === "complete").length;
  const stabilityScore = latestJournal?.analysis?.risk_score
    ? Math.max(0, 100 - Math.round(latestJournal.analysis.risk_score))
    : latestVoice?.stress_score
      ? Math.max(0, 100 - Math.round(latestVoice.stress_score))
      : 88;

  const registerMilestone = () => {
    const nextMilestone: Milestone = {
      title: "Manual Recovery Check-In",
      date: new Date().toLocaleDateString(),
      desc: latestJournal?.text
        ? `Registered after journal note: "${latestJournal.text.slice(0, 96)}${latestJournal.text.length > 96 ? "..." : ""}"`
        : latestCrisis?.message
          ? `Registered after crisis check-in: "${latestCrisis.message.slice(0, 96)}${latestCrisis.message.length > 96 ? "..." : ""}"`
          : "Registered a steady recovery check-in from the Recovery page.",
      status: "complete",
    };
    const updated = [nextMilestone, ...customMilestones];
    setCustomMilestones(updated);
    localStorage.setItem("voiceanchor:recoveryMilestones", JSON.stringify(updated));
    setNotice("Milestone registered and synced to this recovery map.");
  };

  const downloadAudit = () => {
    const audit = {
      exported_at: new Date().toISOString(),
      stability_score: stabilityScore,
      completed_milestones: completedCount,
      latest_journal: latestJournal,
      latest_voice: latestVoice,
      latest_crisis: latestCrisis,
      milestones,
    };
    const blob = new Blob([JSON.stringify(audit, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `voiceanchor-recovery-audit-${Date.now()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Recovery audit downloaded.");
  };

  return (
    <div className="space-y-12 pb-16 selection:bg-primary/10">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
        <div>
          <h1 className="text-3xl font-black text-[#2C3639] tracking-tight text-[clamp(1.5rem,4vw,2.25rem)]">Your Recovery Journey</h1>
          <p className="text-text-secondary mt-2 font-medium">Journal, voice scan, and crisis support signals are synced into one recovery view.</p>
        </div>
        <div className="flex gap-4">
           <div className="px-6 py-4 rounded-2xl bg-white shadow-xl shadow-black/5 border border-[#5C675D]/10 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-accent-amber/10 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-accent-amber" />
              </div>
              <div>
                <p className="text-[10px] text-text-muted uppercase tracking-[0.2em] font-black">Current Tier</p>
                <p className="font-black text-[#2C3639] text-sm italic">Stage {Math.max(1, Math.min(4, completedCount))}: Foundation</p>
              </div>
           </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-10">
          {/* Milestone Map */}
          <div className="glass-card p-10 md:p-14 relative overflow-hidden bg-white/40 border-white/20">
             <div className="absolute top-0 right-0 w-80 h-80 bg-primary/5 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2" />
             <div className="flex items-center justify-between mb-16">
               <h3 className="text-xl font-black text-[#2C3639] flex items-center gap-4">
                  <Target className="w-6 h-6 text-primary" />
                  Resilience Milestones
               </h3>
               <button
                type="button"
                onClick={downloadAudit}
                className="text-[10px] font-black uppercase tracking-widest text-[#5C675D]/60 hover:text-primary transition-all"
               >
                Download Audit
               </button>
             </div>
             
             <div className="relative">
                <div className="absolute left-7 top-4 bottom-4 w-[2px] bg-gradient-to-b from-primary via-primary/20 to-transparent" />
                <div className="space-y-12">
                   {milestones.map((m, i) => (
                     <div key={`${m.title}-${m.date}-${i}`} className="relative pl-20 group">
                        <div className={cn(
                          "absolute left-2.5 w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all duration-700 z-10 shadow-lg",
                          m.status === "complete"
                            ? "bg-primary border-primary shadow-primary/25" 
                            : "bg-white border-[#5C675D]/10 group-hover:border-primary/40"
                        )}>
                           {m.status === "complete" ? <Star className="w-4 h-4 text-white fill-white animate-pulse-slow" /> : <div className="w-2 h-2 rounded-full bg-[#5C675D]/20 group-hover:bg-primary/40 transition-colors" />}
                        </div>
                        <motion.div 
                          initial={{ opacity: 0, x: 20 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.1, duration: 0.8 }}
                          className="glass-card p-10 border-white/60 bg-white/60 group-hover:bg-white group-hover:shadow-2xl group-hover:-translate-y-2 transition-all duration-700"
                        >
                           <div className="flex flex-col sm:flex-row sm:justify-between mb-6 gap-3">
                              <div>
                                <h4 className={cn("font-black text-xl tracking-tight text-[#2C3639]", m.status === "upcoming" && "opacity-40")}>{m.title}</h4>
                                <p className="text-[10px] uppercase font-black text-primary tracking-[0.2em] mt-1">{m.date}</p>
                              </div>
                              <div className={cn("px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest self-start", 
                                m.status === "complete" ? "bg-primary/10 text-primary" : "bg-gray-100 text-gray-500")}>
                                {m.status}
                              </div>
                           </div>
                           <p className="text-sm text-text-secondary leading-relaxed pr-8 font-medium">{m.desc}</p>
                        </motion.div>
                     </div>
                   ))}
                </div>
             </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-10">
           {/* Streak Card */}
           <div className="glass-card p-12 text-center flex flex-col items-center bg-white/40 border-white/20 relative overflow-hidden group">
              <div className="absolute inset-0 bg-primary/5 -translate-y-full group-hover:translate-y-0 transition-transform duration-1000" />
              <div className="w-24 h-24 rounded-[2.5rem] bg-primary/5 border border-primary/10 flex items-center justify-center mb-10 shadow-xl shadow-black/5 relative group">
                 <div className="absolute inset-0 bg-primary/10 scale-0 group-hover:scale-100 transition-transform duration-700 rounded-[2.5rem]" />
                 <Flame className="w-12 h-12 text-primary relative z-10 animate-pulse-slow" />
              </div>
              <p className="text-[11px] text-text-muted uppercase tracking-[0.4em] font-black mb-4">Unbroken Anchor Streak</p>
              <h4 className="text-6xl font-black mb-2 text-[#2C3639] tracking-tighter">{completedCount}</h4>
              <p className="text-sm text-primary font-bold mb-12 italic">completed anchors across your recovery map.</p>
              
              <div className="w-full space-y-4">
                 <div className="p-6 rounded-2xl bg-white/60 border border-[#5C675D]/10 flex items-center justify-between shadow-lg shadow-black/5 hover:scale-[1.02] transition-transform">
                    <div className="flex flex-col items-start">
                      <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Growth Velocity</span>
                      <span className="text-lg font-black text-primary">{stabilityScore}%</span>
                    </div>
                    <TrendingUp className="w-5 h-5 text-primary" />
                 </div>
                 <button
                  type="button"
                  onClick={registerMilestone}
                  className="w-full primary-button py-5 text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-primary/20 hover:-translate-y-1 transition-all"
                 >
                    Register Milestone
                 </button>
                 {notice && (
                  <p className="text-xs text-primary font-bold bg-primary/5 border border-primary/10 rounded-2xl px-4 py-3">
                    {notice}
                  </p>
                 )}
              </div>
           </div>

           {/* Achievements */}
           <div className="glass-card p-10 bg-[#2C3639] text-white border-none group relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:rotate-12 transition-transform duration-700">
                <Award className="w-40 h-40" />
              </div>
              <h4 className="font-black text-[12px] uppercase tracking-[0.2em] mb-10 text-white/60 flex items-center gap-4">
                 <Award className="w-5 h-5 text-accent-amber" />
                 Recent Recognition
              </h4>
              <div className="flex items-center gap-6">
                 <div className="w-20 h-20 rounded-3xl bg-white/10 shadow-lg border border-white/20 flex items-center justify-center shrink-0">
                    <Zap className="w-10 h-10 text-primary" />
                 </div>
                 <div>
                    <p className="font-black text-xl tracking-tight">{latestJournal?.analysis?.risk_level ? `${latestJournal.analysis.risk_level} Signal Logged` : "Stress Master"}</p>
                    <p className="text-xs text-white/50 mt-1.5 leading-relaxed font-medium">
                      {latestJournal?.analysis
                        ? `${Math.round(latestJournal.analysis.risk_score)} / 100 journal risk score captured from your latest reflection.`
                        : "Submit a journal entry to replace demo recognition with your live analysis."}
                    </p>
                 </div>
              </div>
           </div>

           {/* Wisdom */}
           <div className="glass-card p-10 bg-white/40 border-white/20 relative">
              <div className="p-4 rounded-2xl bg-primary/5 w-fit mb-8">
                 <History className="w-5 h-5 text-primary" />
              </div>
              <p className="text-sm italic text-text-secondary leading-relaxed font-medium">
                "{latestCrisis?.message || (hasUsableTranscript(latestVoice) ? latestVoice?.transcript : "") || latestJournal?.text || "Recovery is not a linear climb; it is a series of anchors that help you notice what is changing."}"
              </p>
              <div className="mt-8 flex items-center gap-4 border-t border-[#5C675D]/10 pt-8">
                 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                   <Mic2 className="w-4 h-4 text-primary" />
                 </div>
                 <div>
                   <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2C3639]">Clinical Insight</p>
                   <p className="text-[9px] text-[#5C675D]/60 font-bold">Latest synced support signal</p>
                 </div>
              </div>
           </div>

           <div className="grid grid-cols-3 gap-3">
             <Link to="/journal" className="rounded-2xl bg-white border border-[#5C675D]/10 p-4 text-center text-[9px] font-black uppercase tracking-widest text-primary hover:bg-primary hover:text-white transition-all">
               Journal
             </Link>
             <Link to="/voice-analysis" className="rounded-2xl bg-white border border-[#5C675D]/10 p-4 text-center text-[9px] font-black uppercase tracking-widest text-primary hover:bg-primary hover:text-white transition-all">
               Voice
             </Link>
             <Link to="/crisis" className="rounded-2xl bg-white border border-[#5C675D]/10 p-4 text-center text-[9px] font-black uppercase tracking-widest text-primary hover:bg-primary hover:text-white transition-all">
               Crisis
             </Link>
           </div>
        </div>
      </div>
    </div>
  );
}
