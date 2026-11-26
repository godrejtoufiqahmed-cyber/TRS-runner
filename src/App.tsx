import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppModal } from './components/AppModal';
import { FreeGuideView } from './components/FreeGuideView';
import { LauncherView } from './components/LauncherView';
import { PortalHeader, type PortalTab } from './components/PortalHeader';
import { PreviewModal } from './components/PreviewModal';
import { StaticStudioView } from './components/StaticStudioView';
import { UnlockModal } from './components/UnlockModal';
import type { CompanyApp, HubFilter } from './utils/hub';

interface AuthState {
  protected: boolean;
  source: 'env' | 'claimed' | 'none';
  authenticated: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<PortalTab>('launcher');
  const [apps, setApps] = useState<CompanyApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<HubFilter>('All');

  // Session token held strictly in memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthState>({
    protected: false,
    source: 'none',
    authenticated: true,
  });

  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<CompanyApp | null>(null);
  const [previewApp, setPreviewApp] = useState<CompanyApp | null>(null);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);

  const authHeaders = useMemo((): Record<string, string> => {
    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
  }, [token]);

  const canMutate = !authState.protected || authState.authenticated;

  const fetchAll = useCallback(async () => {
    try {
      const [appsRes, authRes] = await Promise.all([
        fetch('/api/apps'),
        fetch('/api/auth/status', { headers: authHeaders }),
      ]);

      if (!appsRes.ok) {
        throw new Error('Failed to load apps.');
      }

      const appsData = (await appsRes.json()) as { apps: CompanyApp[] };
      setApps(appsData.apps ?? []);

      if (authRes.ok) {
        const authData = (await authRes.json()) as AuthState;
        setAuthState(authData);
      }
      setError(null);
    } catch {
      setError('Unable to reach server API. Ensure the Express server is running.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleCheckStatus = async (id: string) => {
    if (!canMutate) {
      setIsUnlockModalOpen(true);
      return;
    }
    setCheckingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(id)}/check`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = (await res.json()) as { app?: CompanyApp; error?: string };
      if (!res.ok || !data.app) {
        setError(data.error ?? 'Reachability check failed.');
        return;
      }
      setApps((prev) => prev.map((a) => (a.id === id ? data.app! : a)));
    } catch {
      setError('Network error while checking app status.');
    } finally {
      setCheckingId(null);
    }
  };

  const handleDeleteApp = async (id: string) => {
    if (!canMutate) {
      setIsUnlockModalOpen(true);
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/apps/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? 'Failed to remove app.');
        return;
      }
      setApps((prev) => prev.filter((a) => a.id !== id));
    } catch {
      setError('Network error while deleting app.');
    }
  };

  const handleAppSaved = (saved: CompanyApp, isNew: boolean) => {
    setApps((prev) => (isNew ? [saved, ...prev] : prev.map((a) => (a.id === saved.id ? saved : a))));
    setActiveTab('launcher');
  };

  const handleExportRegistry = () => {
    const blob = new Blob([JSON.stringify(apps, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trscyberworld-apps.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClaimPasscode = async (passcode: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as {
        token?: string;
        protected?: boolean;
        source?: 'claimed';
        error?: string;
      };
      if (!res.ok || !data.token) {
        return data.error ?? 'Unable to set passcode.';
      }
      setToken(data.token);
      setAuthState({ protected: true, source: 'claimed', authenticated: true });
      return null;
    } catch {
      return 'Network error while configuring passcode.';
    }
  };

  const handleUnlock = async (passcode: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        return data.error ?? 'Invalid passcode.';
      }
      setToken(data.token);
      setAuthState((prev) => ({ ...prev, authenticated: true }));
      return null;
    } catch {
      return 'Network error while unlocking.';
    }
  };

  const hostedApps = useMemo(() => apps.filter((a) => a.kind === 'hosted'), [apps]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PortalHeader
        activeTab={activeTab}
        isProtected={authState.protected}
        isAuthenticated={authState.authenticated}
        onSelectTab={setActiveTab}
        onOpenRegisterModal={() => {
          setEditingApp(null);
          setIsAppModalOpen(true);
        }}
        onOpenUnlockModal={() => setIsUnlockModalOpen(true)}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'launcher' && (
          <LauncherView
            apps={apps}
            loading={loading}
            error={error}
            checkingId={checkingId}
            searchQuery={searchQuery}
            selectedFilter={selectedFilter}
            canMutate={canMutate}
            onChangeSearch={setSearchQuery}
            onChangeFilter={setSelectedFilter}
            onCheckStatus={(id) => void handleCheckStatus(id)}
            onPreviewApp={setPreviewApp}
            onEditApp={(app) => {
              setEditingApp(app);
              setIsAppModalOpen(true);
            }}
            onDeleteApp={(id) => void handleDeleteApp(id)}
            onOpenRegisterExternal={() => {
              setEditingApp(null);
              setIsAppModalOpen(true);
            }}
            onGoToStudio={() => setActiveTab('studio')}
            onExportRegistry={handleExportRegistry}
          />
        )}

        {activeTab === 'studio' && (
          <StaticStudioView
            hostedApps={hostedApps}
            canMutate={canMutate}
            authHeaders={authHeaders}
            onPublished={handleAppSaved}
            onRequestUnlock={() => setIsUnlockModalOpen(true)}
          />
        )}

        {activeTab === 'guide' && (
          <FreeGuideView
            authProtected={authState.protected}
            authSource={authState.source}
            isAuthenticated={authState.authenticated}
            onClaimPasscode={handleClaimPasscode}
            onOpenUnlockModal={() => setIsUnlockModalOpen(true)}
          />
        )}
      </main>

      <AppModal
        isOpen={isAppModalOpen}
        editingApp={editingApp}
        authHeaders={authHeaders}
        onClose={() => setIsAppModalOpen(false)}
        onSaved={handleAppSaved}
      />

      <PreviewModal app={previewApp} onClose={() => setPreviewApp(null)} />

      <UnlockModal
        isOpen={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        onUnlock={handleUnlock}
      />
    </div>
  );
}
