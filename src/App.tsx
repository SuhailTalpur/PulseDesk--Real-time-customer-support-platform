import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ChevronDown,
  Code2,
  Headphones,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { usePulseStore } from './store/usePulseStore';
import { AuthView } from './components/AuthView';
import { OnboardingChoiceView } from './components/OnboardingChoiceView';
import { AdminDashboardView, AdminTab } from './components/AdminDashboardView';
import { AgentWorkspaceView } from './components/AgentWorkspaceView';
import { NotificationBell } from './components/NotificationBell';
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
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                theme === id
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
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                accountMode === id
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
      enterOrgWorkspace(adminOrgs[0].id, true).catch(() => {});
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

  const adminNavItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'tickets', label: 'All Tickets', icon: Inbox },
    { id: 'agents', label: 'Agents', icon: Users },
    { id: 'team_chat', label: 'Team Chat', icon: MessageSquare },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'activity', label: 'Activity Logs', icon: Activity },
    { id: 'widget', label: 'Live Chat Widget', icon: Code2 },
  ];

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
      {/* Left Sidebar (Admin mode or Agent summary) */}
      {mobileSidebarOpen && (
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/35 md:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col justify-between bg-white shadow-2xs transition-[translate,width] duration-200 md:sticky md:top-0 md:z-30 md:h-screen md:shrink-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          sidebarOpen
            ? 'md:translate-x-0 md:w-64 md:border-r md:border-purple-100'
            : 'md:-translate-x-full md:w-0 md:overflow-hidden md:border-r-0'
        }`}
      >
        <div>
          <div className="px-5 py-4 border-b border-purple-100 bg-gradient-to-r from-purple-50/70 via-white to-white flex items-center gap-2.5">

            <span className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-purple-900 to-purple-700 bg-clip-text text-transparent">
              PulseDesk
            </span>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close navigation"
              className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-purple-50 hover:text-purple-800 md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {user.accountMode === 'admin' && (
            <div className="p-4 space-y-4">
              {adminOrgs.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-900/50">
                      Organization
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreateOrgModal(true)}
                      className="text-[11px] font-semibold text-purple-600 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded-md inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    aria-label="Select organization"
                    value={activeAdminOrg?.id || ''}
                    onChange={(e) => enterOrgWorkspace(e.target.value, true)}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-purple-200 hover:border-purple-400 rounded-xl text-purple-950 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15 transition-all"
                  >
                    {adminOrgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeAdminOrg && (
                <nav className="space-y-1">
                  {adminNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAdminTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-600/20'
                            : 'text-slate-600 hover:bg-purple-50/80 hover:text-purple-900'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-purple-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          )}

          <div className="px-4 pb-4">
            <button
              type="button"
              onClick={openSettings}
              aria-current={adminTab === 'settings' ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                adminTab === 'settings'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-600/20'
                  : 'text-slate-600 hover:bg-purple-50/80 hover:text-purple-900'
              }`}
            >
              <Settings className={`w-4 h-4 shrink-0 ${adminTab === 'settings' ? 'text-white' : 'text-purple-500'}`} />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {/* Account Footer */}
        <div className="relative p-4 border-t border-purple-100 bg-purple-50/30 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 bg-white px-3 py-1.5 rounded-xl border border-purple-100/80">
            <span className="font-medium text-purple-900/70">Socket Stream</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                socketConnected ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {socketConnected ? 'Connected' : 'Reconnecting'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen((open) => !open)}
              aria-expanded={profileOpen}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-white"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-purple-500 to-violet-700 text-xs font-bold text-white ring-2 ring-white">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-900">{user.name}</span>
                <span className="block truncate text-[11px] text-slate-500">{user.email}</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          {profileOpen && (
            <section
              aria-label="Profile"
              className="absolute bottom-full left-3 right-3 z-50 mb-3 overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-xl shadow-purple-950/15"
            >
              <div className="bg-gradient-to-br from-purple-700 via-purple-600 to-violet-700 px-4 pb-5 pt-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/40 bg-white/15 text-base font-bold shadow-sm">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{user.name}</p>
                      <p className="mt-0.5 truncate text-xs text-purple-100">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    aria-label="Close profile"
                    className="rounded-lg p-1 text-purple-100 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-3 px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">Current workspace</span>
                  <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-purple-700">
                    {user.accountMode}
                  </span>
                </div>
                {user.specialty && (
                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Specialty
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-700">{user.specialty}</p>
                  </div>
                )}
                {user.bio && (
                  <div className={user.specialty ? '' : 'border-t border-slate-100 pt-3'}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      About
                    </p>
                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{user.bio}</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/90 backdrop-blur-md border-b border-purple-100 px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="rounded-xl border border-purple-100 bg-white p-2 text-purple-700 shadow-sm transition-colors hover:bg-purple-50"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-base font-extrabold text-purple-950">PulseDesk</span>
            <div className="text-sm font-semibold text-slate-700 truncate flex items-center gap-2">
              {user.accountMode === 'admin' ? (
                activeAdminOrg ? (
                  <>
                    <span className="text-purple-950 font-bold">{activeAdminOrg.name}</span>
                    <span className="text-purple-300">/</span>
                    <span className="text-purple-700 bg-purple-50 border border-purple-100 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                      {adminTab === 'settings' ? 'Settings' : adminNavItems.find((i) => i.id === adminTab)?.label || 'Dashboard'}
                    </span>
                  </>
                ) : (
                  adminTab === 'settings' ? 'Settings' : 'Admin Console'
                )
              ) : (
                adminTab === 'settings' ? (
                  <span className="text-purple-950 font-bold">Settings</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-purple-950 font-bold">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>Individual Agent Portal</span>
                  </span>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
          </div>
        </header>

        {/* Mobile Admin Nav */}
        {user.accountMode === 'admin' && activeAdminOrg && (
          <div className="md:hidden bg-white border-b border-purple-100 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {adminNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAdminTab(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                  adminTab === item.id
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                    : 'bg-purple-50/70 text-purple-900/75 hover:bg-purple-100/70'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={openSettings}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                adminTab === 'settings'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                  : 'bg-purple-50/70 text-purple-900/75 hover:bg-purple-100/70'
              }`}
            >
              Settings
            </button>
          </div>
        )}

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