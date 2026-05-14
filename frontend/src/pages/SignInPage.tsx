import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Mic2, Eye, EyeOff, ArrowRight, Shield } from "lucide-react";
import { useAuth } from "@/src/lib/auth";

export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    const result = await signIn(email, password);
    setIsLoading(false);
    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.error || "Sign in failed.");
    }
  };

  return (
    <div className="min-h-screen bg-background-base flex items-center justify-center p-6 relative overflow-hidden">
      {/* Ambient background */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/8 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-secondary/5 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 mb-12 justify-center">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <Mic2 className="w-5 h-5 text-white" />
          </div>
          <span className="text-2xl font-semibold tracking-tight text-text-primary">
            Nasha Shield <span className="text-primary italic">Ai</span>
          </span>
        </Link>

        {/* Card */}
        <div className="glass-card p-10 md:p-12 bg-white/50 border-white/30 shadow-2xl shadow-black/5">
          <div className="text-center mb-10">
            <h1 className="text-2xl font-bold text-text-primary tracking-tight mb-2">Welcome back</h1>
            <p className="text-sm text-text-muted">Sign in to continue your recovery path.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest text-text-muted mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-white border border-[#5C675D]/10 rounded-xl py-3.5 px-5 text-sm outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/10 transition-all text-text-primary placeholder:text-text-muted/40"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest text-text-muted mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full bg-white border border-[#5C675D]/10 rounded-xl py-3.5 px-5 pr-12 text-sm outline-none focus:border-primary/40 focus:ring-2 focus:ring-primary/10 transition-all text-text-primary placeholder:text-text-muted/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-accent-red/5 border border-accent-red/15 px-4 py-3 text-sm text-accent-red font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full primary-button py-4 text-sm font-bold flex items-center justify-center gap-3 disabled:opacity-60 transition-all"
            >
              {isLoading ? (
                <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-sm text-text-muted">
              New here?{" "}
              <Link to="/signup" className="text-primary font-semibold hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>

        {/* Privacy note */}
        <div className="mt-8 flex items-center justify-center gap-2 text-[11px] text-text-muted/60">
          <Shield className="w-3.5 h-3.5" />
          <span>Your data stays private. Always.</span>
        </div>
      </motion.div>
    </div>
  );
}
