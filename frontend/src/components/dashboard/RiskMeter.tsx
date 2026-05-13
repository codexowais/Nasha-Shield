import { motion } from "motion/react";
import { cn } from "@/src/lib/utils";

export function RiskMeter({ score, label }: { score: number, label: string }) {
  // score from 0 to 100
  const getColor = (s: number) => {
    if (s < 30) return "text-accent-green";
    if (s < 70) return "text-accent-amber";
    return "text-accent-red";
  };

  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-32 h-32">
        <svg className="w-full h-full transform -rotate-90">
          {/* Background Track */}
          <circle
            cx="64"
            cy="64"
            r="40"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-white/5"
          />
          {/* Progress Circle */}
          <motion.circle
            cx="64"
            cy="64"
            r="40"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            strokeLinecap="round"
            className={cn("transition-colors duration-500", getColor(score))}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-white">{score}%</span>
          <span className="text-[10px] uppercase tracking-widest text-text-muted mt-1">Level</span>
        </div>
      </div>
      <p className="mt-4 text-sm font-medium text-text-soft">{label}</p>
    </div>
  );
}
