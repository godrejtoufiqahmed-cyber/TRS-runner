import {
  Activity,
  Download,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeHubStats,
  filterCompanyApps,
  getAppLaunchHref,
  type CompanyApp,
  type HubFilter,
} from '../utils/hub';

interface LauncherViewProps {
  apps: CompanyApp[];
  loading: boolean;
  error: string | null;
  checkingId: string | null;
  searchQuery: string;
  selectedFilter: HubFilter;
  canMutate: boolean;
  onChangeSearch: (q: string) => void;
  onChangeFilter: (f: HubFilter) => void;
  onCheckStatus: (id: string) => void;
  onPreviewApp: (app: CompanyApp) => void;
  onEditApp: (app: CompanyApp) => void;
  onDeleteApp: (id: string) => void;
  onOpenRegisterExternal: () => void;
  onGoToStudio: () => void;
  onExportRegistry: () => void;
}

const FILTERS: HubFilter[] = ['All', 'Hosted Here', 'External', 'Website', 'Web App', 'Tool'];

export function LauncherView({
  apps,
  loading,
  error,
  checkingId,
  searchQuery,
  selectedFilter,
  canMutate,
  onChangeSearch,
  onChangeFilter,
  onCheckStatus,
  onPreviewApp,
  onEditApp,
  onDeleteApp,
  onOpenRegisterExternal,
  onGoToStudio,
  onExportRegistry,
}: LauncherViewProps) {
  const stats = computeHubStats(apps);
  const filtered = filterCompanyApps(apps, searchQuery, selectedFilter);

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl text-balance">
            Company App Launcher
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Manage your Render deployments and run unlimited static websites or tools directly from this server under{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              /apps/&lt;slug&gt;/
            </code>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {apps.length > 0 && (
            <button
              type="button"
              onClick={onExportRegistry}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export Registry</span>
            </button>
          )}
          <button
            type="button"
            onClick={onGoToStudio}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Host Static App</span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* 4-Column Summary Strip */}
      <section aria-label="Workspace summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Registered Apps</span>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {stats.totalApps}
          </div>
          <p className="mt-3 text-xs text-slate-500">All websites, tools, and services</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Hosted on This Server</span>
          <div className="mt-2 font-mono text-2xl font-semibold text-orange-600 tabular-nums">
            {stats.hostedCount}
          </div>
          <p className="mt-3 text-xs text-slate-500">Served live at /apps/&lt;slug&gt;/</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">External / Render Links</span>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {stats.externalCount}
          </div>
          <p className="mt-3 text-xs text-slate-500">Render, Cloudflare, Vercel, or VPS</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Verified Reachable</span>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {stats.verifiedReachableCount}
          </div>
          <p className="mt-3 text-xs text-slate-500">Confirmed via live HTTP check</p>
        </div>
      </section>

      {/* Main Directory Card */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filter apps"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {FILTERS.map((filter) => {
              const active = selectedFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeFilter(filter)}
                  className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                    active ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {filter}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <label htmlFor="app-search" className="sr-only">
              Search apps
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="app-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Search name, slug, or host..."
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4 p-6">
            <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-950">
              {apps.length === 0 ? 'Your TRS CyberWorld Hub is ready' : 'No matching apps found'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600">
              {apps.length === 0
                ? 'Connect your existing Render multi-app (trscyberworld) or deploy your first HTML/CSS/JS app directly onto this server for free.'
                : 'Clear your search query or switch filters to see all registered apps.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {apps.length === 0 ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenRegisterExternal}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Connect Render / External App</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Host a Static App Here</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onChangeSearch('');
                    onChangeFilter('All');
                  }}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div data-testid="app-directory-list" className="divide-y divide-slate-100">
            {filtered.map((app) => {
              const launchHref = getAppLaunchHref(app);
              const isChecking = checkingId === app.id;
              const check = app.lastCheck;

              return (
                <article
                  key={app.id}
                  className="flex flex-col gap-4 px-5 py-4 hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h2 className="text-base font-semibold text-slate-950 truncate">{app.name}</h2>
                    </div>

                    {/* Zero-pill clean metadata */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{app.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{app.provider}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600">
                        {app.kind === 'hosted' ? `/apps/${app.slug}/` : app.externalUrl}
                      </span>
                      {check && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium tabular-nums ${
                              check.reachable ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {check.reachable
                              ? `Reachable (${check.statusCode ?? 200}, ${check.latencyMs ?? 0} ms)`
                              : check.error ?? 'Unreachable'}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{app.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {app.kind === 'hosted' && (
                      <button
                        type="button"
                        onClick={() => onPreviewApp(app)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview</span>
                      </button>
                    )}

                    <a
                      href={launchHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      disabled={!canMutate || isChecking}
                      aria-label={`Check live status for ${app.name}`}
                      onClick={() => onCheckStatus(app.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isChecking ? 'Checking...' : 'Check'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canMutate}
                      aria-label={`Edit ${app.name}`}
                      onClick={() => onEditApp(app)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={!canMutate}
                      aria-label={`Delete ${app.name}`}
                      onClick={() => onDeleteApp(app.id)}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
