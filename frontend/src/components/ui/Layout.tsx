import React from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Mic2, 
  AlertCircle, 
  BookOpen, 
  Heart,
  Settings,
  Bell
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import { motion } from "motion/react";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
  { icon: Mic2, label: "Voice Scan", href: "/voice-analysis" },
  { icon: AlertCircle, label: "Crisis Support", href: "/crisis" },
  { icon: BookOpen, label: "Journal", href: "/journal" },
  { icon: Heart, label: "Recovery", href: "/recovery" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div className="flex h-screen bg-background-base font-sans antialiased text-text-primary">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[#5C675D]/10 bg-white/40 backdrop-blur-xl flex flex-col">
        <div className="p-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-[0_4px_12px_rgba(95,111,82,0.2)]">
              <Mic2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-text-primary tracking-wide">
              Nasha Shield <span className="text-primary italic">Ai</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all group",
                  isActive 
                    ? "bg-primary/10 text-primary" 
                    : "text-text-muted hover:text-text-primary hover:bg-primary/5"
                )}
              >
                <item.icon className={cn("w-5 h-5", isActive ? "text-primary" : "text-text-muted transition-colors group-hover:text-primary")} />
                {item.label}
                {isActive && (
                  <motion.div 
                    layoutId="nav-active" 
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" 
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#5C675D]/10 space-y-4">
          <button className="flex items-center gap-3 px-4 py-2 w-full text-text-muted hover:text-text-primary transition-colors text-sm">
            <Settings className="w-4 h-4" />
            Settings
          </button>
          <div className="p-4 rounded-xl bg-primary/5 border border-[#5C675D]/5">
            <p className="text-[10px] uppercase tracking-widest text-text-muted mb-2 font-bold">Recovery Streak</p>
            <div className="flex items-center gap-2">
              <div className="text-lg font-bold text-text-primary">12 Days</div>
              <div className="px-1.5 py-0.5 rounded bg-primary/20 text-primary text-[10px] font-bold">+2 Today</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Topbar */}
        <header className="h-20 border-b border-[#5C675D]/10 flex items-center justify-between px-8 bg-white/20 backdrop-blur-md z-10">
          <div className="flex items-center gap-4">
             <h2 className="text-lg font-semibold tracking-tight text-text-primary">
               {navItems.find(n => n.href === location.pathname)?.label || "Platform"}
             </h2>
          </div>
          <div className="flex items-center gap-6">
            <button className="p-2 text-text-muted hover:text-text-primary transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent-red border-2 border-background-base" />
            </button>
            <div className="flex items-center gap-3 pl-6 border-l border-[#5C675D]/10">
              <div className="text-right">
                <p className="text-sm font-semibold text-text-primary">Alex Rivera</p>
                <p className="text-[10px] text-text-muted uppercase tracking-tighter">Pro Member</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center border-2 border-white/40 overflow-hidden shadow-sm">
                 <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Alex" alt="Avatar" className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8 relative bg-background-alt/30">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
          
          {/* Ambient background glow */}
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 blur-[120px] rounded-full pointer-events-none -z-10" />
        </div>
      </main>
    </div>
  );
}
