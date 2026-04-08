import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@honzivatel/shared';
import { activeGames } from '../lib/gameEngine';

type AppServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

export function registerGameHandlers(io: AppServer, socket: AppSocket): void {
  socket.on('game:request_state', async (gameId, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const engine = activeGames.get(gameId);
    if (!engine) { ack({ code: 'NOT_FOUND', message: 'Game not found' }); return; }
    await socket.join(gameId);
    ack(null, engine.getState());
  });

  socket.on('game:claim_territory', async ({ gameId, territoryId }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const engine = activeGames.get(gameId);
    if (!engine) { ack({ code: 'NOT_FOUND', message: 'Game not found' }); return; }
    const result = await engine.startClaimTurn(userId, territoryId);
    if (result.error) { ack({ code: 'BAD_REQUEST', message: result.error }); return; }
    ack(null);
  });

  socket.on('game:initiate_attack', async ({ gameId, sourceTerritoryId, targetTerritoryId }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const engine = activeGames.get(gameId);
    if (!engine) { ack({ code: 'NOT_FOUND', message: 'Game not found' }); return; }
    const result = await engine.startAttackTurn(userId, sourceTerritoryId, targetTerritoryId);
    if (result.error) { ack({ code: 'BAD_REQUEST', message: result.error }); return; }
    ack(null);
  });

  socket.on('game:submit_answer', async ({ gameId, turnId, answer, responseTimeMs }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const engine = activeGames.get(gameId);
    if (!engine) { ack({ code: 'NOT_FOUND', message: 'Game not found' }); return; }
    const result = await engine.submitAnswer(turnId, userId, answer, responseTimeMs);
    if (result.error) { ack({ code: 'BAD_REQUEST', message: result.error }); return; }
    ack(null);
  });

  socket.on('game:chat', ({ gameId, content }) => {
    if (!socket.data.userId) return;
    io.to(gameId).emit('game:chat', {
      userId: socket.data.userId,
      username: socket.data.username,
      content,
      timestamp: new Date().toISOString(),
    });
  });
}
