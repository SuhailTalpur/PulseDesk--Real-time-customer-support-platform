import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Code2,
  Headphones,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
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

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading PulseDesk...</p>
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

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left Sidebar (Admin mode or Agent summary) */}
      <aside className="w-64 shrink-0 bg-white border-r border-slate-200 hidden md:flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">PulseDesk</span>
          </div>

          {/* Mode Switcher */}
          <div className="p-4 border-b border-slate-200 space-y-2">
            <p className="text-[11px] font-medium text-slate-500">Workspace View</p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchMode('agent')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1 cursor-pointer ${
                  user.accountMode === 'agent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>Agent</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('admin')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1 cursor-pointer ${
                  user.accountMode === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {user.accountMode === 'admin' && (
            <div className="p-4 space-y-4">
              {adminOrgs.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-medium text-slate-500">Organization</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateOrgModal(true)}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    aria-label="Select organization"
                    value={activeAdminOrg?.id || ''}
                    onChange={(e) => enterOrgWorkspace(e.target.value, true)}
                    className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900"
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
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Socket Stream</span>
            <span className={socketConnected ? 'text-emerald-700 font-medium' : 'text-amber-600'}>
              {socketConnected ? 'Connected' : 'Reconnecting'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden text-base font-bold text-slate-900">PulseDesk</span>
            <div className="text-sm font-medium text-slate-700 truncate">
              {user.accountMode === 'admin'
                ? activeAdminOrg
                  ? `${activeAdminOrg.name} / ${adminNavItems.find((i) => i.id === adminTab)?.label || 'Dashboard'}`
                  : 'Admin Console'
                : 'Individual Agent Portal'}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Mobile mode switch */}
            <div className="flex md:hidden items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchMode('agent')}
                className={`px-2 py-1 text-xs rounded ${
                  user.accountMode === 'agent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Agent
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('admin')}
                className={`px-2 py-1 text-xs rounded ${
                  user.accountMode === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Admin
              </button>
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
          </div>
        </header>

        {/* Mobile Admin Nav */}
        {user.accountMode === 'admin' && activeAdminOrg && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {adminNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAdminTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                  adminTab === item.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {user.accountMode === 'agent' ? (
            <AgentWorkspaceView />
          ) : activeAdminOrg ? (
            <AdminDashboardView
              org={activeAdminOrg}
              activeTab={adminTab}
              onTabChange={setAdminTab}
              onOpenWidgetTest={(id) => setWidgetTestOrgId(id)}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-lg mx-auto mt-10 space-y-4">
              <Building2 className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-slate-900">Create your first Organization</h2>
                <p className="text-xs text-slate-500">
                  Set up an organization to manage tickets, invite agents, and deploy your live chat widget.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateOrgModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                Create Organization
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Create Organization Modal */}
      {showCreateOrgModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Create Organization</h3>
              <button
                type="button"
                onClick={() => setShowCreateOrgModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAnotherOrg} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Organization Name</label>
                <input
                  type="text"
                  required
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Acme Support"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Support Email</label>
                <input
                  type="email"
                  required
                  value={newOrgEmail || user.email}
                  onChange={(e) => setNewOrgEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateOrgModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrg}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg cursor-pointer"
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
        <div className="fixed bottom-5 right-5 z-50 w-[380px] max-w-[calc(100vw-32px)] h-[560px] max-h-[calc(100vh-40px)] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 bg-white">
          <WidgetEmbedView orgId={widgetTestOrgId} onClose={() => setWidgetTestOrgId(null)} />
        </div>
      )}
    </div>
  );
}
