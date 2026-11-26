export type AppKind = 'hosted' | 'external';
export type AppCategory = 'Website' | 'Web App' | 'Tool' | 'API';
export type HostingProvider = 'Hosted Here' | 'Render' | 'Cloudflare' | 'Vercel' | 'Self-Hosted';

export interface CheckStatusResult {
  reachable: boolean;
  statusCode: number | null;
  latencyMs: number | null;
  checkedAt: string;
  error?: string;
}

export interface CompanyApp {
  id: string;
  name: string;
  slug: string;
  kind: AppKind;
  category: AppCategory;
  provider: HostingProvider;
  description: string;
  externalUrl?: string;
  createdAt: string;
  updatedAt: string;
  lastCheck?: CheckStatusResult;
}

export interface AppDraft {
  name: string;
  slug: string;
  kind: AppKind;
  category: AppCategory;
  provider: HostingProvider;
  description: string;
  externalUrl: string;
  htmlContent: string;
}

export interface AppValidationErrors {
  name?: string;
  slug?: string;
  externalUrl?: string;
  htmlContent?: string;
  description?: string;
}

export interface HubSummaryStats {
  totalApps: number;
  hostedCount: number;
  externalCount: number;
  verifiedReachableCount: number;
}

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function isValidSlug(slug: string): boolean {
  if (!SLUG_REGEX.test(slug)) return false;
  if (slug.includes('--')) return false;
  const reserved = new Set(['api', 'apps', 'assets', 'src', 'node_modules', 'dist']);
  return !reserved.has(slug);
}

function isPrivateOrLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 private/loopback/link-local ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 unique local / link local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }

  return false;
}

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    if (!parsed.hostname || isPrivateOrLoopbackHostname(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getAppLaunchHref(app: CompanyApp): string {
  if (app.kind === 'hosted') {
    return `/apps/${encodeURIComponent(app.slug)}/`;
  }
  if (app.externalUrl && isSafePublicHttpUrl(app.externalUrl)) {
    return app.externalUrl;
  }
  return '#';
}

export function validateAppDraft(draft: AppDraft): {
  errors: AppValidationErrors;
  normalizedSlug: string;
} {
  const errors: AppValidationErrors = {};
  const name = draft.name.trim();
  const description = draft.description.trim();
  const normalizedSlug = sanitizeSlug(draft.slug || name);

  if (!name) {
    errors.name = 'Enter an app or website name.';
  } else if (name.length > 80) {
    errors.name = 'Name must be 80 characters or fewer.';
  }

  if (!description) {
    errors.description = 'Add a short summary of what this app does.';
  }

  if (draft.kind === 'hosted') {
    if (!isValidSlug(normalizedSlug)) {
      errors.slug = 'Use 2–48 lowercase letters, numbers, or single hyphens (avoid reserved names).';
    }
    if (!draft.htmlContent.trim()) {
      errors.htmlContent = 'Provide HTML content for this hosted app.';
    }
  } else {
    if (!isSafePublicHttpUrl(draft.externalUrl)) {
      errors.externalUrl = 'Enter a valid public http:// or https:// URL.';
    }
  }

  return { errors, normalizedSlug };
}

export type HubFilter = 'All' | 'Hosted Here' | 'External' | AppCategory;

export function filterCompanyApps(
  apps: CompanyApp[],
  query: string,
  filter: HubFilter
): CompanyApp[] {
  const q = query.trim().toLowerCase();
  return [...apps]
    .filter((app) => {
      if (filter === 'Hosted Here' && app.kind !== 'hosted') return false;
      if (filter === 'External' && app.kind !== 'external') return false;
      if (
        (filter === 'Website' || filter === 'Web App' || filter === 'Tool' || filter === 'API') &&
        app.category !== filter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${app.name} ${app.slug} ${app.category} ${app.provider} ${app.description} ${app.externalUrl ?? ''}`.toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function computeHubStats(apps: CompanyApp[]): HubSummaryStats {
  let hostedCount = 0;
  let externalCount = 0;
  let verifiedReachableCount = 0;

  for (const app of apps) {
    if (app.kind === 'hosted') hostedCount += 1;
    else externalCount += 1;
    if (app.lastCheck?.reachable) verifiedReachableCount += 1;
  }

  return {
    totalApps: apps.length,
    hostedCount,
    externalCount,
    verifiedReachableCount,
  };
}
