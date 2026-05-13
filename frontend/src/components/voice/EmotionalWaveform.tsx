import { motion } from "motion/react";
import { cn } from "@/src/lib/utils";

export function EmotionalWaveform({ isListening = false, state = "stable" }: { isListening?: boolean, state?: "stable" | "elevated" | "crisis" }) {
  const bars = Array.from({ length: 40 });

  const colors = {
    stable: "bg-accent-cyan",
    elevated: "bg-accent-amber",
    crisis: "bg-accent-red"
  };

  return (
    <div className="flex items-center justify-center gap-1 h-32 w-full">
      {bars.map((_, i) => (
        <motion.div
          key={i}
          animate={{
            height: isListening 
              ? [10, Math.random() * 80 + 20, 10] 
              : [10, 15, 10],
          }}
          transition={{
            duration: isListening ? 0.4 + Math.random() * 0.5 : 2,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.02
          }}
          className={cn(
            "w-1 rounded-full opacity-60",
            colors[state]
          )}
          style={{
            height: isListening ? '40%' : '10%'
          }}
        />
      ))}
    </div>
  );
}
