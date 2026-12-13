import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  ActivityLog,
  AgentPerformanceStats,
  AppNotification,
  Invitation,
  OrgAnalytics,
  Organization,
  TeamMessage,
  Ticket,
  TicketMessage,
  TicketPriority,
  User,
} from '../src/types/index.ts';
import {
  ActivityLogModel,
  InvitationModel,
  NotificationModel,
  OrganizationModel,
  TeamMessageModel,
  TicketMessageModel,
  TicketModel,
  UserModel,
} from './models/mongooseModels.ts';

export interface StoredUser extends User {
  passwordHash?: string | null;
}

interface LocalStore {
  users: StoredUser[];
  organizations: Organization[];
  invitations: Invitation[];
  tickets: Ticket[];
  ticketMessages: TicketMessage[];
  teamMessages: TeamMessage[];
  activityLogs: ActivityLog[];
  notifications: AppNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), '.pulsedesk-data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const EMPTY_STORE: LocalStore = {
  users: [],
  organizations: [],
  invitations: [],
  tickets: [],
  ticketMessages: [],
  teamMessages: [],
  activityLogs: [],
  notifications: [],
};

let useMongo = false;
let localStore: LocalStore = structuredClone(EMPTY_STORE);

function ensureLocalStoreLoaded() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalStore>;
      localStore = {
        users: parsed.users ?? [],
        organizations: parsed.organizations ?? [],
        invitations: parsed.invitations ?? [],
        tickets: parsed.tickets ?? [],
        ticketMessages: parsed.ticketMessages ?? [],
        teamMessages: parsed.teamMessages ?? [],
        activityLogs: parsed.activityLogs ?? [],
        notifications: parsed.notifications ?? [],
      };
    } catch {
      localStore = structuredClone(EMPTY_STORE);
    }
  } else {
    persistLocalStore();
  }
}

function persistLocalStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(localStore, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export async function initDatabase(): Promise<'mongodb' | 'local'> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri);
      useMongo = true;
      console.log('Connected to MongoDB Atlas');
      return 'mongodb';
    } catch (err) {
      console.error('MongoDB connection failed, falling back to local store:', (err as Error).message);
    }
  }
  useMongo = false;
  ensureLocalStoreLoaded();
  console.log('Using persistent local file store (.pulsedesk-data/store.json)');
  return 'local';
}

function mapDoc<T extends { id: string }>(doc: Record<string, unknown> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { ...rest, id: String(_id) } as T;
}

function mapDocs<T extends { id: string }>(docs: Array<Record<string, unknown>>): T[] {
  return docs.map((d) => mapDoc<T>(d)!);
}

export function sanitizeUser(u: StoredUser): User {
  const { passwordHash: _ph, ...rest } = u;
  return rest;
}

