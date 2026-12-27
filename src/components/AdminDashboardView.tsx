import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Inbox,
  MessageSquare,
  Plus,
  Search,
  Smile,
  Sparkles,
  Ticket as TicketIcon,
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
import { api, BACKEND_URL } from '../lib/api';
import { usePulseStore } from '../store/usePulseStore';
import { AgentPerformanceStats, Invitation, Organization, TicketPriority } from '../types';
import { TicketConversationPanel } from './TicketConversationPanel';
import { TeamChatView } from './TeamChatView';

export type AdminTab = 'overview' | 'tickets' | 'agents' | 'team_chat' | 'analytics' | 'activity' | 'widget' | 'settings';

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

function getPriorityBadgeStyles(priority: TicketPriority): string {
  switch (priority) {
    case 'urgent':
      return 'bg-rose-50 text-rose-700 border-rose-200/80 ring-1 ring-rose-500/10';
    case 'high':
      return 'bg-amber-50 text-amber-700 border-amber-200/80 ring-1 ring-amber-500/10';
    case 'medium':
      return 'bg-purple-50 text-purple-700 border-purple-200/80 ring-1 ring-purple-500/10';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200/80';
  }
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

  const embedSnippet = `<script src="${BACKEND_URL}/widget.js" data-org="${org.id}" data-accent="${accentColor}" async></script>`;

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
          <div className="group relative overflow-hidden bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03] hover:border-purple-300 hover:shadow-md hover:shadow-purple-900/[0.06] transition-all">
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br from-purple-100/70 to-fuchsia-100/40 blur-xl group-hover:scale-125 transition-transform" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-black">
                  Open Tickets
                </p>
                <p className="mt-2.5 text-4xl font-extrabold text-slate-900 tabular-nums">
                  {analytics?.openTickets ?? openTicketsList.length}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <TicketIcon className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="group relative overflow-hidden bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03] hover:border-purple-300 hover:shadow-md hover:shadow-purple-900/[0.06] transition-all">
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br from-violet-100/70 to-indigo-100/40 blur-xl group-hover:scale-125 transition-transform" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-black">
                  Resolved Tickets
                </p>
                <p className="mt-2.5 text-4xl font-extrabold text-slate-900 tabular-nums">
                  {analytics?.resolvedTickets ?? 0}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-600 group-hover:bg-violet-600 group-hover:text-white transition-colors">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="group relative overflow-hidden bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03] hover:border-purple-300 hover:shadow-md hover:shadow-purple-900/[0.06] transition-all">
            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br from-fuchsia-100/70 to-purple-100/40 blur-xl group-hover:scale-125 transition-transform" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-black">
                  Avg Response Time
                </p>
                <p className="mt-2.5 text-4xl font-extrabold text-slate-900 tabular-nums">
                  {formatMinutes(analytics?.avgResponseTimeMinutes ?? null)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-fuchsia-50 border border-fuchsia-100 flex items-center justify-center text-fuchsia-600 group-hover:bg-fuchsia-600 group-hover:text-white transition-colors">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="group relative overflow-hidden bg-gradient-to-br from-purple-600 via-purple-700 to-violet-800 border border-purple-500 rounded-2xl p-5 shadow-md shadow-purple-900/15 text-white transition-all hover:shadow-lg hover:shadow-purple-900/25">
            <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 blur-xl" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white">
                  Satisfaction Rate
                </p>
                <p className="mt-2.5 text-4xl font-extrabold text-white tabular-nums">
                  {analytics?.satisfactionRate !== null && analytics?.satisfactionRate !== undefined
                    ? `${analytics.satisfactionRate}%`
                    : '—'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white">
                <Smile className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Open Tickets Queue + Quick Assignment */}
        <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-purple-50/70 via-white to-violet-50/40 border-b border-purple-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-2 h-8 rounded-full bg-gradient-to-b from-purple-600 to-violet-500" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">Opened Tickets Queue</h2>
                <p className="text-xs text-slate-500">
                  Assign incoming tickets to agents or jump straight into live conversations.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenWidgetTest(org.id)}
                className="px-3.5 py-2 text-xs font-semibold bg-white border border-purple-200 hover:border-purple-300 hover:bg-purple-50/60 text-purple-700 rounded-xl inline-flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Test Live Widget</span>
              </button>
              <button
                type="button"
                onClick={() => onTabChange('tickets')}
                className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white rounded-xl shadow-sm shadow-purple-600/20 transition-all cursor-pointer"
              >
                Manage All Tickets
              </button>
            </div>
          </div>

          {openTicketsList.length === 0 ? (
            <div className="p-12 text-center space-y-3 bg-gradient-to-b from-white to-purple-50/30">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center mx-auto text-purple-500">
                <Inbox className="w-6 h-6" />
              </div>
              <div>
                <p className="text-md font-semibold text-slate-900">No open tickets right now</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenWidgetTest(org.id)}
                className="px-4 py-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-sm shadow-purple-600/20 transition-colors cursor-pointer"
              >
                Open Customer Widget
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-purple-100 text-[11px] font-semibold uppercase tracking-wider text-purple-900/50 bg-purple-50/40">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Assigned Agent</th>
                    <th className="py-3 px-5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50 text-sm">
                  {openTicketsList.slice(0, 10).map((t) => (
                    <tr key={t.id} className="hover:bg-purple-50/40 transition-colors">
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => {
                            onTabChange('tickets');
                            selectTicket(t.id);
                          }}
                          className="text-left group cursor-pointer inline-flex items-center gap-2"
                        >
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 tabular-nums">
                            {t.ticketNumber}
                          </span>
                          <span className="font-semibold text-slate-900 group-hover:text-purple-700 transition-colors">
                            {t.subject}
                          </span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <span className="font-medium text-slate-800">{t.customerName}</span> · {t.customerEmail}
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getPriorityBadgeStyles(
                            t.priority
                          )}`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Assign ${t.ticketNumber}`}
                          value={t.assignedAgentId || ''}
                          onChange={(e) => updateTicket(t.id, { assignedAgentId: e.target.value || null })}
                          className="px-2.5 py-1.5 text-xs bg-white border border-purple-200 hover:border-purple-400 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500/15 rounded-lg text-slate-800 transition-all"
                        >
                          <option value="">Unassigned</option>
                          {org.members.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.name} {m.online ? '(Online)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-slate-500 tabular-nums">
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
        <div className="bg-white border border-purple-100 rounded-2xl p-4 shadow-sm shadow-purple-950/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, subject, customer..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-purple-50/30 border border-purple-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15 transition-all"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-purple-50/80 border border-purple-100 rounded-xl">
              {(['all', 'open', 'resolved'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer ${
                    statusFilter === s
                      ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/20'
                      : 'text-purple-900/60 hover:text-purple-900'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TicketPriority)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-purple-200/80 rounded-xl text-slate-800 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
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
                className="px-2.5 py-1 text-xs bg-white border border-purple-200/80 rounded-xl text-slate-700 focus:outline-none focus:border-purple-600"
              />
              <span className="text-purple-400 font-medium">to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-white border border-purple-200/80 rounded-xl text-slate-700 focus:outline-none focus:border-purple-600"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowNewTicket(true)}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-xs font-semibold rounded-xl shadow-sm shadow-purple-600/20 inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Ticket</span>
          </button>
        </div>

        {/* Split List + Conversation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-240px)] min-h-[520px]">
          <div className="lg:col-span-4 bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-y-auto divide-y divide-purple-50">
            {tickets.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No tickets match your current filters.
              </div>
            ) : (
              tickets.map((t) => {
                const selected = t.id === activeTicketId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTicket(t.id)}
                    className={`w-full text-left p-4 transition-all cursor-pointer relative ${
                      selected
                        ? 'bg-gradient-to-r from-purple-100 to-violet-50/50 border-l-4 border-l-purple-600'
                        : 'hover:bg-purple-50/30 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono tabular-nums font-semibold text-purple-700 bg-purple-100/70 px-1.5 py-0.5 rounded">
                        {t.ticketNumber}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            t.status === 'open' ? 'text-emerald-600' : 'text-slate-400'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              t.status === 'open' ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {t.status === 'open' ? 'Open' : 'Resolved'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="capitalize font-medium text-slate-600">{t.priority}</span>
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-sm font-semibold truncate ${
                        selected ? 'text-purple-950' : 'text-slate-900'
                      }`}
                    >
                      {t.subject}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      {t.customerName} ·{' '}
                      <span className="text-purple-700/80 font-medium">
                        {t.assignedAgentName || 'Unassigned'}
                      </span>
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 h-full min-h-0">
            {activeTicket ? (
              <TicketConversationPanel ticket={activeTicket} org={org} role="admin" />
            ) : (
              <div className="h-full bg-gradient-to-br from-white via-white to-purple-50/40 border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] flex items-center justify-center p-8 text-center">
                <div className="space-y-3 max-w-sm">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center mx-auto text-purple-600">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <p className="text-lg font-bold text-slate-900">Select a ticket to open the conversation</p>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    Assign agents, prioritize, attach screenshots or documents, and resolve in real time.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Create Ticket Modal */}
        {showNewTicket && (
          <div className="fixed inset-0 z-50 bg-purple-950/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-purple-100 rounded-2xl shadow-2xl shadow-purple-950/20 max-w-md w-full overflow-hidden">
              <div className="px-6 py-4 bg-gradient-to-r from-purple-600 to-violet-600 text-white flex items-center justify-between">
                <h3 className="text-base font-bold">Create Support Ticket</h3>
                <button
                  type="button"
                  onClick={() => setShowNewTicket(false)}
                  className="text-purple-100 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateTicket} className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={newTicketSubject}
                    onChange={(e) => setNewTicketSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name</label>
                    <input
                      type="text"
                      required
                      value={newTicketCustName}
                      onChange={(e) => setNewTicketCustName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Email</label>
                    <input
                      type="email"
                      required
                      value={newTicketCustEmail}
                      onChange={(e) => setNewTicketCustEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                    <select
                      value={newTicketPriority}
                      onChange={(e) => setNewTicketPriority(e.target.value as TicketPriority)}
                      className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Agent</label>
                    <select
                      value={newTicketAgentId}
                      onChange={(e) => setNewTicketAgentId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Note</label>
                  <textarea
                    rows={3}
                    required
                    value={newTicketMessage}
                    onChange={(e) => setNewTicketMessage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTicket(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-purple-50 hover:text-purple-700 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingTicket}
                    className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white rounded-xl shadow-sm shadow-purple-600/20 cursor-pointer"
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
        <div className="bg-gradient-to-r from-white via-white to-purple-50/60 border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100/80 text-purple-700 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Invite Support Agents</h2>
                <p className="text-xs text-slate-500">
                  Agents receive the invitation under their Individual Agent portal when they sign in with this email.
                </p>
              </div>
            </div>
            <form onSubmit={handleInviteAgent} className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="agent@company.com"
                className="px-3.5 py-2 text-sm bg-white border border-purple-200 rounded-xl text-slate-900 min-w-[240px] flex-1 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-xs font-semibold rounded-xl shadow-sm shadow-purple-600/20 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Send Invite</span>
              </button>
            </form>
          </div>

          {inviteStatus && (
            <p
              className={`text-xs font-medium px-3 py-1.5 rounded-lg inline-block ${
                inviteStatus.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-600 border border-rose-200'
              }`}
            >
              {inviteStatus.text}
            </p>
          )}
        </div>

        {/* All Agents Table */}
        <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
          <div className="px-6 py-4 border-b border-purple-100 bg-purple-50/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-bold text-slate-900">
                Organization Agents ({org.members.length})
              </h3>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-purple-300 text-[11px] font-semibold uppercase tracking-wider text-slate-800 bg-purple-50/40">
                  <th className="py-3 px-5">Agent</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Presence</th>
                  <th className="py-3 px-4 text-right">Active / Resolved</th>
                  <th className="py-3 px-4 text-right">Avg Response</th>
                  <th className="py-3 px-4 text-right">CSAT</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50 text-sm">
                {org.members.map((m) => {
                  const stats = perfMap.get(m.userId);
                  return (
                    <tr key={m.userId} className="hover:bg-purple-50/40 transition-colors">
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => stats && setInspectedAgent(stats)}
                          className="text-left cursor-pointer group flex items-center gap-3"
                        >
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-violet-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className=" font-semibold text-slate-900 group-hover:text-purple-700 transition-colors">
                              {m.name}
                            </p>
                            <p className="text-xs text-slate-500">{m.email}</p>
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize">
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100 font-semibold">
                          {m.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold ${
                            m.online
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              m.online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                            }`}
                          />
                          {m.online ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-medium tabular-nums text-slate-700">
                        {stats ? `${stats.assignedCount} / ${stats.resolvedCount}` : '0 / 0'}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-medium tabular-nums text-slate-700">
                        {formatMinutes(stats?.avgResponseTimeMinutes ?? null)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-semibold tabular-nums text-purple-700">
                        {stats?.satisfactionRate !== null && stats?.satisfactionRate !== undefined
                          ? `${stats.satisfactionRate}%`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right">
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
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer"
                          >
                            View Profile
                          </button>
                          {m.userId !== org.adminId && (
                            <button
                              type="button"
                              onClick={() => removeMember(org.id, m.userId)}
                              title="Remove agent"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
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
          <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
            <div className="px-6 py-3.5 border-b border-purple-100 bg-purple-50/30">
              <h3 className="text-sm font-bold text-slate-900">Sent Invitations</h3>
            </div>
            <div className="divide-y divide-purple-50">
              {orgInvitations.map((inv) => (
                <div key={inv.id} className="px-6 py-3.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{inv.invitedEmail}</span>
                    <span className="text-slate-400 ml-2">
                      Invited {new Date(inv.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <span
                    className={`capitalize font-semibold px-2.5 py-0.5 rounded-full ${
                      inv.status === 'accepted'
                        ? 'bg-emerald-50 text-emerald-700'
                        : inv.status === 'declined'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-purple-50 text-purple-700'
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
          <div className="fixed inset-0 z-50 bg-purple-100/45 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="relative bg-slate-900 border border-purple-100/90 rounded-3xl shadow-2xl shadow-purple-950/25 max-w-md w-full overflow-hidden">
              {/* Decorative Gradient Cover Banner */}
              <div className="relative h-28 bg-gradient-to-br from-purple-600 via-violet-600 to-fuchsia-600 overflow-hidden">
                {/* Soft ambient light blobs */}
                <div className="absolute -top-8 -right-8 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
                <div className="absolute -bottom-10 -left-6 w-32 h-32 rounded-full bg-purple-300/25 blur-2xl" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_60%)]" />

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setInspectedAgent(null)}
                  className="absolute top-3.5 right-3.5 text-white/85 hover:text-white p-1.5 rounded-full bg-black/15 hover:bg-white/20 backdrop-blur-md transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Profile Header (Avatar + Identity) */}
              <div className="px-6 pb-5">
                <div className="flex items-end justify-between -mt-12 mb-3.5">
                  {/* Overlapping Avatar */}
                  <div className="relative">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-600 to-violet-700 text-white ring-4 ring-white/50 shadow-lg shadow-purple-900/20 flex items-center justify-center text-2xl font-extrabold tracking-tight select-none">
                      {inspectedAgent.name
                        .split(' ')
                        .map((n: string) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    {/* Live Presence Dot */}
                    <span
                      className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ring-4 ring-white ${
                        inspectedAgent.online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>

                  {/* Role & Status Pills */}
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-purple-950 text-purple-50 border border-purple-200/30 capitalize">
                      {inspectedAgent.role}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                        inspectedAgent.online
                          ? 'bg-emerald-950 text-emerald-50 border-emerald-200/30'
                          : 'bg-slate-950 text-slate-50 border-slate-200/30'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          inspectedAgent.online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                        }`}
                      />
                      {inspectedAgent.online ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                {/* Name & Email */}
                <div>
                  <h3 className="text-xl font-extrabold text-white tracking-tight leading-snug">
                    {inspectedAgent.name}
                  </h3>
                  <p className="text-sm text-slate-100 mt-0.5 truncate">
                    {inspectedAgent.email}
                  </p>
                </div>
              </div>

              {/* Subtle Divider */}
              <div className="mx-6 h-px bg-gradient-to-r from-transparent via-purple-200/80 to-transparent" />

              {/* Metrics Section */}
              <div className="p-6 pt-5 grid grid-cols-2 gap-3">
                <div className="group py-4 px-3 rounded-2xl  transition-all text-center flex flex-col items-center justify-center">
                  <p className="text-3xl font-extrabold text-white tabular-nums leading-tight">
                    {inspectedAgent.ticketVolume}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white mt-1">
                    Ticket Volume
                  </p>
                </div>

                <div className="group py-4 px-3 rounded-2xl text-center flex flex-col items-center justify-center">
                  <p className="text-3xl font-extrabold text-white tabular-nums leading-tight">
                    {inspectedAgent.resolvedCount}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white mt-1">
                    Resolved Tickets
                  </p>
                </div>

                <div className="group py-4 px-3 rounded-2xl-all text-center flex flex-col items-center justify-center">
                  <p className="text-3xl font-extrabold text-white tabular-nums leading-snug">
                    {formatMinutes(inspectedAgent.avgResponseTimeMinutes)}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white mt-1">
                    Avg Response Time
                  </p>
                </div>

                <div className="group py-4 px-3 rounded-2xl  text-center flex flex-col items-center justify-center">
                  <p className="text-3xl font-extrabold tabular-nums text-white leading-snug">
                    {formatMinutes(inspectedAgent.avgResolutionTimeMinutes)}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white mt-1">
                    Avg Resolution Time
                  </p>
                </div>

                {/* Featured Satisfaction Banner */}
                <div className="relative col-span-2 p-4 rounded-2xl bg-gradient-to-r from-purple-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-purple-700/20 overflow-hidden flex items-center justify-between">
                  <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10 blur-xl pointer-events-none" />
                  <div className="relative">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-100">
                      Customer Satisfaction
                    </p>
                    <p className="text-3xl font-extrabold tabular-nums mt-0.5 tracking-tight">
                      {inspectedAgent.satisfactionRate !== null ? `${inspectedAgent.satisfactionRate}%` : '—'}
                    </p>
                  </div>
                  <span className="relative text-xs font-semibold bg-white/15 border border-white/20 backdrop-blur-sm px-3.5 py-1.5 rounded-full tabular-nums">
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
          <div className="bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03]">
            <p className="text-sm font-semibold uppercase tracking-wider text-black">
              Total Ticket Volume
            </p>
            <p className="mt-2 text-4xl font-extrabold text-slate-900 tabular-nums">
              {analytics?.totalTickets ?? 0}
            </p>
          </div>
          <div className="bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03]">
            <p className="text-sm font-semibold uppercase tracking-wider text-black">
              Avg Response Time
            </p>
            <p className="mt-2 text-4xl font-extrabold text-slate-900 tabular-nums">
              {formatMinutes(analytics?.avgResponseTimeMinutes ?? null)}
            </p>
          </div>
          <div className="bg-white border border-purple-100 rounded-2xl p-5 shadow-sm shadow-purple-950/[0.03]">
            <p className="text-sm font-semibold uppercase tracking-wider text-black">
              Avg Resolution Time
            </p>
            <p className="mt-2 text-4xl font-extrabold text-slate-900 tabular-nums">
              {formatMinutes(analytics?.avgResolutionTimeMinutes ?? null)}
            </p>
          </div>
          <div className="bg-gradient-to-br from-purple-600 to-violet-700 border border-purple-500 rounded-2xl p-5 shadow-md shadow-purple-900/15 text-white">
            <p className="text-sm font-semibold uppercase tracking-wider text-white">
              Customer Satisfaction
            </p>
            <p className="mt-2 text-4xl font-extrabold text-white tabular-nums">
              {analytics?.satisfactionRate !== null && analytics?.satisfactionRate !== undefined
                ? `${analytics.satisfactionRate}%`
                : '—'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-purple-100 rounded-2xl p-6 shadow-sm shadow-purple-950/[0.03]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Ticket Volume (Opened vs Resolved)</h3>
              <BarChart3 className="w-4 h-4 text-purple-500" />
            </div>
            {!analytics || analytics.volumeByDate.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                Volume trends will appear here once tickets are created.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.volumeByDate}>
                    <defs>
                      <linearGradient id="purpleOpenedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#9333EA" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#9333EA" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="violetResolvedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E8FF" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E9D5FF',
                        boxShadow: '0 10px 15px -3px rgba(88, 28, 135, 0.08)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="opened"
                      stroke="#9333EA"
                      strokeWidth={2}
                      fill="url(#purpleOpenedGrad)"
                      name="Opened"
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#violetResolvedGrad)"
                      name="Resolved"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border border-purple-100 rounded-2xl p-6 shadow-sm shadow-purple-950/[0.03]">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Tickets by Priority</h3>
            {!analytics || analytics.totalTickets === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                No ticket priority data yet.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.priorityBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E8FF" />
                    <XAxis dataKey="priority" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E9D5FF',
                        boxShadow: '0 10px 15px -3px rgba(88, 28, 135, 0.08)',
                      }}
                    />
                    <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} name="Tickets" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
          <div className="px-6 py-4 border-b border-purple-100 bg-purple-50/30">
            <h3 className="text-sm font-bold text-slate-900">Agent Performance Breakdown</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-purple-100 text-[11px] font-semibold uppercase tracking-wider text-purple-900/50 bg-purple-50/40">
                  <th className="py-3 px-5">Agent</th>
                  <th className="py-3 px-4 text-right">Volume</th>
                  <th className="py-3 px-4 text-right">Resolved</th>
                  <th className="py-3 px-4 text-right">Avg Response</th>
                  <th className="py-3 px-4 text-right">Avg Resolution</th>
                  <th className="py-3 px-5 text-right">CSAT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50 text-sm">
                {(analytics?.agentPerformance || []).map((a) => (
                  <tr key={a.userId} className="hover:bg-purple-50/40 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{a.name}</td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums text-slate-700">
                      {a.ticketVolume}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums text-slate-700">
                      {a.resolvedCount}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums text-slate-700">
                      {formatMinutes(a.avgResponseTimeMinutes)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums text-slate-700">
                      {formatMinutes(a.avgResolutionTimeMinutes)}
                    </td>
                    <td className="py-3.5 px-5 text-right text-xs font-semibold tabular-nums text-purple-700">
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
      <div className="bg-white border border-purple-100 rounded-2xl shadow-sm shadow-purple-950/[0.03] overflow-hidden">
        <div className="px-6 py-4 border-b border-purple-100 bg-gradient-to-r from-purple-50/60 via-white to-white flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Audit & Activity Logs</h2>
            <p className="text-xs text-slate-500">Chronological record of who changed what and when.</p>
          </div>
          <div className="w-8 h-8 rounded-xl bg-purple-100/70 text-purple-600 flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
        </div>
        {activityLogs.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No activity recorded yet.</div>
        ) : (
          <div className="divide-y divide-purple-50">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-purple-50/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
                  <p className="text-slate-900">
                    <span className="font-bold text-purple-950">{log.actorName}</span>{' '}
                    <span className="text-purple-600/80 font-medium capitalize">({log.actorRole})</span> ·{' '}
                    <span className="text-slate-700">{log.details}</span>
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md tabular-nums">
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
      <div className="lg:col-span-7 bg-white border border-purple-100 rounded-2xl p-6 shadow-sm shadow-purple-950/[0.03] space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <Sparkles className="w-3 h-3" />
            <span>Live Chat Installation</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Embeddable Live Chat Widget</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Add this JavaScript snippet before the closing &lt;/body&gt; tag on any external website to connect
            visitors directly to {org.name}&apos;s support queue.
          </p>
        </div>

        <div className="bg-[#160e26] text-purple-100 border border-purple-900/50 rounded-2xl p-4 font-mono text-xs overflow-x-auto relative shadow-inner">
          <pre className="whitespace-pre-wrap break-all text-purple-200">{embedSnippet}</pre>
          <button
            type="button"
            onClick={handleCopyEmbed}
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-sans font-semibold rounded-xl text-sm transition-colors cursor-pointer"
          >
            {copiedEmbed ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            <span>{copiedEmbed ? 'Copied Snippet' : 'Copy Embed Script'}</span>
          </button>
        </div>

        <form onSubmit={handleSaveWidget} className="space-y-4 pt-4 border-t border-purple-100">
          <h3 className="text-xl font-bold text-slate-900">Widget Appearance</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Welcome Message</label>
            <textarea
              rows={2}
              value={welcomeMsg}
              onChange={(e) => setWelcomeMsg(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-purple-200 rounded-xl focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Brand Accent Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-10 h-9 rounded-lg border border-purple-200 cursor-pointer"
              />
              <span className="font-mono text-xs font-medium text-purple-900 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-100">
                {accentColor}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={savingWidget}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-semibold rounded-xl shadow-sm shadow-purple-600/20 cursor-pointer"
            >
              {savingWidget ? 'Saving...' : 'Save Widget Settings'}
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 bg-gradient-to-br from-white via-purple-50/40 to-violet-100/50 border border-purple-100 rounded-2xl p-6 shadow-sm shadow-purple-950/[0.03] flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <span>How Customer Messaging Works</span>
          </div>
          <ol className="space-y-3 text-xs text-slate-600 leading-relaxed">
            {[
              'A visitor opens the widget on your website and submits their question with optional screenshots.',
              `PulseDesk creates a real-time ticket in ${org.name} and alerts all online admins and agents.`,
              'Assign an agent or reply directly in live Socket.IO chat.',
              'Marking the ticket Resolved ends the customer chat and prompts them for a CSAT rating.',
            ].map((step, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
        <button
          type="button"
          onClick={() => onOpenWidgetTest(org.id)}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-purple-700 to-violet-800 hover:from-purple-800 hover:to-violet-900 text-white text-xs font-semibold rounded-xl shadow-md shadow-purple-900/15 transition-all cursor-pointer"
        >
          Launch Interactive Customer Widget
        </button>
      </div>
    </div>
  );
};