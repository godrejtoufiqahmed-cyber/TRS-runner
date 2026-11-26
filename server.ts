import 'dotenv/config';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  claimOwnerPasscode,
  createApp,
  deleteApp,
  getAuthProtectionMode,
  getHostedAppHtml,
  listApps,
  listHostedAppFiles,
  resolveHostedAppFile,
  signSessionToken,
  updateApp,
  verifyPasscode,
  verifySessionToken,
  type HostedFileInput,
} from './src/server/store.ts';
import {
  isSafePublicHttpUrl,
  isValidSlug,
  validateAppDraft,
  type AppCategory,
  type AppKind,
  type HostingProvider,
} from './src/utils/hub.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:')
  );
}

async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
  if (!isSafePublicHttpUrl(rawUrl)) {
    throw new Error('Only public http:// or https:// URLs are allowed.');
  }
  const parsed = new URL(rawUrl);
  const resolved = await dns.lookup(parsed.hostname, { all: true });
  for (const entry of resolved) {
    if (isPrivateIp(entry.address)) {
      throw new Error('Target resolves to a restricted private or loopback IP.');
    }
  }
  return parsed;
}

function requireOwnerIfProtected(req: Request, res: Response, next: NextFunction): void {
  const mode = getAuthProtectionMode();
  if (!mode.protected) {
    next();
    return;
  }
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || !verifySessionToken(token)) {
    res.status(401).json({ error: 'Owner unlock required.' });
    return;
  }
  next();
}

