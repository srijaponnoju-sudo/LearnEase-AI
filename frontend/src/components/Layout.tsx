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

export const Layout: React.FC = () => {
  const { user, language, setLanguage, t, isOnline, pendingSyncCount, syncNow, logout, toasts } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: t.nav.home, icon: Home, show: true },
    { to: '/my-learning', label: t.nav.myLearning, icon: GraduationCap, show: true },
    { to: '/tutor', label: t.nav.tutor, icon: MessageSquareText, show: true },
    { to: '/library', label: t.nav.library, icon: Library, show: true },
    { to: '/practice', label: t.nav.practice, icon: Sparkles, show: true },
    { to: '/games', label: t.nav.games, icon: Gamepad2, show: true },
    { to: '/intelligence', label: t.nav.intelligence, icon: Brain, show: true },
    { to: '/revision', label: t.nav.revision, icon: CalendarClock, show: true },
    { to: '/analytics', label: t.nav.analytics, icon: BarChart3, show: true },
    { to: '/accessibility', label: t.nav.accessibility, icon: Accessibility, show: true },
    { to: '/offline', label: t.nav.offline, icon: BookOpen, show: true },
    { to: '/teacher', label: t.nav.teacher, icon: GraduationCap, show: true },
    { to: '/settings', label: t.nav.settings, icon: Settings, show: true },
  ].filter((n) => n.show);

  const mobileBottomItems = [
    { to: '/', label: t.nav.home, icon: Home },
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
      {/* Skip to content link for keyboard/screen-reader accessibility */}
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-brand-navy focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-surface-card/95 backdrop-blur">
        <div className="flex items-center justify-between px-4 h-16 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[var(--color-border)] hover:bg-surface-muted"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-2 rounded-lg border border-[var(--color-border)] hover:bg-surface-muted"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <img src="/icons/learnease-icon.svg" alt="" className="w-8 h-8 rounded-lg shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-base tracking-tight text-brand-navy dark:text-white truncate">
                  LearnEase AI
                </div>
                <div className="hidden sm:block text-xs text-ink-secondary truncate">{t.tagline}</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Connectivity & Sync status pill (never relies on color alone) */}
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-[var(--color-border)] bg-surface-muted"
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
              className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card text-sm font-medium"
              aria-label="Language"
            >
              <option value="te">తెలుగు (TE)</option>
              <option value="en">English (EN)</option>
              <option value="hi">हिन्दी (HI)</option>
            </select>

            {user && (
              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[var(--color-border)]">
                <span className="text-sm font-medium truncate max-w-[140px]">{user.full_name}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-surface-muted capitalize">{user.role}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-lg hover:bg-surface-muted text-ink-secondary"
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
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col border-r border-[var(--color-border)] bg-surface-card transition-all ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
          aria-label="Primary navigation"
        >
          <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-navy text-white'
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
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              className="relative z-50 w-72 max-w-[82vw] bg-surface-card h-full p-4 flex flex-col gap-1 overflow-y-auto shadow-xl"
              aria-label="Mobile navigation"
            >
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--color-border)]">
                <span className="font-bold text-base">LearnEase AI</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg hover:bg-surface-muted"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-brand-navy text-white' : 'hover:bg-surface-muted'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="mt-4 flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-status-error hover:bg-surface-muted"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.common.signOut}</span>
                </button>
              )}
            </nav>
          </div>
        )}

        {/* Main Content Workspace */}
        <main id="main-workspace" className="flex-1 min-w-0 p-4 sm:p-6 pb-24 lg:pb-8 overflow-x-hidden">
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
