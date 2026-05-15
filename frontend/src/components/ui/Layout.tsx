import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  Mic2, 
  AlertCircle, 
  BookOpen, 
  Heart,
  HeartPulse,
  Bell,
  LogOut,
  Menu,
  X
} from "lucide-react";
import { cn } from "@/src/lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "@/src/lib/auth";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
  { icon: Mic2, label: "Voice Scan", href: "/voice-analysis" },
  { icon: HeartPulse, label: "Health Intel", href: "/health-intelligence" },
  { icon: AlertCircle, label: "Crisis Support", href: "/crisis" },
  { icon: BookOpen, label: "Journal", href: "/journal" },
  { icon: Heart, label: "Recovery", href: "/recovery" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  const displayName = user?.name || "User";

  return (
    <div className="flex h-screen bg-background-base font-sans antialiased text-text-primary">
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-5 left-5 z-50 w-10 h-10 rounded-xl bg-white/80 backdrop-blur-md border border-[#5C675D]/10 flex items-center justify-center shadow-lg"
      >
        <Menu className="w-5 h-5 text-text-primary" />
      </button>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="lg:hidden fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "w-64 border-r border-[#5C675D]/10 bg-white/40 backdrop-blur-xl flex flex-col shrink-0 transition-transform duration-300 z-50",
        "lg:relative lg:translate-x-0",
        "fixed inset-y-0 left-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="p-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-[0_4px_12px_rgba(95,111,82,0.2)]">
              <Mic2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-text-primary tracking-wide">
              Nasha Shield <span className="text-primary italic">Ai</span>
            </span>
          </Link>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1 text-text-muted">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1.5">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setMobileOpen(false)}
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

        <div className="p-4 border-t border-[#5C675D]/10 space-y-3">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-4 py-2.5 w-full text-text-muted hover:text-accent-red transition-colors text-sm rounded-xl hover:bg-accent-red/5"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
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
      <main className="flex-1 flex flex-col overflow-hidden relative min-w-0">
        {/* Topbar */}
        <header className="h-16 lg:h-20 border-b border-[#5C675D]/10 flex items-center justify-between px-6 lg:px-8 bg-white/20 backdrop-blur-md z-10">
          <div className="flex items-center gap-4 pl-10 lg:pl-0">
             <h2 className="text-base lg:text-lg font-semibold tracking-tight text-text-primary">
               {navItems.find(n => n.href === location.pathname)?.label || "Platform"}
             </h2>
          </div>
          <div className="flex items-center gap-4 lg:gap-6">
            <button className="p-2 text-text-muted hover:text-text-primary transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent-red border-2 border-background-base" />
            </button>
            <div className="flex items-center gap-3 pl-4 lg:pl-6 border-l border-[#5C675D]/10">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-text-primary">{displayName}</p>
                <p className="text-[10px] text-text-muted uppercase tracking-tighter">{user?.email || ""}</p>
              </div>
              <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center border-2 border-white/40 overflow-hidden shadow-sm">
                 <img src={user?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=default`} alt="Avatar" className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-8 relative bg-background-alt/30">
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