function normalizeHostedFiles(raw: unknown): HostedFileInput[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (item): item is { path: string; content: string } =>
        Boolean(item) &&
        typeof (item as { path?: unknown }).path === 'string' &&
        typeof (item as { content?: unknown }).content === 'string'
    )
    .map((item) => ({ path: item.path, content: item.content }));
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Serve hosted static sub-apps directly at /apps/:slug/
  app.get(['/apps/:slug', '/apps/:slug/*splat'], (req: Request, res: Response) => {
    const rawSlug = String(req.params.slug ?? '');
    if (!isValidSlug(rawSlug)) {
      res.status(404).send('App not found.');
      return;
    }
    const splatParam = req.params.splat;
    const relPath = Array.isArray(splatParam)
      ? splatParam.join('/')
      : typeof splatParam === 'string' && splatParam.length > 0
        ? splatParam
        : 'index.html';
    try {
      const targetFile = resolveHostedAppFile(rawSlug, relPath);
      if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
        const fallback = resolveHostedAppFile(rawSlug, 'index.html');
        if (!fs.existsSync(fallback)) {
          res.status(404).send('Hosted app not found.');
          return;
        }
        res.sendFile(fallback);
        return;
      }
      res.sendFile(targetFile);
    } catch {
      res.status(400).send('Invalid hosted app path.');
    }
  });

  // Health & Auth routes
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const mode = getAuthProtectionMode();
    const header = req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const authenticated = !mode.protected || (token ? verifySessionToken(token) : false);
    res.json({
      protected: mode.protected,
      source: mode.source,
      authenticated,
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    try {
      const passcode = String(req.body?.passcode ?? '');
      claimOwnerPasscode(passcode);
      const token = signSessionToken();
      res.status(201).json({ token, protected: true, source: 'claimed' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to set passcode.' });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const passcode = String(req.body?.passcode ?? '');
    if (!verifyPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid owner passcode.' });
      return;
    }
    res.json({ token: signSessionToken() });
  });

  // App Registry API
  app.get('/api/apps', (_req: Request, res: Response) => {
    res.json({ apps: listApps() });
  });

  app.get('/api/apps/:id/files', (req: Request, res: Response) => {
    const apps = listApps();
    const found = apps.find((a) => a.id === req.params.id);
    if (!found || found.kind !== 'hosted') {
      res.status(404).json({ error: 'Hosted app not found.' });
      return;
    }
    try {
      const files = listHostedAppFiles(found.slug);
      res.json({ files });
    } catch {
      res.status(500).json({ error: 'Unable to read hosted files.' });
    }
  });

  app.post('/api/apps', requireOwnerIfProtected, (req: Request, res: Response) => {
    const body = req.body ?? {};
    const kind: AppKind = body.kind === 'hosted' ? 'hosted' : 'external';
    const category: AppCategory =
      body.category === 'Website' ||
      body.category === 'Web App' ||
      body.category === 'Tool' ||
      body.category === 'API'
        ? body.category
        : 'Web App';
    const provider: HostingProvider =
      body.provider === 'Render' ||
      body.provider === 'Cloudflare' ||
      body.provider === 'Vercel' ||
      body.provider === 'Self-Hosted' ||
      body.provider === 'Hosted Here'
        ? body.provider
        : 'Render';

    const files = normalizeHostedFiles(body.files);
    const primaryHtml =
      files?.find((f) => f.path.toLowerCase() === 'index.html')?.content ??
      files?.[0]?.content ??
      String(body.htmlContent ?? '');

    const validation = validateAppDraft({
      name: String(body.name ?? ''),
      slug: String(body.slug ?? ''),
      kind,
      category,
      provider,
      description: String(body.description ?? ''),
      externalUrl: String(body.externalUrl ?? ''),
      htmlContent: primaryHtml,
    });

    if (Object.keys(validation.errors).length > 0) {
      res.status(400).json({ error: 'Validation failed.', errors: validation.errors });
      return;
    }

    try {
      const created = createApp({
        name: String(body.name).trim(),
        slug: validation.normalizedSlug,
        kind,
        category,
        provider,
        description: String(body.description).trim(),
        externalUrl: kind === 'external' ? String(body.externalUrl).trim() : undefined,
        htmlContent: kind === 'hosted' ? primaryHtml : undefined,
        files: kind === 'hosted' ? files : undefined,
      });
      res.status(201).json({ app: created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create app.' });
    }
  });

  app.put('/api/apps/:id', requireOwnerIfProtected, (req: Request, res: Response) => {
    const id = String(req.params.id);
    const apps = listApps();
    const existing = apps.find((a) => a.id === id);
    if (!existing) {
      res.status(404).json({ error: 'App not found.' });
      return;
    }

    const body = req.body ?? {};
    const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
    const nextDesc =
      body.description !== undefined ? String(body.description).trim() : existing.description;
    const nextUrl =
      body.externalUrl !== undefined ? String(body.externalUrl).trim() : existing.externalUrl ?? '';
    const files = normalizeHostedFiles(body.files);

    if (!nextName) {
      res.status(400).json({ error: 'Name cannot be empty.' });
      return;
    }
    if (!nextDesc) {
      res.status(400).json({ error: 'Description cannot be empty.' });
      return;
    }
    if (existing.kind === 'external' && !isSafePublicHttpUrl(nextUrl)) {
      res.status(400).json({ error: 'Enter a valid public http:// or https:// URL.' });
      return;
    }

    try {
      const updated = updateApp(id, {
        name: nextName,
        category: body.category,
        provider: body.provider,
        description: nextDesc,
        externalUrl: existing.kind === 'external' ? nextUrl : undefined,
        htmlContent:
          existing.kind === 'hosted' && typeof body.htmlContent === 'string'
            ? body.htmlContent
            : undefined,
        files: existing.kind === 'hosted' ? files : undefined,
      });
      res.json({ app: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed.' });
    }
  });

  app.delete('/api/apps/:id', requireOwnerIfProtected, (req: Request, res: Response) => {
    const deleted = deleteApp(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'App not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Real HTTP Reachability Check (SSRF-protected)
  app.post('/api/apps/:id/check', requireOwnerIfProtected, async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const apps = listApps();
    const target = apps.find((a) => a.id === id);
    if (!target) {
      res.status(404).json({ error: 'App not found.' });
      return;
    }

    const now = new Date().toISOString();

    if (target.kind === 'hosted') {
      const html = getHostedAppHtml(target.slug);
      const checkResult = {
        reachable: Boolean(html && html.length > 0),
        statusCode: html ? 200 : 404,
        latencyMs: 1,
        checkedAt: now,
        error: html ? undefined : 'index.html missing',
      };
      const updated = updateApp(id, { lastCheck: checkResult });
      res.json({ app: updated, check: checkResult });
      return;
    }

    const urlToCheck = target.externalUrl ?? '';
    try {
      const safeUrl = await assertSafeOutboundUrl(urlToCheck);
      const started = performance.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      try {
        const response = await fetch(safeUrl.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        const latencyMs = Math.round(performance.now() - started);
        const reachable = response.status >= 200 && response.status < 400;
        const checkResult = {
          reachable,
          statusCode: response.status,
          latencyMs,
          checkedAt: now,
          error: reachable ? undefined : `HTTP ${response.status}`,
        };
        const updated = updateApp(id, { lastCheck: checkResult });
        res.json({ app: updated, check: checkResult });
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        const checkResult = {
          reachable: false,
          statusCode: null,
          latencyMs: null,
          checkedAt: now,
          error:
            fetchErr instanceof Error && fetchErr.name === 'AbortError'
              ? 'Timed out after 5s'
              : 'Connection failed',
        };
        const updated = updateApp(id, { lastCheck: checkResult });
        res.json({ app: updated, check: checkResult });
      }
    } catch (ssrfErr) {
      res.status(400).json({
        error: ssrfErr instanceof Error ? ssrfErr.message : 'Invalid target URL.',
      });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRS CyberWorld Hub listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
