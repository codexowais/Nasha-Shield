import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { 
  Plus, 
  Calendar, 
  Tag, 
  Sparkles,
  Book,
  Search,
  ChevronRight,
  TrendingUp,
  Brain,
  Hash,
  PenTool,
  Save,
  Clock
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import { analyzeRelapse, analyzeRiskText, reflectJournal, type RelapseAnalysisResponse } from "@/src/lib/api";

type JournalEntry = {
  id: string;
  title: string;
  date: string;
  mood: string;
  color: string;
  tag: string;
  text: string;
  stress_level?: number;
  sleep_hours?: number;
  craving_level?: number;
  analysis?: RelapseAnalysisResponse;
  reflection?: string;
  created_at?: string;
};

const JOURNAL_ENTRIES_KEY = "voiceanchor:journalEntries";

export function JournalPage() {
  const [activeTab, setActiveTab] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [entryTitle, setEntryTitle] = useState("Managing the Craving");
  const [journalText, setJournalText] = useState("I feel overwhelmed and tempted tonight, but I want to stay honest and ask for support before the craving gets worse.");
  const [stressLevel, setStressLevel] = useState(7);
  const [sleepHours, setSleepHours] = useState(5);
  const [cravingLevel, setCravingLevel] = useState(6);
  const [analysis, setAnalysis] = useState<RelapseAnalysisResponse | null>(null);
  const [reflection, setReflection] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedEntries, setSavedEntries] = useState<JournalEntry[]>([]);

  const starterEntries: JournalEntry[] = [
    {
      id: "starter-craving",
      title: "Managing the Craving",
      date: "Today",
      mood: "Challenged",
      color: "bg-accent-amber",
      tag: "Anchor Support",
      text: "I feel overwhelmed and tempted tonight, but I want to stay honest and ask for support before the craving gets worse.",
    },
    {
      id: "starter-gratitude",
      title: "Morning Gratitude",
      date: "Yesterday",
      mood: "Peaceful",
      color: "bg-primary",
      tag: "Gratitude",
      text: "This morning felt quieter. I noticed the craving pass without needing to chase it, and I felt grateful for one steady breath.",
    },
    {
      id: "starter-resilience",
      title: "Reflections on Resilience",
      date: "May 10",
      mood: "Strong",
      color: "bg-primary",
      tag: "Routine",
      text: "The routine is helping. I am not perfect, but I keep showing up before things get too loud.",
    },
    {
      id: "starter-anchor",
      title: "The 3 AM Anchor",
      date: "May 08",
      mood: "Vulnerable",
      color: "bg-accent-red",
      tag: "Anchor Support",
      text: "3 AM was hard. I felt alone and scared of slipping, so I opened this instead of pretending it was fine.",
    },
  ];

  useEffect(() => {
    try {
      const storedEntries = localStorage.getItem(JOURNAL_ENTRIES_KEY);
      if (storedEntries) {
        setSavedEntries(JSON.parse(storedEntries));
      }

      const crisisTranscript = localStorage.getItem("voiceanchor:lastCrisisTranscript");
      if (!crisisTranscript) return;
      const parsed = JSON.parse(crisisTranscript) as { transcript?: string };
      if (parsed.transcript && !journalText.trim()) {
        setJournalText(parsed.transcript);
      }
    } catch {
      // Shared local demo state is optional.
    }
  }, []);

  const entries = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return [...savedEntries, ...starterEntries].filter((entry) => {
      const matchesSearch = !normalizedSearch
        || entry.title.toLowerCase().includes(normalizedSearch)
        || entry.text.toLowerCase().includes(normalizedSearch)
        || entry.mood.toLowerCase().includes(normalizedSearch);
      const matchesTag = activeTab === "all" || entry.tag === activeTab;
      return matchesSearch && matchesTag;
    });
  }, [activeTab, searchTerm, savedEntries]);

  const startNewEntry = () => {
    setEntryTitle("Untitled Reflection");
    setJournalText("");
    setAnalysis(null);
    setReflection("");
    setError("");
    setActiveTab("all");
  };

  const submitJournal = async () => {
    const trimmed = journalText.trim();
    if (!trimmed) {
      setError("Write a few words before asking VoiceAnchor to reflect.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      console.log("[VoiceAnchor Journal] submit started; calling relapse analysis and Hugging Face risk classifier");
      const huggingFaceRiskPromise = analyzeRiskText(trimmed)
        .then((riskResult) => {
          console.log("[VoiceAnchor Journal] Hugging Face risk result received", {
            source: riskResult.source,
            confidence: riskResult.confidence,
            risk_level: riskResult.risk_level,
            risk_score: riskResult.risk_score,
          });
          localStorage.setItem("voiceanchor:lastHuggingFaceRisk", JSON.stringify({
            source: riskResult.source,
            confidence: riskResult.confidence,
            risk_level: riskResult.risk_level,
            risk_score: riskResult.risk_score,
            detected_triggers: riskResult.detected_triggers,
            created_at: new Date().toISOString(),
          }));
          return riskResult;
        })
        .catch((riskError) => {
          console.error("[VoiceAnchor HF] risk classifier call failed; relapse analysis will continue", riskError);
          return null;
        });

      const result = await analyzeRelapse({
        journal_text: trimmed,
        stress_level: stressLevel,
        sleep_hours: sleepHours,
        craving_level: cravingLevel,
      });
      await huggingFaceRiskPromise;
      setAnalysis(result);
      const now = new Date();
      const safeTitle = entryTitle.trim() || "Untitled Reflection";
      localStorage.setItem("voiceanchor:lastRelapseAnalysis", JSON.stringify(result));
      const latestEntry = {
        title: safeTitle,
        text: trimmed,
        stress_level: stressLevel,
        sleep_hours: sleepHours,
        craving_level: cravingLevel,
        analysis: result,
        created_at: now.toISOString(),
      };
      localStorage.setItem("voiceanchor:lastJournalEntry", JSON.stringify(latestEntry));

      let reflectionText = result.summary;

      try {
        const journalReflection = await reflectJournal(trimmed, result.risk_level);
        reflectionText = journalReflection.reflection;
        setReflection(reflectionText);
        localStorage.setItem("voiceanchor:lastJournalReflection", JSON.stringify({
          reflection: reflectionText,
          risk_level: result.risk_level,
          created_at: now.toISOString(),
        }));
      } catch {
        setReflection(reflectionText);
      }

      const savedEntry: JournalEntry = {
        id: `${now.getTime()}`,
        title: safeTitle,
        date: now.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        mood: result.risk_level === "high" ? "Vulnerable" : result.risk_level === "medium" ? "Challenged" : "Grounded",
        color: result.risk_level === "high" ? "bg-accent-red" : result.risk_level === "medium" ? "bg-accent-amber" : "bg-primary",
        tag: result.emotion_detected[0] || "Anchor Support",
        text: trimmed,
        stress_level: stressLevel,
        sleep_hours: sleepHours,
        craving_level: cravingLevel,
        analysis: result,
        reflection: reflectionText,
        created_at: now.toISOString(),
      };
      const updatedEntries = [savedEntry, ...savedEntries].slice(0, 20);
      setSavedEntries(updatedEntries);
      localStorage.setItem(JOURNAL_ENTRIES_KEY, JSON.stringify(updatedEntries));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach the backend. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const riskColor = analysis?.risk_level === "high"
    ? "text-accent-red"
    : analysis?.risk_level === "medium"
      ? "text-accent-amber"
      : "text-primary";

  return (
    <div className="grid lg:grid-cols-12 gap-10 selection:bg-primary/10 pb-16">
      {/* Left List Column */}
      <div className="lg:col-span-4 space-y-10">
        <div className="glass-card p-10 bg-white/40 border-white/20 shadow-2xl shadow-black/5">
          <div className="flex items-center justify-between mb-10">
            <h3 className="text-xl font-black text-[#2C3639] tracking-tight italic">Reflections</h3>
            <button
              type="button"
              onClick={startNewEntry}
              aria-label="Start a new journal entry"
              className="w-12 h-12 rounded-2xl bg-[#2C3639] flex items-center justify-center hover:scale-110 transition-transform shadow-xl shadow-black/20 group"
            >
              <Plus className="w-6 h-6 text-white group-hover:rotate-90 transition-transform duration-500" />
            </button>
          </div>
          
          <div className="relative mb-10">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C675D]/40" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search your soul..." 
              aria-label="Search journal entries"
              className="w-full bg-white border border-[#5C675D]/10 rounded-2xl py-4 pl-14 pr-6 text-sm outline-none focus:border-primary/40 transition-all font-medium placeholder:text-[#5C675D]/40 text-[#2C3639] shadow-inner"
            />
          </div>

          <div className="space-y-4">
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setEntryTitle(entry.title);
                  setJournalText(entry.text);
                  setError("");
                  setAnalysis(entry.analysis || null);
                  setReflection(entry.reflection || "");
                  if (typeof entry.stress_level === "number") setStressLevel(entry.stress_level);
                  if (typeof entry.sleep_hours === "number") setSleepHours(entry.sleep_hours);
                  if (typeof entry.craving_level === "number") setCravingLevel(entry.craving_level);
                }}
                className="w-full text-left p-6 rounded-[2rem] bg-white/60 border border-white/40 hover:bg-white hover:shadow-2xl transition-all cursor-pointer group hover:-translate-y-1 duration-500"
              >
                 <div className="flex justify-between items-start mb-4">
                    <p className="text-base font-black text-[#2C3639] tracking-tight group-hover:text-primary transition-colors italic">{entry.title}</p>
                    <span className="text-[10px] text-[#5C675D]/40 uppercase font-black tracking-widest">{entry.date}</span>
                 </div>
                 <div className="flex items-center gap-3">
                    <div className={cn("w-2 h-2 rounded-full", entry.color)} />
                    <span className="text-[10px] uppercase font-black text-[#5C675D]/60 tracking-[0.2em]">{entry.mood}</span>
                 </div>
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card p-10 bg-white/40 border-white/20 shadow-xl shadow-black/5">
           <h4 className="font-black text-[12px] uppercase tracking-[0.2em] mb-8 flex items-center gap-4 text-[#2C3639]">
             <Hash className="w-5 h-5 text-primary" />
             Recurring Themes
           </h4>
           <div className="flex flex-wrap gap-3">
              {["Gratitude", "Patience", "Neural Flow", "Anchor Support", "Routine"].map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTab(activeTab === tag ? "all" : tag)}
                  className={cn(
                    "px-5 py-3 rounded-xl border border-[#5C675D]/10 text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-sm",
                    activeTab === tag ? "bg-primary text-white" : "bg-white text-[#5C675D]/60 hover:text-white hover:bg-primary"
                  )}
                >
                  {tag}
                </button>
              ))}
           </div>
        </div>

        <div className="glass-card p-10 bg-[#2C3639] text-white border-none shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-5">
             <Clock className="w-24 h-24 text-white" />
           </div>
           <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 mb-4">Journal Consistency</p>
           <h4 className="text-3xl font-black italic tracking-tighter mb-2">92% Engagement</h4>
           <p className="text-xs text-white/50 leading-relaxed font-medium">Your reflective depth has increased significantly this week. Keep flowing.</p>
        </div>
      </div>

      {/* Main Journal Editor */}
      <div className="lg:col-span-8 space-y-10">
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "circOut" }}
          className="glass-card p-12 md:p-16 flex flex-col min-h-[700px] bg-white/40 border-white/20 shadow-2xl shadow-black/5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 pb-12 border-b border-[#5C675D]/10 gap-8">
            <div>
              <p className="text-[11px] text-[#5C675D]/40 uppercase tracking-[0.4em] font-black mb-3">Reflective Entry Hub</p>
              <input
                value={entryTitle}
                onChange={(event) => setEntryTitle(event.target.value)}
                aria-label="Journal entry title"
                className="w-full max-w-xl bg-transparent border-none outline-none text-4xl font-black text-[#2C3639] tracking-tighter italic placeholder:text-[#5C675D]/20 focus:bg-white/50 focus:ring-2 focus:ring-primary/10 rounded-xl px-1"
                placeholder="Name this reflection"
              />
            </div>
            <div className="flex gap-6 items-center">
               <Link to="/recovery" className="flex items-center gap-3 text-[#5C675D]/60 hover:text-primary text-[10px] font-black uppercase tracking-[0.3em] transition-all group">
                  <Calendar className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  Audit
               </Link>
               <button
                  onClick={submitJournal}
                  disabled={isSubmitting}
                  className="bg-[#2C3639] text-white px-10 py-5 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.3em] shadow-2xl shadow-black/20 hover:-translate-y-1 transition-all flex items-center gap-3 active:translate-y-0 disabled:opacity-60"
                >
                  <Save className="w-4 h-4 text-primary" />
                  {isSubmitting ? "Analyzing" : "Preserve"}
               </button>
            </div>
          </div>

          <div className="flex-1">
             <textarea 
              placeholder="Start your flow... Nasha Shield is holding space for your truth."
              value={journalText}
              onChange={(event) => setJournalText(event.target.value)}
              className="w-full h-full bg-transparent border-none outline-none text-2xl text-[#2C3639] placeholder:text-[#5C675D]/20 resize-none leading-[1.6] font-serif italic tracking-tight font-medium"
             />
          </div>

          <div className="mt-12 pt-12 border-t border-[#5C675D]/10 space-y-10">
             <div className="grid md:grid-cols-3 gap-6">
                {[
                  { label: "Stress", value: stressLevel, setValue: setStressLevel, max: 10, suffix: "/10" },
                  { label: "Sleep", value: sleepHours, setValue: setSleepHours, max: 12, suffix: "h" },
                  { label: "Craving", value: cravingLevel, setValue: setCravingLevel, max: 10, suffix: "/10" },
                ].map((control) => (
                  <label key={control.label} className="p-5 rounded-2xl bg-white/60 border border-[#5C675D]/10 shadow-inner">
                    <div className="flex justify-between mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-[#5C675D]/50">
                      <span>{control.label}</span>
                      <span className="text-[#2C3639]">{control.value}{control.suffix}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={control.max}
                      step={control.label === "Sleep" ? 0.5 : 1}
                      value={control.value}
                      onChange={(event) => control.setValue(Number(event.target.value))}
                      className="w-full accent-[#5F6F52]"
                    />
                  </label>
                ))}
             </div>

             {error && (
                <div className="rounded-2xl border border-accent-red/20 bg-accent-red/5 px-6 py-4 text-sm font-bold text-accent-red">
                  {error}
                </div>
             )}

             <div className="flex flex-wrap items-center justify-between gap-10">
             <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === "Anchor Support" ? "all" : "Anchor Support")}
                  aria-label="Filter journal entries by anchor support"
                  className="w-14 h-14 rounded-2xl bg-white shadow-xl border border-[#5C675D]/10 text-primary flex items-center justify-center hover:scale-110 transition-all"
                >
                   <Tag className="w-6 h-6" />
                </button>
                <div className="h-10 w-[2px] bg-[#5C675D]/10 hidden sm:block" />
                <div className="flex items-center gap-4 px-6 py-3 rounded-2xl bg-accent-amber/5 border border-accent-amber/10 text-accent-amber text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-black/5 animate-pulse-slow">
                   <TrendingUp className="w-4 h-4" />
                   Cerebral Activity Elevated
                </div>
             </div>
             
             <div className="flex items-center gap-10">
                <span className="text-[11px] font-black uppercase tracking-[0.3em] text-[#5C675D]/40">324 Insight Fragments Captured</span>
                <button
                  onClick={submitJournal}
                  disabled={isSubmitting}
                  aria-label="Analyze journal entry"
                  className="w-16 h-16 rounded-[2rem] bg-primary text-white hover:scale-110 transition-all shadow-xl shadow-primary/30 flex items-center justify-center group disabled:opacity-60"
                >
                  <Sparkles className="w-7 h-7 group-hover:rotate-12 transition-transform duration-500" />
                </button>
             </div>
             </div>
          </div>
        </motion.div>

        {/* AI Insight Cards */}
        <div className="grid md:grid-cols-2 gap-10">
           <div className="glass-card p-12 bg-white/40 border-white/20 shadow-2xl shadow-black/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-1000">
                <Brain className="w-32 h-32" />
              </div>
              <div className="flex items-center gap-5 mb-10">
                 <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center shadow-xl shadow-primary/30">
                    <Brain className="w-7 h-7" />
                 </div>
                 <h4 className="font-black text-[#2C3639] text-xl tracking-tight italic">Neural Reflection</h4>
              </div>
              <p className="text-base text-text-secondary leading-relaxed italic mb-10 border-l-4 border-primary/20 pl-8 font-medium">
                "{reflection || analysis?.summary || "Write an entry and ask VoiceAnchor for a grounded reflection. The backend will analyze relapse risk and return a compassionate next step."}"
              </p>
              <Link to="/crisis" className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-primary group-hover:gap-5 transition-all">
                Deep Dive Sessions
                <ChevronRight className="w-4 h-4" />
              </Link>
           </div>

           <div className="glass-card p-12 bg-white/40 border-white/20 shadow-2xl shadow-black/5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-1000">
                <Sparkles className="w-32 h-32 text-primary" />
              </div>
              <div className="flex items-center gap-5 mb-10">
                 <div className="w-14 h-14 rounded-2xl bg-[#2C3639] text-white flex items-center justify-center shadow-xl shadow-black/30">
                    <TrendingUp className="w-7 h-7 text-primary" />
                 </div>
                 <h4 className="font-black text-[#2C3639] text-xl tracking-tight italic">Evolution Index</h4>
              </div>
              {analysis ? (
                <div className="space-y-6 mb-10 border-l-4 border-primary/20 pl-8">
                  <p className="text-[10px] uppercase tracking-[0.3em] font-black text-[#5C675D]/50">Risk Signal</p>
                  <p className={cn("text-4xl font-black uppercase italic", riskColor)}>{analysis.risk_level}</p>
                  <p className="text-sm font-bold text-text-secondary">{Math.round(analysis.risk_score)} / 100 risk score</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.emotion_detected.map((emotion) => (
                      <span key={emotion} className="px-3 py-1 rounded-xl bg-white border border-primary/10 text-[10px] font-black uppercase tracking-widest text-primary">
                        {emotion}
                      </span>
                    ))}
                  </div>
                  <ul className="space-y-3 text-sm text-text-secondary font-medium">
                    {analysis.recommended_actions.slice(0, 3).map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-base text-text-secondary leading-relaxed italic mb-10 border-l-4 border-primary/20 pl-8 font-medium">
                  "Submit your journal entry to sync live backend analysis into this reflection hub."
                </p>
              )}
              <Link to="/recovery" className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-primary group-hover:gap-5 transition-all">
                View Evolution Map
                <ChevronRight className="w-4 h-4" />
              </Link>
           </div>
        </div>
      </div>
    </div>
  );
}
