import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ExternalLink, FileCode2, FolderUp, Rocket } from 'lucide-react';
import {
  sanitizeSlug,
  validateAppDraft,
  type AppCategory,
  type AppValidationErrors,
  type CompanyApp,
} from '../utils/hub';

interface HostedFileEntry {
  path: string;
  content: string;
}

interface StaticStudioViewProps {
  hostedApps: CompanyApp[];
  canMutate: boolean;
  authHeaders: Record<string, string>;
  onPublished: (app: CompanyApp, isNew: boolean) => void;
  onRequestUnlock: () => void;
}

const MINIMAL_HTML_SKELETON = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>TRS CyberWorld App</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 32px; background: #f8fafc; color: #0f172a; }
    main { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
  </style>
</head>
<body>
  <main>
    <h1>TRS CyberWorld</h1>
    <p>Replace this markup with your website or app build.</p>
  </main>
</body>
</html>`;

export function StaticStudioView({
  hostedApps,
  canMutate,
  authHeaders,
  onPublished,
  onRequestUnlock,
}: StaticStudioViewProps) {
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [category, setCategory] = useState<AppCategory>('Website');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<HostedFileEntry[]>([
    { path: 'index.html', content: MINIMAL_HTML_SKELETON },
  ]);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [errors, setErrors] = useState<AppValidationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!slugEdited && !editingAppId) {
      setSlug(sanitizeSlug(name));
    }
  }, [name, slugEdited, editingAppId]);

  const handleLoadExistingApp = async (app: CompanyApp) => {
    setServerError(null);
    setErrors({});
    setEditingAppId(app.id);
    setName(app.name);
    setSlug(app.slug);
    setSlugEdited(true);
    setCategory(app.category);
    setDescription(app.description);

    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(app.id)}/files`);
      if (res.ok) {
        const data = (await res.json()) as { files?: HostedFileEntry[] };
        if (data.files && data.files.length > 0) {
          setFiles(data.files);
          setSelectedFileIndex(0);
          return;
        }
      }
      setFiles([{ path: 'index.html', content: '' }]);
      setSelectedFileIndex(0);
    } catch {
      setServerError('Unable to load hosted app files.');
    }
  };

  const handleResetNew = () => {
    setEditingAppId(null);
    setName('');
    setSlug('');
    setSlugEdited(false);
    setCategory('Website');
    setDescription('');
    setFiles([{ path: 'index.html', content: MINIMAL_HTML_SKELETON }]);
    setSelectedFileIndex(0);
    setErrors({});
    setServerError(null);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const loaded: HostedFileEntry[] = [];
    for (const file of Array.from(fileList)) {
      const relRaw =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const parts = relRaw.split('/').filter(Boolean);
      const cleanPath = parts.length > 1 ? parts.slice(1).join('/') : parts[0];
      if (!cleanPath) continue;
      const text = await file.text();
      loaded.push({ path: cleanPath, content: text });
    }

    if (loaded.length > 0) {
      loaded.sort((a, b) => a.path.localeCompare(b.path));
      setFiles(loaded);
      const indexIdx = loaded.findIndex((f) => f.path.toLowerCase() === 'index.html');
      setSelectedFileIndex(indexIdx >= 0 ? indexIdx : 0);
      setServerError(null);
    }
    e.target.value = '';
  };

  const activeFile = files[selectedFileIndex] ?? files[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canMutate) {
      onRequestUnlock();
      return;
    }

    setServerError(null);
    const indexContent =
      files.find((f) => f.path.toLowerCase() === 'index.html')?.content ?? files[0]?.content ?? '';

    const validation = validateAppDraft({
      name,
      slug,
      kind: 'hosted',
      category,
      provider: 'Hosted Here',
      description,
      externalUrl: '',
      htmlContent: indexContent,
    });

    if (Object.keys(validation.errors).length > 0) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = editingAppId
        ? `/api/apps/${encodeURIComponent(editingAppId)}`
        : '/api/apps';
      const method = editingAppId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          name: name.trim(),
          slug: validation.normalizedSlug,
          kind: 'hosted',
          category,
          provider: 'Hosted Here',
          description: description.trim(),
          files,
        }),
      });

      const data = (await res.json()) as { app?: CompanyApp; error?: string };
      if (!res.ok || !data.app) {
        setServerError(data.error ?? 'Failed to publish app.');
        return;
      }

      onPublished(data.app, !editingAppId);
      setEditingAppId(data.app.id);
    } catch {
      setServerError('Network error while saving hosted app.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Left Sidebar: Existing Hosted Apps */}
      <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">Hosted Apps</h2>
            <p className="text-xs text-slate-500">Served directly from this server</p>
          </div>
          <button
            type="button"
            onClick={handleResetNew}
            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            New App
          </button>
        </div>

        {hostedApps.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No static apps hosted here yet. Publish one on the right to serve it live under{' '}
            <code className="font-mono text-xs text-slate-700">/apps/&lt;slug&gt;/</code>.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {hostedApps.map((app) => {
              const selected = editingAppId === app.id;
              return (
                <div
                  key={app.id}
                  className={`flex items-center justify-between gap-3 px-5 py-3.5 ${
                    selected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleLoadExistingApp(app)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="text-sm font-semibold text-slate-900 truncate">{app.name}</div>
                    <div className="font-mono text-xs text-slate-500 truncate">
                      /apps/{app.slug}/
                    </div>
                  </button>
                  <a
                    href={`/apps/${encodeURIComponent(app.slug)}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${app.name} in new tab`}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </aside>

      {/* Right Editor & Uploader */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
              {editingAppId ? `Update /apps/${slug}/` : 'Deploy Static App'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload HTML, CSS, and JS files from a build folder or write directly below to host on this server for free.
            </p>
          </div>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0">
            <FolderUp className="h-4 w-4" aria-hidden="true" />
            <span>Upload Files</span>
            <input
              type="file"
              multiple
              accept=".html,.htm,.css,.js,.mjs,.json,.svg,.txt,.xml"
              onChange={(e) => void handleFileUpload(e)}
              className="sr-only"
            />
          </label>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="studio-app-name" className="block text-xs font-medium text-slate-700">
                App or Website Name
              </label>
              <input
                id="studio-app-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., TRS Client Portal"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
              />
              {errors.name && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="studio-app-slug" className="block text-xs font-medium text-slate-700">
                Route Slug
              </label>
              <div className="mt-1 flex items-center rounded-lg border border-slate-200 bg-slate-50 focus-within:border-orange-600 focus-within:bg-white">
                <span className="pl-3 font-mono text-xs text-slate-400">/apps/</span>
                <input
                  id="studio-app-slug"
                  type="text"
                  disabled={Boolean(editingAppId)}
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  placeholder="client-portal"
                  className="min-h-[42px] w-full bg-transparent px-1.5 py-2 font-mono text-sm text-slate-950 focus:outline-none disabled:text-slate-500"
                />
                <span className="pr-3 font-mono text-xs text-slate-400">/</span>
              </div>
              {errors.slug && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.slug}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="studio-category" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="studio-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
              >
                <option value="Website">Website</option>
                <option value="Web App">Web App</option>
                <option value="Tool">Tool</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="studio-description"
                className="block text-xs font-medium text-slate-700"
              >
                Description
              </label>
              <input
                id="studio-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this app or website do?"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 focus:border-orange-600 focus:bg-white focus:outline-none"
              />
              {errors.description && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                  {errors.description}
                </p>
              )}
            </div>
          </div>

          {/* File Tabs if multiple uploaded */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {files.map((f, idx) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setSelectedFileIndex(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs ${
                      idx === selectedFileIndex
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{f.path}</span>
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {files.length} file{files.length > 1 ? 's' : ''}
              </span>
            </div>

            <label htmlFor="studio-code-editor" className="sr-only">
              File contents for {activeFile?.path ?? 'index.html'}
            </label>
            <textarea
              id="studio-code-editor"
              rows={13}
              value={activeFile?.content ?? ''}
              onChange={(e) => {
                const nextContent = e.target.value;
                setFiles((prev) =>
                  prev.map((item, idx) =>
                    idx === selectedFileIndex ? { ...item, content: nextContent } : item
                  )
                );
              }}
              spellCheck={false}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-orange-600 focus:outline-none"
            />
            {errors.htmlContent && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {errors.htmlContent}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              <Rocket className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Publishing...'
                  : editingAppId
                    ? 'Save & Update Live App'
                    : 'Publish Live on Server'}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
