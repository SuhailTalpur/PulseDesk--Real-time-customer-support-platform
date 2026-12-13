import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '' },
    specialty: { type: String, default: '' },
    accountMode: { type: String, enum: ['unset', 'agent', 'admin'], default: 'unset' },
    authProvider: { type: String, enum: ['local', 'google', 'clerk'], default: 'local' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const OrganizationMemberSchema = new Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    specialty: { type: String, default: '' },
    role: { type: String, enum: ['admin', 'agent'], required: true },
    joinedAt: { type: String, required: true },
  },
  { _id: false }
);

const OrganizationSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    supportEmail: { type: String, required: true, lowercase: true, trim: true },
    websiteUrl: { type: String, default: '' },
    welcomeMessage: { type: String, default: 'Hello! How can our support team help you today?' },
    accentColor: { type: String, default: '#2563EB' },
    adminId: { type: String, required: true, index: true },
    members: { type: [OrganizationMemberSchema], default: [] },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const InvitationSchema = new Schema(
  {
    _id: { type: String, required: true },
    orgId: { type: String, required: true, index: true },
    orgName: { type: String, required: true },
    invitedEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    invitedByUserId: { type: String, required: true },
    invitedByName: { type: String, required: true },
    status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
    createdAt: { type: String, required: true },
    respondedAt: { type: String, default: null },
  },
  { versionKey: false }
);

const AttachmentSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const TicketSchema = new Schema(
  {
    _id: { type: String, required: true },
    ticketNumber: { type: String, required: true },
    orgId: { type: String, required: true, index: true },
    subject: { type: String, required: true, trim: true },
    status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium', index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    customerToken: { type: String, default: '' },
    source: { type: String, enum: ['widget', 'portal'], default: 'widget' },
    assignedAgentId: { type: String, default: null, index: true },
    assignedAgentName: { type: String, default: null },
    collaboratorIds: { type: [String], default: [] },
    firstResponseAt: { type: String, default: null },
    resolvedAt: { type: String, default: null },
    csatScore: { type: Number, default: null },
    csatFeedback: { type: String, default: null },
    lastMessagePreview: { type: String, default: '' },
    createdAt: { type: String, required: true, index: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const TicketMessageSchema = new Schema(
  {
    _id: { type: String, required: true },
    ticketId: { type: String, required: true, index: true },
    orgId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, enum: ['customer', 'agent', 'admin', 'system'], required: true },
    body: { type: String, default: '' },
    attachments: { type: [AttachmentSchema], default: [] },
    isInternal: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const TeamMessageSchema = new Schema(
  {
    _id: { type: String, required: true },
    orgId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, enum: ['admin', 'agent'], required: true },
    body: { type: String, default: '' },
    attachments: { type: [AttachmentSchema], default: [] },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const ActivityLogSchema = new Schema(
  {
    _id: { type: String, required: true },
    orgId: { type: String, required: true, index: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, enum: ['ticket', 'agent', 'organization', 'invitation'], required: true },
    entityId: { type: String, required: true },
    details: { type: String, required: true },
    createdAt: { type: String, required: true, index: true },
  },
  { versionKey: false }
);

const NotificationSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    orgId: { type: String, default: '' },
    type: {
      type: String,
      enum: ['invitation', 'ticket_assigned', 'ticket_message', 'ticket_invited', 'ticket_resolved'],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    linkId: { type: String, default: '' },
    read: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const OrganizationModel = mongoose.models.Organization || mongoose.model('Organization', OrganizationSchema);
export const InvitationModel = mongoose.models.Invitation || mongoose.model('Invitation', InvitationSchema);
export const TicketModel = mongoose.models.Ticket || mongoose.model('Ticket', TicketSchema);
export const TicketMessageModel = mongoose.models.TicketMessage || mongoose.model('TicketMessage', TicketMessageSchema);
export const TeamMessageModel = mongoose.models.TeamMessage || mongoose.model('TeamMessage', TeamMessageSchema);
export const ActivityLogModel = mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
