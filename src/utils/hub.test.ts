import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHubStats,
  filterCompanyApps,
  getAppLaunchHref,
  isSafePublicHttpUrl,
  isValidSlug,
  sanitizeSlug,
  validateAppDraft,
  type CompanyApp,
} from './hub';

test('slug sanitization and validation enforce safe path-only identifiers', () => {
  assert.equal(sanitizeSlug('TRS CyberWorld Portal!'), 'trs-cyberworld-portal');
  assert.equal(isValidSlug('client-crm-2'), true);
  assert.equal(isValidSlug('../etc/passwd'), false);
  assert.equal(isValidSlug('api'), false);
  assert.equal(isValidSlug('apps'), false);
  assert.equal(isValidSlug('a--b'), false);
});

test('isSafePublicHttpUrl blocks javascript, data, and private/loopback SSRF targets', () => {
  assert.equal(isSafePublicHttpUrl('https://trscyberworld.onrender.com'), true);
  assert.equal(isSafePublicHttpUrl('http://example.com/app'), true);
  assert.equal(isSafePublicHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafePublicHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafePublicHttpUrl('http://localhost:3000'), false);
  assert.equal(isSafePublicHttpUrl('http://127.0.0.1:8080/admin'), false);
  assert.equal(isSafePublicHttpUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isSafePublicHttpUrl('http://10.0.0.5/'), false);
  assert.equal(isSafePublicHttpUrl('http://192.168.1.1/'), false);
});

test('validateAppDraft checks hosted vs external app fields accurately', () => {
  const badHosted = validateAppDraft({
    name: '',
    slug: 'api',
    kind: 'hosted',
    category: 'Website',
    provider: 'Hosted Here',
    description: '',
    externalUrl: '',
    htmlContent: '   ',
  });
  assert.ok(badHosted.errors.name);
  assert.ok(badHosted.errors.slug);
  assert.ok(badHosted.errors.htmlContent);
  assert.ok(badHosted.errors.description);

  const goodExternal = validateAppDraft({
    name: 'TRS CyberWorld',
    slug: '',
    kind: 'external',
    category: 'Web App',
    provider: 'Render',
    description: 'Main multi-app platform on Render.',
    externalUrl: 'https://trscyberworld.onrender.com',
    htmlContent: '',
  });
  assert.deepEqual(goodExternal.errors, {});
  assert.equal(goodExternal.normalizedSlug, 'trs-cyberworld');
});

test('filterCompanyApps, getAppLaunchHref, and computeHubStats behave consistently', () => {
  const apps: CompanyApp[] = [
    {
      id: '1',
      name: 'TRS CyberWorld',
      slug: 'trscyberworld',
      kind: 'external',
      category: 'Web App',
      provider: 'Render',
      description: 'Primary Render multi-app deployment',
      externalUrl: 'https://trscyberworld.onrender.com',
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-26T09:00:00Z',
      lastCheck: {
        reachable: true,
        statusCode: 200,
        latencyMs: 185,
        checkedAt: '2026-11-26T09:00:00Z',
      },
    },
    {
      id: '2',
      name: 'Invoice Estimator',
      slug: 'invoice-estimator',
      kind: 'hosted',
      category: 'Tool',
      provider: 'Hosted Here',
      description: 'Client quote tool served directly from /apps/invoice-estimator/',
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-26T10:00:00Z',
    },
  ];

  assert.equal(getAppLaunchHref(apps[0]), 'https://trscyberworld.onrender.com');
  assert.equal(getAppLaunchHref(apps[1]), '/apps/invoice-estimator/');
  assert.equal(filterCompanyApps(apps, 'render', 'All').length, 1);
  assert.equal(filterCompanyApps(apps, '', 'Hosted Here').length, 1);
  assert.equal(filterCompanyApps(apps, '', 'Tool').length, 1);

  const stats = computeHubStats(apps);
  assert.deepEqual(stats, {
    totalApps: 2,
    hostedCount: 1,
    externalCount: 1,
    verifiedReachableCount: 1,
  });
});
