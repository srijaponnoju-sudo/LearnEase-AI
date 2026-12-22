import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  BarChart3,
  BookOpen,
  Brain,
  CalendarClock,
  Gamepad2,
  GraduationCap,
  Home,
  Library,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LangCode } from '../i18n/translations';
import { FloatingTutorAgent } from './FloatingTutorAgent';
import { ThemeSwitcher } from './ThemeSwitcher';

export const Layout: React.FC = () => {
  const { user, profile, language, setLanguage, t, isOnline, pendingSyncCount, syncNow, logout, toasts } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navGroups = [
    {
      heading: 'Learn',
      items: [
        { to: '/dashboard', label: t.nav.home, icon: Home },
        { to: '/my-learning', label: t.nav.myLearning, icon: GraduationCap },
        { to: '/tutor', label: t.nav.tutor, icon: MessageSquareText },
        { to: '/library', label: t.nav.library, icon: Library },
      ],
    },
    {
      heading: 'Practise & Play',
      items: [
        { to: '/practice', label: t.nav.practice, icon: Sparkles },
        { to: '/games', label: t.nav.games, icon: Gamepad2 },
      ],
    },
    {
      heading: 'Plan & Track',
      items: [
        { to: '/intelligence', label: t.nav.intelligence, icon: Brain },
        { to: '/revision', label: t.nav.revision, icon: CalendarClock },
        { to: '/analytics', label: t.nav.analytics, icon: BarChart3 },
      ],
    },
    {
      heading: 'System & Space',
      items: [
        { to: '/offline', label: t.nav.offline, icon: BookOpen },
        { to: '/accessibility', label: t.nav.accessibility, icon: Accessibility },
        { to: '/teacher', label: t.nav.teacher, icon: GraduationCap },
        { to: '/settings', label: t.nav.settings, icon: Settings },
      ],
    },
  ];

  const mobileBottomItems = [
    { to: '/dashboard', label: t.nav.home, icon: Home },
    { to: '/tutor', label: t.nav.tutor, icon: MessageSquareText },
    { to: '/practice', label: t.nav.practice, icon: Sparkles },
    { to: '/games', label: t.nav.games, icon: Gamepad2 },
    { to: '/offline', label: t.nav.offline, icon: BookOpen },
  ];

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-bg text-ink-main">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-brand-navy focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-surface-card/95 backdrop-blur">
        <div className="flex items-center justify-between px-3 sm:px-5 h-16 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-[var(--color-border)] hover:bg-surface-muted"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-2 rounded-xl border border-[var(--color-border)] hover:bg-surface-muted"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <img src="/icons/learnease-icon.svg" alt="" className="w-9 h-9 rounded-xl shrink-0 shadow-sm" />
              <div className="min-w-0">
                <div className="font-bold text-base tracking-tight truncate">LearnEase AI</div>
                <div className="hidden xl:block text-[11px] text-ink-secondary truncate">{t.tagline}</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Global Light / Dark / High Contrast Switcher */}
            <ThemeSwitcher compact />

            {/* Connectivity Status */}
            <div
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-[var(--color-border)] bg-surface-muted"
              role="status"
              aria-live="polite"
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-status-success" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-status-warning" aria-hidden="true" />
              )}
              <span>{isOnline ? t.common.online : t.common.offline}</span>
              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="ml-1 underline font-semibold text-brand-blue"
                >
                  {t.common.syncPending} ({pendingSyncCount})
                </button>
              )}
            </div>

            {/* Instant Language Switcher */}
            <label htmlFor="global-lang-select" className="sr-only">
              Select interface language
            </label>
            <select
              id="global-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LangCode)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-medium"
              aria-label="Language"
            >
              <option value="te">తెలుగు (TE)</option>
              <option value="en">English (EN)</option>
              <option value="hi">हिन्दी (HI)</option>
            </select>

            {user && (
              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[var(--color-border)]">
                <div className="text-right leading-tight">
                  <div className="text-xs font-semibold truncate max-w-[130px]">{profile?.preferred_name || user.full_name}</div>
                  <div className="text-[10px] text-ink-secondary capitalize">{user.role}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-xl border border-[var(--color-border)] hover:bg-surface-muted text-ink-secondary hover:text-status-error"
                  aria-label={t.common.signOut}
                  title={t.common.signOut}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Grouped Sidebar */}
        <aside
          className={`hidden lg:flex flex-col border-r border-[var(--color-border)] bg-surface-card transition-all ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
          aria-label="Primary navigation"
        >
          <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                    {group.heading}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-brand-blue text-white shadow-sm'
                            : 'text-ink-main hover:bg-surface-muted'
                        }`
                      }
                      title={item.label}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              className="relative z-50 w-72 max-w-[85vw] bg-surface-card h-full p-4 flex flex-col gap-3 overflow-y-auto shadow-2xl border-r border-[var(--color-border)]"
              aria-label="Mobile navigation"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border)]">
                <span className="font-bold text-base">LearnEase AI</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl hover:bg-surface-muted"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                    {group.heading}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                            isActive ? 'bg-brand-blue text-white' : 'hover:bg-surface-muted'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ))}
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="mt-2 flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-status-error hover:bg-surface-muted"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.common.signOut}</span>
                </button>
              )}
            </nav>
          </div>
        )}

        {/* Main Content Workspace */}
        <main id="main-workspace" className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 overflow-x-hidden">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--color-border)] bg-surface-card grid grid-cols-5 h-16"
        aria-label="Quick bottom navigation"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 ${
                  isActive ? 'text-brand-blue font-semibold' : 'text-ink-secondary'
                }`
              }
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Global Contextual AI Chatbot Launcher */}
      <FloatingTutorAgent />

      {/* Accessible Toast Region */}
      <div className="fixed bottom-20 lg:bottom-4 right-4 z-50 space-y-2 max-w-sm" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm font-medium bg-surface-card ${
              toast.type === 'error'
                ? 'border-status-error text-status-error'
                : toast.type === 'warning'
                  ? 'border-status-warning text-status-warning'
                  : toast.type === 'success'
                    ? 'border-status-success text-status-success'
                    : 'border-[var(--color-border)] text-ink-main'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
};
