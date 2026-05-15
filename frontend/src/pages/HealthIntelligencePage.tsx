import { motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  Activity,
  Battery,
  BedDouble,
  Bluetooth,
  CheckCircle2,
  ChevronRight,
  Clock3,
  HeartPulse,
  Moon,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Watch,
  Wifi,
  Zap
} from "lucide-react";
import { cn } from "@/src/lib/utils";

type DeviceStatus = "connected" | "pairing" | "available";

type HealthDevice = {
  id: string;
  name: string;
  type: string;
  status: DeviceStatus;
  signal: number;
  battery: number;
  lastSync: string;
  icon: typeof Watch;
  accent: string;
};

const initialDevices: HealthDevice[] = [
  {
    id: "pulse-band",
    name: "Pulse Band Pro",
    type: "Heart rate + HRV",
    status: "connected",
    signal: 94,
    battery: 82,
    lastSync: "Live",
    icon: Watch,
    accent: "from-emerald-400 to-teal-500"
  },
  {
    id: "sleep-ring",
    name: "Aura Sleep Ring",
    type: "Sleep stages + temperature",
    status: "available",
    signal: 72,
    battery: 64,
    lastSync: "2 min ago",
    icon: Radio,
    accent: "from-sky-400 to-indigo-500"
  },
  {
    id: "phone-motion",
    name: "Phone Motion Sensor",
    type: "Movement + routine rhythm",
    status: "connected",
    signal: 88,
    battery: 91,
    lastSync: "Live",
    icon: Smartphone,
    accent: "from-amber-300 to-rose-400"
  }
];

const sleepStages = [
  { label: "Deep", value: 27, color: "bg-[#557C83]" },
  { label: "REM", value: 22, color: "bg-[#A27B5C]" },
  { label: "Light", value: 43, color: "bg-primary" },
  { label: "Awake", value: 8, color: "bg-accent-red" }
];

const biometrics = [
  { label: "Heart Rate", value: "68", unit: "bpm", trend: "calm", icon: HeartPulse },
  { label: "HRV", value: "72", unit: "ms", trend: "+8 today", icon: Activity },
  { label: "Sleep Score", value: "86", unit: "/100", trend: "restorative", icon: BedDouble },
  { label: "Stress Load", value: "18", unit: "%", trend: "low", icon: ShieldCheck }
];

const insightCards = [
  "Sleep continuity improved after the evening reflection window.",
  "Voice stability and HRV are aligned with a grounded recovery state.",
  "Motion rhythm suggests a gentle walk before 7 PM will protect sleep onset."
];

