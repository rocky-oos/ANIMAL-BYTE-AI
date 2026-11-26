import React, { useState } from 'react';
import { Film, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import type { UserProfile } from '../../shared/types';
import { api, setAuthToken } from '../lib/api';

interface AuthGateProps {
  hasUsers: boolean;
  onAuthenticated: (user: UserProfile) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ hasUsers, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>(hasUsers ? 'login' : 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });

      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B0A] text-[#F1F5F2] flex flex-col lg:flex-row">
      {/* Left documentary editorial panel */}
      <div className="relative lg:w-1/2 min-h-[260px] lg:min-h-screen overflow-hidden border-b lg:border-b-0 lg:border-r border-white/[0.08]">
        <img
          src="/src/assets/images/wildlife_bengal_tiger_1795616681076.jpg"
          alt="Royal Bengal Tiger in misty emerald forest"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B0A] via-[#090B0A]/65 to-transparent" />
        <div className="relative z-10 h-full flex flex-col justify-between p-8 lg:p-12">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Film className="w-5 h-5" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-white">ANIMAL BYTE AI</span>
          </div>

          <div className="max-w-lg space-y-4">
            <p className="text-xs font-medium text-emerald-400 tracking-wide">Wildlife Documentary Creator Studio</p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white leading-tight [text-wrap:balance]">
              Script, edit, grade, and publish wildlife films from one studio.
            </h1>
            <p className="text-sm text-[#A5B1AA] leading-relaxed">
              Persistent SQLite workspace, real FFmpeg multi-track rendering, English and Hindi documentary scripting,
              and multi-platform project deliverables.
            </p>
          </div>
        </div>
      </div>

      {/* Right auth form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-white">
              {!hasUsers && mode === 'register'
                ? 'Set Up Creator Studio Account'
                : mode === 'register'
                  ? 'Create Studio Account'
                  : 'Sign In to Studio'}
            </h2>
            <p className="text-sm text-[#95A39B]">
              {!hasUsers
                ? 'First-run setup creates your local admin creator workspace with starter wildlife media.'
                : 'Access your projects, timeline edits, local media, and export queue.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#111513] border border-white/[0.08] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-[#1C231F] text-white' : 'text-[#95A39B] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-[#1C231F] text-white' : 'text-[#95A39B] hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#C8D3CD]">
                  Creator Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Verma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#111513] border border-white/[0.1] text-sm text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#C8D3CD]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="creator@animalbyte.studio"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#111513] border border-white/[0.1] text-sm text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#C8D3CD]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#111513] border border-white/[0.1] text-sm text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-sm font-medium text-white transition-colors flex items-center justify-center gap-2"
            >
              {mode === 'register' ? <UserPlus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{loading ? 'Authenticating...' : mode === 'register' ? 'Create Studio Workspace' : 'Enter Studio'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-white/[0.06] flex items-center gap-2 text-xs text-[#7E8C84]">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Passwords are salted and hashed locally with scrypt. Your media and SQLite database stay private.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
