# PulseDesk — Real-Time Customer Support Platform

PulseDesk is a full-stack, real-time customer support platform built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **Socket.IO**, **MongoDB Atlas (Mongoose)**, **Zustand**, **Axios**, **Cloudinary**, and **Recharts**. It supports role-based workflows for **Organization Admins**, **Individual Agents**, and **External Support Seekers** via an embeddable JavaScript live chat widget.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Web & Embed Clients"]
    ReactApp["React + Vite + Zustand UI\n(Admin Console & Agent Portal)"]
    WidgetScript["External Website\n(<script src='/widget.js'>)"]
    WidgetFrame["Embeddable Chat Frame\n(/widget-embed?org=...)"]
    WidgetScript --> WidgetFrame
  end

  subgraph Server["Node.js + Express Server (Port 3000)"]
    REST["REST API (/api/*)\nJWT + Google OAuth + Clerk"]
    WS["Socket.IO Server\nRooms: org, team, ticket, user"]
    Upload["File Upload Service\nMulter -> Cloudinary / Local"]
  end

  subgraph Storage["Persistence & Media"]
    Mongo["MongoDB Atlas\n(Mongoose Models)"]
    Cloudinary["Cloudinary CDN\n(Screenshots & Documents)"]
  end

  ReactApp <-->|Axios + Bearer/Cookie| REST
  ReactApp <-->|WebSocket| WS
  WidgetFrame <-->|x-customer-token| REST
  WidgetFrame <-->|WebSocket| WS
  REST --> Mongo
  REST --> Upload --> Cloudinary
```

---

## Key Workflows

### 1. Authentication & Workspace Onboarding
- Sign in or register via **JWT Email/Password**, **Google OAuth**, or **Clerk** (when configured).
- Upon first sign-in, choose one of two workspace paths:
  1. **Individual Agent**: View personal metrics, inspect pending organization invitations, accept/decline invites, and click any joined organization card to go **Online** and handle assigned tickets.
  2. **Create Organization (Admin)**: Configure organization details and launch the Admin Console.

### 2. Organization Admin View
- **Dashboard Overview**: Real-time KPIs (`Open Tickets`, `Resolved Tickets`, `Average Response Time`, `Satisfaction Rate`) and active ticket queue with one-click agent assignment.
- **Ticket Management**: Search and filter by status (`open`, `resolved`), priority (`low`, `medium`, `high`, `urgent`), and date range; assign agents, collaborate via internal notes, upload attachments, and resolve conversations.
- **Agent Management**: Invite agents by email, inspect individual agent performance profiles, monitor live Online/Offline presence, and remove agents.
- **Advanced Analytics**: Recharts visualizations for Ticket Volume trends (`opened` vs `resolved`), priority breakdown, SLA response/resolution times, and per-agent performance.
- **Team Collaboration**: Real-time internal team chat channel with file attachments.
- **Activity Logs**: Chronological audit log of who changed what and when.
- **Embeddable Live Chat Widget**: Generate a ready-to-paste `<script>` tag and customize welcome message and accent color.

### 3. Individual Agent View
- **Profile & Metrics**: Personal details plus live calculated Average Response Time, Resolution Time, Resolution Rate, Ticket Volume, and CSAT.
- **Org Invitations & Joined Orgs**: Accept or decline invitations; click any joined organization card to go online.
- **Ticket Handling**: Reply in real time, attach screenshots/documents, invite additional org agents into the ticket chat, and change status (`Open` / `Resolved`). Marking a ticket `Resolved` ends the customer conversation and clears it from the active Agent Tickets queue.

### 4. Support Seekers (Embeddable Live Chat Widget)
Embed on any external website:
```html
<script src="https://YOUR_APP_URL/widget.js" data-org="ORGANIZATION_ID" async></script>
```
Visitors can open a ticket, upload screenshots/documents, chat live with agents over WebSockets, and submit a 1–5 CSAT rating once resolved.

---

## Screenshots

### Admin Analytics & Dashboard
![PulseDesk Admin Dashboard](src/assets/images/pulsedesk_admin_dashboard_1797170055245.jpg)

### Agent Workspace & Live Chat Widget
![PulseDesk Agent Live Chat](src/assets/images/pulsedesk_agent_live_chat_1797170054661.jpg)

---

## Environment Variables (`.env.example`)

```env
# APP_URL: Public URL where PulseDesk is hosted
APP_URL=

