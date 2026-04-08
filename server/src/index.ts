import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import type { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@honzivatel/shared';
import { verifyToken } from './middleware/auth';
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import lobbiesRouter from './routes/lobbies';
import questionsRouter from './routes/questions';
import leaderboardRouter from './routes/leaderboard';
import mapsRouter from './routes/maps';
import { registerLobbyHandlers } from './socket/lobbyHandlers';
import { registerGameHandlers } from './socket/gameHandlers';
import { registerSocialHandlers } from './socket/socialHandlers';

export const prisma = new PrismaClient();

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/lobbies', lobbiesRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/maps', mapsRouter);

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
  cors: { origin: '*' },
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      const payload = verifyToken(token);
      const user = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (user) {
        socket.data.userId = user.id;
        socket.data.username = user.username;
        socket.data.isGuest = user.isGuest;
      }
    }
    next();
  } catch {
    next();
  }
});

io.on('connection', (socket) => {
  socket.on('auth:identify', async (token, ack) => {
    try {
      const payload = verifyToken(token);
      const user = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (!user) { ack({ code: 'NOT_FOUND', message: 'User not found' }); return; }
      socket.data.userId = user.id;
      socket.data.username = user.username;
      socket.data.isGuest = user.isGuest;
      await prisma.user.update({ where: { id: user.id }, data: { onlineStatus: 'ONLINE', lastSeenAt: new Date() } });
      ack(null);
    } catch {
      ack({ code: 'UNAUTHORIZED', message: 'Invalid token' });
    }
  });

  registerLobbyHandlers(io, socket);
  registerGameHandlers(io, socket);
  registerSocialHandlers(io, socket);

  socket.on('presence:ping', () => {
    socket.emit('presence:pong', Date.now());
  });

  socket.on('disconnect', async () => {
    if (socket.data.userId) {
      await prisma.user.update({
        where: { id: socket.data.userId },
        data: { onlineStatus: 'OFFLINE', lastSeenAt: new Date() },
      }).catch(() => {});
    }
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
