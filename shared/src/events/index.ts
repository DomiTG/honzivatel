import type {
  Lobby,
  LobbyPlayer,
  GameState,
  TurnResult,
  AttackResult,
  QuestionPublic,
  DirectMessage,
  UserPublic,
  ApiError,
} from '../types/index.js';

// ─── Client → Server Events ───────────────────────────────────────────────────

export interface ClientToServerEvents {
  // Auth
  'auth:identify': (token: string, ack: (err: ApiError | null) => void) => void;

  // Lobby
  'lobby:join': (lobbyId: string, ack: (err: ApiError | null, lobby?: Lobby) => void) => void;
  'lobby:leave': (lobbyId: string) => void;
  'lobby:ready_toggle': (lobbyId: string) => void;
  'lobby:start_game': (lobbyId: string, ack: (err: ApiError | null) => void) => void;
  'lobby:kick_player': (
    payload: { lobbyId: string; userId: string },
    ack: (err: ApiError | null) => void,
  ) => void;
  'lobby:add_bot': (
    payload: { lobbyId: string; difficulty: string },
    ack: (err: ApiError | null) => void,
  ) => void;
  'lobby:update_settings': (
    payload: { lobbyId: string; settings: Partial<Lobby['settings']> },
    ack: (err: ApiError | null) => void,
  ) => void;
  'lobby:chat': (payload: { lobbyId: string; content: string }) => void;

  // Game actions
  'game:claim_territory': (
    payload: { gameId: string; territoryId: string },
    ack: (err: ApiError | null) => void,
  ) => void;
  'game:initiate_attack': (
    payload: { gameId: string; sourceTerritoryId: string; targetTerritoryId: string },
    ack: (err: ApiError | null) => void,
  ) => void;
  'game:submit_answer': (
    payload: { gameId: string; turnId: string; answer: string; responseTimeMs: number },
    ack: (err: ApiError | null, result?: AttackResult) => void,
  ) => void;
  'game:request_state': (gameId: string, ack: (err: ApiError | null, state?: GameState) => void) => void;
  'game:chat': (payload: { gameId: string; content: string }) => void;

  // Social
  'dm:send': (
    payload: { receiverId: string; content: string },
    ack: (err: ApiError | null, message?: DirectMessage) => void,
  ) => void;
  'dm:read': (senderId: string) => void;

  // Presence
  'presence:ping': () => void;
}

// ─── Server → Client Events ───────────────────────────────────────────────────

export interface ServerToClientEvents {
  // Connection
  'server:error': (error: ApiError) => void;
  'server:notification': (payload: { type: string; message: string }) => void;

  // Lobby
  'lobby:updated': (lobby: Lobby) => void;
  'lobby:player_joined': (player: LobbyPlayer) => void;
  'lobby:player_left': (userId: string) => void;
  'lobby:player_ready': (userId: string, isReady: boolean) => void;
  'lobby:player_kicked': (userId: string) => void;
  'lobby:bot_added': (player: LobbyPlayer) => void;
  'lobby:settings_changed': (settings: Lobby['settings']) => void;
  'lobby:game_starting': (countdown: number) => void;
  'lobby:chat': (payload: { userId: string; username: string; content: string; timestamp: string }) => void;
  'lobby:disbanded': () => void;

  // Game lifecycle
  'game:started': (state: GameState) => void;
  'game:state_update': (state: GameState) => void;
  'game:phase_changed': (phase: string, round: number) => void;
  'game:turn_started': (payload: {
    turnId: string;
    actingPlayerId: string;
    actionType: string;
    targetTerritoryId?: string;
    sourceTerritoryId?: string;
    question?: QuestionPublic;
    timeLimit: number;
  }) => void;
  'game:turn_answer_submitted': (payload: { userId: string; responseTimeMs: number }) => void;
  'game:turn_result': (result: TurnResult & { attackResult: AttackResult }) => void;
  'game:territory_claimed': (payload: { territoryId: string; ownerId: string }) => void;
  'game:player_eliminated': (userId: string) => void;
  'game:ended': (payload: { winnerId: string; finalState: GameState }) => void;
  'game:chat': (payload: { userId: string; username: string; content: string; timestamp: string }) => void;
  'game:countdown_tick': (seconds: number) => void;

