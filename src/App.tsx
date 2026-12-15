/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Menu,
  MinusCircle,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';

interface TeamMember {
  id: number;
  name: string;
  role: string;
  available: boolean;
}

type AvailabilityFilter = 'all' | 'available' | 'unavailable';

interface ToastNotification {
  id: number;
  message: string;
  type: 'success' | 'error';
}

// Single configurable API base URL (empty string targets the same-origin runtime backend)
const API_BASE_URL = '';
const REQUEST_TIMEOUT_MS = 10000;

function safeGetTheme(): string | null {
  try {
    return window.localStorage.getItem('team-pulse-theme');
  } catch {
    return null;
  }
}

function safeSetTheme(theme: 'dark' | 'light'): void {
  try {
    window.localStorage.setItem('team-pulse-theme', theme);
  } catch {
    // Ignore storage errors in sandboxed/private iframes
  }
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class DashboardErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-lg font-bold">TEAM PULSE</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Something went wrong while rendering the dashboard: {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[40px] cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DashboardApp() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<AvailabilityFilter>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = safeGetTheme();
    if (saved) return saved === 'dark';
    try {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    safeSetTheme(isDark ? 'dark' : 'light');
  }, [isDark]);

  const addToast = useCallback((message: string, type: 'success' | 'error') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const fetchMembers = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setLoadError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_BASE_URL}/members`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      let payload: { members?: TeamMember[]; error?: string } | null = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload || !Array.isArray(payload.members)) {
        throw new Error(
          payload?.error || `Unable to load team members (HTTP ${response.status}).`
        );
      }

      setMembers(payload.members);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setLoadError('Request timed out while loading team members.');
      } else {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to reach the TEAM PULSE backend server.'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers(true);
  }, [fetchMembers]);

  const handleToggleAvailability = useCallback(
    async (member: TeamMember) => {
      // Prevent simultaneous requests for the same member
      if (pendingIds.has(member.id)) {
        return;
      }

      const originalAvailable = member.available;
      const nextAvailable = !originalAvailable;

      setPendingIds((prev) => {
        const next = new Set(prev);
        next.add(member.id);
        return next;
      });

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch(`${API_BASE_URL}/members/${member.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ available: nextAvailable }),
          signal: controller.signal,
        });

        let payload: { member?: TeamMember; error?: string } | null = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (
          !response.ok ||
          !payload ||
          !payload.member ||
          typeof payload.member.available !== 'boolean'
        ) {
          throw new Error(
            payload?.error || `Server returned HTTP ${response.status}.`
          );
        }

        // Update UI state, card color, and counters ONLY after server confirmation
        const confirmedMember = payload.member;
        setMembers((prev) =>
          prev.map((item) =>
            item.id === confirmedMember.id ? confirmedMember : item
          )
        );
        addToast(
          `${confirmedMember.name} is now ${
            confirmedMember.available ? 'Available' : 'Not Available'
          }.`,
          'success'
        );
      } catch (error) {
        const reason =
          error instanceof DOMException && error.name === 'AbortError'
            ? 'Request timed out'
            : error instanceof Error
              ? error.message
              : 'Network error';
        // Keep original state, toggle position, card color, and summary counts unchanged
        addToast(
          `Failed to update ${member.name}: ${reason}. Original status restored.`,
          'error'
        );
      } finally {
        window.clearTimeout(timeoutId);
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(member.id);
          return next;
        });
      }
    },
    [addToast, pendingIds]
  );

  const summary = useMemo(() => {
    const total = members.length;
    const available = members.filter((m) => m.available).length;
    const unavailable = total - available;
    return { total, available, unavailable };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      const matchesName =
        query === '' || member.name.toLowerCase().includes(query);
      if (!matchesName) return false;
      if (filterStatus === 'available') return member.available;
      if (filterStatus === 'unavailable') return !member.available;
      return true;
    });
  }, [members, searchQuery, filterStatus]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex min-h-[60px] max-w-[1200px] items-center justify-between gap-8 px-4 md:px-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#dashboard"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-50"
          >
            <Activity className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="font-display text-base font-bold tracking-tight">
              TEAM PULSE
            </span>
          </a>

          {/* Zone 2: Concise Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="#dashboard"
              className="shrink-0 whitespace-nowrap border-b-2 border-teal-700 py-1 text-sm font-medium text-slate-900 dark:border-teal-400 dark:text-slate-100"
            >
              Dashboard
            </a>
            <a
              href="#team-members"
              className="shrink-0 whitespace-nowrap border-b-2 border-transparent py-1 text-sm font-medium text-slate-600 transition-colors hover:border-teal-700 hover:text-slate-900 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-slate-100"
            >
              Team Members
            </a>
            <a
              href="#about"
              className="shrink-0 whitespace-nowrap border-b-2 border-transparent py-1 text-sm font-medium text-slate-600 transition-colors hover:border-teal-700 hover:text-slate-900 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-slate-100"
            >
              About
            </a>
          </nav>

          {/* Zone 3: Theme Toggle + Mobile Menu Button */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label="Toggle dark mode"
              aria-pressed={isDark}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {isDark ? (
                <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isDark ? 'Light Mode' : 'Dark Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="flex flex-col border-t border-slate-200 bg-white px-4 py-2 md:hidden dark:border-slate-800 dark:bg-slate-900"
          >
            <a
              href="#dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="border-b border-slate-100 py-2.5 text-sm font-medium text-slate-800 dark:border-slate-800 dark:text-slate-200"
            >
              Dashboard
            </a>
            <a
              href="#team-members"
              onClick={() => setMobileMenuOpen(false)}
              className="border-b border-slate-100 py-2.5 text-sm font-medium text-slate-800 dark:border-slate-800 dark:text-slate-200"
            >
              Team Members
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              About
            </a>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-8 pb-16 md:px-6">
        {/* Hero & Summary Strip */}
        <section id="dashboard" className="mb-8">
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="font-display text-[clamp(1.625rem,3vw,2.25rem)] font-bold leading-tight tracking-tight text-slate-900 text-balance dark:text-slate-50">
                Know Your Team. Track Availability.
              </h1>
              <p className="mt-2 max-w-[62ch] text-base text-slate-600 dark:text-slate-300">
                Real-time team availability workspace with server-confirmed status updates and persistent SQLite storage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchMembers(false)}
              disabled={isRefreshing}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 md:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Sync Roster</span>
            </button>
          </div>

          <div
            aria-label="Availability Summary"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Total Team Members
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-50">
                {isLoading ? '—' : summary.total}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Registered team directory
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Available Members
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-emerald-700 dark:text-emerald-400">
                {isLoading ? '—' : summary.available}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Ready for collaboration
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Not Available Members
              </div>
              <div className="font-mono-num mt-2 text-3xl font-semibold text-slate-600 dark:text-slate-400">
                {isLoading ? '—' : summary.unavailable}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Currently away or offline
              </div>
            </article>
          </div>
        </section>

        {/* Search, Filters & Team Member Cards */}
        <section id="team-members" className="mb-12">
          <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="relative w-full max-w-[420px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team members by name..."
                aria-label="Search team members by name"
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>

            <div
              role="group"
              aria-label="Filter by availability"
              className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'available', label: 'Available' },
                  { id: 'unavailable', label: 'Not Available' },
                ] as const
              ).map((tab) => {
                const active = filterStatus === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterStatus(tab.id)}
                    className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Team Members
            </h2>
            <p className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
              {isLoading
                ? 'Loading team members...'
                : `Showing ${filteredMembers.length} of ${members.length} team members`}
            </p>
          </div>

          {loadError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Could not connect to TEAM PULSE backend: {loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchMembers(true)}
                className="min-h-[36px] cursor-pointer rounded-md border border-red-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-red-800 transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex h-[164px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-6 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : members.length > 0 && filteredMembers.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                No matching team members
              </p>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Try clearing your search query or switching the availability filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterStatus('all');
                }}
                className="mt-4 min-h-[40px] cursor-pointer rounded-lg border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div
              aria-live="polite"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {filteredMembers.map((member) => {
                const isAvailable = member.available === true;
                const isPending = pendingIds.has(member.id);

                return (
                  <article
                    key={member.id}
                    className={`flex flex-col justify-between gap-4 rounded-xl border p-5 transition-[transform,box-shadow,background-color,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:shadow-md ${
                      isAvailable
                        ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-700/60 dark:bg-emerald-950/35'
                        : 'border-slate-300 bg-slate-100/90 dark:border-slate-700 dark:bg-slate-800/65'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold ${
                          isAvailable
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-bold text-slate-900 dark:text-slate-50">
                          {member.name}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                          {member.role}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-500/15 pt-3.5">
                      <div
                        className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                          isAvailable
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isAvailable ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <MinusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isAvailable ? 'Available' : 'Not Available'}</span>
                        {isPending && (
                          <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            Saving...
                          </span>
                        )}
                      </div>

                      <label
                        className="relative inline-flex min-h-[44px] w-12 shrink-0 cursor-pointer items-center"
                        aria-label={`Toggle availability for ${member.name}`}
                      >
                        <input
                          type="checkbox"
                          role="switch"
                          aria-checked={isAvailable}
                          checked={isAvailable}
                          disabled={isPending}
                          onChange={() => handleToggleAvailability(member)}
                          className="peer sr-only"
                        />
                        <span
                          className={`block h-7 w-12 rounded-full transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-600 peer-disabled:cursor-wait peer-disabled:opacity-60 ${
                            isAvailable
                              ? 'bg-emerald-600 dark:bg-emerald-500'
                              : 'bg-slate-400 dark:bg-slate-600'
                          }`}
                        />
                        <span
                          className={`pointer-events-none absolute top-[11px] left-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            isAvailable ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* About Section */}
        <section id="about" className="pt-2">
          <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6">
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                About TEAM PULSE
              </h2>
              <p className="mt-2 max-w-[65ch] text-sm text-slate-600 dark:text-slate-300">
                Built for engineering and product teams who need an unambiguous, truthful snapshot of who is currently available.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Server-Confirmed Updates
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Every toggle sends a validated PATCH request and waits for database confirmation before updating card state or summary counts.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Automatic Error Rollback
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  If the server cannot persist a change or is unreachable, the toggle immediately retains its original position with a clear notification.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Persistent SQLite Storage
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  All member records and availability states are stored safely in SQLite so your team roster remains accurate across reloads and restarts.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 md:px-6">
          <span>TEAM PULSE · Know Your Team. Track Availability.</span>
          <span>SQLite-Backed Availability Roster</span>
        </div>
      </footer>

      {/* Toast Notifications */}
      <div
        aria-live="assertive"
        aria-atomic="true"
        className="fixed right-4 bottom-4 z-50 flex w-[360px] max-w-[calc(100vw-32px)] flex-col gap-2.5"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${
              toast.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/90 dark:text-red-200'
                : 'border-emerald-300 bg-white text-slate-900 dark:border-emerald-700/60 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 cursor-pointer text-current opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <DashboardErrorBoundary>
      <DashboardApp />
    </DashboardErrorBoundary>
  );
}
