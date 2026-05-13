import { motion, AnimatePresence } from "motion/react";
import { AlertTriangle, X, ChevronRight, Phone } from "lucide-react";
import { useState, useEffect } from "react";
import { cn } from "@/src/lib/utils";

export function CrisisAlertBanner() {
  const [isVisible, setIsVisible] = useState(false);

  // Trigger alert after 5 seconds in dashboard for demo impact
  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-8 left-1/2 -translate-x-1/2 z-[100] w-full max-w-2xl px-6"
        >
          <div className="bg-white/95 backdrop-blur-md border border-accent-red/20 rounded-3xl p-5 shadow-[0_20px_50px_rgba(239,68,68,0.12)] flex items-center gap-6">
            <div className="w-14 h-14 rounded-2xl bg-accent-red/5 flex items-center justify-center shrink-0 border border-accent-red/10 animate-pulse">
               <AlertTriangle className="w-6 h-6 text-accent-red" />
            </div>
            <div className="flex-1">
               <h4 className="text-text-primary font-bold text-sm tracking-tight uppercase tracking-widest text-[10px]">Critical Neural Fluctuation</h4>
               <p className="text-text-secondary text-xs mt-1 leading-relaxed">We've detected significant irregularity in your vocal stability. <br />Your safety anchor is ready for you.</p>
            </div>
            <div className="flex items-center gap-4">
               <button className="px-6 py-2.5 rounded-xl bg-accent-red text-white font-bold text-[10px] uppercase tracking-widest hover:bg-accent-red/90 transition-all shadow-lg shadow-accent-red/20">
                 Activate Anchor
               </button>
               <button 
                onClick={() => setIsVisible(false)}
                className="p-2 text-text-muted hover:text-text-primary transition-colors"
               >
                 <X className="w-5 h-5" />
               </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
