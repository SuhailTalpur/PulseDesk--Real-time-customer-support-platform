import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { api, BACKEND_URL, setApiToken } from '../lib/api';
import {
  ActivityLog,
  AppNotification,
  Invitation,
  OrgAnalytics,
  Organization,
  TeamMessage,
  Ticket,
  TicketMessage,
  User,
} from '../types';

export interface AuthConfig {
  googleOAuthEnabled: boolean;
  googleClientId: string | null;
  clerkEnabled: boolean;
  clerkPublishableKey: string | null;
}

export interface AgentPersonalStats {
  joinedOrgsCount: number;
  ticketVolume: number;
  openTickets: number;
  resolvedTickets: number;
  resolutionRate: number | null;
  avgResponseTimeMinutes: number | null;
  avgResolutionTimeMinutes: number | null;
  satisfactionRate: number | null;
  ratedCount: number;
}

interface PulseState {
  initialized: boolean;
  authConfig: AuthConfig;
  user: User | null;
  token: string | null;
  socket: Socket | null;
  socketConnected: boolean;

  organizations: Organization[];
  activeOrgId: string | null;
  onlineUserIdsByOrg: Record<string, string[]>;
  isOnlineInActiveOrg: boolean;

  invitations: Invitation[];
  agentStats: AgentPersonalStats | null;

  tickets: Ticket[];
  activeTicketId: string | null;
  activeTicketMessages: TicketMessage[];
  typingUsersByTicket: Record<string, string[]>;

  teamMessages: TeamMessage[];
  analytics: OrgAnalytics | null;
  activityLogs: ActivityLog[];
  notifications: AppNotification[];

  // Actions
  bootstrap: () => Promise<void>;
  setSession: (user: User, token: string) => void;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'bio' | 'specialty' | 'avatarUrl' | 'accountMode'>>) => Promise<User>;

  fetchOrgs: () => Promise<Organization[]>;
  createOrg: (payload: {
    name: string;
    supportEmail: string;
    websiteUrl?: string;
    welcomeMessage?: string;
    accentColor?: string;
  }) => Promise<Organization>;
  updateOrg: (
    orgId: string,
    patch: Partial<Pick<Organization, 'name' | 'supportEmail' | 'websiteUrl' | 'welcomeMessage' | 'accentColor'>>
  ) => Promise<Organization>;
  removeMember: (orgId: string, memberId: string) => Promise<void>;

  enterOrgWorkspace: (orgId: string, goOnline?: boolean) => Promise<void>;
  leaveOrgWorkspace: () => void;

  fetchInvitations: () => Promise<void>;
  sendInvitation: (orgId: string, email: string) => Promise<Invitation>;
  respondInvitation: (invId: string, action: 'accept' | 'decline') => Promise<void>;

  fetchAgentStats: () => Promise<void>;

  fetchTickets: (
    orgId: string,
    filters?: {
      status?: string;
      priority?: string;
      search?: string;
      fromDate?: string;
      toDate?: string;
      scope?: 'all' | 'agent_assigned';
    }
  ) => Promise<void>;
  selectTicket: (ticketId: string | null) => Promise<void>;
  createTicket: (
    orgId: string,
    payload: {
      subject: string;
      customerName: string;
      customerEmail: string;
      priority: string;
      message: string;
      assignedAgentId?: string | null;
    }
  ) => Promise<Ticket>;
  updateTicket: (
    ticketId: string,
    patch: { assignedAgentId?: string | null; priority?: string; status?: 'open' | 'resolved' }
  ) => Promise<Ticket>;
  inviteAgentToTicket: (ticketId: string, agentId: string) => Promise<Ticket>;
  sendTicketMessage: (
    ticketId: string,
    payload: { body: string; attachments?: TicketMessage['attachments']; isInternal?: boolean }
  ) => Promise<void>;
  emitTyping: (ticketId: string, isTyping: boolean) => void;

  fetchTeamMessages: (orgId: string) => Promise<void>;
  sendTeamMessage: (
    orgId: string,
    payload: { body: string; attachments?: TeamMessage['attachments'] }
  ) => Promise<void>;

  fetchAnalytics: (orgId: string) => Promise<void>;
  fetchActivityLogs: (orgId: string) => Promise<void>;
  fetchNotifications: () => Promise<void>;
  markNotificationsRead: (id?: string) => Promise<void>;
}

