import React, { useEffect, useState } from 'react';
import { ArrowRight, Lock, Mail, MessageSquare, ShieldCheck, User as UserIcon } from 'lucide-react';
import { api, BACKEND_URL } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { User } from '../types';
import logo from '../assets/images/logo.png';

export const AuthView: React.FC = () => {
  const { authConfig, setSession, fetchOrgs, fetchInvitations, fetchNotifications, fetchAgentStats } =
    usePulseStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== BACKEND_URL) return;
      if (event.data?.type === 'pulsedesk-oauth-success') {
        setLoading(true);
        try {
          const sessionRes = await api.post<{ user: User; token: string }>('/auth/session', {
            token: event.data.token,
          });
          setSession(sessionRes.data.user, sessionRes.data.token);
          await Promise.all([fetchOrgs(), fetchInvitations(), fetchNotifications(), fetchAgentStats()]);
        } catch {
          setError('Failed to complete Google sign-in.');
        } finally {
          setLoading(false);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [setSession, fetchOrgs, fetchInvitations, fetchNotifications, fetchAgentStats]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const res = await api.post<{ user: User; token: string }>(endpoint, payload);
      setSession(res.data.user, res.data.token);
      await Promise.all([fetchOrgs(), fetchInvitations(), fetchNotifications(), fetchAgentStats()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Authentication failed. Please check your credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    if (!authConfig.googleOAuthEnabled) {
      setInfoMsg(
        'Google OAuth is ready once GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are added to environment secrets. Use email sign-in below in the meantime.'
      );
      return;
    }
    try {
      const res = await api.get<{ url: string }>('/auth/google/url');
      window.open(res.data.url, 'pulsedesk_google_oauth', 'width=520,height=640');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to launch Google OAuth.';
      setError(msg);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-white via-violet-50/70 to-purple-100/80 text-slate-900">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 top-16 h-80 w-80 rounded-full bg-purple-200/50 blur-3xl animate-[pulse_9s_ease-in-out_infinite] motion-reduce:animate-none" />
        <div className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-violet-200/50 blur-3xl animate-[pulse_11s_ease-in-out_infinite] motion-reduce:animate-none" />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-fuchsia-100/70 blur-3xl animate-[pulse_13s_ease-in-out_infinite] motion-reduce:animate-none" />
      </div>

      <header className="relative z-10 border-b border-purple-100/70 bg-white/65 px-5 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8">
          <div className="flex shrink-0 items-center gap-2">
            <img src={logo} alt="" className="h-10 w-10 object-contain" />
            <span className="text-2xl font-extrabold bg-gradient-to-r from-purple-900 to-purple-700 bg-clip-text text-transparent">PulseDesk</span>
          </div>
          <div className="hidden items-center gap-2 text-sm font-medium text-slate-500 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]" />
            Real-Time Customer Support Platform
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="space-y-8 lg:col-span-6">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-purple-200/80 bg-white/75 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-purple-700 shadow-sm shadow-purple-950/[0.03] backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                Support Operations Workspace
              </div>
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-slate-950 text-balance sm:text-5xl lg:text-6xl">
                Better conversations.
                <span className="mt-1 block bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                  Happier customers.
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Real-time ticketing, team collaboration, and live customer chat all in one calm, connected workspace.
                Sign in as an administrator or join your team as an agent.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="group rounded-2xl border border-white/90 bg-white/65 p-5 shadow-sm shadow-purple-950/[0.04] backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-purple-200 hover:bg-white/90 hover:shadow-lg hover:shadow-purple-900/[0.07]">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-700 transition-colors group-hover:bg-purple-600 group-hover:text-white">
                  <UserIcon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">For individual agents</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Join workspaces, collaborate on ticket threads, and track your response performance.
                </p>
              </div>
              <div className="group rounded-2xl border border-white/90 bg-white/65 p-5 shadow-sm shadow-purple-950/[0.04] backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-purple-200 hover:bg-white/90 hover:shadow-lg hover:shadow-purple-900/[0.07]">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">For organizations</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Manage your team, monitor service quality, and bring support to your website.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-purple-600" />
                Secure workspace access
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
                Real-time collaboration
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[480px]">
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-purple-300/40 via-white/20 to-violet-300/40 blur-xl" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-white/90 bg-white/85 p-6 shadow-[0_24px_80px_-28px_rgba(88,28,135,0.32)] ring-1 ring-purple-100/70 backdrop-blur-2xl transition duration-500 sm:p-9">
                <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-gradient-to-br from-purple-100/70 to-transparent blur-2xl" />

                <div className="relative mb-7 flex items-start justify-between gap-4 border-b border-purple-100/80 pb-5">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                      {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      {authConfig.clerkEnabled
                        ? 'Clerk, Google OAuth, and JWT email sign-in enabled'
                        : 'Secured with JWT authentication and Google OAuth'}
                    </p>
                  </div>
                  <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-purple-700 sm:flex">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                </div>

                <div className="relative mb-6 flex items-center gap-1 rounded-xl border border-purple-100 bg-purple-50/75 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`flex-1 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap ${mode === 'login'
                        ? 'bg-white text-purple-800 shadow-sm ring-1 ring-purple-100'
                        : 'text-slate-500 hover:text-purple-800'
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
                    className={`flex-1 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap ${mode === 'register'
                        ? 'bg-white text-purple-800 shadow-sm ring-1 ring-purple-100'
                        : 'text-slate-500 hover:text-purple-800'
                      }`}
                  >
                    Create Account
                  </button>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50/90 p-3.5 text-xs leading-relaxed text-red-700">
                    {error}
                  </div>
                )}

                {infoMsg && (
                  <div className="mb-4 rounded-xl border border-purple-200 bg-purple-50/90 p-3.5 text-xs leading-relaxed text-purple-800">
                    {infoMsg}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="relative space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
                      <div className="relative">
                        <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-400" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Alex Morgan"
                          className="w-full rounded-xl border border-slate-200 bg-white/80 py-3 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-purple-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-slate-200 bg-white/80 py-3 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-purple-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-400" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-slate-200 bg-white/80 py-3 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-purple-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 via-purple-600 to-violet-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-purple-700/20 transition duration-200 hover:-translate-y-0.5 hover:from-purple-800 hover:via-purple-700 hover:to-violet-700 hover:shadow-xl hover:shadow-purple-700/25 focus:outline-none focus:ring-4 focus:ring-purple-500/25 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span>{loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </form>

                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-purple-100" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-slate-400">or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-purple-200 bg-white/80 px-4 py-3 text-sm font-semibold text-slate-700 transition duration-200 hover:-translate-y-0.5 hover:border-purple-300 hover:bg-purple-50/70 hover:text-purple-900 hover:shadow-md hover:shadow-purple-950/[0.05] focus:outline-none focus:ring-4 focus:ring-purple-500/10"
                >
                  <GoogleplusIcon className="h-6 w-6 text-purple-600" />
                  <span>Continue with Google</span>
                </button>

                <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
                  By continuing, you agree to keep your workspace secure and your team connected.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export const GoogleplusIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 20 20" {...props}>
    <path fill="currentColor" fillRule="evenodd" d="M17.6 8.5h-7.5v3h4.4c-.4 2.1-2.3 3.5-4.4 3.4c-2.6-.1-4.6-2.1-4.7-4.7c-.1-2.7 2-5 4.7-5.1c1.1 0 2.2.4 3.1 1.2l2.3-2.2C14.1 2.7 12.1 2 10.2 2c-4.4 0-8 3.6-8 8s3.6 8 8 8c4.6 0 7.7-3.2 7.7-7.8c-.1-.6-.1-1.1-.3-1.7" clipRule="evenodd"/>
  </svg>
);
