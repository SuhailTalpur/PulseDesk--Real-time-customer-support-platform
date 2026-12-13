import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyAuthToken } from './auth.ts';
import { db } from './db.ts';

let ioInstance: SocketIOServer | null = null;

// Map<orgId, Set<userId>> tracking online presence per organization
const onlineByOrg = new Map<string, Map<string, Set<string>>>();

export function getOnlineUserIds(orgId: string): Set<string> {
  const orgMap = onlineByOrg.get(orgId);
  if (!orgMap) return new Set();
  const ids = new Set<string>();
  for (const [userId, sockets] of orgMap.entries()) {
    if (sockets.size > 0) ids.add(userId);
  }
  return ids;
}

function broadcastOrgPresence(orgId: string) {
  if (!ioInstance) return;
  const onlineIds = Array.from(getOnlineUserIds(orgId));
  ioInstance.to(`org:${orgId}`).emit('org:presence', { orgId, onlineUserIds: onlineIds });
}

function addUserOnlineInOrg(orgId: string, userId: string, socketId: string) {
  let orgMap = onlineByOrg.get(orgId);
  if (!orgMap) {
    orgMap = new Map();
    onlineByOrg.set(orgId, orgMap);
  }
  let socketSet = orgMap.get(userId);
  if (!socketSet) {
    socketSet = new Set();
    orgMap.set(userId, socketSet);
  }
  socketSet.add(socketId);
  broadcastOrgPresence(orgId);
}

function removeSocketFromAllOrgs(socketId: string) {
  for (const [orgId, orgMap] of onlineByOrg.entries()) {
    let changed = false;
    for (const [userId, sockets] of orgMap.entries()) {
      if (sockets.delete(socketId)) {
        changed = true;
        if (sockets.size === 0) {
          orgMap.delete(userId);
        }
      }
    }
    if (changed) {
      broadcastOrgPresence(orgId);
    }
  }
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    path: '/socket.io',
  });

  ioInstance = io;

  io.use(async (socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      (socket.handshake.headers.authorization?.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7)
        : undefined);

    if (token) {
      const payload = verifyAuthToken(token);
      if (payload) {
        const user = await db.findUserById(payload.userId);
        if (user) {
          socket.data.userId = user.id;
          socket.data.userName = user.name;
          socket.data.userEmail = user.email;
          socket.data.isCustomer = false;
        }
      }
    }

    // Widget customers may connect with customerToken + ticketId
    const customerToken = socket.handshake.auth?.customerToken as string | undefined;
    if (!socket.data.userId && customerToken) {
      socket.data.isCustomer = true;
      socket.data.customerToken = customerToken;
    }

    next();
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      socket.join(`user:${userId}`);
    }

    socket.on('org:join', async ({ orgId, goOnline }: { orgId: string; goOnline?: boolean }) => {
      if (!orgId || !userId) return;
      const org = await db.findOrganizationById(orgId);
      if (!org) return;
      const isMember = org.adminId === userId || org.members.some((m) => m.userId === userId);
      if (!isMember) return;

      socket.join(`org:${orgId}`);
      socket.join(`team:${orgId}`);
      if (goOnline !== false) {
        addUserOnlineInOrg(orgId, userId, socket.id);
      } else {
        socket.emit('org:presence', {
          orgId,
          onlineUserIds: Array.from(getOnlineUserIds(orgId)),
        });
      }
    });

    socket.on('org:leave', ({ orgId }: { orgId: string }) => {
      if (!orgId || !userId) return;
      socket.leave(`org:${orgId}`);
      socket.leave(`team:${orgId}`);
      const orgMap = onlineByOrg.get(orgId);
      if (orgMap) {
        const sockets = orgMap.get(userId);
        if (sockets) {
          sockets.delete(socket.id);
          if (sockets.size === 0) orgMap.delete(userId);
          broadcastOrgPresence(orgId);
        }
      }
    });

    socket.on('ticket:join', async ({ ticketId, customerToken }: { ticketId: string; customerToken?: string }) => {
      if (!ticketId) return;
      const ticket = await db.findTicketById(ticketId);
      if (!ticket) return;

      if (userId) {
        const org = await db.findOrganizationById(ticket.orgId);
        const isMember = org && (org.adminId === userId || org.members.some((m) => m.userId === userId));
        if (isMember) {
          socket.join(`ticket:${ticketId}`);
          return;
        }
      }

      const tokenToCheck = customerToken || (socket.data.customerToken as string | undefined);
      if (tokenToCheck && ticket.customerToken && tokenToCheck === ticket.customerToken) {
        socket.join(`ticket:${ticketId}`);
      }
    });

    socket.on('ticket:leave', ({ ticketId }: { ticketId: string }) => {
      if (ticketId) socket.leave(`ticket:${ticketId}`);
    });

    socket.on(
      'ticket:typing',
      ({ ticketId, senderName, isTyping }: { ticketId: string; senderName: string; isTyping: boolean }) => {
        if (!ticketId) return;
        socket.to(`ticket:${ticketId}`).emit('ticket:typing', {
          ticketId,
          senderName: senderName || socket.data.userName || 'Participant',
          isTyping: Boolean(isTyping),
        });
      }
    );

    socket.on('disconnect', () => {
      removeSocketFromAllOrgs(socket.id);
    });
  });

  return io;
}
