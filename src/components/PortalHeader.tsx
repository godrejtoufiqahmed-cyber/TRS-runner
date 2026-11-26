import { Lock, Plus, Unlock } from 'lucide-react';

export type PortalTab = 'launcher' | 'studio' | 'guide';

interface PortalHeaderProps {
  activeTab: PortalTab;
  isProtected: boolean;
  isAuthenticated: boolean;
  onSelectTab: (tab: PortalTab) => void;
  onOpenRegisterModal: () => void;
  onOpenUnlockModal: () => void;
}

const NAV_ITEMS: { id: PortalTab; label: string }[] = [
  { id: 'launcher', label: 'App Launcher' },
  { id: 'studio', label: 'Deploy Static App' },
  { id: 'guide', label: 'Free Stack & Lock' },
];

export function PortalHeader({
  activeTab,
  isProtected,
  isAuthenticated,
  onSelectTab,
  onOpenRegisterModal,
  onOpenUnlockModal,
}: PortalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6 sm:py-3.5 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('launcher')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
        >
          TRS CyberWorld
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 ${
                  isActive ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-orange-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action (or unlock prompt when locked) */}
        <div className="flex items-center gap-2 shrink-0">
          {isProtected && !isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenUnlockModal}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Unlock Hub</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 whitespace-nowrap shrink-0"
            >
              {isProtected && <Unlock className="h-3.5 w-3.5" aria-hidden="true" />}
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Register App</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row (< 768px) */}
      <nav
        aria-label="Mobile sections"
        className="grid grid-cols-3 border-t border-slate-100 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative min-h-[40px] px-2 py-2 text-xs font-medium whitespace-nowrap ${
                isActive ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {isActive && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-orange-600" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
