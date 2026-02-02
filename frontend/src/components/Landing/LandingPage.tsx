import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useThemeStore } from '../../stores/themeStore';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Globe,
  Lock,
  Menu,
  MessageCircle,
  Mic,
  Moon,
  Phone,
  Shield,
  Sparkles,
  Star,
  Sun,
  Users,
  Video,
  X,
  Zap
} from 'lucide-react';

const darkThemes = ['dark', 'night', 'dracula', 'dim', 'business', 'coffee', 'forest', 'black', 'luxury'];

type Stat = { label: string; value: string; hint: string };
type Feature = { title: string; copy: string; icon: React.ComponentType<{ className?: string }> };
type Step = { title: string; copy: string; icon: React.ComponentType<{ className?: string }> };
type Testimonial = { name: string; role: string; content: string; rating: number };

const stats: Stat[] = [
  { label: 'Setup', value: '< 2 min', hint: 'Create account and start chatting' },
  { label: 'Sync', value: 'Realtime', hint: 'Typing, presence, and read states' },
  { label: 'Calls', value: 'HD', hint: 'Smooth WebRTC audio/video' },
];

const features: Feature[] = [
  { icon: MessageCircle, title: 'Realtime messaging', copy: 'Fast delivery with read state, reactions, and message actions built in.' },
  { icon: Users, title: 'Friends + conversations', copy: 'Create conversations instantly and keep your friend list organized.' },
  { icon: Video, title: 'Video + voice calls', copy: 'High-quality calls powered by WebRTC with modern in-app controls.' },
  { icon: Mic, title: 'Voice notes', copy: 'Send quick voice clips when typing is too slow.' },
  { icon: Shield, title: 'Secure by design', copy: 'Authentication + protected APIs, designed for privacy-first behavior.' },
  { icon: Globe, title: 'Built for scale', copy: 'Serverless infrastructure that stays responsive as you grow.' },
];

const steps: Step[] = [
  { icon: Sparkles, title: 'Create your profile', copy: 'Pick a theme and personalize your identity in seconds.' },
  { icon: Users, title: 'Add friends', copy: 'Build your network and start conversations immediately.' },
  { icon: Zap, title: 'Chat in real time', copy: 'Presence, typing, and updates sync instantly across devices.' },
];

const testimonials: Testimonial[] = [
  { name: 'Amina R.', role: 'Community Lead', content: 'The realtime feel is excellent—presence and typing make it feel alive.', rating: 5 },
  { name: 'Daniel P.', role: 'Engineer', content: 'Clean UI, fast navigation, and calls work without friction.', rating: 5 },
  { name: 'Sofia M.', role: 'Designer', content: 'Themes are genuinely useful—easy on the eyes at night.', rating: 5 },
];

