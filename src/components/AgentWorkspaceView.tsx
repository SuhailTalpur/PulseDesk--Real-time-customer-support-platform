import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  Check,
  Inbox,
  MailCheck,
  MessageSquare,
  Power,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { Attachment, Organization } from '../types';
import { TicketConversationPanel } from './TicketConversationPanel';
import { TeamChatView } from './TeamChatView';

function formatMinutes(mins: number | null): string {
  if (mins === null) return '—';
  if (mins < 1) return `${Math.round(mins * 60)}s`;
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = Math.round(mins % 60);
  return `${hrs}h ${rem}m`;
}

export type AgentHubSection = 'profile' | 'invitations' | 'joined_orgs';
export type AgentOrgTab = 'tickets' | 'agents' | 'team_chat';

export const AgentWorkspaceView: React.FC = () => {
  const {
    user,
    agentStats,
    invitations,
    organizations,
    activeOrgId,
    isOnlineInActiveOrg,
    tickets,
    activeTicketId,
    updateProfile,
    respondInvitation,
    enterOrgWorkspace,
    leaveOrgWorkspace,
    fetchTickets,
    selectTicket,
    fetchAgentStats,
  } = usePulseStore();

  const [hubSection, setHubSection] = useState<AgentHubSection>('joined_orgs');
  const [orgTab, setOrgTab] = useState<AgentOrgTab>('tickets');

  // Profile editor state
  const [name, setName] = useState(user?.name || '');
  const [specialty, setSpecialty] = useState(user?.specialty || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(user?.name || '');
    setSpecialty(user?.specialty || '');
    setBio(user?.bio || '');
    setAvatarUrl(user?.avatarUrl || '');
  }, [user]);

  useEffect(() => {
    fetchAgentStats().catch(() => {});
  }, [fetchAgentStats]);

  const activeOrg: Organization | undefined = organizations.find((o) => o.id === activeOrgId);

  useEffect(() => {
    if (activeOrg && orgTab === 'tickets') {
      fetchTickets(activeOrg.id, { scope: 'agent_assigned', status: 'open' }).catch(() => {});
    }
  }, [activeOrg, orgTab, fetchTickets]);

  const pendingInvites = invitations.filter((i) => i.status === 'pending');

  // Strictly active open tickets assigned to or collaborated on by this agent
  const agentOpenTickets = tickets.filter(
    (t) =>
      t.status === 'open' &&
      (t.assignedAgentId === user?.id || t.collaboratorIds.includes(user?.id || ''))
  );
  const activeTicket = agentOpenTickets.find((t) => t.id === activeTicketId) || null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      await updateProfile({ name, specialty, bio, avatarUrl });
      setProfileSavedMsg('Profile saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post<{ attachment: Attachment }>('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setAvatarUrl(res.data.attachment.url);
    await updateProfile({ avatarUrl: res.data.attachment.url });
  };

  // ---- INSIDE A JOINED ORG WORKSPACE ----
  if (activeOrg) {
    return (
      <div className="space-y-6">
        {/* Org Active Status Header */}
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                leaveOrgWorkspace();
                fetchAgentStats().catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Joined Orgs</span>
            </button>
            <div className="h-4 w-px bg-slate-200" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{activeOrg.name}</h2>
                <span className="text-xs font-medium text-emerald-700">
                  · {isOnlineInActiveOrg ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-slate-500">{activeOrg.supportEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setOrgTab('tickets')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  orgTab === 'tickets' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                My Tickets ({agentOpenTickets.length})
              </button>
              <button
                type="button"
                onClick={() => setOrgTab('agents')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  orgTab === 'agents' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Agents ({activeOrg.members.length})
              </button>
              <button
                type="button"
                onClick={() => setOrgTab('team_chat')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  orgTab === 'team_chat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Team Chat
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                leaveOrgWorkspace();
                fetchAgentStats().catch(() => {});
              }}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Go Offline</span>
            </button>
          </div>
        </div>

        {/* Agent's Assigned Tickets */}
        {orgTab === 'tickets' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-240px)] min-h-[520px]">
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-y-auto divide-y divide-slate-100">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">Active Assigned Tickets</span>
                <span className="text-xs text-slate-500 tabular-nums">{agentOpenTickets.length}</span>
              </div>
              {agentOpenTickets.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Inbox className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-xs font-medium text-slate-700">No open tickets assigned to you</p>
                  <p className="text-xs text-slate-500">
                    When an admin assigns a ticket or a teammate invites you to a chat, it appears here. Resolved
                    tickets are automatically cleared from this queue.
                  </p>
                </div>
              ) : (
                agentOpenTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTicket(t.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      t.id === activeTicketId ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums font-medium text-slate-700">{t.ticketNumber}</span>
                      <span className="capitalize">{t.priority}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 truncate">{t.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">{t.customerName}</p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-8 h-full min-h-0">
              {activeTicket ? (
                <TicketConversationPanel
                  ticket={activeTicket}
                  org={activeOrg}
                  role="agent"
                  onResolvedByAgent={() => {
                    // Remove resolved ticket from Agent's active selection & refresh stats
                    selectTicket(null);
                    fetchTickets(activeOrg.id, { scope: 'agent_assigned', status: 'open' }).catch(() => {});
                    fetchAgentStats().catch(() => {});
                  }}
                />
              ) : (
                <div className="h-full bg-white border border-slate-200 rounded-xl flex items-center justify-center p-8 text-center">
                  <div className="space-y-2">
                    <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-medium text-slate-800">Select an assigned ticket</p>
                    <p className="text-xs text-slate-500">
                      Reply to customers, invite teammates to collaborate, or mark tickets Resolved to end the
                      conversation.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Org Agents Directory */}
        {orgTab === 'agents' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Team Agents in {activeOrg.name}</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {activeOrg.members.map((m) => (
                <div key={m.userId} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {m.name} {m.userId === user?.id ? '(You)' : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.email} · <span className="capitalize">{m.role}</span>
                      {m.specialty ? ` · ${m.specialty}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium ${m.online ? 'text-emerald-700' : 'text-slate-400'}`}
                  >
                    {m.online ? 'Online' : 'Offline'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Team Chat */}
        {orgTab === 'team_chat' && <TeamChatView org={activeOrg} />}
      </div>
    );
  }

  // ---- AGENT HUB (PROFILE, INVITATIONS, JOINED ORGS) ----
  return (
    <div className="space-y-6">
      {/* Navigation Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Agent Interface</h1>
          <p className="text-xs text-slate-500">
            Manage your profile, respond to organization invitations, and go online in joined workspaces.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHubSection('profile')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              hubSection === 'profile'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Profile Details & Metrics
          </button>
          <button
            type="button"
            onClick={() => setHubSection('invitations')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              hubSection === 'invitations'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <MailCheck className="w-3.5 h-3.5" />
            <span>View Org Invitations ({pendingInvites.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setHubSection('joined_orgs')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              hubSection === 'joined_orgs'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Joined Orgs ({organizations.length})</span>
          </button>
        </div>
      </div>

      {/* PROFILE & PERFORMANCE METRICS */}
      {hubSection === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-semibold text-slate-600">
                    {(user?.name || 'A').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{user?.name}</h2>
                <p className="text-xs text-slate-500">{user?.email}</p>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload photo</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Support Specialty</label>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Billing, API Integrations, Technical Escalations"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {profileSavedMsg && <p className="text-xs text-emerald-700">{profileSavedMsg}</p>}
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Personal Details'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Agent Performance Metrics</h2>
              <p className="text-xs text-slate-500">
                Live telemetry aggregated across all organizations you handle tickets in.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Average Response Time</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatMinutes(agentStats?.avgResponseTimeMinutes ?? null)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Resolution Time</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatMinutes(agentStats?.avgResolutionTimeMinutes ?? null)}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Agent Performance</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {agentStats?.resolutionRate !== null && agentStats?.resolutionRate !== undefined
                    ? `${agentStats.resolutionRate}%`
                    : '—'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Resolution rate</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Ticket Volume</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {agentStats?.ticketVolume ?? 0}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  {agentStats?.openTickets ?? 0} open · {agentStats?.resolvedTickets ?? 0} resolved
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 sm:col-span-2">
                <p className="text-xs text-slate-500">Customer Satisfaction (CSAT)</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {agentStats?.satisfactionRate !== null && agentStats?.satisfactionRate !== undefined
                    ? `${agentStats.satisfactionRate}%`
                    : '—'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  Across {agentStats?.ratedCount ?? 0} customer ratings
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ORG INVITATIONS */}
      {hubSection === 'invitations' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Organization Invitations</h2>
            <p className="text-xs text-slate-500">Invitations sent to {user?.email}</p>
          </div>
          {invitations.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No organization invitations yet. Ask an organization admin to invite{' '}
              <span className="font-medium text-slate-800">{user?.email}</span>.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {invitations.map((inv) => (
                <div key={inv.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{inv.orgName}</p>
                    <p className="text-xs text-slate-500">
                      Invited by {inv.invitedByName} · {new Date(inv.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  {inv.status === 'pending' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await respondInvitation(inv.id, 'accept');
                          setHubSection('joined_orgs');
                        }}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept & Join</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => respondInvitation(inv.id, 'decline')}
                        className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`text-xs font-medium capitalize ${
                        inv.status === 'accepted' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {inv.status}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* JOINED ORGS */}
      {hubSection === 'joined_orgs' && (
        <div className="space-y-4">
          {organizations.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <div>
                <p className="text-sm font-semibold text-slate-900">No joined organizations yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Check your invitations to accept a team invite from an organization admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHubSection('invitations')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                View Org Invitations ({pendingInvites.length})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {organizations.map((org) => {
                const onlineCount = org.members.filter((m) => m.online).length;
                return (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => enterOrgWorkspace(org.id, true)}
                    className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-5 transition-colors flex flex-col justify-between gap-5 cursor-pointer group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 truncate">
                          {org.name}
                        </h3>
                        <span className="text-xs text-slate-500 tabular-nums shrink-0">
                          {onlineCount} online
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{org.supportEmail}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <Users className="w-3.5 h-3.5" />
                        <span>{org.members.length} members</span>
                      </span>
                      <span className="font-medium text-blue-600">Click to Go Online →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
