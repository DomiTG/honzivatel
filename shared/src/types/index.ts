// ─── Enums ───────────────────────────────────────────────────────────────────

export enum GamePhase {
  CLAIMING = 'CLAIMING',
  ATTACKING = 'ATTACKING',
  ENDED = 'ENDED',
}

export enum QuestionType {
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  NUMERIC = 'NUMERIC',
  TEXT = 'TEXT',
  DATE = 'DATE',
  LOCATION = 'LOCATION',
}

export enum QuestionDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum QuestionCategory {
  SCIENCE = 'SCIENCE',
  HISTORY = 'HISTORY',
  GEOGRAPHY = 'GEOGRAPHY',
  LITERATURE = 'LITERATURE',
  MATHEMATICS = 'MATHEMATICS',
  TECHNOLOGY = 'TECHNOLOGY',
  SPORTS = 'SPORTS',
  MUSIC = 'MUSIC',
  ART = 'ART',
  POLITICS = 'POLITICS',
  NATURE = 'NATURE',
  ENTERTAINMENT = 'ENTERTAINMENT',
  FOOD = 'FOOD',
  LANGUAGES = 'LANGUAGES',
  PHILOSOPHY = 'PHILOSOPHY',
  MIXED = 'MIXED',
}

export enum OnlineStatus {
  ONLINE = 'ONLINE',
  IN_LOBBY = 'IN_LOBBY',
  IN_GAME = 'IN_GAME',
  OFFLINE = 'OFFLINE',
}

export enum GameStatus {
  WAITING = 'WAITING',
  STARTING = 'STARTING',
  IN_PROGRESS = 'IN_PROGRESS',
  PAUSED = 'PAUSED',
  FINISHED = 'FINISHED',
  ABANDONED = 'ABANDONED',
}

export enum LobbyPrivacy {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
  FRIENDS_ONLY = 'FRIENDS_ONLY',
}

export enum BotDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum FriendRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum ActionType {
  CLAIM = 'CLAIM',
  ATTACK = 'ATTACK',
  DEFEND = 'DEFEND',
}

export enum TurnOutcome {
  ATTACKER_WIN = 'ATTACKER_WIN',
  DEFENDER_WIN = 'DEFENDER_WIN',
  TIE = 'TIE',
}

export enum TournamentStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  FINISHED = 'FINISHED',
  CANCELLED = 'CANCELLED',
}

// ─── Map & Territory ─────────────────────────────────────────────────────────

export interface TerritoryCoords {
  x: number;
  y: number;
}

export interface Territory {
  id: string;
  name: string;
  displayName: string;
  coords: TerritoryCoords;
  svgPath?: string;
  color?: string;
}

export interface MapDefinition {
  id: string;
  name: string;
  slug: string;
  territories: Territory[];
  adjacency: Record<string, string[]>;
  isDefault: boolean;
  createdAt: string;
}

// ─── Questions ────────────────────────────────────────────────────────────────

export interface MultipleChoicePayload {
  choices: string[];
  correctIndex: number;
}

export interface NumericPayload {
  correctAnswer: number;
  tolerance?: number;
}

export interface TextPayload {
  correctAnswer: string;
  acceptedAliases?: string[];
}

export interface DatePayload {
  correctDate: string; // ISO date string
  toleranceDays?: number;
}

export interface LocationPayload {
  lat: number;
  lng: number;
  toleranceKm?: number;
}

export type AnswerPayload =
  | MultipleChoicePayload
  | NumericPayload
  | TextPayload
  | DatePayload
  | LocationPayload;

