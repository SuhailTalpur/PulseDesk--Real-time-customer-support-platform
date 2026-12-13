export type WorkspaceRole = 'admin' | 'agent' | 'customer';
export type AccountMode = 'unset' | 'agent' | 'admin';
export type TicketStatus = 'open' | 'resolved';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  specialty?: string;
  accountMode: AccountMode;
  authProvider: 'local' | 'google' | 'clerk';
  createdAt: string;
}

export interface OrganizationMember {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  specialty?: string;
  role: 'admin' | 'agent';
  joinedAt: string;
  online?: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  supportEmail: string;
  websiteUrl?: string;
  welcomeMessage: string;
  accentColor: string;
  adminId: string;
  members: OrganizationMember[];
  createdAt: string;
}

export interface Invitation {
  id: string;
  orgId: string;
  orgName: string;
  invitedEmail: string;
  invitedByUserId: string;
  invitedByName: string;
  status: InvitationStatus;
  createdAt: string;
  respondedAt?: string;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  orgId: string;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  customerName: string;
  customerEmail: string;
  customerToken?: string;
  source: 'widget' | 'portal';
  assignedAgentId?: string | null;
  assignedAgentName?: string | null;
  collaboratorIds: string[];
  firstResponseAt?: string | null;
  resolvedAt?: string | null;
  csatScore?: number | null;
  csatFeedback?: string | null;
  lastMessagePreview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  orgId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'agent' | 'admin' | 'system';
  body: string;
  attachments: Attachment[];
  isInternal?: boolean;
  createdAt: string;
}

export interface TeamMessage {
  id: string;
  orgId: string;
  senderId: string;
  senderName: string;
  senderRole: 'admin' | 'agent';
  body: string;
  attachments: Attachment[];
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  orgId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: 'ticket' | 'agent' | 'organization' | 'invitation';
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AgentPerformanceStats {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'admin' | 'agent';
  online: boolean;
  assignedCount: number;
  resolvedCount: number;
  ticketVolume: number;
  avgResponseTimeMinutes: number | null;
  avgResolutionTimeMinutes: number | null;
  satisfactionRate: number | null;
  ratedCount: number;
}

export interface OrgAnalytics {
  openTickets: number;
  resolvedTickets: number;
  totalTickets: number;
  avgResponseTimeMinutes: number | null;
  avgResolutionTimeMinutes: number | null;
  satisfactionRate: number | null;
  ratedTicketsCount: number;
  volumeByDate: Array<{
    date: string;
    opened: number;
    resolved: number;
  }>;
  priorityBreakdown: Array<{
    priority: TicketPriority;
    count: number;
  }>;
  agentPerformance: AgentPerformanceStats[];
}

export interface AppNotification {
  id: string;
  userId: string;
  orgId?: string;
  type: 'invitation' | 'ticket_assigned' | 'ticket_message' | 'ticket_invited' | 'ticket_resolved';
  title: string;
  message: string;
  linkId?: string;
  read: boolean;
  createdAt: string;
}
