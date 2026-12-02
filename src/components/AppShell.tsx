import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { APP_ROUTES, type AppRoute, type PageId } from '../routes';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

function NavIcon({ id, active }: { id: PageId; active: boolean }) {
  const stroke = active ? 'text-[#DC2626]' : 'text-slate-400';
  const cls = `h-4 w-4 shrink-0 ${stroke}`;

  switch (id) {
    case 'dashboard':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'predict':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 12h4l3-7 4 14 3-7h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'evaluation':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 3v18h18" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 15l4-4 4 3 5-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'history':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'dataset':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </svg>
      );
    case 'explainability':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 6h16M4 12h11M4 18h7" strokeLinecap="round" />
        </svg>
      );
    case 'about':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" strokeLinecap="round" />
        </svg>
      );
  }
}

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeRoute.path]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  function handleLinkClick(e: MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(path);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white"
      >
        <div className="border-b border-slate-200 px-5 py-5">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="block rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
          >
            <span className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#0F172A]">
              <span aria-hidden="true">❤️</span>
              <span>CardioPredict</span>
            </span>
            <span className="mt-1 block text-xs text-slate-500">
              ANN Health Monitoring Prototype
            </span>
          </a>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {APP_ROUTES.map((route) => {
            const isActive = route.id === activeRoute.id;
            return (
              <a
                key={route.id}
                href={route.path}
                onClick={(e) => handleLinkClick(e, route.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${
                  isActive
                    ? 'border-red-200 bg-red-50/80 text-[#991B1B]'
                    : 'border-transparent text-slate-700 hover:bg-slate-100/80 hover:text-[#0F172A]'
                }`}
              >
                <NavIcon id={route.id} active={isActive} />
                <span>{route.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
          <p className="font-medium text-slate-700">IILM University</p>
          <p className="mt-0.5">B.Tech CSE Major Project</p>
        </div>
      </aside>

      {/* Mobile Top Bar & Drawer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="flex items-center gap-2 text-base font-bold tracking-tight text-[#0F172A]"
            >
              <span aria-hidden="true">❤️</span>
              <span>CardioPredict</span>
            </a>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">{activeRoute.label}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-navigation-menu"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                {mobileMenuOpen ? (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              id="mobile-navigation-menu"
              aria-label="Mobile navigation"
              className="border-t border-slate-200 bg-white px-4 py-3"
            >
              <div className="space-y-1">
                {APP_ROUTES.map((route) => {
                  const isActive = route.id === activeRoute.id;
                  return (
                    <a
                      key={route.id}
                      href={route.path}
                      onClick={(e) => handleLinkClick(e, route.path)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border-red-200 bg-red-50/80 text-[#991B1B]'
                          : 'border-transparent text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <NavIcon id={route.id} active={isActive} />
                      <span>{route.label}</span>
                    </a>
                  );
                })}
              </div>
            </nav>
          )}
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1140px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-6 border-b border-slate-200 pb-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              CardioPredict · {activeRoute.label}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-[1.875rem]">
              {activeRoute.title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {activeRoute.description}
            </p>
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-relaxed text-amber-900">
              Academic machine learning demonstration based on a Kaggle dataset. Outputs are dataset-based model estimates and are not a validated personal clinical risk assessment, diagnosis, or medical advice.
            </div>
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