const LandingPage: React.FC = () => {
  const { theme, setTheme } = useThemeStore();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDark = darkThemes.includes(theme);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const ui = useMemo(
    () => ({
      page: isDark
        ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50'
        : 'bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50 text-slate-900',
      card: isDark
        ? 'bg-slate-900/55 border-white/10 backdrop-blur-xl shadow-[0_18px_60px_rgba(0,0,0,0.45)]'
        : 'bg-white/75 border-slate-200 backdrop-blur-xl shadow-[0_18px_60px_rgba(15,23,42,0.12)]',
      border: isDark ? 'border-white/10' : 'border-slate-200/70',
      text: isDark ? 'text-slate-300' : 'text-slate-600',
      subtle: isDark ? 'text-slate-400' : 'text-slate-500',
      navMuted: isDark ? 'text-slate-300/80 hover:text-white' : 'text-slate-700 hover:text-slate-950',
      pill: isDark ? 'bg-white/10 text-slate-100 hover:bg-white/15' : 'bg-slate-900/5 text-slate-900 hover:bg-slate-900/10',
      primary: 'bg-gradient-to-r from-sky-500 via-cyan-500 to-blue-600',
      primaryText: 'bg-gradient-to-r from-sky-500 via-cyan-500 to-blue-700 bg-clip-text text-transparent',
    }),
    [isDark]
  );

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className={`relative min-h-screen overflow-x-hidden ${ui.page}`}>
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className={`absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(14,165,233,0.16),transparent_40%),radial-gradient(circle_at_85%_0%,rgba(59,130,246,0.14),transparent_38%),radial-gradient(circle_at_50%_70%,rgba(45,212,191,0.10),transparent_45%)] ${
            isDark ? 'opacity-85' : 'opacity-75'
          }`}
        />
        <div className={`${isDark ? 'bg-cyan-500/20' : 'bg-sky-300/40'} absolute -top-48 -left-40 h-[520px] w-[520px] rounded-full blur-3xl`} />
        <div className={`${isDark ? 'bg-blue-500/20' : 'bg-cyan-300/40'} absolute top-24 right-0 h-[520px] w-[520px] rounded-full blur-[120px]`} />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent,rgba(15,23,42,0.08))]" />
      </div>

      {/* Nav */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? isDark
              ? 'bg-slate-950/85 border-b border-white/10 backdrop-blur-xl'
              : 'bg-white/85 border-b border-slate-200/80 backdrop-blur-xl'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${ui.primary} text-white shadow-lg shadow-sky-500/20`} aria-hidden="true">
              <MessageCircle className="h-6 w-6" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-xl font-bold tracking-tight">ChatApp</span>
              <span className={`text-xs uppercase tracking-[0.1em] ${ui.subtle}`}>Modern realtime chat</span>
            </div>
          </div>

          <div className="hidden items-center gap-8 md:flex">
            <a className={`text-sm font-medium transition ${ui.navMuted}`} href="#product">
              Product
            </a>
            <a className={`text-sm font-medium transition ${ui.navMuted}`} href="#how">
              How it works
            </a>
            <a className={`text-sm font-medium transition ${ui.navMuted}`} href="#stories">
              Stories
            </a>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <button
              onClick={() => setTheme(isDark ? 'light' : 'night')}
              className={`${ui.pill} flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition hover:scale-[1.02]`}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <Link to="/login" className={`${ui.navMuted} px-4 py-2 text-sm font-medium transition hover:scale-[1.02]`}>
              Sign In
            </Link>
            <Link
              to="/register"
              className={`${ui.primary} flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xl shadow-sky-500/25 transition hover:translate-y-[-1px] hover:shadow-2xl hover:shadow-sky-500/30`}
            >
              Create account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            className={`${
              isDark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-slate-900/10 text-slate-900 hover:bg-slate-900/20'
            } flex h-11 w-11 items-center justify-center rounded-xl md:hidden`}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className={`${isDark ? 'bg-slate-950/90 text-slate-100' : 'bg-white/90 text-slate-900'} border-t ${ui.border} px-4 py-4 shadow-xl backdrop-blur-xl md:hidden`}>
            <div className="space-y-3">
              <a className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-sky-500/10" href="#product" onClick={closeMobileMenu}>
                Product
              </a>
              <a className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-sky-500/10" href="#how" onClick={closeMobileMenu}>
                How it works
              </a>
              <a className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-sky-500/10" href="#stories" onClick={closeMobileMenu}>
                Stories
              </a>
              <div className="flex items-center gap-3 pt-3">
                <button onClick={() => setTheme(isDark ? 'light' : 'night')} className={`${ui.primary} flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-white shadow-lg shadow-sky-500/25`}>
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {isDark ? 'Light' : 'Dark'}
                </button>
              </div>
              <div className="flex gap-2 pt-2">
                <Link to="/register" className={`${ui.primary} flex-1 rounded-xl px-4 py-3 text-center text-sm font-semibold text-white shadow-lg shadow-sky-500/25`} onClick={closeMobileMenu}>
                  Create account
                </Link>
                <Link
                  to="/login"
                  className={`${isDark ? 'border-white/15 text-white' : 'border-slate-200 text-slate-900'} flex-1 rounded-xl border px-4 py-3 text-center text-sm font-semibold transition hover:-translate-y-[1px]`}
                  onClick={closeMobileMenu}
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero */}
      <header className="relative pt-28 sm:pt-36 pb-14 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
            <div className="space-y-7">
              <div className={`${ui.card} inline-flex items-center gap-2 rounded-2xl border px-4 py-2`}
                aria-label="Highlight"
              >
                <Sparkles className="h-4 w-4 text-sky-400" />
                <span className="text-sm font-semibold">Chat, call, and share — all in one place</span>
              </div>

              <h1 className="text-4xl font-bold leading-tight sm:text-5xl sm:leading-[1.05] lg:text-6xl lg:leading-[1.05]">
                A modern chat app that feels
                <span className={`block mt-2 ${ui.primaryText}`}>instant</span>
              </h1>

              <p className={`${ui.text} max-w-xl text-lg leading-relaxed`}>
                Meet ChatApp: realtime messaging, voice and video calls, and a clean interface designed for speed.
                Start a conversation in seconds and stay connected without the clutter.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to="/register"
                  className={`${ui.primary} inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-white shadow-2xl shadow-sky-500/25 transition hover:translate-y-[-2px] hover:shadow-2xl hover:shadow-sky-500/30`}
                >
                  Get started free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className={`${
                    isDark ? 'border-white/15 text-white hover:border-white/30' : 'border-slate-200 text-slate-900 hover:border-slate-300'
                  } inline-flex items-center justify-center gap-2 rounded-2xl border px-6 py-3.5 text-sm font-semibold transition hover:translate-y-[-2px]`}
                >
                  Sign in
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {stats.map((s) => (
                  <div key={s.label} className={`${ui.card} flex items-center gap-3 rounded-2xl border px-4 py-3`}>
                    <div className="text-lg font-bold text-sky-400">{s.value}</div>
                    <div>
                      <div className={`text-xs uppercase tracking-[0.1em] ${ui.subtle}`}>{s.label}</div>
                      <div className={`${ui.text} text-xs`}>{s.hint}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Product preview */}
            <div className="relative">
              <div className={`${ui.card} overflow-hidden rounded-3xl border`}
                aria-label="Product preview"
              >
                <div className={`flex items-center justify-between border-b px-5 py-4 ${ui.border}`}>
                  <div className="flex items-center gap-3">
                    <div className={`${ui.primary} h-10 w-10 rounded-2xl flex items-center justify-center text-white font-semibold`}>CA</div>
                    <div>
                      <div className="text-sm font-semibold">Team chat</div>
                      <div className={`text-xs ${ui.subtle}`}>Online • 8 members</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`${ui.pill} rounded-xl px-3 py-1.5 text-xs font-semibold`}>Presence</div>
                    <div className={`${ui.pill} rounded-xl px-3 py-1.5 text-xs font-semibold`}>Calls</div>
                  </div>
                </div>

                <div className="space-y-3 px-5 py-5">
                  <div className={`${isDark ? 'bg-white/10 text-white' : 'bg-slate-900/10 text-slate-900'} rounded-2xl rounded-tl-md px-4 py-3`}>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold">Welcome back</div>
                        <div className={`text-xs ${ui.subtle}`}>Start where you left off</div>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400">
                        <button className={`${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-900/5'} rounded-xl p-2 transition`} aria-label="Start voice call">
                          <Phone className="h-5 w-5" />
                        </button>
                        <button className={`${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-900/5'} rounded-xl p-2 transition`} aria-label="Start video call">
                          <Video className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {[{ label: 'Typing', value: 'Realtime' }, { label: 'Read state', value: 'Synced' }, { label: 'Upload', value: 'Fast' }, { label: 'Themes', value: '32+' }].map((chip) => (
                      <div key={chip.label} className={`${ui.card} rounded-2xl border px-4 py-4`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <div className={`text-xs uppercase tracking-[0.12em] ${ui.subtle}`}>{chip.label}</div>
                            <div className="mt-1 text-lg font-bold">{chip.value}</div>
                          </div>
                          <div className={`${ui.primary} h-10 w-10 rounded-2xl flex items-center justify-center text-white`} aria-hidden="true">
                            <Zap className="h-5 w-5" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className={`${ui.card} rounded-2xl border px-4 py-4`}>
                    <div className="flex items-center gap-3">
                      <div className={`${ui.primary} h-10 w-10 rounded-2xl flex items-center justify-center text-white`} aria-hidden="true">
                        <Lock className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold">Protected endpoints</div>
                        <div className={`text-xs ${ui.subtle}`}>Auth middleware keeps private data private</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`${ui.card} absolute -bottom-6 -left-6 hidden w-56 items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium sm:flex`}>
                <Check className="h-4 w-4 text-emerald-400" />
                Instant delivery confirmed
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Product */}
      <section id="product" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className={`${ui.card} inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2`}>
              <Star className="h-4 w-4 text-sky-400" />
              <span className="text-sm font-semibold">Product</span>
            </div>
            <h2 className="mt-6 text-3xl font-bold sm:text-4xl">Everything you need to stay connected</h2>
            <p className={`${ui.text} mt-4 text-lg`}>
              Clean, fast, and feature-complete. Built to feel modern without feeling heavy.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className={`${ui.card} group rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${isDark ? 'hover:bg-white/5' : 'hover:bg-slate-900/[0.03]'}`}>
                  <div className="flex items-start gap-4">
                    <div className={`${ui.primary} flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-sky-500/25`} aria-hidden="true">
                      <Icon className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">{f.title}</h3>
                      <p className={`${ui.text} mt-2 leading-relaxed`}>{f.copy}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className={`py-16 sm:py-24 border-y ${ui.border} ${isDark ? 'bg-slate-900/45' : 'bg-white/70'}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div>
              <div className={`${ui.card} inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2`}>
                <Zap className="h-4 w-4 text-sky-400" />
                <span className="text-sm font-semibold">How it works</span>
              </div>
              <h2 className="mt-6 text-3xl font-bold sm:text-4xl">From signup to first message</h2>
              <p className={`${ui.text} mt-4 text-lg`}>
                The flow is intentionally simple: register, add friends, and chat. No complicated setup.
              </p>
              <div className="mt-8 space-y-4">
                {steps.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.title} className={`${ui.card} rounded-3xl border p-5`}>
                      <div className="flex items-start gap-4">
                        <div className={`${ui.primary} h-11 w-11 rounded-2xl flex items-center justify-center text-white`} aria-hidden="true">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-base font-bold">{s.title}</div>
                          <div className={`${ui.text} mt-1`}>{s.copy}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={`${ui.card} rounded-3xl border p-8`}>
              <h3 className="text-xl font-bold">Designed for trust</h3>
              <p className={`${ui.text} mt-3 leading-relaxed`}>
                We focus on sensible defaults: authenticated requests, protected routes, and predictable realtime behavior.
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[{ icon: Shield, title: 'Secure access', copy: 'Auth-first flows for private features.' }, { icon: Lock, title: 'Privacy controls', copy: 'Tools to keep conversations safe.' }, { icon: Globe, title: 'Reliable infra', copy: 'Serverless backbone for availability.' }, { icon: Phone, title: 'Clear calls', copy: 'Voice and video that just works.' }].map((b) => {
                  const Icon = b.icon;
                  return (
                    <div key={b.title} className={`${isDark ? 'bg-white/5 border-white/10' : 'bg-slate-900/[0.03] border-slate-200'} rounded-2xl border p-4`}>
                      <div className="flex items-center gap-3">
                        <div className={`${ui.primary} h-10 w-10 rounded-2xl flex items-center justify-center text-white`} aria-hidden="true">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold">{b.title}</div>
                          <div className={`${ui.subtle} text-sm`}>{b.copy}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stories */}
      <section id="stories" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className={`${ui.card} inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2`}>
              <Users className="h-4 w-4 text-sky-400" />
              <span className="text-sm font-semibold">Stories</span>
            </div>
            <h2 className="mt-6 text-3xl font-bold sm:text-4xl">Built for teams, friends, and family</h2>
            <p className={`${ui.text} mt-4 text-lg`}>
              Simple enough for daily chats, powerful enough for group coordination.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {testimonials.map((t, idx) => (
              <div key={`${t.name}-${idx}`} className={`${ui.card} rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 ${isDark ? 'hover:bg-white/5' : 'hover:bg-slate-900/[0.03]'}`}>
                <div className="flex items-center gap-1">
                  {[...Array(t.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
                <p className={`${ui.text} mt-4 leading-relaxed`}>
                  “{t.content}”
                </p>
                <div className="mt-5 flex items-center gap-3">
                  <div className={`${ui.primary} h-11 w-11 rounded-2xl flex items-center justify-center text-white font-semibold`}>
                    {t.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className={`${ui.subtle} text-sm`}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="pb-20 pt-6 sm:pb-28 sm:pt-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className={`${ui.card} relative overflow-hidden rounded-3xl border px-8 py-14 text-center`}>
            <div className="absolute inset-0 bg-gradient-to-br from-sky-500/15 via-transparent to-blue-600/10" />
            <div className="relative">
              <div className={`${ui.primary} mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white`} aria-hidden="true">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-3xl font-bold sm:text-4xl">Start your next conversation</h3>
              <p className={`${ui.text} mx-auto mt-4 max-w-2xl text-lg`}>
                Create an account and invite a friend. ChatApp is built to be fast, clean, and realtime from day one.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  to="/register"
                  className={`${ui.primary} inline-flex items-center gap-2 rounded-2xl px-7 py-4 text-sm font-semibold text-white shadow-xl shadow-sky-500/25 transition hover:translate-y-[-2px] hover:shadow-2xl hover:shadow-sky-500/30`}
                >
                  Create account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className={`${
                    isDark ? 'border-white/15 text-white hover:border-white/30' : 'border-slate-200 text-slate-900 hover:border-slate-300'
                  } inline-flex items-center gap-2 rounded-2xl border px-7 py-4 text-sm font-semibold transition hover:translate-y-[-2px]`}
                >
                  Sign in
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
              <div className={`${ui.subtle} mt-6 text-sm`}>
                No credit card required.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`pb-12 pt-12 border-t ${ui.border}`}>
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <div className="flex items-center justify-center gap-3">
            <div className={`${ui.primary} flex h-11 w-11 items-center justify-center rounded-2xl text-white`} aria-hidden="true">
              <MessageCircle className="h-6 w-6" />
            </div>
            <span className="text-xl font-bold">ChatApp</span>
          </div>
          <div className={`${ui.subtle} mt-4 flex flex-wrap items-center justify-center gap-3 text-sm font-medium`}>
            <span>React + TypeScript</span>
            <span className="hidden sm:inline">•</span>
            <span>AWS serverless</span>
            <span className="hidden sm:inline">•</span>
            <span>WebSocket + WebRTC</span>
          </div>
          <div className={`${ui.subtle} mt-6 text-sm`}>
            © {new Date().getFullYear()} ChatApp
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;