export const usePulseStore = create<PulseState>((set, get) => {
  function connectSocket(token: string) {
    const existing = get().socket;
    if (existing) {
      existing.disconnect();
    }

    const socket = io(BACKEND_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      set({ socketConnected: true });
      const { activeOrgId, isOnlineInActiveOrg, activeTicketId } = get();
      if (activeOrgId) {
        socket.emit('org:join', { orgId: activeOrgId, goOnline: isOnlineInActiveOrg });
      }
      if (activeTicketId) {
        socket.emit('ticket:join', { ticketId: activeTicketId });
      }
    });

    socket.on('disconnect', () => {
      set({ socketConnected: false });
    });

    socket.on('org:presence', ({ orgId, onlineUserIds }: { orgId: string; onlineUserIds: string[] }) => {
      set((state) => ({
        onlineUserIdsByOrg: {
          ...state.onlineUserIdsByOrg,
          [orgId]: onlineUserIds,
        },
        organizations: state.organizations.map((org) =>
          org.id === orgId
            ? {
                ...org,
                members: org.members.map((m) => ({
                  ...m,
                  online: onlineUserIds.includes(m.userId),
                })),
              }
            : org
        ),
      }));
    });

    socket.on('org:updated', (updatedOrg: Organization) => {
      set((state) => ({
        organizations: state.organizations.map((o) => (o.id === updatedOrg.id ? updatedOrg : o)),
      }));
    });

    socket.on('ticket:created', (ticket: Ticket) => {
      set((state) => {
        if (state.activeOrgId !== ticket.orgId) return state;
        if (state.tickets.some((t) => t.id === ticket.id)) return state;
        return { tickets: [ticket, ...state.tickets] };
      });
      if (get().activeOrgId === ticket.orgId) {
        get().fetchAnalytics(ticket.orgId).catch(() => {});
      }
    });

    socket.on('ticket:updated', (ticket: Ticket) => {
      set((state) => {
        const exists = state.tickets.some((t) => t.id === ticket.id);
        return {
          tickets: exists
            ? state.tickets.map((t) => (t.id === ticket.id ? ticket : t))
            : state.activeOrgId === ticket.orgId
              ? [ticket, ...state.tickets]
              : state.tickets,
        };
      });
      if (get().activeOrgId === ticket.orgId) {
        get().fetchAnalytics(ticket.orgId).catch(() => {});
      }
    });

    socket.on('ticket:resolved', (ticket: Ticket) => {
      set((state) => ({
        tickets: state.tickets.map((t) => (t.id === ticket.id ? ticket : t)),
      }));
      if (get().activeOrgId === ticket.orgId) {
        get().fetchAnalytics(ticket.orgId).catch(() => {});
      }
    });

    const handleIncomingTicketMessage = (msg: TicketMessage) => {
      set((state) => {
        if (state.activeTicketId !== msg.ticketId) return state;
        if (state.activeTicketMessages.some((m) => m.id === msg.id)) return state;
        return { activeTicketMessages: [...state.activeTicketMessages, msg] };
      });
    };

    socket.on('ticket:message', handleIncomingTicketMessage);
    socket.on('ticket:internal_message', handleIncomingTicketMessage);

    socket.on(
      'ticket:typing',
      ({ ticketId, senderName, isTyping }: { ticketId: string; senderName: string; isTyping: boolean }) => {
        set((state) => {
          const current = state.typingUsersByTicket[ticketId] || [];
          const next = isTyping
            ? Array.from(new Set([...current, senderName]))
            : current.filter((n) => n !== senderName);
          return {
            typingUsersByTicket: { ...state.typingUsersByTicket, [ticketId]: next },
          };
        });
      }
    );

    socket.on('team:message', (msg: TeamMessage) => {
      set((state) => {
        if (state.activeOrgId !== msg.orgId) return state;
        if (state.teamMessages.some((m) => m.id === msg.id)) return state;
        return { teamMessages: [...state.teamMessages, msg] };
      });
    });

    socket.on('activity:logged', (log: ActivityLog) => {
      set((state) => {
        if (state.activeOrgId !== log.orgId) return state;
        if (state.activityLogs.some((l) => l.id === log.id)) return state;
        return { activityLogs: [log, ...state.activityLogs].slice(0, 200) };
      });
    });

    socket.on('notification:new', (notif: AppNotification) => {
      set((state) => {
        if (state.notifications.some((n) => n.id === notif.id)) return state;
        return { notifications: [notif, ...state.notifications].slice(0, 50) };
      });
      if (notif.type === 'invitation') {
        get().fetchInvitations().catch(() => {});
      }
    });

    set({ socket });
  }

  return {
    initialized: false,
    authConfig: {
      googleOAuthEnabled: false,
      googleClientId: null,
      clerkEnabled: false,
      clerkPublishableKey: null,
    },
    user: null,
    token: null,
    socket: null,
    socketConnected: false,

    organizations: [],
    activeOrgId: null,
    onlineUserIdsByOrg: {},
    isOnlineInActiveOrg: false,

    invitations: [],
    agentStats: null,

    tickets: [],
    activeTicketId: null,
    activeTicketMessages: [],
    typingUsersByTicket: {},

    teamMessages: [],
    analytics: null,
    activityLogs: [],
    notifications: [],

    bootstrap: async () => {
      try {
        const cfgRes = await api.get<AuthConfig>('/auth/config');
        set({ authConfig: cfgRes.data });
      } catch {
        // ignore config failure
      }

      try {
        const meRes = await api.get<{ user: User; token: string }>('/auth/me');
        get().setSession(meRes.data.user, meRes.data.token);
        await Promise.all([
          get().fetchOrgs(),
          get().fetchInvitations(),
          get().fetchNotifications(),
          get().fetchAgentStats(),
        ]);
      } catch {
        setApiToken(null);
      } finally {
        set({ initialized: true });
      }
    },

    setSession: (user, token) => {
      setApiToken(token);
      set({ user, token });
      connectSocket(token);
    },

    logout: async () => {
      const sock = get().socket;
      if (sock) sock.disconnect();
      try {
        await api.post('/auth/logout');
      } catch {
        // ignore
      }
      setApiToken(null);
      set({
        user: null,
        token: null,
        socket: null,
        socketConnected: false,
        organizations: [],
        activeOrgId: null,
        invitations: [],
        tickets: [],
        activeTicketId: null,
        activeTicketMessages: [],
        teamMessages: [],
        analytics: null,
        activityLogs: [],
        notifications: [],
        agentStats: null,
      });
    },

    updateProfile: async (patch) => {
      const res = await api.patch<{ user: User }>('/auth/profile', patch);
      set({ user: res.data.user });
      return res.data.user;
    },

    fetchOrgs: async () => {
      const res = await api.get<{ organizations: Organization[] }>('/orgs');
      set({ organizations: res.data.organizations });
      return res.data.organizations;
    },

    createOrg: async (payload) => {
      const res = await api.post<{ organization: Organization }>('/orgs', payload);
      const org = res.data.organization;
      set((state) => ({
        organizations: [org, ...state.organizations],
        user: state.user ? { ...state.user, accountMode: 'admin' } : state.user,
      }));
      return org;
    },

    updateOrg: async (orgId, patch) => {
      const res = await api.patch<{ organization: Organization }>(`/orgs/${orgId}`, patch);
      const updated = res.data.organization;
      set((state) => ({
        organizations: state.organizations.map((o) => (o.id === orgId ? updated : o)),
      }));
      return updated;
    },

    removeMember: async (orgId, memberId) => {
      const res = await api.delete<{ organization: Organization }>(`/orgs/${orgId}/members/${memberId}`);
      const updated = res.data.organization;
      set((state) => ({
        organizations: state.organizations.map((o) => (o.id === orgId ? updated : o)),
      }));
    },

    enterOrgWorkspace: async (orgId, goOnline = true) => {
      const prevOrgId = get().activeOrgId;
      const sock = get().socket;
      if (prevOrgId && prevOrgId !== orgId && sock) {
        sock.emit('org:leave', { orgId: prevOrgId });
      }
      set({
        activeOrgId: orgId,
        isOnlineInActiveOrg: goOnline,
        activeTicketId: null,
        activeTicketMessages: [],
      });
      if (sock?.connected) {
        sock.emit('org:join', { orgId, goOnline });
      }
      await Promise.all([
        get().fetchTickets(orgId),
        get().fetchTeamMessages(orgId),
        get().fetchAnalytics(orgId),
        get().fetchActivityLogs(orgId),
      ]);
    },

    leaveOrgWorkspace: () => {
      const { activeOrgId, socket } = get();
      if (activeOrgId && socket) {
        socket.emit('org:leave', { orgId: activeOrgId });
      }
      set({
        activeOrgId: null,
        isOnlineInActiveOrg: false,
        tickets: [],
        activeTicketId: null,
        activeTicketMessages: [],
        teamMessages: [],
        analytics: null,
        activityLogs: [],
      });
    },

    fetchInvitations: async () => {
      const res = await api.get<{ invitations: Invitation[] }>('/invitations/me');
      set({ invitations: res.data.invitations });
    },

    sendInvitation: async (orgId, email) => {
      const res = await api.post<{ invitation: Invitation }>(`/orgs/${orgId}/invitations`, { email });
      return res.data.invitation;
    },

    respondInvitation: async (invId, action) => {
      await api.post(`/invitations/${invId}/respond`, { action });
      await Promise.all([get().fetchInvitations(), get().fetchOrgs(), get().fetchAgentStats()]);
    },

    fetchAgentStats: async () => {
      const res = await api.get<AgentPersonalStats>('/agent/stats');
      set({ agentStats: res.data });
    },

    fetchTickets: async (orgId, filters) => {
      const res = await api.get<{ tickets: Ticket[] }>(`/orgs/${orgId}/tickets`, { params: filters });
      set({ tickets: res.data.tickets });
    },

    selectTicket: async (ticketId) => {
      const prevId = get().activeTicketId;
      const sock = get().socket;
      if (prevId && prevId !== ticketId && sock) {
        sock.emit('ticket:leave', { ticketId: prevId });
      }
      if (!ticketId) {
        set({ activeTicketId: null, activeTicketMessages: [] });
        return;
      }
      set({ activeTicketId: ticketId, activeTicketMessages: [] });
      if (sock) {
        sock.emit('ticket:join', { ticketId });
      }
      const res = await api.get<{ ticket: Ticket; messages: TicketMessage[] }>(`/tickets/${ticketId}`);
      set((state) => ({
        activeTicketMessages: res.data.messages,
        tickets: state.tickets.map((t) => (t.id === ticketId ? res.data.ticket : t)),
      }));
    },

    createTicket: async (orgId, payload) => {
      const res = await api.post<{ ticket: Ticket }>(`/orgs/${orgId}/tickets`, payload);
      const ticket = res.data.ticket;
      set((state) => ({
        tickets: state.tickets.some((t) => t.id === ticket.id) ? state.tickets : [ticket, ...state.tickets],
      }));
      return ticket;
    },

    updateTicket: async (ticketId, patch) => {
      const res = await api.patch<{ ticket: Ticket }>(`/tickets/${ticketId}`, patch);
      const updated = res.data.ticket;
      set((state) => ({
        tickets: state.tickets.map((t) => (t.id === ticketId ? updated : t)),
      }));
      return updated;
    },

    inviteAgentToTicket: async (ticketId, agentId) => {
      const res = await api.post<{ ticket: Ticket }>(`/tickets/${ticketId}/invite-agent`, { agentId });
      const updated = res.data.ticket;
      set((state) => ({
        tickets: state.tickets.map((t) => (t.id === ticketId ? updated : t)),
      }));
      return updated;
    },

    sendTicketMessage: async (ticketId, payload) => {
      const res = await api.post<{ message: TicketMessage; ticket: Ticket }>(
        `/tickets/${ticketId}/messages`,
        payload
      );
      set((state) => ({
        activeTicketMessages: state.activeTicketMessages.some((m) => m.id === res.data.message.id)
          ? state.activeTicketMessages
          : [...state.activeTicketMessages, res.data.message],
        tickets: state.tickets.map((t) => (t.id === ticketId ? res.data.ticket : t)),
      }));
    },

    emitTyping: (ticketId, isTyping) => {
      const { socket, user } = get();
      if (!socket || !user) return;
      socket.emit('ticket:typing', { ticketId, senderName: user.name, isTyping });
    },

    fetchTeamMessages: async (orgId) => {
      const res = await api.get<{ messages: TeamMessage[] }>(`/orgs/${orgId}/team-messages`);
      set({ teamMessages: res.data.messages });
    },

    sendTeamMessage: async (orgId, payload) => {
      const res = await api.post<{ message: TeamMessage }>(`/orgs/${orgId}/team-messages`, payload);
      set((state) => ({
        teamMessages: state.teamMessages.some((m) => m.id === res.data.message.id)
          ? state.teamMessages
          : [...state.teamMessages, res.data.message],
      }));
    },

    fetchAnalytics: async (orgId) => {
      const res = await api.get<OrgAnalytics>(`/orgs/${orgId}/analytics`);
      set({ analytics: res.data });
    },

    fetchActivityLogs: async (orgId) => {
      const res = await api.get<{ logs: ActivityLog[] }>(`/orgs/${orgId}/activity`);
      set({ activityLogs: res.data.logs });
    },

    fetchNotifications: async () => {
      const res = await api.get<{ notifications: AppNotification[] }>('/notifications');
      set({ notifications: res.data.notifications });
    },

    markNotificationsRead: async (id) => {
      await api.post('/notifications/read', id ? { id } : {});
      set((state) => ({
        notifications: state.notifications.map((n) => (!id || n.id === id ? { ...n, read: true } : n)),
      }));
    },
  };
});
