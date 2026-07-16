import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Mail, Lock, User, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GlassCard } from '../components/GlassCard';

export const Signup: React.FC = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await signup(username, email, password);
      setSuccess('Operator account successfully registered. Redirecting to Login...');
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 
        'System security registration failure. Check parameters.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center relative p-6 overflow-hidden">
      <div className="absolute w-[500px] h-[500px] rounded-full bg-cyan-500/5 blur-[80px] -top-40 -left-40" />
      <div className="absolute w-[500px] h-[500px] rounded-full bg-red-500/5 blur-[80px] -bottom-40 -right-40" />
      <div className="absolute inset-0 scanline opacity-20 pointer-events-none" />

      <div className="w-full max-w-md z-10">
        <GlassCard glowColor="cyan" className="border-cyan-500/10">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-cyan-400" />
            </div>
            <h1 className="text-2xl font-bold uppercase tracking-widest text-white">OPERATOR REGISTRY</h1>
            <p className="text-xs font-mono text-cyan-400 mt-1 uppercase tracking-wider">REQUEST PYRO-SHIELD MONITOR CREDENTIALS</p>
          </div>

          {error && (
            <div className="mb-6 p-3 rounded border border-red-800/40 bg-red-950/20 text-xs font-mono text-red-400 uppercase tracking-wide">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-6 p-3 rounded border border-green-800/40 bg-green-950/20 text-xs font-mono text-green-400 uppercase tracking-wide animate-pulse">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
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
                  placeholder="operator_chief"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-2">
                Corporate Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-900/60 border border-cyan-500/20 focus:border-cyan-400 focus:shadow-[0_0_10px_rgba(6,182,212,0.2)] rounded-lg py-2.5 pl-10 pr-4 text-sm font-mono text-white placeholder-slate-600 outline-none transition-all duration-300"
                  placeholder="chief@safety-corp.com"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-cyber btn-cyber-cyan text-sm flex items-center justify-center gap-2 mt-4"
            >
              <Terminal className="w-4 h-4" />
              {loading ? 'PROCESSING REGISTRATION...' : 'REGISTER NEW CREDENTIALS'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <span className="text-xs font-mono text-slate-500 uppercase">Already Registered? </span>
            <Link to="/login" className="text-xs font-mono text-cyan-500 hover:text-cyan-400 uppercase font-bold">
              Sign In portal
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