export interface Question {
  id: string;
  prompt: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  category: QuestionCategory;
  tags: string[];
  explanation?: string;
  mediaUrl?: string;
  answerPayload: AnswerPayload;
  createdBy: string;
  approved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionPublic {
  id: string;
  prompt: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  category: QuestionCategory;
  tags: string[];
  mediaUrl?: string;
  // answerPayload intentionally omitted for choices-only exposure
  choices?: string[]; // populated only for MULTIPLE_CHOICE
}

// ─── User & Profile ───────────────────────────────────────────────────────────

export interface UserPublic {
  id: string;
  username: string;
  isGuest: boolean;
  onlineStatus: OnlineStatus;
  profile?: ProfilePublic;
}

export interface ProfileStats {
  elo: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  avgResponseTime: number;
  streak: number;
}

export interface ProfilePublic {
  id: string;
  userId: string;
  avatarUrl?: string;
  bio?: string;
  stats: ProfileStats;
}

// ─── Lobby ────────────────────────────────────────────────────────────────────

export interface LobbySettings {
  rounds: number;
  answerTimeLimit: number; // seconds
  allowBots: boolean;
  spectatorsEnabled: boolean;
  questionCategories: QuestionCategory[];
  questionDifficulty: QuestionDifficulty | 'MIXED';
  mapSlug: string;
}

export interface LobbyPlayer {
  id: string;
  lobbyId: string;
  userId: string;
  username: string;
  avatarUrl?: string;
  isReady: boolean;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  seat: number;
}

export interface Lobby {
  id: string;
  code: string;
  hostId: string;
  privacy: LobbyPrivacy;
  maxPlayers: number;
  gameStatus: GameStatus;
  settings: LobbySettings;
  players: LobbyPlayer[];
  createdAt: string;
  updatedAt: string;
}

// ─── Game State ───────────────────────────────────────────────────────────────

export interface TerritoryOwnership {
  territoryId: string;
  ownerId: string | null;
  troops?: number;
}

export interface Player {
  id: string;
  userId: string;
  username: string;
  avatarUrl?: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  lives: number;
  score: number;
  territories: string[]; // territory IDs
  answersCorrect: number;
  answersTotal: number;
  avgResponseTime: number;
  isEliminated: boolean;
}

export interface GameState {
  id: string;
  lobbyId: string;
  status: GameStatus;
  currentPhase: GamePhase;
  currentRound: number;
  currentTurnOrder: string[]; // player IDs in turn order
  activePlayerId: string | null;
  map: MapDefinition;
  territories: TerritoryOwnership[];
  players: Player[];
  startedAt: string;
  endedAt?: string;
  winnerId?: string;
}

// ─── Turn & Attack ────────────────────────────────────────────────────────────

export interface TurnResult {
  id: string;
  gameId: string;
  roundNumber: number;
  turnNumber: number;
  actingPlayerId: string;
  actionType: ActionType;
  questionId: string;
  targetTerritoryId: string;
  sourceTerritoryId?: string;
  attackerAnswer?: string;
  defenderAnswer?: string;
  attackerTime?: number;
  defenderTime?: number;
  outcome: TurnOutcome;
  createdAt: string;
}

export interface AttackResult {
  outcome: TurnOutcome;
  attackerCorrect: boolean;
  defenderCorrect?: boolean;
  correctAnswer: string;
  territoryChanged: boolean;
  updatedTerritories: TerritoryOwnership[];
}

// ─── API Request / Response DTOs ─────────────────────────────────────────────

export interface RegisterDto {
  email: string;
  username: string;
  password: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface GuestLoginDto {
  username: string;
}

export interface AuthResponseDto {
  token: string;
  user: UserPublic;
}

export interface CreateLobbyDto {
  privacy: LobbyPrivacy;
  maxPlayers: number;
  settings: LobbySettings;
}

export interface UpdateLobbySettingsDto {
  privacy?: LobbyPrivacy;
  maxPlayers?: number;
  settings?: Partial<LobbySettings>;
}

export interface JoinLobbyDto {
  code: string;
}

export interface SubmitAnswerDto {
  gameId: string;
  turnId: string;
  answer: string;
  responseTimeMs: number;
}

export interface CreateQuestionDto {
  prompt: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  category: QuestionCategory;
  tags: string[];
  explanation?: string;
  mediaUrl?: string;
  answerPayload: AnswerPayload;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

// ─── Leaderboard ─────────────────────────────────────────────────────────────

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl?: string;
  elo: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  avgResponseTime: number;
  streak: number;
}

// ─── Tournament ───────────────────────────────────────────────────────────────

export interface BracketMatch {
  matchId: string;
  round: number;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  gameId: string | null;
}

export interface Tournament {
  id: string;
  name: string;
  hostId: string;
  status: TournamentStatus;
  bracket: BracketMatch[];
  maxPlayers: number;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
}

// ─── Chat / Direct Message ────────────────────────────────────────────────────

export interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  readAt?: string;
  createdAt: string;
}

export interface SendMessageDto {
  receiverId: string;
  content: string;
}