# Database (MongoDB Atlas)
MONGODB_URI=

# Authentication (JWT, Google OAuth, Clerk)
JWT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
VITE_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# File Uploads (Cloudinary)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

For local development, copy `.env.example` to `.env` in the project root (`Copy-Item .env.example .env` in PowerShell) and fill in the values. The server loads `.env`; it does not load `.env.example`. To enable Google sign-in, set both Google credentials and add `http://localhost:3000/api/auth/google/callback` as an authorized redirect URI in Google Cloud, then restart the server. Keep real credentials out of `.env.example`.

> **Note:** When `MONGODB_URI` or `CLOUDINARY_*` are omitted in local development, PulseDesk automatically persists data to `.pulsedesk-data/store.json` and uploaded files to `/uploads` with no sample/seed data injected.

---

## Database Schema Documentation (MongoDB / Mongoose)

| Collection | Key Fields | Purpose |
|---|---|---|
| `users` | `_id`, `name`, `email`, `passwordHash`, `avatarUrl`, `bio`, `specialty`, `accountMode` (`unset`\|`agent`\|`admin`), `authProvider`, `createdAt` | User accounts and role mode |
| `organizations` | `_id`, `name`, `slug`, `supportEmail`, `websiteUrl`, `welcomeMessage`, `accentColor`, `adminId`, `members[]` (`userId`, `role`, `joinedAt`), `createdAt` | Support organizations & memberships |
| `invitations` | `_id`, `orgId`, `orgName`, `invitedEmail`, `invitedByUserId`, `status` (`pending`\|`accepted`\|`declined`), `createdAt`, `respondedAt` | Agent invitations per org |
| `tickets` | `_id`, `ticketNumber`, `orgId`, `subject`, `status` (`open`\|`resolved`), `priority` (`low`\|`medium`\|`high`\|`urgent`), `customerName`, `customerEmail`, `customerToken`, `assignedAgentId`, `collaboratorIds[]`, `firstResponseAt`, `resolvedAt`, `csatScore`, `csatFeedback`, `createdAt`, `updatedAt` | Support tickets & SLA timestamps |
| `ticketmessages` | `_id`, `ticketId`, `orgId`, `senderId`, `senderName`, `senderRole`, `body`, `attachments[]`, `isInternal`, `createdAt` | Customer-agent chat & internal notes |
| `teammessages` | `_id`, `orgId`, `senderId`, `senderName`, `senderRole`, `body`, `attachments[]`, `createdAt` | Internal team collaboration chat |
| `activitylogs` | `_id`, `orgId`, `actorId`, `actorName`, `actorRole`, `action`, `entityType`, `entityId`, `details`, `createdAt` | Audit trail of all workspace mutations |
| `notifications` | `_id`, `userId`, `orgId`, `type`, `title`, `message`, `linkId`, `read`, `createdAt` | Real-time user alerts |

---

## REST API Documentation

All authenticated endpoints accept either an `HttpOnly` session cookie or `Authorization: Bearer <jwt>`.