export const db = {
  // ---- USERS ----
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const clean = email.toLowerCase().trim();
    if (useMongo) {
      const doc = await UserModel.findOne({ email: clean }).lean();
      return mapDoc<StoredUser>(doc as Record<string, unknown> | null);
    }
    return localStore.users.find((u) => u.email.toLowerCase() === clean) ?? null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (useMongo) {
      const doc = await UserModel.findById(id).lean();
      return mapDoc<StoredUser>(doc as Record<string, unknown> | null);
    }
    return localStore.users.find((u) => u.id === id) ?? null;
  },

  async createUser(user: StoredUser): Promise<StoredUser> {
    if (useMongo) {
      const { id, ...rest } = user;
      await UserModel.create({ _id: id, ...rest });
      return user;
    }
    localStore.users.push(user);
    persistLocalStore();
    return user;
  },

  async updateUser(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null> {
    if (useMongo) {
      const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      const updated = mapDoc<StoredUser>(doc as Record<string, unknown> | null);
      if (updated) {
        // Also propagate name/avatar/specialty onto org memberships
        await OrganizationModel.updateMany(
          { 'members.userId': id },
          {
            $set: {
              'members.$[elem].name': updated.name,
              'members.$[elem].avatarUrl': updated.avatarUrl ?? '',
              'members.$[elem].specialty': updated.specialty ?? '',
            },
          },
          { arrayFilters: [{ 'elem.userId': id }] }
        );
      }
      return updated;
    }
    const idx = localStore.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    localStore.users[idx] = { ...localStore.users[idx], ...patch };
    const updated = localStore.users[idx];
    for (const org of localStore.organizations) {
      for (const m of org.members) {
        if (m.userId === id) {
          m.name = updated.name;
          m.avatarUrl = updated.avatarUrl;
          m.specialty = updated.specialty;
        }
      }
    }
    persistLocalStore();
    return updated;
  },

  // ---- ORGANIZATIONS ----
  async createOrganization(org: Organization): Promise<Organization> {
    if (useMongo) {
      const { id, ...rest } = org;
      await OrganizationModel.create({ _id: id, ...rest });
      return org;
    }
    localStore.organizations.push(org);
    persistLocalStore();
    return org;
  },

  async findOrganizationById(id: string): Promise<Organization | null> {
    if (useMongo) {
      const doc = await OrganizationModel.findById(id).lean();
      return mapDoc<Organization>(doc as Record<string, unknown> | null);
    }
    return localStore.organizations.find((o) => o.id === id) ?? null;
  },

  async findOrganizationsForUser(userId: string): Promise<Organization[]> {
    if (useMongo) {
      const docs = await OrganizationModel.find({
        $or: [{ adminId: userId }, { 'members.userId': userId }],
      })
        .sort({ createdAt: -1 })
        .lean();
      return mapDocs<Organization>(docs as Array<Record<string, unknown>>);
    }
    return localStore.organizations
      .filter((o) => o.adminId === userId || o.members.some((m) => m.userId === userId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateOrganization(id: string, patch: Partial<Organization>): Promise<Organization | null> {
    if (useMongo) {
      const doc = await OrganizationModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return mapDoc<Organization>(doc as Record<string, unknown> | null);
    }
    const idx = localStore.organizations.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    localStore.organizations[idx] = { ...localStore.organizations[idx], ...patch };
    persistLocalStore();
    return localStore.organizations[idx];
  },

  // ---- INVITATIONS ----
  async createInvitation(inv: Invitation): Promise<Invitation> {
    if (useMongo) {
      const { id, ...rest } = inv;
      await InvitationModel.create({ _id: id, ...rest });
      return inv;
    }
    localStore.invitations.push(inv);
    persistLocalStore();
    return inv;
  },

  async findInvitationsForEmail(email: string): Promise<Invitation[]> {
    const clean = email.toLowerCase().trim();
    if (useMongo) {
      const docs = await InvitationModel.find({ invitedEmail: clean }).sort({ createdAt: -1 }).lean();
      return mapDocs<Invitation>(docs as Array<Record<string, unknown>>);
    }
    return localStore.invitations
      .filter((i) => i.invitedEmail.toLowerCase() === clean)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findInvitationsForOrg(orgId: string): Promise<Invitation[]> {
    if (useMongo) {
      const docs = await InvitationModel.find({ orgId }).sort({ createdAt: -1 }).lean();
      return mapDocs<Invitation>(docs as Array<Record<string, unknown>>);
    }
    return localStore.invitations
      .filter((i) => i.orgId === orgId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findInvitationById(id: string): Promise<Invitation | null> {
    if (useMongo) {
      const doc = await InvitationModel.findById(id).lean();
      return mapDoc<Invitation>(doc as Record<string, unknown> | null);
    }
    return localStore.invitations.find((i) => i.id === id) ?? null;
  },

  async updateInvitation(id: string, patch: Partial<Invitation>): Promise<Invitation | null> {
    if (useMongo) {
      const doc = await InvitationModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return mapDoc<Invitation>(doc as Record<string, unknown> | null);
    }
    const idx = localStore.invitations.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    localStore.invitations[idx] = { ...localStore.invitations[idx], ...patch };
    persistLocalStore();
    return localStore.invitations[idx];
  },

  // ---- TICKETS ----
  async createTicket(ticket: Ticket): Promise<Ticket> {
    if (useMongo) {
      const { id, ...rest } = ticket;
      await TicketModel.create({ _id: id, ...rest });
      return ticket;
    }
    localStore.tickets.push(ticket);
    persistLocalStore();
    return ticket;
  },

  async findTicketById(id: string): Promise<Ticket | null> {
    if (useMongo) {
      const doc = await TicketModel.findById(id).lean();
      return mapDoc<Ticket>(doc as Record<string, unknown> | null);
    }
    return localStore.tickets.find((t) => t.id === id) ?? null;
  },

  async findTicketsByOrg(orgId: string): Promise<Ticket[]> {
    if (useMongo) {
      const docs = await TicketModel.find({ orgId }).sort({ updatedAt: -1 }).lean();
      return mapDocs<Ticket>(docs as Array<Record<string, unknown>>);
    }
    return localStore.tickets
      .filter((t) => t.orgId === orgId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async countTicketsByOrg(orgId: string): Promise<number> {
    if (useMongo) {
      return TicketModel.countDocuments({ orgId });
    }
    return localStore.tickets.filter((t) => t.orgId === orgId).length;
  },

  async updateTicket(id: string, patch: Partial<Ticket>): Promise<Ticket | null> {
    if (useMongo) {
      const doc = await TicketModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return mapDoc<Ticket>(doc as Record<string, unknown> | null);
    }
    const idx = localStore.tickets.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    localStore.tickets[idx] = { ...localStore.tickets[idx], ...patch };
    persistLocalStore();
    return localStore.tickets[idx];
  },

  // ---- TICKET MESSAGES ----
  async createTicketMessage(msg: TicketMessage): Promise<TicketMessage> {
    if (useMongo) {
      const { id, ...rest } = msg;
      await TicketMessageModel.create({ _id: id, ...rest });
      return msg;
    }
    localStore.ticketMessages.push(msg);
    persistLocalStore();
    return msg;
  },

  async findTicketMessages(ticketId: string, includeInternal = true): Promise<TicketMessage[]> {
    if (useMongo) {
      const query: Record<string, unknown> = { ticketId };
      if (!includeInternal) query.isInternal = { $ne: true };
      const docs = await TicketMessageModel.find(query).sort({ createdAt: 1 }).lean();
      return mapDocs<TicketMessage>(docs as Array<Record<string, unknown>>);
    }
    return localStore.ticketMessages
      .filter((m) => m.ticketId === ticketId && (includeInternal || !m.isInternal))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  // ---- TEAM MESSAGES ----
  async createTeamMessage(msg: TeamMessage): Promise<TeamMessage> {
    if (useMongo) {
      const { id, ...rest } = msg;
      await TeamMessageModel.create({ _id: id, ...rest });
      return msg;
    }
    localStore.teamMessages.push(msg);
    persistLocalStore();
    return msg;
  },

  async findTeamMessages(orgId: string): Promise<TeamMessage[]> {
    if (useMongo) {
      const docs = await TeamMessageModel.find({ orgId }).sort({ createdAt: 1 }).limit(300).lean();
      return mapDocs<TeamMessage>(docs as Array<Record<string, unknown>>);
    }
    return localStore.teamMessages
      .filter((m) => m.orgId === orgId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-300);
  },

  // ---- ACTIVITY LOGS ----
  async createActivityLog(log: ActivityLog): Promise<ActivityLog> {
    if (useMongo) {
      const { id, ...rest } = log;
      await ActivityLogModel.create({ _id: id, ...rest });
      return log;
    }
    localStore.activityLogs.push(log);
    persistLocalStore();
    return log;
  },

  async findActivityLogs(orgId: string): Promise<ActivityLog[]> {
    if (useMongo) {
      const docs = await ActivityLogModel.find({ orgId }).sort({ createdAt: -1 }).limit(200).lean();
      return mapDocs<ActivityLog>(docs as Array<Record<string, unknown>>);
    }
    return localStore.activityLogs
      .filter((l) => l.orgId === orgId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 200);
  },

  // ---- NOTIFICATIONS ----
  async createNotification(notif: AppNotification): Promise<AppNotification> {
    if (useMongo) {
      const { id, ...rest } = notif;
      await NotificationModel.create({ _id: id, ...rest });
      return notif;
    }
    localStore.notifications.push(notif);
    persistLocalStore();
    return notif;
  },

  async findNotificationsForUser(userId: string): Promise<AppNotification[]> {
    if (useMongo) {
      const docs = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
      return mapDocs<AppNotification>(docs as Array<Record<string, unknown>>);
    }
    return localStore.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
  },

  async markNotificationsRead(userId: string, notificationId?: string): Promise<void> {
    if (useMongo) {
      if (notificationId) {
        await NotificationModel.updateOne({ _id: notificationId, userId }, { $set: { read: true } });
      } else {
        await NotificationModel.updateMany({ userId, read: false }, { $set: { read: true } });
      }
      return;
    }
    for (const n of localStore.notifications) {
      if (n.userId === userId && (!notificationId || n.id === notificationId)) {
        n.read = true;
      }
    }
    persistLocalStore();
  },

  // ---- ANALYTICS ----
  async computeOrgAnalytics(org: Organization, onlineUserIds: Set<string>): Promise<OrgAnalytics> {
    const tickets = await this.findTicketsByOrg(org.id);
    const openTickets = tickets.filter((t) => t.status === 'open').length;
    const resolvedTickets = tickets.filter((t) => t.status === 'resolved').length;

    const responseTimes: number[] = [];
    const resolutionTimes: number[] = [];
    const csatScores: number[] = [];

    for (const t of tickets) {
      const created = new Date(t.createdAt).getTime();
      if (t.firstResponseAt) {
        const firstResp = new Date(t.firstResponseAt).getTime();
        if (firstResp >= created) responseTimes.push((firstResp - created) / 60000);
      }
      if (t.resolvedAt) {
        const resTime = new Date(t.resolvedAt).getTime();
        if (resTime >= created) resolutionTimes.push((resTime - created) / 60000);
      }
      if (typeof t.csatScore === 'number' && t.csatScore >= 1 && t.csatScore <= 5) {
        csatScores.push(t.csatScore);
      }
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : null;

    const avgResponseTimeMinutes = avg(responseTimes);
    const avgResolutionTimeMinutes = avg(resolutionTimes);
    const satisfactionRate =
      csatScores.length > 0
        ? Math.round((csatScores.reduce((s, v) => s + v, 0) / (csatScores.length * 5)) * 100)
        : null;

    // Group volume by date
    const dateMap = new Map<string, { date: string; opened: number; resolved: number }>();
    for (const t of tickets) {
      const openDay = t.createdAt.slice(0, 10);
      const entry = dateMap.get(openDay) ?? { date: openDay, opened: 0, resolved: 0 };
      entry.opened += 1;
      dateMap.set(openDay, entry);

      if (t.resolvedAt) {
        const resDay = t.resolvedAt.slice(0, 10);
        const resEntry = dateMap.get(resDay) ?? { date: resDay, opened: 0, resolved: 0 };
        resEntry.resolved += 1;
        dateMap.set(resDay, resEntry);
      }
    }
    const volumeByDate = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const priorities: TicketPriority[] = ['low', 'medium', 'high', 'urgent'];
    const priorityBreakdown = priorities.map((priority) => ({
      priority,
      count: tickets.filter((t) => t.priority === priority).length,
    }));

    const agentPerformance: AgentPerformanceStats[] = org.members.map((member) => {
      const agentTickets = tickets.filter(
        (t) => t.assignedAgentId === member.userId || t.collaboratorIds.includes(member.userId)
      );
      const resolved = agentTickets.filter((t) => t.status === 'resolved');
      const aResp: number[] = [];
      const aRes: number[] = [];
      const aCsat: number[] = [];

      for (const t of agentTickets) {
        const created = new Date(t.createdAt).getTime();
        if (t.firstResponseAt) {
          const fr = new Date(t.firstResponseAt).getTime();
          if (fr >= created) aResp.push((fr - created) / 60000);
        }
        if (t.resolvedAt) {
          const rs = new Date(t.resolvedAt).getTime();
          if (rs >= created) aRes.push((rs - created) / 60000);
        }
        if (typeof t.csatScore === 'number') {
          aCsat.push(t.csatScore);
        }
      }

      return {
        userId: member.userId,
        name: member.name,
        email: member.email,
        avatarUrl: member.avatarUrl,
        role: member.role,
        online: onlineUserIds.has(member.userId),
        assignedCount: agentTickets.filter((t) => t.status === 'open').length,
        resolvedCount: resolved.length,
        ticketVolume: agentTickets.length,
        avgResponseTimeMinutes: avg(aResp),
        avgResolutionTimeMinutes: avg(aRes),
        satisfactionRate:
          aCsat.length > 0 ? Math.round((aCsat.reduce((s, v) => s + v, 0) / (aCsat.length * 5)) * 100) : null,
        ratedCount: aCsat.length,
      };
    });

    return {
      openTickets,
      resolvedTickets,
      totalTickets: tickets.length,
      avgResponseTimeMinutes,
      avgResolutionTimeMinutes,
      satisfactionRate,
      ratedTicketsCount: csatScores.length,
      volumeByDate,
      priorityBreakdown,
      agentPerformance,
    };
  },

  async computeAgentPersonalStats(userId: string) {
    const orgs = await this.findOrganizationsForUser(userId);
    let totalTickets = 0;
    let openTickets = 0;
    let resolvedTickets = 0;
    const respTimes: number[] = [];
    const resTimes: number[] = [];
    const csatScores: number[] = [];

    for (const org of orgs) {
      const tickets = await this.findTicketsByOrg(org.id);
      for (const t of tickets) {
        if (t.assignedAgentId === userId || t.collaboratorIds.includes(userId)) {
          totalTickets += 1;
          if (t.status === 'open') openTickets += 1;
          if (t.status === 'resolved') resolvedTickets += 1;
          const created = new Date(t.createdAt).getTime();
          if (t.firstResponseAt) {
            const fr = new Date(t.firstResponseAt).getTime();
            if (fr >= created) respTimes.push((fr - created) / 60000);
          }
          if (t.resolvedAt) {
            const rs = new Date(t.resolvedAt).getTime();
            if (rs >= created) resTimes.push((rs - created) / 60000);
          }
          if (typeof t.csatScore === 'number') {
            csatScores.push(t.csatScore);
          }
        }
      }
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : null;

    return {
      joinedOrgsCount: orgs.length,
      ticketVolume: totalTickets,
      openTickets,
      resolvedTickets,
      resolutionRate: totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : null,
      avgResponseTimeMinutes: avg(respTimes),
      avgResolutionTimeMinutes: avg(resTimes),
      satisfactionRate:
        csatScores.length > 0
          ? Math.round((csatScores.reduce((s, v) => s + v, 0) / (csatScores.length * 5)) * 100)
          : null,
      ratedCount: csatScores.length,
    };
  },
};