  // Social
  'dm:received': (message: DirectMessage) => void;
  'dm:read': (senderId: string, timestamp: string) => void;
  'friend:request_received': (payload: { requestId: string; sender: UserPublic }) => void;
  'friend:request_accepted': (payload: { requestId: string; friend: UserPublic }) => void;
  'friend:online_status': (payload: { userId: string; status: string }) => void;

  // Presence
  'presence:pong': (timestamp: number) => void;
}

// ─── Inter-Server Events (for Socket.IO cluster/adapter) ─────────────────────

export interface InterServerEvents {
  ping: () => void;
}

// ─── Per-Socket Data ──────────────────────────────────────────────────────────

export interface SocketData {
  userId: string;
  username: string;
  isGuest: boolean;
  currentLobbyId?: string;
  currentGameId?: string;
}

// ─── Named Event Constants ────────────────────────────────────────────────────

export const SOCKET_EVENTS = {
  // Auth
  AUTH_IDENTIFY: 'auth:identify',

  // Lobby
  LOBBY_JOIN: 'lobby:join',
  LOBBY_LEAVE: 'lobby:leave',
  LOBBY_READY_TOGGLE: 'lobby:ready_toggle',
  LOBBY_START_GAME: 'lobby:start_game',
  LOBBY_KICK_PLAYER: 'lobby:kick_player',
  LOBBY_ADD_BOT: 'lobby:add_bot',
  LOBBY_UPDATE_SETTINGS: 'lobby:update_settings',
  LOBBY_UPDATED: 'lobby:updated',
  LOBBY_PLAYER_JOINED: 'lobby:player_joined',
  LOBBY_PLAYER_LEFT: 'lobby:player_left',
  LOBBY_PLAYER_READY: 'lobby:player_ready',
  LOBBY_PLAYER_KICKED: 'lobby:player_kicked',
  LOBBY_BOT_ADDED: 'lobby:bot_added',
  LOBBY_SETTINGS_CHANGED: 'lobby:settings_changed',
  LOBBY_GAME_STARTING: 'lobby:game_starting',
  LOBBY_CHAT: 'lobby:chat',
  LOBBY_DISBANDED: 'lobby:disbanded',

  // Game
  GAME_STARTED: 'game:started',
  GAME_STATE_UPDATE: 'game:state_update',
  GAME_PHASE_CHANGED: 'game:phase_changed',
  GAME_TURN_STARTED: 'game:turn_started',
  GAME_TURN_ANSWER_SUBMITTED: 'game:turn_answer_submitted',
  GAME_TURN_RESULT: 'game:turn_result',
  GAME_TERRITORY_CLAIMED: 'game:territory_claimed',
  GAME_PLAYER_ELIMINATED: 'game:player_eliminated',
  GAME_ENDED: 'game:ended',
  GAME_CHAT: 'game:chat',
  GAME_COUNTDOWN_TICK: 'game:countdown_tick',
  GAME_CLAIM_TERRITORY: 'game:claim_territory',
  GAME_INITIATE_ATTACK: 'game:initiate_attack',
  GAME_SUBMIT_ANSWER: 'game:submit_answer',
  GAME_REQUEST_STATE: 'game:request_state',

  // Social
  DM_SEND: 'dm:send',
  DM_RECEIVED: 'dm:received',
  DM_READ: 'dm:read',
  FRIEND_REQUEST_RECEIVED: 'friend:request_received',
  FRIEND_REQUEST_ACCEPTED: 'friend:request_accepted',
  FRIEND_ONLINE_STATUS: 'friend:online_status',

  // Server
  SERVER_ERROR: 'server:error',
  SERVER_NOTIFICATION: 'server:notification',

  // Presence
  PRESENCE_PING: 'presence:ping',
  PRESENCE_PONG: 'presence:pong',
} as const;

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];
