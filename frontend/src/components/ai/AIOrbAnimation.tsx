import { motion } from "motion/react";
import { cn } from "@/src/lib/utils";

interface AIOrbAnimationProps {
  state?: "stable" | "elevated" | "crisis";
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function AIOrbAnimation({ state = "stable", className, size = "md" }: AIOrbAnimationProps) {
  const colors = {
    stable: {
      inner: "bg-[#BFCBA8]/80",
      outer: "bg-[#DDE5D0]/30",
      glow: "shadow-[#A9B388]/20",
      pulse: "rgba(169, 179, 136, 0.15)"
    },
    elevated: {
      inner: "bg-accent-amber/70",
      outer: "bg-accent-amber/20",
      glow: "shadow-accent-amber/20",
      pulse: "rgba(226, 153, 109, 0.15)"
    },
    crisis: {
      inner: "bg-accent-red/70",
      outer: "bg-accent-red/20",
      glow: "shadow-accent-red/20",
      pulse: "rgba(192, 108, 132, 0.25)"
    }
  };

  const sizes = {
    sm: "w-16 h-16",
    md: "w-48 h-48",
    lg: "w-80 h-80"
  };

  const config = colors[state];

  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {/* Outer Atmospheric Pulse */}
      <motion.div
        animate={{
          scale: [1, 1.25, 1],
          opacity: [0.1, 0.4, 0.1],
        }}
        transition={{
          duration: 6,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className={cn("absolute rounded-full blur-3xl", sizes[size], config.outer)}
      />

      {/* Primary Glowing Sphere */}
      <motion.div
        animate={{
          scale: [1, 1.03, 1],
          boxShadow: [
            `0 0 40px ${config.pulse}`,
            `0 0 70px ${config.pulse}`,
            `0 0 40px ${config.pulse}`,
          ]
        }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className={cn(
          "relative rounded-full backdrop-blur-3xl border border-white/40 flex items-center justify-center overflow-hidden",
          sizes[size],
          config.inner,
          config.glow
        )}
      >
        {/* Swirling energy effect */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent opacity-40"
        />
        
        {/* Inner Core */}
        <div className="w-1/3 h-1/3 rounded-full bg-white opacity-30 blur-2xl" />
      </motion.div>
    </div>
  );
}
