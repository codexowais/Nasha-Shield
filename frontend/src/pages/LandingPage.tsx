import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Menu, X as CloseIcon } from "lucide-react";
import { Mic2, Heart, Shield, Zap, ArrowRight, Activity, Users, Lock } from "lucide-react";
import { AIOrbAnimation } from "@/src/components/ai/AIOrbAnimation";
import { StartupLoader } from "@/src/components/ui/StartupLoader";
import { useAuth } from "@/src/lib/auth";

export function LandingPage() {
  const [isLoading, setIsLoading] = useState(true);
  const { isAuthenticated } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <>
      <AnimatePresence>
        {isLoading && <StartupLoader onComplete={() => setIsLoading(false)} />}
      </AnimatePresence>

      <div className="min-h-screen bg-[#E8EDDF] overflow-hidden relative selection:bg-primary/20">
      {/* Liquid Distort Filter Definition (Hidden) */}
      <svg style={{ position: 'absolute', pointerEvents: 'none', opacity: 0 }}>
        <filter id="liquid">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.01 0.01"
            numOctaves="2"
            result="turbulence"
          >
            <animate
              attributeName="baseFrequency"
              values="0.01 0.01; 0.015 0.02; 0.01 0.01"
              dur="25s"
              repeatCount="indefinite"
            />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="turbulence" scale="40" />
        </filter>
      </svg>

      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 h-24 flex items-center z-50 transition-all duration-500">
        <div className="container mx-auto px-6 h-16 max-w-6xl flex items-center justify-between glass-card bg-white/10 backdrop-blur-2xl border-white/20 shadow-xl shadow-black/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center shadow-[0_4px_12px_rgba(95,111,82,0.2)]">
              <Mic2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-text-primary tracking-wide">
              Nasha Shield <span className="text-primary italic">Ai</span>
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-text-muted">
            <a href="#features" className="hover:text-text-primary transition-colors">Features</a>
            <a href="#privacy" className="hover:text-text-primary transition-colors">Privacy</a>
            {isAuthenticated ? (
              <Link to="/dashboard" className="glass-button bg-primary text-white hover:bg-primary-hover shadow-lg shadow-primary/20">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/signin" className="hover:text-text-primary transition-colors">Sign In</Link>
                <Link to="/signup" className="glass-button bg-primary text-white hover:bg-primary-hover shadow-lg shadow-primary/20">
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button onClick={() => setMobileNavOpen(!mobileNavOpen)} className="md:hidden p-2 text-text-primary">
            {mobileNavOpen ? <CloseIcon className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile nav dropdown */}
        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full left-4 right-4 mt-2 glass-card bg-white/90 backdrop-blur-xl p-6 space-y-4 md:hidden shadow-2xl"
            >
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="block py-2 text-sm font-medium text-text-muted hover:text-text-primary">Features</a>
              <a href="#privacy" onClick={() => setMobileNavOpen(false)} className="block py-2 text-sm font-medium text-text-muted hover:text-text-primary">Privacy</a>
              <div className="pt-2 border-t border-[#5C675D]/10 space-y-3">
                {isAuthenticated ? (
                  <Link to="/dashboard" className="block w-full primary-button py-3 text-center text-sm font-bold">Dashboard</Link>
                ) : (
                  <>
                    <Link to="/signin" className="block w-full py-3 text-center text-sm font-medium text-text-primary hover:text-primary">Sign In</Link>
                    <Link to="/signup" className="block w-full primary-button py-3 text-center text-sm font-bold">Get Started</Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-6 pt-64 pb-56 relative flex flex-col items-center text-center">
        {/* Localized Cinematic Aura (Behind Text) */}
        <div className="absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[800px] h-[500px] pointer-events-none z-0">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 0.35, scale: 1 }}
            transition={{ duration: 2.5, ease: "easeOut" }}
            className="w-full h-full relative overflow-hidden rounded-[5rem]"
            style={{ 
              filter: "url(#liquid)",
              maskImage: 'radial-gradient(circle, black 30%, transparent 85%)',
              WebkitMaskImage: 'radial-gradient(circle, black 30%, transparent 85%)'
            }}
          >
            <img 
              src="https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=2670&auto=format&fit=crop" 
              alt="Cyberpunk Aura"
              className="w-full h-full object-cover blur-3xl saturate-[0.8] brightness-90"
            />
            {/* Blending Overlay */}
            <div className="absolute inset-0 bg-[#E8EDDF]/40 mix-blend-overlay" />
          </motion.div>
          {/* Ambient Glow */}
          <div className="absolute inset-0 bg-primary/5 blur-[100px] rounded-full -z-10" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          className="max-w-4xl mx-auto flex flex-col items-center relative z-10"
        >
          <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-black uppercase tracking-[0.4em] mb-14 shadow-sm backdrop-blur-md">
            <Zap className="w-3.5 h-3.5 fill-current" />
            Emotionally Intelligent Ai
          </div>
          
          <h1 className="text-5xl md:text-[clamp(4rem,8vw,7.5rem)] font-black leading-[1.05] mb-10 text-[#2C3639] tracking-tighter">
            Someone to talk <br />
            <span className="bg-gradient-to-r from-[#5F6F52] via-[#7C9070] to-[#A9B388] bg-clip-text text-transparent italic font-serif font-medium">before</span> relapse.
          </h1>

          <p className="text-lg md:text-xl text-text-secondary leading-relaxed mb-16 max-w-2xl font-medium opacity-75 mx-auto px-4">
            Nasha Shield Ai detects emotional distress from subtle voice patterns, providing empathetic support exactly when it's needed most.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link to={isAuthenticated ? "/dashboard" : "/signup"} className="primary-button px-10 py-5 flex items-center gap-3 group text-[10px] font-black uppercase tracking-[0.2em] shadow-[0_20px_40px_rgba(95,111,82,0.25)] hover:shadow-[0_25px_50px_rgba(95,111,82,0.35)] transition-all">
              {isAuthenticated ? "Go to Dashboard" : "Begin Your Path"}
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <button className="glass-button bg-white/60 text-[#2C3639] hover:bg-white hover:shadow-xl border-white/60 text-[10px] font-black uppercase tracking-[0.2em] px-10 py-5 transition-all">
              Watch Demo
            </button>
          </div>

          <div className="mt-24 flex flex-wrap justify-center items-center gap-16 border-t border-[#5C675D]/10 pt-16 opacity-60">
            <div className="text-center">
              <p className="text-2xl font-black text-[#2C3639]">94%</p>
              <p className="text-[9px] text-text-muted uppercase tracking-[0.3em] font-black mt-2">Neural Accuracy</p>
            </div>
             <div className="text-center">
              <p className="text-2xl font-black text-[#2C3639]">2.4M</p>
              <p className="text-[9px] text-text-muted uppercase tracking-[0.3em] font-black mt-2">Safe Sessions</p>
            </div>
             <div className="text-center">
              <p className="text-2xl font-black text-[#2C3639]">24/7</p>
              <p className="text-[9px] text-text-muted uppercase tracking-[0.3em] font-black mt-2">Always Present</p>
            </div>
          </div>
        </motion.div>

        {/* Soft Floating AI Orb - Cinematic Background Element */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ duration: 2, delay: 0.5 }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[20%] pointer-events-none"
        >
          <div className="relative">
            <div className="animate-float-soft flex justify-center">
               <AIOrbAnimation state="stable" size="lg" className="scale-[1.5] md:scale-[2] opacity-40 blur-[2px]" />
            </div>
            {/* Massive background glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 blur-[150px] rounded-full mix-blend-soft-light" />
          </div>
        </motion.div>
      </section>

      {/* Trust Section */}
      <section id="features" className="bg-background-alt py-24 border-y border-[#5C675D]/5">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-20">
            <h2 className="text-4xl font-bold mb-4 text-text-primary">A Sanctuary in Your Pocket</h2>
            <p className="text-text-secondary leading-relaxed">Built by wellness experts and neural engineers to provide unconditional emotional support during your most vulnerable moments.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { 
                icon: Activity, 
                title: "Vocal Biomarkers", 
                desc: "Analyzes pitch instability and speech rhythms to map emotional volatility without judging." 
              },
              { 
                icon: Shield, 
                title: "Privacy First", 
                desc: "Fully end-to-end encrypted. We prioritize your anonymity and emotional safety above all." 
              },
              { 
                icon: Heart, 
                title: "Empathetic Resonance", 
                desc: "Trained on thousands of ethical clinical sessions to provide gentle, human-centered responses." 
              },
              { 
                icon: Users, 
                title: "Circle of Trust", 
                desc: "Optionally connects to your support network when biomarkers indicate high-risk transition states." 
              },
              { 
                icon: Lock, 
                title: "Biometric Anchor", 
                desc: "Gentle behavioral safeguards that help ground you when emotional indices fluctuate." 
              },
              { 
                icon: Zap, 
                title: "Gentle Interventions", 
                desc: "Immediate grounding exercises provided the moment distress is detected in the vocal stream." 
              }
            ].map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.8 }}
                className="glass-card p-10 hover:-translate-y-2 transition-all group duration-500 bg-white/40 border-white/20"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/5 border border-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-all duration-500">
                  <f.icon className="w-6 h-6 text-primary group-hover:text-white" />
                </div>
                <h3 className="text-xl font-bold mb-4 text-text-primary">{f.title}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Wellness Quote */}
      <section className="py-32 container mx-auto px-6 text-center">
         <motion.div
           initial={{ opacity: 0 }}
           whileInView={{ opacity: 1 }}
           className="max-w-3xl mx-auto"
         >
           <p className="text-3xl md:text-4xl font-medium text-text-secondary italic leading-relaxed">
             "The bridge between a moment of crisis and a moment of calm is often just one supportive voice."
           </p>
           <div className="mt-8 flex flex-col items-center gap-2">
              <div className="w-12 h-px bg-primary/30" />
              <p className="text-sm font-bold uppercase tracking-widest text-text-muted">Nasha Shield Ai Philosophy</p>
           </div>
         </motion.div>
      </section>

      {/* Final CTA */}
      <section className="pb-32 relative text-center px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto glass-card p-20 relative bg-primary/5 border-primary/10"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full -translate-y-1/2 translate-x-1/2" />
          <h2 className="text-4xl font-bold mb-8 text-text-primary">Ready to anchor your recovery?</h2>
          <p className="text-lg text-text-secondary mb-12 max-w-xl mx-auto">
            Join thousands of individuals using Nasha Shield Ai to maintain emotional equilibrium.
          </p>
          <div className="flex justify-center flex-wrap gap-4">
            <Link to={isAuthenticated ? "/dashboard" : "/signup"} className="primary-button px-12 py-4 text-sm font-bold uppercase tracking-widest">
              {isAuthenticated ? "Open Dashboard" : "Create Free Account"}
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#5C675D]/10 py-12 bg-background-alt/50">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-8">
           <div className="flex items-center gap-3">
              <Mic2 className="w-5 h-5 text-primary" />
              <span className="font-semibold text-text-primary tracking-wide">Nasha Shield <span className="text-primary italic">Ai</span></span>
            </div>
            <p className="text-text-muted text-sm italic">“You are not alone at 3 AM.”</p>
            <div className="flex gap-8 text-xs font-bold uppercase tracking-widest text-text-muted">
              <span className="hover:text-primary transition-colors cursor-pointer">Privacy</span>
              <span className="hover:text-primary transition-colors cursor-pointer">Terms</span>
              <span className="hover:text-primary transition-colors cursor-pointer">Support</span>
            </div>
        </div>
      </footer>
    </div>
    </>
  );
}
