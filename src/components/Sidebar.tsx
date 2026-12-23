import React from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  Code2,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { AdminTab } from './AdminDashboardView';
import type { Organization, User } from '../types';
import logo from '../assets/images/logo.png';

interface SidebarProps {
  user: User;
  organizations: Organization[];
  activeAdminOrg: Organization | null;
  adminTab: AdminTab;
  socketConnected: boolean;
  sidebarOpen: boolean;
  mobileSidebarOpen: boolean;
  profileOpen: boolean;
  onAdminTabChange: (tab: AdminTab) => void;
  onEnterOrgWorkspace: (orgId: string, goOnline?: boolean) => Promise<void>;
  onCreateOrganization: () => void;
  onOpenSettings: () => void;
  onProfileToggle: () => void;
  onProfileClose: () => void;
  onLogout: () => void;
  onCloseMobile: () => void;
}

const adminNavItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tickets', label: 'All Tickets', icon: Inbox },
  { id: 'agents', label: 'Agents', icon: Users },
  { id: 'team_chat', label: 'Team Chat', icon: MessageSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'activity', label: 'Activity Logs', icon: Activity },
  { id: 'widget', label: 'Live Chat Widget', icon: Code2 },
];

export function Sidebar({
  user,
  organizations,
  activeAdminOrg,
  adminTab,
  socketConnected,
  sidebarOpen,
  mobileSidebarOpen,
  profileOpen,
  onAdminTabChange,
  onEnterOrgWorkspace,
  onCreateOrganization,
  onOpenSettings,
  onProfileToggle,
  onProfileClose,
  onLogout,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileSidebarOpen && (
        <button
          type="button"
          onClick={onCloseMobile}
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


          {user.accountMode === 'admin' && (
            <div className="space-y-4 p-4">
              {organizations.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-900">
                      Organization
                    </span>
                    <button
                      type="button"
                      onClick={onCreateOrganization}
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-600 transition-colors hover:bg-purple-100 hover:text-purple-800"
                    >
                      <Plus className="h-3 w-3" />
                      <span>New</span>
                    </button>
                  </div>
                  <select
                    aria-label="Select organization"
                    value={activeAdminOrg?.id || ''}
                    onChange={(event) => onEnterOrgWorkspace(event.target.value, true)}
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-950 transition-all hover:border-purple-400 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/15"
                  >
                    {organizations.map((organization) => (
                      <option key={organization.id} value={organization.id}>
                        {organization.name}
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
                        onClick={() => onAdminTabChange(item.id)}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-3 text-md font-semibold transition-all ${
                          active
                            ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-600/20'
                            : 'text-slate-600 hover:bg-purple-50/80 hover:text-purple-900'
                        }`}
                      >
                        <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-white' : 'text-purple-500'}`} />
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
              onClick={onOpenSettings}
              aria-current={adminTab === 'settings' ? 'page' : undefined}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-3 text-md font-semibold transition-all ${
                adminTab === 'settings'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-600/20'
                  : 'text-slate-600 hover:bg-purple-50/80 hover:text-purple-900'
              }`}
            >
              <Settings className={`h-5 w-5 shrink-0 ${adminTab === 'settings' ? 'text-white' : 'text-purple-500'}`} />
              <span>Settings</span>
            </button>
          </div>
        </div>

        <div className="relative space-y-3 border-t border-purple-100 bg-purple-50/30 p-4">
          <div className="flex items-center justify-between rounded-xl border border-purple-100/80 bg-white px-3 py-1.5 text-xs text-slate-500">
            <span className="font-medium text-purple-900/70">Socket Stream</span>
            <span className={`inline-flex items-center gap-1.5 font-semibold ${socketConnected ? 'text-emerald-600' : 'text-amber-600'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${socketConnected ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'}`} />
              {socketConnected ? 'Connected' : 'Reconnecting'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onProfileToggle}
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
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="shrink-0 cursor-pointer rounded-xl p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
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
                    onClick={onProfileClose}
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
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Specialty</p>
                    <p className="mt-1 text-xs font-medium text-slate-700">{user.specialty}</p>
                  </div>
                )}
                {user.bio && (
                  <div className={user.specialty ? '' : 'border-t border-slate-100 pt-3'}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">About</p>
                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{user.bio}</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </aside>
    </>
  );
}