export function HealthIntelligencePage() {
  const [devices, setDevices] = useState(initialDevices);
  const [isScanning, setIsScanning] = useState(false);
  const [sleepMode, setSleepMode] = useState<"night" | "week">("night");

  const connectedCount = devices.filter((device) => device.status === "connected").length;
  const pairingDevice = devices.find((device) => device.status === "pairing");

  const readiness = useMemo(() => {
    const score = connectedCount * 24 + 31;
    return Math.min(score, 98);
  }, [connectedCount]);

  function scanForDevices() {
    setIsScanning(true);
    window.setTimeout(() => setIsScanning(false), 1800);
  }

  function pairDevice(id: string) {
    setDevices((current) =>
      current.map((device) =>
        device.id === id ? { ...device, status: "pairing" } : device
      )
    );

    window.setTimeout(() => {
      setDevices((current) =>
        current.map((device) =>
          device.id === id
            ? { ...device, status: "connected", lastSync: "Live", signal: Math.max(device.signal, 91) }
            : device
        )
      );
    }, 1700);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55 }}
      className="health-intel-page space-y-8 pb-16"
    >
      <section className="relative overflow-hidden rounded-[28px] border border-white/25 bg-[#182326] text-white shadow-2xl shadow-[#182326]/20">
        <div className="absolute inset-0 opacity-70 health-intel-grid" aria-hidden="true" />
        <div className="absolute right-8 top-8 hidden h-44 w-44 rounded-full border border-white/10 lg:block" aria-hidden="true">
          <div className="absolute inset-8 rounded-full border border-primary/40 animate-pulse-slow" />
          <div className="absolute inset-16 rounded-full bg-primary/70 shadow-[0_0_48px_rgba(169,179,136,0.65)]" />
        </div>
        <div className="relative grid gap-8 p-6 md:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:p-10">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/75">
              <Sparkles className="h-3.5 w-3.5 text-secondary" />
              Emotional + Biometric OS
            </p>
            <h1 className="max-w-3xl text-[clamp(2rem,6vw,4.5rem)] font-black leading-[0.95] tracking-normal text-white">
              Health Intelligence Center
            </h1>
            <p className="mt-5 max-w-2xl text-sm font-medium leading-7 text-white/72 md:text-base">
              A calm monitoring cockpit that fuses sleep, HRV, motion, and emotional drift signals into one medically futuristic recovery view.
            </p>
            <div className="mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
              {biometrics.map((metric) => (
                <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur-md">
                  <metric.icon className="mb-4 h-5 w-5 text-secondary" aria-hidden="true" />
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/50">{metric.label}</p>
                  <p className="mt-2 text-2xl font-black text-white">
                    {metric.value}<span className="text-xs text-white/50">{metric.unit}</span>
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-secondary">{metric.trend}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[24px] border border-white/10 bg-white/[0.08] p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/45">System Readiness</p>
                <p className="mt-2 text-4xl font-black text-white">{readiness}%</p>
              </div>
              <div className="grid h-24 w-24 place-items-center rounded-full border border-secondary/30 bg-secondary/10">
                <Stethoscope className="h-9 w-9 text-secondary" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {["Device telemetry", "Sleep architecture", "Emotional drift layer"].map((label, index) => (
                <div key={label} className="flex items-center justify-between rounded-2xl bg-black/15 px-4 py-3">
                  <span className="text-xs font-bold text-white/72">{label}</span>
                  <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-secondary">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {index === 1 && connectedCount < 3 ? "Partial" : "Online"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-8 xl:grid-cols-[1.1fr_0.9fr]" aria-labelledby="connect-devices-heading">
        <div className="glass-card overflow-hidden bg-white/55 p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Device Connection System</p>
              <h2 id="connect-devices-heading" className="mt-2 text-2xl font-black text-[#2C3639]">Connect Your Health Devices</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
                Pair wearables, sleep trackers, and phone sensors to enrich emotional AI with consent-based biometric context.
              </p>
            </div>
            <button
              type="button"
              onClick={scanForDevices}
              disabled={isScanning}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#2C3639] px-5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-[#2C3639]/15 transition-all hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70"
              aria-live="polite"
            >
              <Bluetooth className={cn("h-4 w-4", isScanning && "animate-pulse")} />
              {isScanning ? "Scanning..." : "Scan Devices"}
            </button>
          </div>

          <div className="mt-7 grid gap-4">
            {devices.map((device) => (
              <article key={device.id} className="rounded-2xl border border-[#5C675D]/10 bg-white/70 p-4 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg", device.accent)}>
                      <device.icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-[#2C3639]">{device.name}</h3>
                      <p className="text-sm text-text-secondary">{device.type}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-widest">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-primary">
                          <Wifi className="h-3 w-3" />
                          {device.signal}%
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2C3639]/5 px-2.5 py-1 text-text-secondary">
                          <Battery className="h-3 w-3" />
                          {device.battery}%
                        </span>
                        <span className="rounded-full bg-[#2C3639]/5 px-2.5 py-1 text-text-secondary">{device.lastSync}</span>
                      </div>
                    </div>
                  </div>
                  {device.status === "connected" ? (
                    <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/15 bg-primary/10 px-4 text-[10px] font-black uppercase tracking-widest text-primary">
                      <CheckCircle2 className="h-4 w-4" />
                      Connected
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pairDevice(device.id)}
                      disabled={device.status === "pairing"}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/20 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-primary transition-all hover:bg-primary hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:bg-primary/10 disabled:text-primary"
                    >
                      <Zap className="h-4 w-4" />
                      {device.status === "pairing" ? "Pairing..." : "Pair Device"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-primary/10 bg-primary/5 p-4" role="status" aria-live="polite">
            <p className="flex items-start gap-3 text-sm font-bold text-[#2C3639]">
              <Radio className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              {pairingDevice
                ? `${pairingDevice.name} is completing encrypted biometric handoff.`
                : `${connectedCount} of ${devices.length} health devices are connected to the monitoring layer.`}
            </p>
          </div>
        </div>

        <div className="glass-card bg-[#F8FAF6]/75 p-6 md:p-8" aria-labelledby="sleep-heading">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Sleep Tracking System</p>
              <h2 id="sleep-heading" className="mt-2 text-2xl font-black text-[#2C3639]">Sleep Recovery Index</h2>
            </div>
            <div className="flex rounded-xl border border-[#5C675D]/10 bg-white p-1">
              {(["night", "week"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSleepMode(mode)}
                  className={cn(
                    "min-h-9 rounded-lg px-3 text-[10px] font-black uppercase tracking-widest transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",
                    sleepMode === mode ? "bg-primary text-white shadow-sm" : "text-text-muted hover:text-text-primary"
                  )}
                  aria-pressed={sleepMode === mode}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-7 rounded-[24px] bg-[#202A2D] p-5 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/45">Total Sleep</p>
                <p className="mt-2 text-4xl font-black text-white">{sleepMode === "night" ? "7h 42m" : "51h"}</p>
              </div>
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10">
                <Moon className="h-7 w-7 text-secondary" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/10" aria-label="Sleep stage distribution">
              {sleepStages.map((stage) => (
                <div
                  key={stage.label}
                  className={stage.color}
                  style={{ width: `${stage.value}%` }}
                  title={`${stage.label}: ${stage.value}%`}
                />
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {sleepStages.map((stage) => (
                <div key={stage.label} className="rounded-2xl bg-white/[0.08] p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/45">{stage.label}</p>
                  <p className="mt-1 text-lg font-black">{stage.value}%</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            {[
              { label: "Sleep onset", value: "14 min", icon: Clock3 },
              { label: "Resting heart rate", value: "61 bpm", icon: HeartPulse },
              { label: "Wake stability", value: "Strong", icon: ShieldCheck }
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3">
                <span className="flex items-center gap-3 text-sm font-bold text-[#2C3639]">
                  <item.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  {item.label}
                </span>
                <span className="text-sm font-black text-text-secondary">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="glass-card bg-white/55 p-6 md:p-8">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Accessible Monitoring</p>
          <h2 className="mt-2 text-2xl font-black text-[#2C3639]">Care Controls</h2>
          <div className="mt-6 grid gap-3">
            {["Large touch targets active", "High contrast telemetry cards", "Live pairing status announced", "Keyboard-safe controls"].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-2xl border border-[#5C675D]/10 bg-white/65 p-4">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="text-sm font-bold text-[#2C3639]">{item}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card bg-white/55 p-6 md:p-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Emotionally Immersive Monitoring</p>
              <h2 className="mt-2 text-2xl font-black text-[#2C3639]">AI Health Signals</h2>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-primary">
              <Activity className="h-3.5 w-3.5" />
              Live Synthesis
            </span>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {insightCards.map((insight, index) => (
              <article key={insight} className="group rounded-2xl border border-[#5C675D]/10 bg-white/70 p-5 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10">
                <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <span className="text-sm font-black">0{index + 1}</span>
                </div>
                <p className="text-sm font-bold leading-6 text-[#2C3639]">{insight}</p>
                <button className="mt-5 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Review signal
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
