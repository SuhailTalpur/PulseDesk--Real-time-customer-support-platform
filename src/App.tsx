import React, { useEffect, useState } from 'react';
import logo from './assets/images/logo.png';
import {
  Building2,
  Headphones,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { usePulseStore } from './store/usePulseStore';
import { AuthView } from './components/AuthView';
import { OnboardingChoiceView } from './components/OnboardingChoiceView';
import { AdminDashboardView } from './components/AdminDashboardView';
import type { AdminTab } from './components/AdminDashboardView';
import { AgentWorkspaceView } from './components/AgentWorkspaceView';
import { NotificationBell } from './components/NotificationBell';
import { Sidebar } from './components/Sidebar';
import { WidgetEmbedView } from './components/WidgetEmbedView';

function SettingsView({
  theme,
  accountMode,
  onThemeChange,
  onSwitchMode,
}: {
  theme: 'light' | 'dark';
  accountMode: 'admin' | 'agent';
  onThemeChange: (theme: 'light' | 'dark') => void;
  onSwitchMode: (mode: 'admin' | 'agent') => void;
}) {
  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Customize your PulseDesk experience.</p>
      </div>

      <div className="rounded-2xl border border-purple-100 bg-white p-6 shadow-sm shadow-purple-950/[0.03]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Appearance</h2>
            <p className="mt-1 text-xs text-slate-500">Choose a light or dark theme for the dashboard.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {([
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onThemeChange(id)}
              aria-pressed={theme === id}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${theme === id
                  ? 'border-purple-500 bg-purple-50 text-purple-800 ring-2 ring-purple-500/15'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-purple-200 hover:bg-purple-50/50'
                }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-purple-100 bg-white p-6 shadow-sm shadow-purple-950/[0.03]">
        <h2 className="text-sm font-bold text-slate-900">Workspace</h2>
        <p className="mt-1 text-xs text-slate-500">Switch between your admin and agent workspaces.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {([
            { id: 'agent', label: 'Agent', icon: Headphones },
            { id: 'admin', label: 'Admin', icon: Building2 },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onSwitchMode(id)}
              aria-pressed={accountMode === id}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${accountMode === id
                  ? 'border-purple-500 bg-purple-50 text-purple-800 ring-2 ring-purple-500/15'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-purple-200 hover:bg-purple-50/50'
                }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function App() {
  // Dedicated iframe embed route: /widget-embed?org=<ORG_ID>
  if (typeof window !== 'undefined' && window.location.pathname === '/widget-embed') {
    const params = new URLSearchParams(window.location.search);
    const orgId = params.get('org') || '';
    return (
      <div className="h-screen w-screen overflow-hidden">
        <WidgetEmbedView orgId={orgId} />
      </div>
    );
  }

  const {
    initialized,
    user,
    socketConnected,
    organizations,
    activeOrgId,
    bootstrap,
    logout,
    updateProfile,
    createOrg,
    enterOrgWorkspace,
    leaveOrgWorkspace,
    selectTicket,
  } = usePulseStore();

  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [showCreateOrgModal, setShowCreateOrgModal] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgEmail, setNewOrgEmail] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [widgetTestOrgId, setWidgetTestOrgId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    window.localStorage.getItem('pulsedesk-theme') === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('pulsedesk-theme', theme);
  }, [theme]);

  // Automatically enter first owned admin org if user is in admin mode and none selected
  useEffect(() => {
    if (!user || user.accountMode !== 'admin') return;
    const adminOrgs = organizations.filter((o) => o.adminId === user.id);
    if (adminOrgs.length > 0 && !activeOrgId) {
      enterOrgWorkspace(adminOrgs[0].id, true).catch(() => { });
    }
  }, [user, organizations, activeOrgId, enterOrgWorkspace]);

  if (!initialized) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50/60 via-white to-violet-50/50 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-purple-900/70">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-600 animate-ping" />
          <span>Loading PulseDesk...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  if (user.accountMode === 'unset') {
    return (
      <OnboardingChoiceView
        onCompleted={async (mode, createdOrgId) => {
          if (mode === 'admin' && createdOrgId) {
            await enterOrgWorkspace(createdOrgId, true);
            setAdminTab('overview');
          }
        }}
      />
    );
  }

  const adminOrgs = organizations.filter((o) => o.adminId === user.id);
  const activeAdminOrg = adminOrgs.find((o) => o.id === activeOrgId) || adminOrgs[0] || null;

  const handleSwitchMode = async (nextMode: 'agent' | 'admin') => {
    setMobileSidebarOpen(false);
    setAdminTab('overview');
    leaveOrgWorkspace();
    await updateProfile({ accountMode: nextMode });
    if (nextMode === 'admin' && adminOrgs.length > 0) {
      await enterOrgWorkspace(adminOrgs[0].id, true);
      setAdminTab('overview');
    }
  };

  const handleCreateAnotherOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingOrg(true);
    try {
      const org = await createOrg({
        name: newOrgName,
        supportEmail: newOrgEmail || user.email,
      });
      setShowCreateOrgModal(false);
      setNewOrgName('');
      setNewOrgEmail('');
      await enterOrgWorkspace(org.id, true);
      setAdminTab('overview');
    } finally {
      setCreatingOrg(false);
    }
  };

  const openSettings = () => {
    setAdminTab('settings');
    setMobileSidebarOpen(false);
  };

  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 768px)').matches) {
      setSidebarOpen((open) => !open);
    } else {
      setMobileSidebarOpen((open) => !open);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/40 via-white to-violet-50/40 flex">
      <Sidebar
        user={user}
        organizations={adminOrgs}
        activeAdminOrg={activeAdminOrg}
        adminTab={adminTab}
        socketConnected={socketConnected}
        sidebarOpen={sidebarOpen}
        mobileSidebarOpen={mobileSidebarOpen}
        profileOpen={profileOpen}
        onAdminTabChange={setAdminTab}
        onEnterOrgWorkspace={enterOrgWorkspace}
        onCreateOrganization={() => setShowCreateOrgModal(true)}
        onOpenSettings={openSettings}
        onProfileToggle={() => setProfileOpen((open) => !open)}
        onProfileClose={() => setProfileOpen(false)}
        onLogout={logout}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-purple-100 bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="rounded-xl border border-purple-100 bg-white p-2 text-purple-700 shadow-sm transition-colors hover:bg-purple-50"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex shrink-0 items-center gap-2">
              <img src={logo} alt="" className="h-10 w-10 object-contain" />
              <span className="text-2xl font-extrabold bg-gradient-to-r from-purple-900 to-purple-700 bg-clip-text text-transparent">PulseDesk</span>
            </div>
          </div>

          <NotificationBell
            onSelectNotification={async (linkId, type, orgId) => {
              if (type === 'invitation') {
                await handleSwitchMode('agent');
              } else if (orgId && linkId) {
                await enterOrgWorkspace(orgId, true);
                if (user.accountMode === 'admin') setAdminTab('tickets');
                await selectTicket(linkId);
              }
            }}
          />
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {adminTab === 'settings' ? (
            <SettingsView
              theme={theme}
              accountMode={user.accountMode}
              onThemeChange={setTheme}
              onSwitchMode={handleSwitchMode}
            />
          ) : user.accountMode === 'agent' ? (
            <AgentWorkspaceView />
          ) : activeAdminOrg ? (
            <AdminDashboardView
              org={activeAdminOrg}
              activeTab={adminTab}
              onTabChange={setAdminTab}
              onOpenWidgetTest={(id) => setWidgetTestOrgId(id)}
            />
          ) : (
            <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] p-10 text-center max-w-lg mx-auto mt-10 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center mx-auto text-purple-600">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Create your first Organization</h2>
                <p className="text-xs text-slate-500">
                  Set up an organization to manage tickets, invite agents, and deploy your live chat widget.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateOrgModal(true)}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-xs font-semibold rounded-xl shadow-sm shadow-purple-600/20 cursor-pointer"
              >
                Create Organization
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Create Organization Modal */}
      {showCreateOrgModal && (
        <div className="fixed inset-0 z-50 bg-purple-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-purple-100 rounded-2xl shadow-2xl shadow-purple-950/20 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-purple-600 to-violet-600 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Create Organization</h3>
              <button
                type="button"
                onClick={() => setShowCreateOrgModal(false)}
                className="text-purple-100 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAnotherOrg} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
                <input
                  type="text"
                  required
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Acme Support"
                  className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Support Email</label>
                <input
                  type="email"
                  required
                  value={newOrgEmail || user.email}
                  onChange={(e) => setNewOrgEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateOrgModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-purple-50 hover:text-purple-700 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrg}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-xs font-semibold rounded-xl shadow-sm shadow-purple-600/20 cursor-pointer"
                >
                  {creatingOrg ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Live Widget Test Drawer (so Admins can test the real customer widget in real time) */}
      {widgetTestOrgId && (
        <div className="fixed bottom-5 right-5 z-50 w-[380px] max-w-[calc(100vw-32px)] h-[560px] max-h-[calc(100vh-40px)] rounded-2xl overflow-hidden shadow-2xl shadow-purple-950/20 border border-purple-200 bg-white">
          <WidgetEmbedView orgId={widgetTestOrgId} onClose={() => setWidgetTestOrgId(null)} />
        </div>
      )}
    </div>
  );
}