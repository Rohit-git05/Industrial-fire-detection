import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, User, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassCard } from '../components/GlassCard';

export const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 
        'System security authentication failure. Access Denied.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center relative p-6 overflow-hidden">
      {/* Background glowing rings */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-cyan-500/5 blur-[80px] -top-40 -left-40" />
      <div className="absolute w-[500px] h-[500px] rounded-full bg-red-500/5 blur-[80px] -bottom-40 -right-40" />

      {/* Cyber overlay scanline */}
      <div className="absolute inset-0 scanline opacity-20 pointer-events-none" />

      <div className="w-full max-w-md z-10">
        <GlassCard glowColor="cyan" className="border-cyan-500/10">
          {/* Header Title */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-cyan-400 animate-pulse" />
            </div>
            <h1 className="text-2xl font-bold uppercase tracking-widest text-white">SYSTEM GATEWAY</h1>
            <p className="text-xs font-mono text-cyan-400 mt-1 uppercase tracking-wider">PYRO-SHIELD MONITORING PORTAL</p>
          </div>

          {error && (
            <div className="mb-6 p-3 rounded border border-red-800/40 bg-red-950/20 text-xs font-mono text-red-400 uppercase tracking-wide">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-2">
                Operator Username
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_10px_rgba(6,182,212,0.2)] rounded-lg py-2.5 pl-10 pr-4 text-sm font-mono text-white placeholder-slate-600 outline-none transition-all duration-300"
                  placeholder="admin"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-2">
                Access Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_10px_rgba(6,182,212,0.2)] rounded-lg py-2.5 pl-10 pr-4 text-sm font-mono text-white placeholder-slate-600 outline-none transition-all duration-300"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-mono">
              <Link to="/forgot-password" className="text-cyan-500 hover:text-cyan-400 transition-colors uppercase">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-cyber btn-cyber-cyan text-sm flex items-center justify-center gap-2"
            >
              <Terminal className="w-4 h-4" />
              {loading ? 'AUTHENTICATING...' : 'AUTHORIZE ACCESS'}
            </button>
          </form>

          {/* Seed hint info */}
          <div className="mt-6 pt-6 border-t border-cyan-500/5 text-[10px] text-center text-slate-500 font-mono uppercase tracking-wider">
            Default credentials:<br />
            Username: <span className="text-cyan-400">admin</span> / Password: <span className="text-cyan-400">admin123</span>
          </div>

          <div className="mt-4 text-center">
            <span className="text-xs font-mono text-slate-500 uppercase">New Operator? </span>
            <Link to="/signup" className="text-xs font-mono text-cyan-500 hover:text-cyan-400 uppercase">
              Register here
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
