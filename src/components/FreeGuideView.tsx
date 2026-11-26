import { useState, type FormEvent } from 'react';
import { Check, Copy, Lock, ShieldCheck } from 'lucide-react';

interface FreeGuideViewProps {
  authProtected: boolean;
  authSource: 'env' | 'claimed' | 'none';
  isAuthenticated: boolean;
  onClaimPasscode: (passcode: string) => Promise<string | null>;
  onOpenUnlockModal: () => void;
}

const RENDER_YAML = `services:
  - type: web
    name: trscyberworld-hub
    runtime: node
    plan: free
    buildCommand: npm install && npm run build
    startCommand: NODE_ENV=production node server.ts
    envVars:
      - key: ADMIN_PASSCODE
        sync: false`;

export function FreeGuideView({
  authProtected,
  authSource,
  isAuthenticated,
  onClaimPasscode,
  onOpenUnlockModal,
}: FreeGuideViewProps) {
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [passcodeSaved, setPasscodeSaved] = useState(false);
  const [copiedYaml, setCopiedYaml] = useState(false);

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(RENDER_YAML);
      setCopiedYaml(true);
      setTimeout(() => setCopiedYaml(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSetPasscode = async (e: FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    setPasscodeSaved(false);
    if (passcode.trim().length < 4) {
      setPasscodeError('Choose a passcode with at least 4 characters.');
      return;
    }
    const err = await onClaimPasscode(passcode);
    if (err) {
      setPasscodeError(err);
    } else {
      setPasscode('');
      setPasscodeSaved(true);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 text-balance">
          Free Hosting &amp; Multi-App Architecture
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-slate-600">
          Practical zero-cost ways to run all TRS CyberWorld apps and client websites without paying for separate servers per project.
        </p>
      </div>

      {/* 3 Free Hosting Patterns */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="text-xs font-semibold text-orange-600">Option 01 · Built Into This Hub</div>
          <h2 className="mt-1.5 font-display text-lg font-bold text-slate-950">
            One Free Render Server, Many Apps
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Deploy this single Node/Express hub on Render Free (or Koyeb). Every static website or HTML/JS tool you publish in{' '}
            <strong>Deploy Static App</strong> runs immediately at{' '}
            <code className="font-mono text-xs text-slate-800">/apps/&lt;slug&gt;/</code> with zero extra services.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Best for: company websites, landing pages, calculators, and client HTML/JS tools.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="text-xs font-semibold text-slate-600">Option 02 · Always-On Frontend</div>
          <h2 className="mt-1.5 font-display text-lg font-bold text-slate-950">
            Cloudflare Pages / Vercel ($0 Forever)
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            For React, Vite, or Next.js websites, Cloudflare Pages gives unlimited sites and unlimited bandwidth for free with zero cold-start sleep. Link each deployed URL in{' '}
            <strong>App Launcher</strong> so your whole team opens everything from one dashboard.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Best for: high-traffic React websites and instant-load client portals.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="text-xs font-semibold text-slate-600">Option 03 · Full Free PaaS</div>
          <h2 className="mt-1.5 font-display text-lg font-bold text-slate-950">
            Oracle Cloud Free VM + Coolify
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Oracle Cloud Always Free gives up to 4 ARM vCPUs and 24 GB RAM for $0/month. Install{' '}
            <strong>Coolify</strong> or <strong>Dokploy</strong> once, and host unlimited Node, Python, Docker apps, and databases with auto-SSL—just like your own private Render.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Best for: unlimited backend APIs, persistent databases, and zero-sleep multi-apps.
          </p>
        </div>
      </section>

      {/* Render Blueprint + Owner Security Lock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-950">
                Deploy This Hub on Render Free
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Add this <code className="font-mono">render.yaml</code> or use these build &amp; start commands in your Render Web Service.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyYaml()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 shrink-0"
            >
              {copiedYaml ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy render.yaml</span>
                </>
              )}
            </button>
          </div>

          <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            {RENDER_YAML}
          </pre>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-orange-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-slate-950">
              Owner Passcode Lock
            </h2>
          </div>

          <p className="mt-2 text-sm text-slate-600">
            Before publishing this hub to a public URL, set an owner passcode (or configure{' '}
            <code className="font-mono text-xs">ADMIN_PASSCODE</code> on Render) so only you can add, edit, or delete apps.
          </p>

          {authProtected ? (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="font-medium text-slate-900">
                Protection Active ({authSource === 'env' ? 'ADMIN_PASSCODE env var' : 'Owner Passcode'})
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {isAuthenticated
                  ? 'Your current browser session is unlocked for changes.'
                  : 'Read-only mode active. Unlock to add, edit, or delete apps.'}
              </p>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onOpenUnlockModal}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unlock Workspace</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSetPasscode(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="claim-passcode" className="block text-xs font-medium text-slate-700">
                  Set Owner Passcode (min 4 characters)
                </label>
                <input
                  id="claim-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter a private passcode"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
                />
              </div>
              {passcodeError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {passcodeError}
                </p>
              )}
              {passcodeSaved && (
                <p className="text-xs font-medium text-emerald-700">
                  Owner passcode saved and current session unlocked.
                </p>
              )}
              <button
                type="submit"
                className="min-h-[42px] w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Enable Passcode Lock
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
