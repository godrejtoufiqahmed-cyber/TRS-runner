import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { getAppLaunchHref, type CompanyApp } from '../utils/hub';

interface PreviewModalProps {
  app: CompanyApp | null;
  onClose: () => void;
}

export function PreviewModal({ app, onClose }: PreviewModalProps) {
  useEffect(() => {
    if (!app) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [app, onClose]);

  if (!app) return null;

  const href = getAppLaunchHref(app);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-modal-title"
        className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="preview-modal-title" className="font-display text-base font-bold text-slate-950 truncate">
              {app.name}
            </h2>
            <div className="font-mono text-xs text-slate-500 truncate">{href}</div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <span>Open Full Tab</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              aria-label="Close preview"
              onClick={onClose}
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <iframe
          title={`Preview of ${app.name}`}
          src={href}
          sandbox="allow-scripts allow-forms"
          className="h-full w-full flex-1 bg-white"
        />
      </div>
    </div>
  );
}
