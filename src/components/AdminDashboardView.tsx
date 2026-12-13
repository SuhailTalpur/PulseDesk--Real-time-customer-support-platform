import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Inbox,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { AgentPerformanceStats, Invitation, Organization, TicketPriority } from '../types';
import { TicketConversationPanel } from './TicketConversationPanel';
import { TeamChatView } from './TeamChatView';

export type AdminTab = 'overview' | 'tickets' | 'agents' | 'team_chat' | 'analytics' | 'activity' | 'widget';

interface AdminDashboardViewProps {
  org: Organization;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onOpenWidgetTest: (orgId: string) => void;
}

function formatMinutes(mins: number | null): string {
  if (mins === null) return '—';
  if (mins < 1) return `${Math.round(mins * 60)}s`;
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = Math.round(mins % 60);
  return `${hrs}h ${rem}m`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  org,
  activeTab,
  onTabChange,
  onOpenWidgetTest,
}) => {
  const {
    tickets,
    activeTicketId,
    analytics,
    activityLogs,
    fetchTickets,
    selectTicket,
    createTicket,
    updateTicket,
    sendInvitation,
    removeMember,
    updateOrg,
    fetchAnalytics,
  } = usePulseStore();

  // Ticket filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TicketPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Modals / Drawers
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [newTicketSubject, setNewTicketSubject] = useState('');
  const [newTicketCustName, setNewTicketCustName] = useState('');
  const [newTicketCustEmail, setNewTicketCustEmail] = useState('');
  const [newTicketPriority, setNewTicketPriority] = useState<TicketPriority>('medium');
  const [newTicketAgentId, setNewTicketAgentId] = useState('');
  const [newTicketMessage, setNewTicketMessage] = useState('');
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Agents & Invitations
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [orgInvitations, setOrgInvitations] = useState<Invitation[]>([]);
  const [inspectedAgent, setInspectedAgent] = useState<AgentPerformanceStats | null>(null);

  // Widget customization
  const [welcomeMsg, setWelcomeMsg] = useState(org.welcomeMessage);
  const [accentColor, setAccentColor] = useState(org.accentColor);
  const [savingWidget, setSavingWidget] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  useEffect(() => {
    setWelcomeMsg(org.welcomeMessage);
    setAccentColor(org.accentColor);
  }, [org.id, org.welcomeMessage, org.accentColor]);

  useEffect(() => {
    if (activeTab === 'tickets') {
      fetchTickets(org.id, {
        status: statusFilter,
        priority: priorityFilter,
        search: searchQuery,
        fromDate,
        toDate,
      }).catch(() => {});
    }
  }, [org.id, activeTab, statusFilter, priorityFilter, searchQuery, fromDate, toDate, fetchTickets]);

  useEffect(() => {
    if (activeTab === 'agents') {
      api
        .get<{ invitations: Invitation[] }>(`/orgs/${org.id}/invitations`)
        .then((res) => setOrgInvitations(res.data.invitations))
        .catch(() => {});
      fetchAnalytics(org.id).catch(() => {});
    }
  }, [org.id, activeTab, fetchAnalytics]);

  const activeTicket = tickets.find((t) => t.id === activeTicketId) || null;
  const openTicketsList = tickets.filter((t) => t.status === 'open');

  const embedSnippet = `<script src="${window.location.origin}/widget.js" data-org="${org.id}" data-accent="${accentColor}" async></script>`;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingTicket(true);
    try {
      const created = await createTicket(org.id, {
        subject: newTicketSubject,
        customerName: newTicketCustName,
        customerEmail: newTicketCustEmail,
        priority: newTicketPriority,
        assignedAgentId: newTicketAgentId || null,
        message: newTicketMessage,
      });
      setShowNewTicket(false);
      setNewTicketSubject('');
      setNewTicketCustName('');
      setNewTicketCustEmail('');
      setNewTicketMessage('');
      setNewTicketAgentId('');
      onTabChange('tickets');
      await selectTicket(created.id);
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleInviteAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteStatus(null);
    try {
      const inv = await sendInvitation(org.id, inviteEmail);
      setOrgInvitations((prev) => [inv, ...prev]);
      setInviteEmail('');
      setInviteStatus({ type: 'ok', text: `Invitation sent to ${inv.invitedEmail}.` });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not send invitation.';
      setInviteStatus({ type: 'err', text: msg });
    }
  };

  const handleSaveWidget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWidget(true);
    try {
      await updateOrg(org.id, { welcomeMessage: welcomeMsg, accentColor });
    } finally {
      setSavingWidget(false);
    }
  };

  const handleCopyEmbed = () => {
    navigator.clipboard.writeText(embedSnippet);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  // ---- OVERVIEW TAB ----
  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Open Tickets</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {analytics?.openTickets ?? openTicketsList.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Active customer conversations</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Resolved Tickets</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {analytics?.resolvedTickets ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Completed across workspace</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Average Response Time</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {formatMinutes(analytics?.avgResponseTimeMinutes ?? null)}
            </p>
            <p className="mt-1 text-xs text-slate-500">First agent reply latency</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Satisfaction Rate</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {analytics?.satisfactionRate !== null && analytics?.satisfactionRate !== undefined
                ? `${analytics.satisfactionRate}%`
                : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Based on {analytics?.ratedTicketsCount ?? 0} customer ratings
            </p>
          </div>
        </div>

        {/* Open Tickets Queue + Quick Assignment */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Opened Tickets Queue</h2>
              <p className="text-xs text-slate-500">
                Assign incoming tickets to agents or jump straight into live conversations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenWidgetTest(org.id)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Test Live Widget</span>
              </button>
              <button
                type="button"
                onClick={() => onTabChange('tickets')}
                className="px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
              >
                Manage All Tickets
              </button>
            </div>
          </div>

          {openTicketsList.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
              <div>
                <p className="text-sm font-medium text-slate-900">No open tickets right now</p>
                <p className="text-xs text-slate-500 mt-1">
                  Embed your live chat widget or test the customer widget to create a real support ticket.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenWidgetTest(org.id)}
                className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
              >
                Open Customer Widget
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-4">Ticket</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Assigned Agent</th>
                    <th className="py-2.5 px-4 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {openTicketsList.slice(0, 10).map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            onTabChange('tickets');
                            selectTicket(t.id);
                          }}
                          className="text-left group cursor-pointer"
                        >
                          <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                            {t.ticketNumber}
                          </span>
                          <span className="font-medium text-slate-900 group-hover:text-blue-600">
                            {t.subject}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {t.customerName} · {t.customerEmail}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">
                        <span
                          className={
                            t.priority === 'urgent'
                              ? 'text-red-700 font-semibold'
                              : t.priority === 'high'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                          }
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Assign ${t.ticketNumber}`}
                          value={t.assignedAgentId || ''}
                          onChange={(e) => updateTicket(t.id, { assignedAgentId: e.target.value || null })}
                          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                        >
                          <option value="">Unassigned</option>
                          {org.members.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.name} {m.online ? '(Online)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {new Date(t.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---- TICKETS TAB ----
  if (activeTab === 'tickets') {
    return (
      <div className="space-y-4">
        {/* Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, subject, customer..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {(['all', 'open', 'resolved'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    statusFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TicketPriority)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="all">All Priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-300 rounded-lg text-slate-700"
              />
              <span>to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-300 rounded-lg text-slate-700"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowNewTicket(true)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Ticket</span>
          </button>
        </div>

        {/* Split List + Conversation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-240px)] min-h-[520px]">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-y-auto divide-y divide-slate-100">
            {tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No tickets match your current filters.</div>
            ) : (
              tickets.map((t) => {
                const selected = t.id === activeTicketId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTicket(t.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      selected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums font-medium text-slate-700">{t.ticketNumber}</span>
                      <span className={t.status === 'open' ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {t.status === 'open' ? 'Open' : 'Resolved'} · <span className="capitalize">{t.priority}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 truncate">{t.subject}</p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      {t.customerName} · {t.assignedAgentName || 'Unassigned'}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 h-full">
            {activeTicket ? (
              <TicketConversationPanel ticket={activeTicket} org={org} role="admin" />
            ) : (
              <div className="h-full bg-white border border-slate-200 rounded-xl flex items-center justify-center p-8 text-center">
                <div className="space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-800">Select a ticket to open the conversation</p>
                  <p className="text-xs text-slate-500">
                    Assign agents, prioritize, attach screenshots or documents, and resolve in real time.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Create Ticket Modal */}
        {showNewTicket && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">Create Support Ticket</h3>
                <button
                  type="button"
                  onClick={() => setShowNewTicket(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateTicket} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={newTicketSubject}
                    onChange={(e) => setNewTicketSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Customer Name</label>
                    <input
                      type="text"
                      required
                      value={newTicketCustName}
                      onChange={(e) => setNewTicketCustName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Customer Email</label>
                    <input
                      type="email"
                      required
                      value={newTicketCustEmail}
                      onChange={(e) => setNewTicketCustEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                    <select
                      value={newTicketPriority}
                      onChange={(e) => setNewTicketPriority(e.target.value as TicketPriority)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Assign Agent</label>
                    <select
                      value={newTicketAgentId}
                      onChange={(e) => setNewTicketAgentId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    >
                      <option value="">Unassigned</option>
                      {org.members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Initial Note</label>
                  <textarea
                    rows={3}
                    required
                    value={newTicketMessage}
                    onChange={(e) => setNewTicketMessage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTicket(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingTicket}
                    className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
                  >
                    {creatingTicket ? 'Creating...' : 'Create Ticket'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---- AGENTS TAB ----
  if (activeTab === 'agents') {
    const perfMap = new Map((analytics?.agentPerformance || []).map((a) => [a.userId, a]));

    return (
      <div className="space-y-6">
        {/* Invite Agent Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Invite Support Agents</h2>
              <p className="text-xs text-slate-500">
                Agents receive the invitation under their Individual Agent portal when they sign in with this email.
              </p>
            </div>
            <form onSubmit={handleInviteAgent} className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="agent@company.com"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 min-w-[240px] flex-1"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Send Invite</span>
              </button>
            </form>
          </div>

          {inviteStatus && (
            <p className={`text-xs ${inviteStatus.type === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
              {inviteStatus.text}
            </p>
          )}
        </div>

        {/* All Agents Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Organization Agents ({org.members.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4">Agent</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Presence</th>
                  <th className="py-2.5 px-4 text-right">Active / Resolved</th>
                  <th className="py-2.5 px-4 text-right">Avg Response</th>
                  <th className="py-2.5 px-4 text-right">CSAT</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {org.members.map((m) => {
                  const stats = perfMap.get(m.userId);
                  return (
                    <tr key={m.userId} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => stats && setInspectedAgent(stats)}
                          className="text-left cursor-pointer group"
                        >
                          <p className="font-medium text-slate-900 group-hover:text-blue-600">{m.name}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-slate-700">{m.role}</td>
                      <td className="py-3 px-4 text-xs">
                        <span className={m.online ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {m.online ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums text-slate-700">
                        {stats ? `${stats.assignedCount} / ${stats.resolvedCount}` : '0 / 0'}
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums text-slate-700">
                        {formatMinutes(stats?.avgResponseTimeMinutes ?? null)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums text-slate-700">
                        {stats?.satisfactionRate !== null && stats?.satisfactionRate !== undefined
                          ? `${stats.satisfactionRate}%`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedAgent(
                                stats || {
                                  userId: m.userId,
                                  name: m.name,
                                  email: m.email,
                                  role: m.role,
                                  online: Boolean(m.online),
                                  assignedCount: 0,
                                  resolvedCount: 0,
                                  ticketVolume: 0,
                                  avgResponseTimeMinutes: null,
                                  avgResolutionTimeMinutes: null,
                                  satisfactionRate: null,
                                  ratedCount: 0,
                                }
                              )
                            }
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                          >
                            View Profile
                          </button>
                          {m.userId !== org.adminId && (
                            <button
                              type="button"
                              onClick={() => removeMember(org.id, m.userId)}
                              title="Remove agent"
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Invitations Log */}
        {orgInvitations.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Sent Invitations</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {orgInvitations.map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-slate-900">{inv.invitedEmail}</span>
                    <span className="text-slate-400 ml-2">
                      Invited {new Date(inv.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <span
                    className={`capitalize font-medium ${
                      inv.status === 'accepted'
                        ? 'text-emerald-700'
                        : inv.status === 'declined'
                          ? 'text-red-600'
                          : 'text-amber-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Agent Profile Modal */}
        {inspectedAgent && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{inspectedAgent.name}</h3>
                  <p className="text-xs text-slate-500">
                    {inspectedAgent.email} · <span className="capitalize">{inspectedAgent.role}</span> ·{' '}
                    {inspectedAgent.online ? 'Online' : 'Offline'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedAgent(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Ticket Volume</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {inspectedAgent.ticketVolume}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Resolved Tickets</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {inspectedAgent.resolvedCount}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Avg Response Time</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatMinutes(inspectedAgent.avgResponseTimeMinutes)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Avg Resolution Time</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatMinutes(inspectedAgent.avgResolutionTimeMinutes)}
                  </p>
                </div>
                <div className="col-span-2 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-slate-500">Customer Satisfaction</p>
                    <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                      {inspectedAgent.satisfactionRate !== null ? `${inspectedAgent.satisfactionRate}%` : '—'}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {inspectedAgent.ratedCount} ratings
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---- TEAM CHAT TAB ----
  if (activeTab === 'team_chat') {
    return <TeamChatView org={org} />;
  }

  // ---- ANALYTICS TAB ----
  if (activeTab === 'analytics') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Ticket Volume</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {analytics?.totalTickets ?? 0}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Avg Response Time</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {formatMinutes(analytics?.avgResponseTimeMinutes ?? null)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Avg Resolution Time</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {formatMinutes(analytics?.avgResolutionTimeMinutes ?? null)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Customer Satisfaction</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {analytics?.satisfactionRate !== null && analytics?.satisfactionRate !== undefined
                ? `${analytics.satisfactionRate}%`
                : '—'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Ticket Volume (Opened vs Resolved)</h3>
            {!analytics || analytics.volumeByDate.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                Volume trends will appear here once tickets are created.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.volumeByDate}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="opened" stroke="#2563EB" fill="#DBEAFE" name="Opened" />
                    <Area type="monotone" dataKey="resolved" stroke="#16A34A" fill="#DCFCE7" name="Resolved" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Tickets by Priority</h3>
            {!analytics || analytics.totalTickets === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                No ticket priority data yet.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.priorityBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="priority" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} name="Tickets" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Agent Performance Breakdown</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4">Agent</th>
                  <th className="py-2.5 px-4 text-right">Volume</th>
                  <th className="py-2.5 px-4 text-right">Resolved</th>
                  <th className="py-2.5 px-4 text-right">Avg Response</th>
                  <th className="py-2.5 px-4 text-right">Avg Resolution</th>
                  <th className="py-2.5 px-4 text-right">CSAT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {(analytics?.agentPerformance || []).map((a) => (
                  <tr key={a.userId}>
                    <td className="py-3 px-4 font-medium text-slate-900">{a.name}</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums">{a.ticketVolume}</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums">{a.resolvedCount}</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums">
                      {formatMinutes(a.avgResponseTimeMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums">
                      {formatMinutes(a.avgResolutionTimeMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums">
                      {a.satisfactionRate !== null ? `${a.satisfactionRate}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ---- ACTIVITY LOGS TAB ----
  if (activeTab === 'activity') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Audit & Activity Logs</h2>
            <p className="text-xs text-slate-500">Chronological record of who changed what and when.</p>
          </div>
          <Activity className="w-4 h-4 text-slate-400" />
        </div>
        {activityLogs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No activity recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activityLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className="text-slate-900">
                    <span className="font-semibold">{log.actorName}</span>{' '}
                    <span className="text-slate-500 capitalize">({log.actorRole})</span> · {log.details}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---- EMBEDDABLE WIDGET TAB ----
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Embeddable Live Chat Widget</h2>
          <p className="text-xs text-slate-500">
            Add this JavaScript snippet before the closing &lt;/body&gt; tag on any external website to connect
            visitors directly to {org.name}&apos;s support queue.
          </p>
        </div>

        <div className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs overflow-x-auto relative">
          <pre className="whitespace-pre-wrap break-all">{embedSnippet}</pre>
          <button
            type="button"
            onClick={handleCopyEmbed}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs cursor-pointer"
          >
            {copiedEmbed ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedEmbed ? 'Copied Snippet' : 'Copy Embed Script'}</span>
          </button>
        </div>

        <form onSubmit={handleSaveWidget} className="space-y-4 pt-2 border-t border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Widget Appearance</h3>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Welcome Message</label>
            <textarea
              rows={2}
              value={welcomeMsg}
              onChange={(e) => setWelcomeMsg(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Brand Accent Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
              />
              <span className="font-mono text-xs text-slate-600">{accentColor}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingWidget}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              {savingWidget ? 'Saving...' : 'Save Widget Settings'}
            </button>
            <button
              type="button"
              onClick={() => onOpenWidgetTest(org.id)}
              className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Live Support Seeker Widget</span>
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Code2 className="w-4 h-4 text-blue-600" />
            <span>How Customer Messaging Works</span>
          </div>
          <ol className="list-decimal list-inside space-y-2 text-xs text-slate-600 leading-relaxed">
            <li>A visitor opens the widget on your website and submits their question with optional screenshots.</li>
            <li>PulseDesk creates a real-time ticket in {org.name} and alerts all online admins and agents.</li>
            <li>Assign an agent or reply directly in live Socket.IO chat.</li>
            <li>Marking the ticket Resolved ends the customer chat and prompts them for a CSAT rating.</li>
          </ol>
        </div>
        <button
          type="button"
          onClick={() => onOpenWidgetTest(org.id)}
          className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg cursor-pointer"
        >
          Launch Interactive Customer Widget
        </button>
      </div>
    </div>
  );
};
