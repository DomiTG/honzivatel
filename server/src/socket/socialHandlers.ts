import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@honzivatel/shared';
import { prisma } from '../index';
import type { DirectMessage } from '@honzivatel/shared';

type AppServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerSocialHandlers(_io: AppServer, socket: AppSocket): void {
  socket.on('dm:send', async ({ receiverId, content }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    try {
      const msg = await prisma.directMessage.create({
        data: { senderId: userId, receiverId, content },
      });
      const dm: DirectMessage = {
        id: msg.id,
        senderId: msg.senderId,
        receiverId: msg.receiverId,
        content: msg.content,
        readAt: msg.readAt?.toISOString(),
        createdAt: msg.createdAt.toISOString(),
      };
      ack(null, dm);
      // Notify receiver if connected
      socket.to(receiverId).emit('dm:received', dm);
    } catch {
      ack({ code: 'INTERNAL', message: 'Failed to send message' });
    }
  });

  socket.on('dm:read', async (senderId) => {
    const userId = socket.data.userId;
    if (!userId) return;
    const now = new Date();
    await prisma.directMessage.updateMany({
      where: { senderId, receiverId: userId, readAt: null },
      data: { readAt: now },
    });
    socket.to(senderId).emit('dm:read', userId, now.toISOString());
  });

  socket.on('presence:ping', () => {
    socket.emit('presence:pong', Date.now());
  });
}
