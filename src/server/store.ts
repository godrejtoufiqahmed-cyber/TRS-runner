import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppCategory,
  AppKind,
  CheckStatusResult,
  CompanyApp,
  HostingProvider,
} from '../utils/hub.ts';
import { isValidSlug } from '../utils/hub.ts';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const HOSTED_APPS_DIR = path.resolve(ROOT_DIR, 'hosted-apps');
const APPS_FILE = path.resolve(DATA_DIR, 'apps.json');
const AUTH_FILE = path.resolve(DATA_DIR, 'auth.json');

const EPHEMERAL_SECRET = crypto.randomBytes(32);

const ALLOWED_STATIC_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.json',
  '.svg',
  '.txt',
  '.xml',
  '.webmanifest',
]);

export interface HostedFileInput {
  path: string;
  content: string;
}

interface StoredAuth {
  salt: string;
  hash: string;
}

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(HOSTED_APPS_DIR, { recursive: true });
}

function resolveHostedAppDir(slug: string): string {
  if (!isValidSlug(slug)) {
    throw new Error('Invalid app slug.');
  }
  const targetDir = path.resolve(HOSTED_APPS_DIR, slug);
  if (!targetDir.startsWith(HOSTED_APPS_DIR + path.sep)) {
    throw new Error('Invalid hosted app path.');
  }
  return targetDir;
}

export function resolveHostedAppFile(slug: string, relPath = 'index.html'): string {
  const appDir = resolveHostedAppDir(slug);
  const cleanRel = relPath.replace(/^\/+/, '') || 'index.html';
  const targetFile = path.resolve(appDir, cleanRel);
  if (targetFile !== appDir && !targetFile.startsWith(appDir + path.sep)) {
    throw new Error('Path traversal rejected.');
  }
  return targetFile;
}

function writeHostedFiles(slug: string, files: HostedFileInput[]): void {
  const appDir = resolveHostedAppDir(slug);
  if (files.length === 0) {
    throw new Error('At least one file (such as index.html) is required.');
  }
  if (files.length > 100) {
    throw new Error('A single hosted app supports up to 100 static files.');
  }

  // Validate all files before touching disk
  const validated: { absPath: string; content: string }[] = [];
  for (const file of files) {
    const cleanRel = file.path.replace(/^\/+/, '').trim();
    if (!cleanRel || cleanRel.includes('..')) {
      throw new Error(`Invalid file path: ${file.path}`);
    }
    const ext = path.extname(cleanRel).toLowerCase();
    if (!ALLOWED_STATIC_EXTENSIONS.has(ext)) {
      throw new Error(
        `Unsupported file type "${ext}" in ${cleanRel}. Allowed: .html, .css, .js, .json, .svg, .txt`
      );
    }
    const absPath = resolveHostedAppFile(slug, cleanRel);
    validated.push({ absPath, content: file.content });
  }

  fs.rmSync(appDir, { recursive: true, force: true });
  fs.mkdirSync(appDir, { recursive: true });

  for (const item of validated) {
    fs.mkdirSync(path.dirname(item.absPath), { recursive: true });
    fs.writeFileSync(item.absPath, item.content, 'utf8');
  }
}

export function listHostedAppFiles(slug: string): HostedFileInput[] {
  const appDir = resolveHostedAppDir(slug);
  if (!fs.existsSync(appDir)) return [];

  const results: HostedFileInput[] = [];
  function walk(currentDir: string, prefix: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(abs, rel);
      } else if (entry.isFile()) {
        results.push({
          path: rel,
          content: fs.readFileSync(abs, 'utf8'),
        });
      }
    }
  }
  walk(appDir, '');
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

export function listApps(): CompanyApp[] {
  ensureDirectories();
  if (!fs.existsSync(APPS_FILE)) {
    fs.writeFileSync(APPS_FILE, '[]', 'utf8');
    return [];
  }
  try {
    const raw = fs.readFileSync(APPS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CompanyApp[]) : [];
  } catch {
    return [];
  }
}

export function saveApps(apps: CompanyApp[]): void {
  ensureDirectories();
  fs.writeFileSync(APPS_FILE, JSON.stringify(apps, null, 2), 'utf8');
}

