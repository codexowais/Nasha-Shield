import { motion, AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";

export function StartupLoader({ onComplete }: { onComplete: () => void }) {
  const [text, setText] = useState("");
  const fullText = "Nasha Shield Ai";
  const [phase, setPhase] = useState<"typing" | "complete">("typing");

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      if (index <= fullText.length) {
        setText(fullText.slice(0, index));
        index++;
      } else {
        clearInterval(interval);
        setPhase("complete");
        setTimeout(onComplete, 1200); // Wait a bit after typing is done
      }
    }, 120); // Premium pacing

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-background-base flex items-center justify-center"
    >
      <div className="flex items-center gap-2">
        <motion.span 
          className="text-3xl md:text-5xl font-bold tracking-tight text-text-primary"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {text}
          <motion.span
            animate={{ opacity: [1, 1, 0, 0] }}
            transition={{ 
              duration: 0.8, 
              repeat: Infinity, 
              times: [0, 0.5, 0.5, 1],
              ease: "linear"
            }}
            className="inline-block w-1.5 h-10 md:h-14 bg-primary ml-2 align-middle"
          />
        </motion.span>
      </div>
    </motion.div>
  );
}
