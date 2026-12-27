<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&height=220&color=0:6366F1,50:8B5CF6,100:06B6D4&text=PulseDesk&fontColor=ffffff&fontSize=64&fontAlignY=38&desc=Real-time%20support%20%E2%80%A2%20Team%20collaboration%20%E2%80%A2%20SLA%20analytics&descAlignY=60&descSize=18" alt="PulseDesk banner" width="100%" />

<br />

**The shared command center for modern support teams.**
Live agent conversations, internal collaboration, customer feedback, and SLA analytics, all in one workspace.

<br />

[![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)

<br />

[**✨ Features**](#-features) &nbsp;•&nbsp;
[**🖼️ Screenshots**](#️-screenshots) &nbsp;•&nbsp;
[**🧩 Widget**](#-embeddable-chat-widget) &nbsp;•&nbsp;
[**🏗️ Architecture**](#️-architecture) &nbsp;•&nbsp;
[**📡 API**](#-rest-api) &nbsp;•&nbsp;
[**⚡ Quick Start**](#-quick-start)

</div>

<br />

---

## 🚀 Why PulseDesk?

Three workspaces, one platform, all in real time.

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>🛡️ Organization Admin</h3>
      Live KPIs, ticket assignment, agent management, analytics, audit logs, and widget configuration.
    </td>
    <td width="33%" valign="top">
      <h3>🎧 Support Agent</h3>
      Personal performance, organization invitations, real-time ticket conversations, and live presence.
    </td>
    <td width="33%" valign="top">
      <h3>💬 Support Seeker</h3>
      Embeddable chat, file attachments, live responses, resolved-ticket status, and CSAT feedback.
    </td>
  </tr>
</table>

> [!TIP]
> Sign in with **JWT email/password**, **Google OAuth**, or **Clerk**. Pick whichever fits your stack.

---

## ✨ Features

### 🔐 Authentication & Onboarding
- Sign in or register with **JWT Email/Password**, **Google OAuth**, or **Clerk** (when configured).
- On first sign-in, choose your path:
  - 🧑‍💻 **Individual Agent**: view personal metrics, accept or decline organization invites, and click any joined organization card to go **Online** and handle assigned tickets.
  - 🏢 **Create Organization (Admin)**: configure your organization and launch the Admin Console.

### 🛡️ Organization Admin

| | Capability |
|:--|:--|
| 📊 **Dashboard** | Real-time KPIs (`Open Tickets`, `Resolved Tickets`, `Average Response Time`, `Satisfaction Rate`) and an active ticket queue with one-click agent assignment |
| 🎫 **Ticket Management** | Search and filter by status (`open`, `resolved`), priority (`low`, `medium`, `high`, `urgent`), and date range. Assign agents, collaborate via internal notes, upload attachments, and resolve conversations |
| 👥 **Agent Management** | Invite agents by email, inspect performance profiles, monitor live Online/Offline presence, and remove agents |
| 📈 **Advanced Analytics** | Recharts visualizations for ticket volume (`opened` vs `resolved`), priority breakdown, SLA response/resolution times, and per-agent performance |
| 💬 **Team Collaboration** | Real-time internal team chat channel with file attachments |
| 🧾 **Activity Logs** | Chronological audit log of who changed what, and when |
| 🧩 **Chat Widget** | Generate a ready-to-paste `<script>` tag and customize the welcome message and accent color |

### 🎧 Individual Agent
- **Profile & Metrics**: personal details plus live Average Response Time, Resolution Time, Resolution Rate, Ticket Volume, and CSAT.
- **Invitations & Joined Orgs**: accept or decline invites, then click any organization card to go online.
- **Ticket Handling**: reply in real time, attach screenshots/documents, invite additional org agents into the chat, and switch status between `Open` and `Resolved`.

> [!NOTE]
> Marking a ticket **Resolved** ends the customer conversation and clears it from the active Agent Tickets queue.

---

## 🖼️ Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>📊 Admin Dashboard</strong><br /><br />
      <img src="src/assets/images/dashboard.JPG" alt="PulseDesk admin dashboard" />
    </td>
    <td align="center" width="50%">
      <strong>🎫 Ticket Workspace</strong><br /><br />
      <img src="src/assets/images/tickets.JPG" alt="PulseDesk ticket workspace" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>📈 Analytics & Performance</strong><br /><br />
      <img src="src/assets/images/analytics.JPG" alt="PulseDesk analytics dashboard" />
    </td>
    <td align="center" width="50%">
      <strong>🧩 Embeddable Live Chat Widget</strong><br /><br />
      <img src="src/assets/images/embeded%20Widget.JPG" alt="PulseDesk embeddable live chat widget" />
    </td>
  </tr>
</table>

---

## 🧩 Embeddable Chat Widget

Drop one line into any website and your visitors can talk to your team instantly.

```html
<script src="https://YOUR_APP_URL/widget.js" data-org="ORGANIZATION_ID" async></script>
```

Visitors can:

- 🎟️ Open a ticket
- 📎 Upload screenshots and documents
- ⚡ Chat live with agents over WebSockets
- ⭐ Submit a **1-5 CSAT rating** once their ticket is resolved

---

## 🏗️ Architecture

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

### 🧰 Tech Stack

| Layer | Technologies |
|:--|:--|
| **Frontend** | React, Vite, TypeScript, Tailwind CSS, Zustand, Axios, Recharts |
| **Backend** | Node.js, Express, Socket.IO, Multer |
| **Database** | MongoDB Atlas (Mongoose) |
| **Media** | Cloudinary (with local fallback) |
| **Auth** | JWT, Google OAuth, Clerk |

---

## ⚡ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev
```

**Production build**

```bash
npm run build
npm start
```

### 🔧 Environment Variables

Create a `.env` file in the project root (for example, `New-Item .env` in PowerShell) and fill in the values below. The server loads it automatically.

```env
# Public backend URL (Render service URL)
APP_URL=

# Public frontend URL (Vercel deployment URL)
FRONTEND_URL=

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

For the Vercel project, set `VITE_API_URL` to the public backend URL (the same value as `APP_URL`) and redeploy. The frontend defaults to its own origin when `VITE_API_URL` is unset.

> [!IMPORTANT]
> To enable Google sign-in in production, add `https://YOUR_BACKEND_URL/api/auth/google/callback` as an authorized redirect URI in Google Cloud. Keep real credentials out of committed files.

> [!NOTE]
> **Zero-config local dev:** when `MONGODB_URI` or `CLOUDINARY_*` are omitted, PulseDesk automatically persists data to `.pulsedesk-data/store.json` and uploaded files to `/uploads`. No sample or seed data is injected.

---

## 🗄️ Database Schema

<details>
<summary><b>Click to expand MongoDB / Mongoose collections</b></summary>

<br />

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

</details>

---

## 📡 REST API

All authenticated endpoints accept either an `HttpOnly` session cookie or `Authorization: Bearer <jwt>`.

<details>
<summary><b>🔐 Authentication & Profile</b></summary>

<br />

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/api/auth/config` | Returns enabled auth providers (`googleOAuthEnabled`, `clerkEnabled`) |
| `POST` | `/api/auth/register` | `{ name, email, password }`. Creates user & returns `{ user, token }` |
| `POST` | `/api/auth/login` | `{ email, password }`. Authenticates user & returns `{ user, token }` |
| `POST` | `/api/auth/logout` | Clears session cookie |
| `GET` | `/api/auth/me` | Returns current authenticated `{ user, token }` |
| `GET` | `/api/auth/google/url` | Returns Google OAuth consent URL |
| `GET` | `/api/auth/google/callback` | Exchanges OAuth code and establishes session |
| `POST` | `/api/auth/clerk` | `{ sessionId }`. Verifies Clerk session and issues PulseDesk JWT |
| `PATCH` | `/api/auth/profile` | Updates `{ name, bio, specialty, avatarUrl, accountMode }` |
| `GET` | `/api/agent/stats` | Returns personal agent performance metrics across joined orgs |

</details>

<details>
<summary><b>🏢 Organizations & Invitations</b></summary>

<br />

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/api/orgs` | Lists organizations where user is admin or member |
| `POST` | `/api/orgs` | `{ name, supportEmail, websiteUrl, welcomeMessage, accentColor }`. Creates org & sets user as admin |
| `GET` | `/api/orgs/:orgId` | Returns org details with live member online status |
| `PATCH` | `/api/orgs/:orgId` | Admin updates org/widget settings |
| `DELETE` | `/api/orgs/:orgId/members/:memberId` | Admin removes an agent from the organization |
| `GET` | `/api/invitations/me` | Lists invitations for the current user's email |
| `GET` | `/api/orgs/:orgId/invitations` | Admin lists sent org invitations |
| `POST` | `/api/orgs/:orgId/invitations` | Admin `{ email }` invites an agent |
| `POST` | `/api/invitations/:invId/respond` | `{ action: 'accept' \| 'decline' }` |

</details>

<details>
<summary><b>🎫 Tickets & Messaging</b></summary>

<br />

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/api/orgs/:orgId/tickets` | Query filters: `status`, `priority`, `search`, `fromDate`, `toDate`, `scope=agent_assigned` |
| `POST` | `/api/orgs/:orgId/tickets` | Creates a ticket from the internal portal |
| `GET` | `/api/tickets/:ticketId` | Fetches ticket metadata and full message history |
| `PATCH` | `/api/tickets/:ticketId` | Updates `{ assignedAgentId, priority, status }`. Resolving ends conversation & logs audit event |
| `POST` | `/api/tickets/:ticketId/invite-agent` | `{ agentId }` adds another org agent to the ticket chat |
| `POST` | `/api/tickets/:ticketId/messages` | `{ body, attachments, isInternal }` sends a reply or internal note |

</details>

<details>
<summary><b>💬 Team Chat, Analytics, Activity & Uploads</b></summary>

<br />

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/api/orgs/:orgId/team-messages` | Fetches internal team chat history |
| `POST` | `/api/orgs/:orgId/team-messages` | `{ body, attachments }` posts to internal team chat |
| `GET` | `/api/orgs/:orgId/analytics` | Computes live ticket volume, response/resolution SLA, CSAT, and per-agent breakdown |
| `GET` | `/api/orgs/:orgId/activity` | Lists organization audit logs |
| `GET` | `/api/notifications` | Fetches notifications |
| `POST` | `/api/notifications/read` | Marks notifications read |
| `POST` | `/api/upload` | `multipart/form-data` (`file`). Uploads screenshot/document via Cloudinary or local storage |

</details>

<details>
<summary><b>🌐 Public Embeddable Widget Endpoints</b></summary>

<br />

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/widget.js` | Serves standalone JavaScript widget loader |
| `GET` | `/api/widget/org/:orgId` | Public org widget configuration & online agent count |
| `POST` | `/api/widget/org/:orgId/tickets` | Support seeker creates a ticket and receives `{ ticket, messages, customerToken }` |
| `GET` | `/api/widget/tickets/:ticketId` | Requires `x-customer-token` header. Returns public ticket thread |
| `POST` | `/api/widget/tickets/:ticketId/messages` | Requires `x-customer-token`. Sends customer message |
| `POST` | `/api/widget/tickets/:ticketId/csat` | Requires `x-customer-token`. `{ score, feedback }` records CSAT rating |

</details>

---

## 🔌 WebSocket Events (Socket.IO)

Clients authenticate during the handshake via `auth: { token }` (staff) or `auth: { customerToken }` (widget visitors).

<details>
<summary><b>⬆️ Client → Server</b></summary>

<br />

| Event | Payload | Description |
|---|---|---|
| `org:join` | `{ orgId, goOnline }` | Joins `org:${orgId}` and `team:${orgId}` rooms; marks agent online if `goOnline !== false` |
| `org:leave` | `{ orgId }` | Leaves org/team rooms and marks agent offline |
| `ticket:join` | `{ ticketId, customerToken? }` | Joins `ticket:${ticketId}` room after verifying org membership or customer token |
| `ticket:leave` | `{ ticketId }` | Leaves ticket conversation room |
| `ticket:typing` | `{ ticketId, senderName, isTyping }` | Broadcasts typing state to other participants in the ticket room |

</details>

<details>
<summary><b>⬇️ Server → Client</b></summary>

<br />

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

</details>

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&height=100&color=0:6366F1,50:8B5CF6,100:06B6D4&section=footer" alt="" width="100%" />

**Built with ❤️ for support teams who move fast.**

</div>
