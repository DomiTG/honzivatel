import { z } from 'zod';
import {
  QuestionType,
  QuestionDifficulty,
  QuestionCategory,
  LobbyPrivacy,
  BotDifficulty,
} from '../types/index.js';

// ─── Auth Schemas ─────────────────────────────────────────────────────────────

export const RegisterSchema = z.object({
  email: z.string().email('Invalid email address'),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, underscores, and hyphens'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

export const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const GuestLoginSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, underscores, and hyphens'),
});

// ─── Lobby Schemas ────────────────────────────────────────────────────────────

export const LobbySettingsSchema = z.object({
  rounds: z.number().int().min(1).max(20),
  answerTimeLimit: z.number().int().min(5).max(120),
  allowBots: z.boolean(),
  spectatorsEnabled: z.boolean(),
  questionCategories: z.array(z.nativeEnum(QuestionCategory)).min(1),
  questionDifficulty: z.union([z.nativeEnum(QuestionDifficulty), z.literal('MIXED')]),
  mapSlug: z.string().min(1),
});

export const CreateLobbySchema = z.object({
  privacy: z.nativeEnum(LobbyPrivacy),
  maxPlayers: z.number().int().min(2).max(8),
  settings: LobbySettingsSchema,
});

export const UpdateLobbySettingsSchema = z.object({
  privacy: z.nativeEnum(LobbyPrivacy).optional(),
  maxPlayers: z.number().int().min(2).max(8).optional(),
  settings: LobbySettingsSchema.partial().optional(),
});

export const JoinLobbySchema = z.object({
  code: z
    .string()
    .length(6, 'Lobby code must be exactly 6 characters')
    .transform((val) => val.toUpperCase()),
});

// ─── Game / Answer Schemas ────────────────────────────────────────────────────

export const SubmitAnswerSchema = z.object({
  gameId: z.string().uuid(),
  turnId: z.string().uuid(),
  answer: z.string().min(1, 'Answer cannot be empty').max(500),
  responseTimeMs: z.number().int().min(0),
});

// ─── Question Schemas ─────────────────────────────────────────────────────────

export const MultipleChoicePayloadSchema = z
  .object({
    choices: z.array(z.string().min(1)).min(2).max(6),
    correctIndex: z.number().int().min(0),
  })
  .refine((data) => data.correctIndex < data.choices.length, {
    message: 'correctIndex must be a valid index within the choices array',
    path: ['correctIndex'],
  });

export const NumericPayloadSchema = z.object({
  correctAnswer: z.number(),
  tolerance: z.number().min(0).optional(),
});

export const TextPayloadSchema = z.object({
  correctAnswer: z.string().min(1),
  acceptedAliases: z.array(z.string()).optional(),
});

export const DatePayloadSchema = z.object({
  correctDate: z.string().datetime(),
  toleranceDays: z.number().int().min(0).optional(),
});

export const LocationPayloadSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  toleranceKm: z.number().min(0).optional(),
});

export const AnswerPayloadSchema = z.union([
  MultipleChoicePayloadSchema,
  NumericPayloadSchema,
  TextPayloadSchema,
  DatePayloadSchema,
  LocationPayloadSchema,
]);

export const CreateQuestionSchema = z.object({
  prompt: z.string().min(10, 'Question prompt must be at least 10 characters').max(1000),
  type: z.nativeEnum(QuestionType),
  difficulty: z.nativeEnum(QuestionDifficulty),
  category: z.nativeEnum(QuestionCategory),
  tags: z.array(z.string()).max(10),
  explanation: z.string().max(1000).optional(),
  mediaUrl: z.string().url().optional(),
  answerPayload: AnswerPayloadSchema,
});

export const UpdateQuestionSchema = CreateQuestionSchema.partial();

export const QuestionReportSchema = z.object({
  questionId: z.string().uuid(),
  reason: z
    .string()
    .min(10, 'Please provide a detailed reason')
    .max(500),
});

// ─── Pagination Schema ────────────────────────────────────────────────────────

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ─── Profile Schema ───────────────────────────────────────────────────────────

export const UpdateProfileSchema = z.object({
  bio: z.string().max(300).optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

// ─── Friend Request Schema ────────────────────────────────────────────────────

export const SendFriendRequestSchema = z.object({
  receiverId: z.string().uuid(),
});

// ─── Direct Message Schema ────────────────────────────────────────────────────

export const SendMessageSchema = z.object({
  receiverId: z.string().uuid(),
  content: z.string().min(1).max(2000),
});

// ─── Socket Event Payload Schemas ─────────────────────────────────────────────

export const LobbyReadyToggleSchema = z.object({
  lobbyId: z.string().uuid(),
});

export const AddBotSchema = z.object({
  lobbyId: z.string().uuid(),
  difficulty: z.nativeEnum(BotDifficulty),
});

export const KickPlayerSchema = z.object({
  lobbyId: z.string().uuid(),
  userId: z.string().uuid(),
});

export const StartGameSchema = z.object({
  lobbyId: z.string().uuid(),
});

export const ClaimTerritorySchema = z.object({
  gameId: z.string().uuid(),
  territoryId: z.string(),
});

export const InitiateAttackSchema = z.object({
  gameId: z.string().uuid(),
  sourceTerritoryId: z.string(),
  targetTerritoryId: z.string(),
});

export const ChatMessageSchema = z.object({
  lobbyId: z.string().uuid().optional(),
  gameId: z.string().uuid().optional(),
  content: z.string().min(1).max(500),
});

// ─── Inferred Types ────────────────────────────────────────────────────────────

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type GuestLoginInput = z.infer<typeof GuestLoginSchema>;
export type CreateLobbyInput = z.infer<typeof CreateLobbySchema>;
export type UpdateLobbySettingsInput = z.infer<typeof UpdateLobbySettingsSchema>;
export type JoinLobbyInput = z.infer<typeof JoinLobbySchema>;
export type SubmitAnswerInput = z.infer<typeof SubmitAnswerSchema>;
export type CreateQuestionInput = z.infer<typeof CreateQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof UpdateQuestionSchema>;
export type PaginationInput = z.infer<typeof PaginationSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type SendMessageInput = z.infer<typeof SendMessageSchema>;
