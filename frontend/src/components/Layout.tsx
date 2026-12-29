import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  BarChart3,
  BookOpen,
  Brain,
  CalendarClock,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Home,
  Library,
  LogOut,
  Menu,
  MessageSquareText,
  Search,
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
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('learnease_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('learnease_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const navGroups = useMemo(
    () => [
      {
        heading: t.common.groupLearn || 'Learn',
        items: [
          { to: '/dashboard', label: t.nav.home, icon: Home },
          { to: '/my-learning', label: t.nav.myLearning, icon: GraduationCap },
          { to: '/tutor', label: t.nav.tutor, icon: MessageSquareText },
          { to: '/library', label: t.nav.library, icon: Library },
        ],
      },
      {
        heading: t.common.groupPractise || 'Practise & Play',
        items: [
          { to: '/practice', label: t.nav.practice, icon: Sparkles },
          { to: '/games', label: t.nav.games, icon: Gamepad2 },
          { to: '/labs', label: t.nav.labs, icon: FlaskConical },
        ],
      },
      {
        heading: t.common.groupPlan || 'Plan & Track',
        items: [
          { to: '/intelligence', label: t.nav.intelligence, icon: Brain },
          { to: '/revision', label: t.nav.revision, icon: CalendarClock },
          { to: '/analytics', label: t.nav.analytics, icon: BarChart3 },
        ],
      },
      {
        heading: t.common.groupSystem || 'System & Space',
        items: [
          { to: '/offline', label: t.nav.offline, icon: BookOpen },
          { to: '/accessibility', label: t.nav.accessibility, icon: Accessibility },
          { to: '/teacher', label: t.nav.teacher, icon: GraduationCap },
          { to: '/settings', label: t.nav.settings, icon: Settings },
        ],
      },
    ],
    [t],
  );

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allNavItems.slice(0, 5);
    return allNavItems.filter((item) => item.label.toLowerCase().includes(q) || item.to.toLowerCase().includes(q));
  }, [allNavItems, searchQuery]);

  const mobileBottomItems = [
    { to: '/dashboard', label: t.nav.home, icon: Home },
    { to: '/my-learning', label: t.nav.myLearning, icon: GraduationCap },
    { to: '/tutor', label: t.nav.tutor, icon: MessageSquareText },
    { to: '/library', label: t.nav.library, icon: Library },
    { to: '/practice', label: t.nav.practice, icon: Sparkles },
  ];

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (searchMatches.length > 0) {
      navigate(searchMatches[0].to);
    } else {
      navigate(`/tutor?prompt=${encodeURIComponent(q)}`);
    }
    setSearchOpen(false);
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-bg text-ink-main">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-brand-navy focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-surface-card/85 backdrop-blur-md">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-teal-400" aria-hidden="true" />
        <div className="flex items-center justify-between px-2.5 sm:px-5 h-16 gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] hover:bg-surface-muted shrink-0"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden lg:inline-flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl border border-[var(--color-border)] hover:bg-surface-muted shrink-0"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <img src="/icons/learnease-icon.svg" alt="" className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl shrink-0 shadow-sm" />
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-base tracking-tight truncate bg-gradient-to-r from-indigo-600 via-violet-600 to-teal-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-fuchsia-400 dark:to-teal-300">
                  LearnEase AI
                </div>
                <div className="hidden xl:block text-[11px] text-ink-secondary truncate">{t.tagline}</div>
              </div>
            </div>
          </div>

          {/* Global Search (Desktop & Tablet) */}
          <div ref={searchBoxRef} className="hidden md:block relative flex-1 max-w-sm mx-2">
            <form onSubmit={handleSearchSubmit} role="search" aria-label="Global navigation search">
              <label htmlFor="global-search-input" className="sr-only">
                {t.common.searchPlaceholder || 'Search pages or ask AI Tutor...'}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="global-search-input"
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={t.common.searchPlaceholder || 'Search pages or ask AI Tutor...'}
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border text-xs sm:text-sm"
                />
              </div>
            </form>
            {searchOpen && (
              <div
                className="absolute left-0 right-0 mt-1.5 card-surface p-2 shadow-xl z-50 space-y-1 max-h-72 overflow-y-auto"
                role="listbox"
                aria-label="Search suggestions"
              >
                {searchMatches.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs sm:text-sm hover:bg-surface-muted min-h-[40px]"
                    >
                      <Icon className="w-4 h-4 text-brand-blue shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const q = searchQuery.trim();
                      setSearchOpen(false);
                      setSearchQuery('');
                      navigate(`/tutor?prompt=${encodeURIComponent(q)}`);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs sm:text-sm tint-blue text-brand-blue font-semibold min-h-[40px]"
                  >
                    <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {t.common.askTutorPrefix || 'Ask AI Tutor:'} “{searchQuery.trim()}”
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <ThemeSwitcher compact />

            {/* Online / Offline Badge (Visible on all screen sizes including 360px) */}
            <div
              className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 min-h-[38px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-medium border border-[var(--color-border)] bg-surface-muted"
              role="status"
              aria-live="polite"
              title={isOnline ? t.common.online : t.common.offline}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-status-success shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-status-warning shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isOnline ? t.common.online : t.common.offline}</span>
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
              className="min-h-[38px] sm:min-h-[40px] px-1 sm:px-2.5 py-1 rounded-xl border border-[var(--color-border)] text-[11px] sm:text-sm font-medium max-w-[74px] sm:max-w-none"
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
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] hover:bg-surface-muted text-ink-secondary hover:text-status-error"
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
        {/* Desktop Grouped Sticky Sidebar (never clipped at any zoom/height) */}
        <aside
          className={`hidden lg:flex flex-col sticky top-16 h-[calc(100vh-4rem)] shrink-0 border-r border-[var(--color-border)] bg-surface-card transition-all ${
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
                        `group flex items-center gap-3 px-3 min-h-[44px] py-2 rounded-xl text-sm font-medium transition-all ${
                          isActive
                            ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-md shadow-indigo-500/25'
                            : 'text-ink-main hover:bg-surface-muted hover:translate-x-0.5'
                        }`
                      }
                      title={item.label}
                    >
                      <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Drawer (includes Global Search on phones) */}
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
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl hover:bg-surface-muted"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  handleSearchSubmit(e);
                  setMobileMenuOpen(false);
                }}
                role="search"
                aria-label="Mobile global search"
              >
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.common.searchPlaceholder || 'Search pages or ask AI Tutor...'}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-xs"
                />
              </form>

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
                          `flex items-center gap-3 px-3 min-h-[44px] py-2 rounded-xl text-sm font-medium ${
                            isActive
                              ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-md'
                              : 'hover:bg-surface-muted'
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
                  className="mt-2 flex items-center gap-3 px-3 min-h-[44px] py-2 rounded-xl text-sm font-medium text-status-error hover:bg-surface-muted"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.common.signOut}</span>
                </button>
              )}
            </nav>
          </div>
        )}

        {/* Main Content Workspace (extra bottom padding prevents floating button / bottom bar overlap) */}
        <main id="main-workspace" className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 pb-28 lg:pb-24 overflow-x-hidden">
          <div key={location.pathname} className="max-w-6xl mx-auto page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--color-border)] bg-surface-card/90 backdrop-blur-md grid grid-cols-5 h-16"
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
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 min-h-[44px] ${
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
      <div className="fixed bottom-20 lg:bottom-20 right-4 z-50 space-y-2 max-w-sm" aria-live="polite">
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