### Authentication & Profile
- `GET /api/auth/config` — Returns enabled auth providers (`googleOAuthEnabled`, `clerkEnabled`).
- `POST /api/auth/register` — `{ name, email, password }` → Creates user & returns `{ user, token }`.
- `POST /api/auth/login` — `{ email, password }` → Authenticates user & returns `{ user, token }`.
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/me` — Returns current authenticated `{ user, token }`.
- `GET /api/auth/google/url` — Returns Google OAuth consent URL.
- `GET /api/auth/google/callback` — Exchanges OAuth code and establishes session.
- `POST /api/auth/clerk` — `{ sessionId }` → Verifies Clerk session and issues PulseDesk JWT.
- `PATCH /api/auth/profile` — Updates `{ name, bio, specialty, avatarUrl, accountMode }`.
- `GET /api/agent/stats` — Returns personal agent performance metrics across joined orgs.

### Organizations & Invitations
- `GET /api/orgs` — Lists organizations where user is admin or member.
- `POST /api/orgs` — `{ name, supportEmail, websiteUrl, welcomeMessage, accentColor }` → Creates org & sets user as admin.
- `GET /api/orgs/:orgId` — Returns org details with live member online status.
- `PATCH /api/orgs/:orgId` — Admin updates org/widget settings.
- `DELETE /api/orgs/:orgId/members/:memberId` — Admin removes an agent from the organization.
- `GET /api/invitations/me` — Lists invitations for the current user's email.
- `GET /api/orgs/:orgId/invitations` — Admin lists sent org invitations.
- `POST /api/orgs/:orgId/invitations` — Admin `{ email }` invites an agent.
- `POST /api/invitations/:invId/respond` — `{ action: 'accept' | 'decline' }`.

### Tickets & Messaging
- `GET /api/orgs/:orgId/tickets` — Query filters: `status`, `priority`, `search`, `fromDate`, `toDate`, `scope=agent_assigned`.
- `POST /api/orgs/:orgId/tickets` — Creates a ticket from the internal portal.
- `GET /api/tickets/:ticketId` — Fetches ticket metadata and full message history.
- `PATCH /api/tickets/:ticketId` — Updates `{ assignedAgentId, priority, status }`. Resolving ends conversation & logs audit event.
- `POST /api/tickets/:ticketId/invite-agent` — `{ agentId }` adds another org agent to the ticket chat.
- `POST /api/tickets/:ticketId/messages` — `{ body, attachments, isInternal }` sends a reply or internal note.

### Team Chat, Analytics, Activity & Uploads
- `GET /api/orgs/:orgId/team-messages` — Fetches internal team chat history.
- `POST /api/orgs/:orgId/team-messages` — `{ body, attachments }` posts to internal team chat.
- `GET /api/orgs/:orgId/analytics` — Computes live ticket volume, response/resolution SLA, CSAT, and per-agent breakdown.
- `GET /api/orgs/:orgId/activity` — Lists organization audit logs.
- `GET /api/notifications` & `POST /api/notifications/read` — Fetches and marks notifications read.
- `POST /api/upload` — `multipart/form-data` (`file`) uploads screenshot/document via Cloudinary or local storage.

### Public Embeddable Widget Endpoints
- `GET /widget.js` — Serves standalone JavaScript widget loader.
- `GET /api/widget/org/:orgId` — Public org widget configuration & online agent count.
- `POST /api/widget/org/:orgId/tickets` — Support seeker creates a ticket and receives `{ ticket, messages, customerToken }`.
- `GET /api/widget/tickets/:ticketId` — Requires `x-customer-token` header; returns public ticket thread.
- `POST /api/widget/tickets/:ticketId/messages` — Requires `x-customer-token`; sends customer message.
- `POST /api/widget/tickets/:ticketId/csat` — Requires `x-customer-token`; `{ score, feedback }` records CSAT rating.

---

## WebSocket (Socket.IO) Event Documentation

Clients authenticate during handshake via `auth: { token }` (staff) or `auth: { customerToken }` (widget visitors).

### Client → Server Events
| Event | Payload | Description |
|---|---|---|
| `org:join` | `{ orgId, goOnline }` | Joins `org:${orgId}` and `team:${orgId}` rooms; marks agent online if `goOnline !== false` |
| `org:leave` | `{ orgId }` | Leaves org/team rooms and marks agent offline |
| `ticket:join` | `{ ticketId, customerToken? }` | Joins `ticket:${ticketId}` room after verifying org membership or customer token |
| `ticket:leave` | `{ ticketId }` | Leaves ticket conversation room |
| `ticket:typing` | `{ ticketId, senderName, isTyping }` | Broadcasts typing state to other participants in the ticket room |

### Server → Client Events
| Event | Room | Payload |
|---|---|---|
| `org:presence` | `org:${orgId}` | `{ orgId, onlineUserIds: string[] }` |
| `org:updated` | `org:${orgId}` | Updated `Organization` object |
| `ticket:created` | `org:${orgId}` | Newly created `Ticket` |
| `ticket:updated` | `org:${orgId}`, `ticket:${ticketId}` | Updated `Ticket` (assignment, priority, CSAT, status) |
| `ticket:resolved` | `ticket:${ticketId}` | Resolved `Ticket` (locks customer composer & displays CSAT form) |
| `ticket:message` | `ticket:${ticketId}` | New public `TicketMessage` |
| `ticket:internal_message` | `org:${orgId}` | New internal team note on a ticket |
| `ticket:typing` | `ticket:${ticketId}` | `{ ticketId, senderName, isTyping }` |
| `team:message` | `team:${orgId}` | New `TeamMessage` in team collaboration channel |
| `activity:logged` | `org:${orgId}` | New `ActivityLog` entry |
| `notification:new` | `user:${userId}` | New `AppNotification` alert |

---

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm start
```
