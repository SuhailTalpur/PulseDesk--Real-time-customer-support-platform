import crypto from 'crypto';
import express, { Request, Response } from 'express';
import {
  AuthedRequest,
  clearSessionCookie,
  getAuthCapabilities,
  getGoogleOAuthClient,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './auth.ts';
import { db, sanitizeUser } from './db.ts';
import { getIO, getOnlineUserIds } from './socket.ts';
import { storeUploadedFile, uploadMiddleware } from './upload.ts';
import {
  ActivityLog,
  Attachment,
  Invitation,
  Organization,
  TeamMessage,
  Ticket,
  TicketMessage,
  TicketPriority,
} from '../src/types/index.ts';

function getRequestOrigin(req: Request): string {
  if (process.env.APP_URL?.trim()) {
    return process.env.APP_URL.trim().replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function getFrontendOrigin(req: Request): string {
  return process.env.FRONTEND_URL?.trim().replace(/\/$/, '') || getRequestOrigin(req);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeString(val: unknown, maxLen = 2000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeAttachments(raw: unknown): Attachment[] {
  if (!Array.isArray(raw)) return [];
  const clean: Attachment[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const url = typeof rec.url === 'string' ? rec.url.trim() : '';
    if (!url || (!url.startsWith('/uploads/') && !url.startsWith('https://') && !url.startsWith('http://'))) {
      continue;
    }
    clean.push({
      id: typeof rec.id === 'string' ? rec.id : crypto.randomUUID(),
      name: sanitizeString(rec.name, 200) || 'attachment',
      url,
      mimeType: sanitizeString(rec.mimeType, 120) || 'application/octet-stream',
      size: typeof rec.size === 'number' && Number.isFinite(rec.size) ? Math.max(0, rec.size) : 0,
    });
  }
  return clean;
}

async function logOrgActivity(params: {
  orgId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: ActivityLog['entityType'];
  entityId: string;
  details: string;
}) {
  const entry: ActivityLog = {
    id: crypto.randomUUID(),
    ...params,
    createdAt: new Date().toISOString(),
  };
  await db.createActivityLog(entry);
  getIO()?.to(`org:${params.orgId}`).emit('activity:logged', entry);
  return entry;
}

async function notifyUser(params: {
  userId: string;
  orgId?: string;
  type: 'invitation' | 'ticket_assigned' | 'ticket_message' | 'ticket_invited' | 'ticket_resolved';
  title: string;
  message: string;
  linkId?: string;
}) {
  const notif = await db.createNotification({
    id: crypto.randomUUID(),
    ...params,
    read: false,
    createdAt: new Date().toISOString(),
  });
  getIO()?.to(`user:${params.userId}`).emit('notification:new', notif);
  return notif;
}

export function createApiRouter() {
  const router = express.Router();

  // ---- HEALTH & AUTH CONFIG ----
  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'PulseDesk', timestamp: new Date().toISOString() });
  });

  router.get('/auth/config', (_req, res) => {
    res.json(getAuthCapabilities());
  });

  // ---- AUTHENTICATION ----
  router.post('/auth/register', async (req, res) => {
    const name = sanitizeString(req.body?.name, 100);
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email) || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (min 6 characters) are required.' });
      return;
    }

    const existing = await db.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const user = await db.createUser({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      avatarUrl: '',
      bio: '',
      specialty: '',
      accountMode: 'unset',
      authProvider: 'local',
      createdAt: new Date().toISOString(),
    });

    const token = signAuthToken({ userId: user.id, email: user.email });
    setSessionCookie(res, token);
    res.status(201).json({ user: sanitizeUser(user), token });
  });

  router.post('/auth/login', async (req, res) => {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const user = await db.findUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken({ userId: user.id, email: user.email });
    setSessionCookie(res, token);
    res.json({ user: sanitizeUser(user), token });
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.post('/auth/session', async (req, res) => {
    const token = sanitizeString(req.body?.token, 4096);
    const payload = verifyAuthToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }

    const user = await db.findUserById(payload.userId);
    if (!user || user.email !== payload.email) {
      res.status(401).json({ error: 'Session user was not found.' });
      return;
    }

    setSessionCookie(res, token);
    res.json({ user: sanitizeUser(user), token });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!), token: req.authToken });
  });

  router.get('/auth/google/url', (req, res) => {
    const origin = getRequestOrigin(req);
    const redirectUri = `${origin}/api/auth/google/callback`;
    const client = getGoogleOAuthClient(redirectUri);
    if (!client) {
      res.status(503).json({
        error: 'Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment secrets.',
      });
      return;
    }
    const state = crypto.randomBytes(16).toString('hex');
    const url = client.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'select_account',
    });
    res.json({ url });
  });

  router.get('/auth/google/callback', async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code) {
      res.status(400).send('Missing OAuth authorization code.');
      return;
    }

    const origin = getRequestOrigin(req);
    const frontendOrigin = getFrontendOrigin(req);
    const redirectUri = `${origin}/api/auth/google/callback`;
    const client = getGoogleOAuthClient(redirectUri);
    if (!client) {
      res.status(503).send('Google OAuth is not configured.');
      return;
    }

    try {
      const { tokens } = await client.getToken(code);
      if (!tokens.id_token) {
        res.status(400).send('Failed to obtain Google ID token.');
        return;
      }
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID!.trim(),
      });
      const payload = ticket.getPayload();
      if (!payload?.email) {
        res.status(400).send('Google profile missing verified email.');
        return;
      }

      const email = payload.email.toLowerCase();
      let user = await db.findUserByEmail(email);
      if (!user) {
        user = await db.createUser({
          id: crypto.randomUUID(),
          name: payload.name || email.split('@')[0],
          email,
          passwordHash: null,
          avatarUrl: payload.picture || '',
          bio: '',
          specialty: '',
          accountMode: 'unset',
          authProvider: 'google',
          createdAt: new Date().toISOString(),
        });
      }

      const token = signAuthToken({ userId: user.id, email: user.email });
      setSessionCookie(res, token);

      res.send(`<!doctype html>
<html>
  <head><title>PulseDesk Sign-In Complete</title></head>
  <body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f8fafc;color:#0f172a;">
    <div style="text-align:center;">
      <p style="font-size:15px;font-weight:600;">Signed in to PulseDesk</p>
      <p style="font-size:13px;color:#64748b;">Returning to your workspace...</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'pulsedesk-oauth-success', token: ${JSON.stringify(token)} }, ${JSON.stringify(frontendOrigin)});
        window.close();
      } else {
        window.location.href = ${JSON.stringify(`${frontendOrigin}/`)};
      }
    </script>
  </body>
</html>`);
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      res.status(500).send('Google authentication failed.');
    }
  });

  router.post('/auth/clerk', async (req, res) => {
    const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
    if (!clerkSecret) {
      res.status(503).json({ error: 'Clerk secret key is not configured on the server.' });
      return;
    }

    const sessionId = sanitizeString(req.body?.sessionId, 200);
    if (!sessionId) {
      res.status(400).json({ error: 'Clerk sessionId is required.' });
      return;
    }

    try {
      const sessionRes = await fetch(`https://api.clerk.com/v1/sessions/${encodeURIComponent(sessionId)}`, {
        headers: { Authorization: `Bearer ${clerkSecret}` },
      });
      if (!sessionRes.ok) {
        res.status(401).json({ error: 'Invalid Clerk session.' });
        return;
      }
      const sessionData = (await sessionRes.json()) as { status?: string; user_id?: string };
      if (sessionData.status !== 'active' || !sessionData.user_id) {
        res.status(401).json({ error: 'Clerk session is not active.' });
        return;
      }

      const userRes = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(sessionData.user_id)}`, {
        headers: { Authorization: `Bearer ${clerkSecret}` },
      });
      if (!userRes.ok) {
        res.status(401).json({ error: 'Unable to verify Clerk user profile.' });
        return;
      }
      const clerkUser = (await userRes.json()) as {
        first_name?: string;
        last_name?: string;
        image_url?: string;
        email_addresses?: Array<{ id: string; email_address: string }>;
        primary_email_address_id?: string;
      };

      const primaryEmail =
        clerkUser.email_addresses?.find((e) => e.id === clerkUser.primary_email_address_id)?.email_address ||
        clerkUser.email_addresses?.[0]?.email_address;

      if (!primaryEmail) {
        res.status(400).json({ error: 'Clerk user has no verified email address.' });
        return;
      }

      const email = primaryEmail.toLowerCase();
      const fullName =
        [clerkUser.first_name, clerkUser.last_name].filter(Boolean).join(' ').trim() || email.split('@')[0];

      let user = await db.findUserByEmail(email);
      if (!user) {
        user = await db.createUser({
          id: crypto.randomUUID(),
          name: fullName,
          email,
          passwordHash: null,
          avatarUrl: clerkUser.image_url || '',
          bio: '',
          specialty: '',
          accountMode: 'unset',
          authProvider: 'clerk',
          createdAt: new Date().toISOString(),
        });
      }

      const token = signAuthToken({ userId: user.id, email: user.email });
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(user), token });
    } catch (err) {
      console.error('Clerk verification error:', err);
      res.status(500).json({ error: 'Clerk authentication failed.' });
    }
  });

  router.patch('/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const patch: Record<string, unknown> = {};

    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      patch.name = sanitizeString(req.body.name, 100);
    }
    if (typeof req.body?.bio === 'string') {
      patch.bio = sanitizeString(req.body.bio, 500);
    }
    if (typeof req.body?.specialty === 'string') {
      patch.specialty = sanitizeString(req.body.specialty, 120);
    }
    if (typeof req.body?.avatarUrl === 'string') {
      const av = req.body.avatarUrl.trim();
      if (!av || av.startsWith('/uploads/') || av.startsWith('https://') || av.startsWith('http://')) {
        patch.avatarUrl = av;
      }
    }
    if (req.body?.accountMode === 'agent' || req.body?.accountMode === 'admin') {
      patch.accountMode = req.body.accountMode;
    }

    const updated = await db.updateUser(user.id, patch);
    res.json({ user: sanitizeUser(updated!) });
  });

  router.get('/agent/stats', requireAuth, async (req: AuthedRequest, res) => {
    const stats = await db.computeAgentPersonalStats(req.authUser!.id);
    res.json(stats);
  });

  // ---- ORGANIZATIONS ----
  router.get('/orgs', requireAuth, async (req: AuthedRequest, res) => {
    const orgs = await db.findOrganizationsForUser(req.authUser!.id);
    const enriched = orgs.map((org) => {
      const onlineIds = getOnlineUserIds(org.id);
      return {
        ...org,
        members: org.members.map((m) => ({
          ...m,
          online: onlineIds.has(m.userId),
        })),
      };
    });
    res.json({ organizations: enriched });
  });

  router.post('/orgs', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = sanitizeString(req.body?.name, 100);
    const supportEmail = sanitizeString(req.body?.supportEmail, 160).toLowerCase() || user.email;
    const websiteUrl = sanitizeString(req.body?.websiteUrl, 250);
    const welcomeMessage =
      sanitizeString(req.body?.welcomeMessage, 300) || 'Hello! How can our support team help you today?';
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(req.body?.accentColor || '') ? req.body.accentColor : '#2563EB';

    if (!name || !isValidEmail(supportEmail)) {
      res.status(400).json({ error: 'Organization name and a valid support email are required.' });
      return;
    }

    const orgId = crypto.randomUUID();
    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40);
    const slug = `${slugBase || 'org'}-${orgId.slice(0, 6)}`;
    const now = new Date().toISOString();

    const org: Organization = {
      id: orgId,
      name,
      slug,
      supportEmail,
      websiteUrl,
      welcomeMessage,
      accentColor,
      adminId: user.id,
      members: [
        {
          userId: user.id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl,
          specialty: user.specialty,
          role: 'admin',
          joinedAt: now,
        },
      ],
      createdAt: now,
    };

    await db.createOrganization(org);
    await db.updateUser(user.id, { accountMode: 'admin' });
    await logOrgActivity({
      orgId,
      actorId: user.id,
      actorName: user.name,
      actorRole: 'admin',
      action: 'organization_created',
      entityType: 'organization',
      entityId: orgId,
      details: `Created organization "${name}"`,
    });

    res.status(201).json({ organization: org });
  });

  router.get('/orgs/:orgId', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === req.authUser!.id || org.members.some((m) => m.userId === req.authUser!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const onlineIds = getOnlineUserIds(org.id);
    res.json({
      organization: {
        ...org,
        members: org.members.map((m) => ({ ...m, online: onlineIds.has(m.userId) })),
      },
    });
  });

  router.patch('/orgs/:orgId', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    if (org.adminId !== req.authUser!.id) {
      res.status(403).json({ error: 'Only the organization admin can update settings.' });
      return;
    }

    const patch: Partial<Organization> = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      patch.name = sanitizeString(req.body.name, 100);
    }
    if (typeof req.body?.supportEmail === 'string' && isValidEmail(req.body.supportEmail.trim())) {
      patch.supportEmail = req.body.supportEmail.trim().toLowerCase();
    }
    if (typeof req.body?.websiteUrl === 'string') {
      patch.websiteUrl = sanitizeString(req.body.websiteUrl, 250);
    }
    if (typeof req.body?.welcomeMessage === 'string' && req.body.welcomeMessage.trim()) {
      patch.welcomeMessage = sanitizeString(req.body.welcomeMessage, 300);
    }
    if (typeof req.body?.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.accentColor)) {
      patch.accentColor = req.body.accentColor;
    }

    const updated = await db.updateOrganization(org.id, patch);
    await logOrgActivity({
      orgId: org.id,
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: 'admin',
      action: 'organization_updated',
      entityType: 'organization',
      entityId: org.id,
      details: `Updated organization settings`,
    });
    res.json({ organization: updated });
  });

  router.delete('/orgs/:orgId/members/:memberId', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    if (org.adminId !== req.authUser!.id) {
      res.status(403).json({ error: 'Only the organization admin can remove agents.' });
      return;
    }
    if (req.params.memberId === org.adminId) {
      res.status(400).json({ error: 'The organization admin cannot be removed.' });
      return;
    }

    const targetMember = org.members.find((m) => m.userId === req.params.memberId);
    if (!targetMember) {
      res.status(404).json({ error: 'Agent not found in this organization.' });
      return;
    }

    const updatedMembers = org.members.filter((m) => m.userId !== req.params.memberId);
    const updatedOrg = await db.updateOrganization(org.id, { members: updatedMembers });

    // Unassign open tickets held by removed agent
    const orgTickets = await db.findTicketsByOrg(org.id);
    for (const t of orgTickets) {
      if (t.status === 'open' && t.assignedAgentId === req.params.memberId) {
        await db.updateTicket(t.id, { assignedAgentId: null, assignedAgentName: null });
      }
    }

    await logOrgActivity({
      orgId: org.id,
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: 'admin',
      action: 'agent_removed',
      entityType: 'agent',
      entityId: req.params.memberId,
      details: `Removed agent ${targetMember.name} (${targetMember.email}) from ${org.name}`,
    });

    getIO()?.to(`org:${org.id}`).emit('org:updated', updatedOrg);
    res.json({ organization: updatedOrg });
  });

  // ---- INVITATIONS ----
  router.get('/invitations/me', requireAuth, async (req: AuthedRequest, res) => {
    const invitations = await db.findInvitationsForEmail(req.authUser!.email);
    res.json({ invitations });
  });

  router.get('/orgs/:orgId/invitations', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    if (org.adminId !== req.authUser!.id) {
      res.status(403).json({ error: 'Only admins can view organization invitations.' });
      return;
    }
    const invitations = await db.findInvitationsForOrg(org.id);
    res.json({ invitations });
  });

  router.post('/orgs/:orgId/invitations', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    if (org.adminId !== req.authUser!.id) {
      res.status(403).json({ error: 'Only admins can invite agents.' });
      return;
    }

    const invitedEmail = sanitizeString(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(invitedEmail)) {
      res.status(400).json({ error: 'A valid agent email address is required.' });
      return;
    }

    if (org.members.some((m) => m.email.toLowerCase() === invitedEmail)) {
      res.status(409).json({ error: 'This user is already a member of the organization.' });
      return;
    }

    const existingInvites = await db.findInvitationsForOrg(org.id);
    if (existingInvites.some((i) => i.invitedEmail.toLowerCase() === invitedEmail && i.status === 'pending')) {
      res.status(409).json({ error: 'A pending invitation already exists for this email.' });
      return;
    }

    const invitation: Invitation = {
      id: crypto.randomUUID(),
      orgId: org.id,
      orgName: org.name,
      invitedEmail,
      invitedByUserId: req.authUser!.id,
      invitedByName: req.authUser!.name,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    await db.createInvitation(invitation);

    await logOrgActivity({
      orgId: org.id,
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: 'admin',
      action: 'agent_invited',
      entityType: 'invitation',
      entityId: invitation.id,
      details: `Invited ${invitedEmail} to join ${org.name}`,
    });

    const targetUser = await db.findUserByEmail(invitedEmail);
    if (targetUser) {
      await notifyUser({
        userId: targetUser.id,
        orgId: org.id,
        type: 'invitation',
        title: `Invitation to ${org.name}`,
        message: `${req.authUser!.name} invited you to join ${org.name} as a support agent.`,
        linkId: invitation.id,
      });
    }

    res.status(201).json({ invitation });
  });

  router.post('/invitations/:invId/respond', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const inv = await db.findInvitationById(req.params.invId);
    if (!inv) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    if (inv.invitedEmail.toLowerCase() !== user.email.toLowerCase()) {
      res.status(403).json({ error: 'This invitation does not belong to your account.' });
      return;
    }
    if (inv.status !== 'pending') {
      res.status(400).json({ error: `Invitation has already been ${inv.status}.` });
      return;
    }

    const action = req.body?.action;
    if (action !== 'accept' && action !== 'decline') {
      res.status(400).json({ error: 'Action must be "accept" or "decline".' });
      return;
    }

    const now = new Date().toISOString();
    const updatedInv = await db.updateInvitation(inv.id, {
      status: action === 'accept' ? 'accepted' : 'declined',
      respondedAt: now,
    });

    if (action === 'accept') {
      const org = await db.findOrganizationById(inv.orgId);
      if (org && !org.members.some((m) => m.userId === user.id)) {
        const updatedMembers = [
          ...org.members,
          {
            userId: user.id,
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            specialty: user.specialty,
            role: 'agent' as const,
            joinedAt: now,
          },
        ];
        const updatedOrg = await db.updateOrganization(org.id, { members: updatedMembers });
        getIO()?.to(`org:${org.id}`).emit('org:updated', updatedOrg);
      }
      if (user.accountMode === 'unset') {
        await db.updateUser(user.id, { accountMode: 'agent' });
      }
      await logOrgActivity({
        orgId: inv.orgId,
        actorId: user.id,
        actorName: user.name,
        actorRole: 'agent',
        action: 'invitation_accepted',
        entityType: 'invitation',
        entityId: inv.id,
        details: `${user.name} accepted invitation and joined as agent`,
      });
    } else {
      await logOrgActivity({
        orgId: inv.orgId,
        actorId: user.id,
        actorName: user.name,
        actorRole: 'agent',
        action: 'invitation_declined',
        entityType: 'invitation',
        entityId: inv.id,
        details: `${user.name} declined invitation`,
      });
    }

    res.json({ invitation: updatedInv });
  });

  // ---- TICKETS (ORG WORKSPACE) ----
  router.get('/orgs/:orgId/tickets', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const member = org.members.find((m) => m.userId === user.id);
    if (!member && org.adminId !== user.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    let tickets = await db.findTicketsByOrg(org.id);

    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const priorityFilter = typeof req.query.priority === 'string' ? req.query.priority : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : '';
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : '';
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'all';

    // Agent personal ticket scope: only active/open tickets assigned to them or collaborating
    if (scope === 'agent_assigned') {
      tickets = tickets.filter(
        (t) =>
          t.status === 'open' &&
          (t.assignedAgentId === user.id || t.collaboratorIds.includes(user.id))
      );
    }

    if (statusFilter === 'open' || statusFilter === 'resolved') {
      tickets = tickets.filter((t) => t.status === statusFilter);
    }
    if (['low', 'medium', 'high', 'urgent'].includes(priorityFilter)) {
      tickets = tickets.filter((t) => t.priority === priorityFilter);
    }
    if (fromDate) {
      tickets = tickets.filter((t) => t.createdAt.slice(0, 10) >= fromDate);
    }
    if (toDate) {
      tickets = tickets.filter((t) => t.createdAt.slice(0, 10) <= toDate);
    }
    if (search) {
      tickets = tickets.filter(
        (t) =>
          t.subject.toLowerCase().includes(search) ||
          t.ticketNumber.toLowerCase().includes(search) ||
          t.customerName.toLowerCase().includes(search) ||
          t.customerEmail.toLowerCase().includes(search)
      );
    }

    res.json({ tickets });
  });

  router.post('/orgs/:orgId/tickets', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === user.id || org.members.some((m) => m.userId === user.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const subject = sanitizeString(req.body?.subject, 200);
    const customerName = sanitizeString(req.body?.customerName, 100);
    const customerEmail = sanitizeString(req.body?.customerEmail, 160).toLowerCase();
    const messageBody = sanitizeString(req.body?.message, 4000);
    const priority: TicketPriority = ['low', 'medium', 'high', 'urgent'].includes(req.body?.priority)
      ? req.body.priority
      : 'medium';
    const assignedAgentId =
      typeof req.body?.assignedAgentId === 'string' && req.body.assignedAgentId
        ? req.body.assignedAgentId
        : null;
    const attachments = sanitizeAttachments(req.body?.attachments);

    if (!subject || !customerName || !isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Subject, customer name, and valid customer email are required.' });
      return;
    }

    const existingCount = await db.countTicketsByOrg(org.id);
    const now = new Date().toISOString();
    const assignedMember = assignedAgentId ? org.members.find((m) => m.userId === assignedAgentId) : null;

    const ticket: Ticket = {
      id: crypto.randomUUID(),
      ticketNumber: `PD-${1001 + existingCount}`,
      orgId: org.id,
      subject,
      status: 'open',
      priority,
      customerName,
      customerEmail,
      customerToken: crypto.randomUUID(),
      source: 'portal',
      assignedAgentId: assignedMember ? assignedMember.userId : null,
      assignedAgentName: assignedMember ? assignedMember.name : null,
      collaboratorIds: [],
      firstResponseAt: null,
      resolvedAt: null,
      csatScore: null,
      csatFeedback: null,
      lastMessagePreview: messageBody.slice(0, 120),
      createdAt: now,
      updatedAt: now,
    };

    await db.createTicket(ticket);

    if (messageBody || attachments.length > 0) {
      const msg: TicketMessage = {
        id: crypto.randomUUID(),
        ticketId: ticket.id,
        orgId: org.id,
        senderId: user.id,
        senderName: user.name,
        senderRole: org.adminId === user.id ? 'admin' : 'agent',
        body: messageBody,
        attachments,
        createdAt: now,
      };
      await db.createTicketMessage(msg);
    }

    await logOrgActivity({
      orgId: org.id,
      actorId: user.id,
      actorName: user.name,
      actorRole: org.adminId === user.id ? 'admin' : 'agent',
      action: 'ticket_created',
      entityType: 'ticket',
      entityId: ticket.id,
      details: `Created ticket ${ticket.ticketNumber}: ${subject}`,
    });

    getIO()?.to(`org:${org.id}`).emit('ticket:created', ticket);
    res.status(201).json({ ticket });
  });

  router.get('/tickets/:ticketId', requireAuth, async (req: AuthedRequest, res) => {
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const org = await db.findOrganizationById(ticket.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === req.authUser!.id || org.members.some((m) => m.userId === req.authUser!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const messages = await db.findTicketMessages(ticket.id, true);
    res.json({ ticket, messages });
  });

  router.patch('/tickets/:ticketId', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const org = await db.findOrganizationById(ticket.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const member = org.members.find((m) => m.userId === user.id);
    if (!member && org.adminId !== user.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const actorRole = org.adminId === user.id ? 'admin' : 'agent';
    const now = new Date().toISOString();
    const patch: Partial<Ticket> = { updatedAt: now };
    const logDetails: string[] = [];

    if (req.body?.priority && ['low', 'medium', 'high', 'urgent'].includes(req.body.priority)) {
      if (req.body.priority !== ticket.priority) {
        patch.priority = req.body.priority;
        logDetails.push(`priority set to ${req.body.priority}`);
      }
    }

    if (req.body?.assignedAgentId !== undefined) {
      const targetId = req.body.assignedAgentId ? String(req.body.assignedAgentId) : null;
      if (targetId) {
        const targetMember = org.members.find((m) => m.userId === targetId);
        if (!targetMember) {
          res.status(400).json({ error: 'Target agent is not a member of this organization.' });
          return;
        }
        patch.assignedAgentId = targetMember.userId;
        patch.assignedAgentName = targetMember.name;
        logDetails.push(`assigned to ${targetMember.name}`);
        if (targetMember.userId !== user.id) {
          await notifyUser({
            userId: targetMember.userId,
            orgId: org.id,
            type: 'ticket_assigned',
            title: `Ticket ${ticket.ticketNumber} assigned`,
            message: `${user.name} assigned "${ticket.subject}" to you.`,
            linkId: ticket.id,
          });
        }
      } else {
        patch.assignedAgentId = null;
        patch.assignedAgentName = null;
        logDetails.push('unassigned agent');
      }
    }

    let newlyResolved = false;
    if (req.body?.status === 'open' || req.body?.status === 'resolved') {
      if (req.body.status !== ticket.status) {
        patch.status = req.body.status;
        if (req.body.status === 'resolved') {
          patch.resolvedAt = now;
          newlyResolved = true;
          logDetails.push('marked as resolved');
        } else {
          patch.resolvedAt = null;
          logDetails.push('reopened ticket');
        }
      }
    }

    const updatedTicket = await db.updateTicket(ticket.id, patch);

    if (newlyResolved) {
      const sysMsg: TicketMessage = {
        id: crypto.randomUUID(),
        ticketId: ticket.id,
        orgId: org.id,
        senderId: user.id,
        senderName: user.name,
        senderRole: 'system',
        body: `Conversation ended — ${user.name} marked this ticket as Resolved.`,
        attachments: [],
        createdAt: now,
      };
      await db.createTicketMessage(sysMsg);
      getIO()?.to(`ticket:${ticket.id}`).emit('ticket:message', sysMsg);
      getIO()?.to(`ticket:${ticket.id}`).emit('ticket:resolved', updatedTicket);
    }

    if (logDetails.length > 0) {
      await logOrgActivity({
        orgId: org.id,
        actorId: user.id,
        actorName: user.name,
        actorRole,
        action: newlyResolved ? 'ticket_resolved' : 'ticket_updated',
        entityType: 'ticket',
        entityId: ticket.id,
        details: `${ticket.ticketNumber}: ${logDetails.join(', ')}`,
      });
    }

    getIO()?.to(`org:${org.id}`).emit('ticket:updated', updatedTicket);
    getIO()?.to(`ticket:${ticket.id}`).emit('ticket:updated', updatedTicket);

    res.json({ ticket: updatedTicket });
  });

  router.post('/tickets/:ticketId/invite-agent', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const org = await db.findOrganizationById(ticket.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === user.id || org.members.some((m) => m.userId === user.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const agentId = sanitizeString(req.body?.agentId, 100);
    const targetMember = org.members.find((m) => m.userId === agentId);
    if (!targetMember) {
      res.status(404).json({ error: 'Agent not found in this organization.' });
      return;
    }

    const collaborators = Array.from(new Set([...ticket.collaboratorIds, targetMember.userId]));
    const now = new Date().toISOString();
    const updatedTicket = await db.updateTicket(ticket.id, {
      collaboratorIds: collaborators,
      updatedAt: now,
    });

    const sysMsg: TicketMessage = {
      id: crypto.randomUUID(),
      ticketId: ticket.id,
      orgId: org.id,
      senderId: user.id,
      senderName: user.name,
      senderRole: 'system',
      body: `${user.name} added ${targetMember.name} to this ticket conversation.`,
      attachments: [],
      isInternal: true,
      createdAt: now,
    };
    await db.createTicketMessage(sysMsg);

    await notifyUser({
      userId: targetMember.userId,
      orgId: org.id,
      type: 'ticket_invited',
      title: `Invited to ${ticket.ticketNumber}`,
      message: `${user.name} invited you to collaborate on "${ticket.subject}".`,
      linkId: ticket.id,
    });

    await logOrgActivity({
      orgId: org.id,
      actorId: user.id,
      actorName: user.name,
      actorRole: org.adminId === user.id ? 'admin' : 'agent',
      action: 'ticket_agent_invited',
      entityType: 'ticket',
      entityId: ticket.id,
      details: `Added ${targetMember.name} to ${ticket.ticketNumber}`,
    });

    getIO()?.to(`ticket:${ticket.id}`).emit('ticket:message', sysMsg);
    getIO()?.to(`ticket:${ticket.id}`).emit('ticket:updated', updatedTicket);
    getIO()?.to(`org:${org.id}`).emit('ticket:updated', updatedTicket);

    res.json({ ticket: updatedTicket });
  });

  router.post('/tickets/:ticketId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const org = await db.findOrganizationById(ticket.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === user.id || org.members.some((m) => m.userId === user.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const body = sanitizeString(req.body?.body, 5000);
    const attachments = sanitizeAttachments(req.body?.attachments);
    const isInternal = Boolean(req.body?.isInternal);

    if (!body && attachments.length === 0) {
      res.status(400).json({ error: 'Message body or attachment is required.' });
      return;
    }

    if (ticket.status === 'resolved' && !isInternal) {
      res.status(400).json({ error: 'This ticket is resolved. Reopen it to send a reply to the customer.' });
      return;
    }

    const now = new Date().toISOString();
    const senderRole = org.adminId === user.id ? 'admin' : 'agent';
    const message: TicketMessage = {
      id: crypto.randomUUID(),
      ticketId: ticket.id,
      orgId: org.id,
      senderId: user.id,
      senderName: user.name,
      senderRole,
      body,
      attachments,
      isInternal,
      createdAt: now,
    };

    await db.createTicketMessage(message);

    const ticketPatch: Partial<Ticket> = {
      updatedAt: now,
      lastMessagePreview: body ? body.slice(0, 120) : `Sent ${attachments.length} attachment(s)`,
    };
    if (!isInternal && !ticket.firstResponseAt) {
      ticketPatch.firstResponseAt = now;
    }
    const updatedTicket = await db.updateTicket(ticket.id, ticketPatch);

    // Broadcast to ticket room (customers only receive non-internal messages via client filter, or split emit)
    if (!isInternal) {
      getIO()?.to(`ticket:${ticket.id}`).emit('ticket:message', message);
    } else {
      // Only emit internal notes to org members
      getIO()?.to(`org:${org.id}`).emit('ticket:internal_message', message);
    }
    getIO()?.to(`org:${org.id}`).emit('ticket:updated', updatedTicket);

    res.status(201).json({ message, ticket: updatedTicket });
  });

  // ---- TEAM CHAT ----
  router.get('/orgs/:orgId/team-messages', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === req.authUser!.id || org.members.some((m) => m.userId === req.authUser!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const messages = await db.findTeamMessages(org.id);
    res.json({ messages });
  });

  router.post('/orgs/:orgId/team-messages', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === user.id || org.members.some((m) => m.userId === user.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const body = sanitizeString(req.body?.body, 4000);
    const attachments = sanitizeAttachments(req.body?.attachments);
    if (!body && attachments.length === 0) {
      res.status(400).json({ error: 'Message text or attachment is required.' });
      return;
    }

    const msg: TeamMessage = {
      id: crypto.randomUUID(),
      orgId: org.id,
      senderId: user.id,
      senderName: user.name,
      senderRole: org.adminId === user.id ? 'admin' : 'agent',
      body,
      attachments,
      createdAt: new Date().toISOString(),
    };

    await db.createTeamMessage(msg);
    getIO()?.to(`team:${org.id}`).emit('team:message', msg);
    res.status(201).json({ message: msg });
  });

  // ---- ANALYTICS, ACTIVITY LOGS, NOTIFICATIONS ----
  router.get('/orgs/:orgId/analytics', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === req.authUser!.id || org.members.some((m) => m.userId === req.authUser!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const onlineIds = getOnlineUserIds(org.id);
    const analytics = await db.computeOrgAnalytics(org, onlineIds);
    res.json(analytics);
  });

  router.get('/orgs/:orgId/activity', requireAuth, async (req: AuthedRequest, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    const isMember = org.adminId === req.authUser!.id || org.members.some((m) => m.userId === req.authUser!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const logs = await db.findActivityLogs(org.id);
    res.json({ logs });
  });

  router.get('/notifications', requireAuth, async (req: AuthedRequest, res) => {
    const notifications = await db.findNotificationsForUser(req.authUser!.id);
    res.json({ notifications });
  });

  router.post('/notifications/read', requireAuth, async (req: AuthedRequest, res) => {
    const notificationId = typeof req.body?.id === 'string' ? req.body.id : undefined;
    await db.markNotificationsRead(req.authUser!.id, notificationId);
    res.json({ ok: true });
  });

  // ---- FILE UPLOADS (Authed user OR Widget customer with valid ticket/org) ----
  router.post('/upload', uploadMiddleware.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }
      const attachment = await storeUploadedFile(req.file);
      res.status(201).json({ attachment });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Upload failed.' });
    }
  });

  // ---- PUBLIC WIDGET ENDPOINTS (Customers / Support Seekers) ----
  router.get('/widget/org/:orgId', async (req, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Support organization not found.' });
      return;
    }
    const onlineIds = getOnlineUserIds(org.id);
    res.json({
      organization: {
        id: org.id,
        name: org.name,
        welcomeMessage: org.welcomeMessage,
        accentColor: org.accentColor,
        onlineAgentsCount: onlineIds.size,
      },
    });
  });

  router.post('/widget/org/:orgId/tickets', async (req, res) => {
    const org = await db.findOrganizationById(req.params.orgId);
    if (!org) {
      res.status(404).json({ error: 'Support organization not found.' });
      return;
    }

    const customerName = sanitizeString(req.body?.customerName, 100);
    const customerEmail = sanitizeString(req.body?.customerEmail, 160).toLowerCase();
    const subject = sanitizeString(req.body?.subject, 200);
    const messageBody = sanitizeString(req.body?.message, 4000);
    const priority: TicketPriority = ['low', 'medium', 'high', 'urgent'].includes(req.body?.priority)
      ? req.body.priority
      : 'medium';
    const attachments = sanitizeAttachments(req.body?.attachments);

    if (!customerName || !isValidEmail(customerEmail) || !subject || (!messageBody && attachments.length === 0)) {
      res.status(400).json({ error: 'Name, valid email, subject, and message are required.' });
      return;
    }

    const existingCount = await db.countTicketsByOrg(org.id);
    const now = new Date().toISOString();
    const customerToken = crypto.randomUUID();

    const ticket: Ticket = {
      id: crypto.randomUUID(),
      ticketNumber: `PD-${1001 + existingCount}`,
      orgId: org.id,
      subject,
      status: 'open',
      priority,
      customerName,
      customerEmail,
      customerToken,
      source: 'widget',
      assignedAgentId: null,
      assignedAgentName: null,
      collaboratorIds: [],
      firstResponseAt: null,
      resolvedAt: null,
      csatScore: null,
      csatFeedback: null,
      lastMessagePreview: messageBody ? messageBody.slice(0, 120) : 'Sent attachment',
      createdAt: now,
      updatedAt: now,
    };

    await db.createTicket(ticket);

    const firstMsg: TicketMessage = {
      id: crypto.randomUUID(),
      ticketId: ticket.id,
      orgId: org.id,
      senderId: `customer:${customerEmail}`,
      senderName: customerName,
      senderRole: 'customer',
      body: messageBody,
      attachments,
      createdAt: now,
    };
    await db.createTicketMessage(firstMsg);

    await logOrgActivity({
      orgId: org.id,
      actorId: `customer:${customerEmail}`,
      actorName: customerName,
      actorRole: 'customer',
      action: 'widget_ticket_created',
      entityType: 'ticket',
      entityId: ticket.id,
      details: `${customerName} opened ${ticket.ticketNumber} via live widget: "${subject}"`,
    });

    getIO()?.to(`org:${org.id}`).emit('ticket:created', ticket);

    // Notify org members
    for (const member of org.members) {
      await notifyUser({
        userId: member.userId,
        orgId: org.id,
        type: 'ticket_message',
        title: `New support ticket ${ticket.ticketNumber}`,
        message: `${customerName}: ${subject}`,
        linkId: ticket.id,
      });
    }

    res.status(201).json({ ticket, messages: [firstMsg], customerToken });
  });

  router.get('/widget/tickets/:ticketId', async (req, res) => {
    const token = sanitizeString(req.headers['x-customer-token'] || req.query.token, 120);
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket || !ticket.customerToken || ticket.customerToken !== token) {
      res.status(403).json({ error: 'Invalid ticket access token.' });
      return;
    }
    const messages = await db.findTicketMessages(ticket.id, false);
    res.json({ ticket, messages });
  });

  router.post('/widget/tickets/:ticketId/messages', async (req, res) => {
    const token = sanitizeString(req.headers['x-customer-token'], 120);
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket || !ticket.customerToken || ticket.customerToken !== token) {
      res.status(403).json({ error: 'Invalid ticket access token.' });
      return;
    }
    if (ticket.status === 'resolved') {
      res.status(400).json({ error: 'This conversation has been marked as resolved.' });
      return;
    }

    const body = sanitizeString(req.body?.body, 4000);
    const attachments = sanitizeAttachments(req.body?.attachments);
    if (!body && attachments.length === 0) {
      res.status(400).json({ error: 'Message text or attachment is required.' });
      return;
    }

    const now = new Date().toISOString();
    const message: TicketMessage = {
      id: crypto.randomUUID(),
      ticketId: ticket.id,
      orgId: ticket.orgId,
      senderId: `customer:${ticket.customerEmail}`,
      senderName: ticket.customerName,
      senderRole: 'customer',
      body,
      attachments,
      createdAt: now,
    };
    await db.createTicketMessage(message);

    const updatedTicket = await db.updateTicket(ticket.id, {
      updatedAt: now,
      lastMessagePreview: body ? body.slice(0, 120) : `Sent ${attachments.length} attachment(s)`,
    });

    getIO()?.to(`ticket:${ticket.id}`).emit('ticket:message', message);
    getIO()?.to(`org:${ticket.orgId}`).emit('ticket:updated', updatedTicket);

    if (ticket.assignedAgentId) {
      await notifyUser({
        userId: ticket.assignedAgentId,
        orgId: ticket.orgId,
        type: 'ticket_message',
        title: `Reply on ${ticket.ticketNumber}`,
        message: `${ticket.customerName}: ${body.slice(0, 80) || 'Attachment'}`,
        linkId: ticket.id,
      });
    }

    res.status(201).json({ message, ticket: updatedTicket });
  });

  router.post('/widget/tickets/:ticketId/csat', async (req, res) => {
    const token = sanitizeString(req.headers['x-customer-token'], 120);
    const ticket = await db.findTicketById(req.params.ticketId);
    if (!ticket || !ticket.customerToken || ticket.customerToken !== token) {
      res.status(403).json({ error: 'Invalid ticket access token.' });
      return;
    }

    const score = Number(req.body?.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      res.status(400).json({ error: 'Satisfaction score must be an integer between 1 and 5.' });
      return;
    }
    const feedback = sanitizeString(req.body?.feedback, 600);
    const updatedTicket = await db.updateTicket(ticket.id, {
      csatScore: score,
      csatFeedback: feedback || null,
    });

    await logOrgActivity({
      orgId: ticket.orgId,
      actorId: `customer:${ticket.customerEmail}`,
      actorName: ticket.customerName,
      actorRole: 'customer',
      action: 'csat_submitted',
      entityType: 'ticket',
      entityId: ticket.id,
      details: `Rated ${ticket.ticketNumber} ${score}/5${feedback ? `: "${feedback}"` : ''}`,
    });

    getIO()?.to(`org:${ticket.orgId}`).emit('ticket:updated', updatedTicket);
    getIO()?.to(`ticket:${ticket.id}`).emit('ticket:updated', updatedTicket);
    res.json({ ticket: updatedTicket });
  });

  return router;
}
