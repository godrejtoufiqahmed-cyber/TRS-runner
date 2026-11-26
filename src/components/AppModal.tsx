import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  sanitizeSlug,
  validateAppDraft,
  type AppCategory,
  type AppValidationErrors,
  type CompanyApp,
  type HostingProvider,
} from '../utils/hub';

interface AppModalProps {
  isOpen: boolean;
  editingApp: CompanyApp | null;
  authHeaders: Record<string, string>;
  onClose: () => void;
  onSaved: (app: CompanyApp, isNew: boolean) => void;
}

export function AppModal({ isOpen, editingApp, authHeaders, onClose, onSaved }: AppModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState<AppCategory>('Web App');
  const [provider, setProvider] = useState<HostingProvider>('Render');
  const [externalUrl, setExternalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<AppValidationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingApp) {
      setName(editingApp.name);
      setSlug(editingApp.slug);
      setSlugEdited(true);
      setCategory(editingApp.category);
      setProvider(editingApp.provider);
      setExternalUrl(editingApp.externalUrl ?? '');
      setDescription(editingApp.description);
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setCategory('Web App');
      setProvider('Render');
      setExternalUrl('');
      setDescription('');
    }
    setErrors({});
    setServerError(null);
  }, [isOpen, editingApp]);

  useEffect(() => {
    if (!slugEdited && !editingApp) {
      setSlug(sanitizeSlug(name));
    }
  }, [name, slugEdited, editingApp]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isHostedEdit = editingApp?.kind === 'hosted';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const validation = validateAppDraft({
      name,
      slug,
      kind: isHostedEdit ? 'hosted' : 'external',
      category,
      provider: isHostedEdit ? 'Hosted Here' : provider,
      description,
      externalUrl,
      htmlContent: isHostedEdit ? 'placeholder-kept-on-server' : '',
    });

    if (Object.keys(validation.errors).length > 0) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingApp ? `/api/apps/${encodeURIComponent(editingApp.id)}` : '/api/apps';
      const method = editingApp ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          name: name.trim(),
          slug: validation.normalizedSlug,
          kind: isHostedEdit ? 'hosted' : 'external',
          category,
          provider: isHostedEdit ? 'Hosted Here' : provider,
          description: description.trim(),
          externalUrl: isHostedEdit ? undefined : externalUrl.trim(),
        }),
      });

      const data = (await res.json()) as { app?: CompanyApp; error?: string };
      if (!res.ok || !data.app) {
        setServerError(data.error ?? 'Failed to save app.');
        return;
      }

      onSaved(data.app, !editingApp);
      onClose();
    } catch {
      setServerError('Network error while saving app.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 id="app-modal-title" className="font-display text-xl font-bold text-slate-950">
            {editingApp ? `Edit ${editingApp.name}` : 'Register External / Render App'}
          </h2>
          <button
            type="button"
            aria-label="Close app modal"
            onClick={onClose}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="modal-app-name" className="block text-xs font-medium text-slate-700">
              App or Website Name
            </label>
            <input
              id="modal-app-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., trscyberworld"
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
            />
            {errors.name && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {errors.name}
              </p>
            )}
          </div>

          {!isHostedEdit && (
            <div>
              <label htmlFor="modal-app-url" className="block text-xs font-medium text-slate-700">
                Live URL (Render, Cloudflare Pages, Vercel, or Custom Domain)
              </label>
              <input
                id="modal-app-url"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://trscyberworld.onrender.com"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
              />
              {errors.externalUrl && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.externalUrl}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-app-category" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="modal-app-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
              >
                <option value="Web App">Web App</option>
                <option value="Website">Website</option>
                <option value="Tool">Tool</option>
                <option value="API">API</option>
              </select>
            </div>

            {!isHostedEdit && (
              <div>
                <label htmlFor="modal-app-provider" className="block text-xs font-medium text-slate-700">
                  Hosting Provider
                </label>
                <select
                  id="modal-app-provider"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as HostingProvider)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
                >
                  <option value="Render">Render</option>
                  <option value="Cloudflare">Cloudflare Pages</option>
                  <option value="Vercel">Vercel</option>
                  <option value="Self-Hosted">Self-Hosted VPS</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="modal-app-desc" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="modal-app-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what this app runs..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {errors.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] rounded-lg bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingApp ? 'Save Changes' : 'Register App'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