export function getHostedAppHtml(slug: string): string | null {
  try {
    const filePath = resolveHostedAppFile(slug, 'index.html');
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

export function createApp(input: {
  name: string;
  slug: string;
  kind: AppKind;
  category: AppCategory;
  provider: HostingProvider;
  description: string;
  externalUrl?: string;
  htmlContent?: string;
  files?: HostedFileInput[];
}): CompanyApp {
  const apps = listApps();
  if (apps.some((a) => a.slug === input.slug)) {
    throw new Error(`An app with slug "${input.slug}" already exists.`);
  }

  const now = new Date().toISOString();
  if (input.kind === 'hosted') {
    const filesToWrite =
      input.files && input.files.length > 0
        ? input.files
        : [{ path: 'index.html', content: input.htmlContent ?? '' }];
    writeHostedFiles(input.slug, filesToWrite);
  }

  const created: CompanyApp = {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name,
    slug: input.slug,
    kind: input.kind,
    category: input.category,
    provider: input.kind === 'hosted' ? 'Hosted Here' : input.provider,
    description: input.description,
    externalUrl: input.kind === 'external' ? input.externalUrl : undefined,
    createdAt: now,
    updatedAt: now,
  };

  saveApps([created, ...apps]);
  return created;
}

export function updateApp(
  id: string,
  patch: {
    name?: string;
    category?: AppCategory;
    provider?: HostingProvider;
    description?: string;
    externalUrl?: string;
    htmlContent?: string;
    files?: HostedFileInput[];
    lastCheck?: CheckStatusResult;
  }
): CompanyApp {
  const apps = listApps();
  const idx = apps.findIndex((a) => a.id === id);
  if (idx === -1) {
    throw new Error('App not found.');
  }

  const existing = apps[idx];
  if (existing.kind === 'hosted') {
    if (patch.files && patch.files.length > 0) {
      writeHostedFiles(existing.slug, patch.files);
    } else if (typeof patch.htmlContent === 'string') {
      const appDir = resolveHostedAppDir(existing.slug);
      fs.mkdirSync(appDir, { recursive: true });
      fs.writeFileSync(resolveHostedAppFile(existing.slug, 'index.html'), patch.htmlContent, 'utf8');
    }
  }

  const updated: CompanyApp = {
    ...existing,
    name: patch.name !== undefined ? patch.name : existing.name,
    category: patch.category !== undefined ? patch.category : existing.category,
    provider:
      existing.kind === 'hosted'
        ? 'Hosted Here'
        : patch.provider !== undefined
          ? patch.provider
          : existing.provider,
    description: patch.description !== undefined ? patch.description : existing.description,
    externalUrl:
      existing.kind === 'external' && patch.externalUrl !== undefined
        ? patch.externalUrl
        : existing.externalUrl,
    lastCheck: patch.lastCheck !== undefined ? patch.lastCheck : existing.lastCheck,
    updatedAt: new Date().toISOString(),
  };

  apps[idx] = updated;
  saveApps(apps);
  return updated;
}

export function deleteApp(id: string): boolean {
  const apps = listApps();
  const target = apps.find((a) => a.id === id);
  if (!target) return false;

  if (target.kind === 'hosted') {
    const dir = resolveHostedAppDir(target.slug);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  saveApps(apps.filter((a) => a.id !== id));
  return true;
}

// --- Optional Owner Lock (env ADMIN_PASSCODE overrides claimed hash) ---

function readStoredAuth(): StoredAuth | null {
  ensureDirectories();
  if (!fs.existsSync(AUTH_FILE)) return null;
  try {
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredAuth;
    if (parsed.salt && parsed.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function getAuthProtectionMode(): { protected: boolean; source: 'env' | 'claimed' | 'none' } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) return { protected: true, source: 'env' };
  const stored = readStoredAuth();
  if (stored) return { protected: true, source: 'claimed' };
  return { protected: false, source: 'none' };
}

export function claimOwnerPasscode(passcode: string): void {
  const mode = getAuthProtectionMode();
  if (mode.protected) {
    throw new Error('Owner passcode is already configured.');
  }
  const clean = passcode.trim();
  if (clean.length < 4) {
    throw new Error('Passcode must be at least 4 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
  ensureDirectories();
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ salt, hash }, null, 2), 'utf8');
}

export function verifyPasscode(passcode: string): boolean {
  const clean = passcode.trim();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(clean);
    const b = Buffer.from(envPass);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const stored = readStoredAuth();
  if (!stored) return false;
  const candidateHash = crypto.scryptSync(clean, stored.salt, 64);
  const storedHash = Buffer.from(stored.hash, 'hex');
  if (candidateHash.length !== storedHash.length) return false;
  return crypto.timingSafeEqual(candidateHash, storedHash);
}

export function signSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', exp: Date.now() + 1000 * 60 * 60 * 12 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', EPHEMERAL_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', EPHEMERAL_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}
