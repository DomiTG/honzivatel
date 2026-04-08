import { v4 as uuidv4 } from 'uuid';
import type { Server } from 'socket.io';
import type {
  GameState,
  Player,
  TerritoryOwnership,
  MapDefinition,
  LobbySettings,
  Question,
  QuestionPublic,
  AttackResult,
  TurnResult,
} from '@honzivatel/shared';
import {
  GamePhase,
  GameStatus,
  ActionType,
  TurnOutcome,
  QuestionType,
  BotDifficulty,
} from '@honzivatel/shared';
import {
  evaluateMultipleChoice,
  evaluateNumeric,
  evaluateText,
  evaluateDate,
} from './evaluators';
import { getBotAnswer } from './botLogic';
import { prisma } from '../index';

export const activeGames = new Map<string, GameEngine>();

interface ActiveTurn {
  turnId: string;
  actionType: ActionType;
  actingPlayerId: string;
  targetTerritoryId: string;
  sourceTerritoryId?: string;
  question: Question;
  questionPublic: QuestionPublic;
  defenderPlayerId?: string;
  attackerAnswer?: string;
  attackerTimeMs?: number;
  defenderAnswer?: string;
  defenderTimeMs?: number;
  timeLimit: number;
  startedAt: number;
  resolved: boolean;
  turnNumber: number;
}

function buildQuestionPublic(q: Question): QuestionPublic {
  const pub: QuestionPublic = {
    id: q.id,
    prompt: q.prompt,
    type: q.type,
    difficulty: q.difficulty,
    category: q.category,
    tags: q.tags,
    mediaUrl: q.mediaUrl,
  };
  if (q.type === QuestionType.MULTIPLE_CHOICE) {
    const payload = q.answerPayload as { choices: string[]; correctIndex: number };
    pub.choices = payload.choices;
  }
  return pub;
}

function getCorrectAnswerString(q: Question): string {
  switch (q.type) {
    case QuestionType.MULTIPLE_CHOICE: {
      const p = q.answerPayload as { choices: string[]; correctIndex: number };
      return p.choices[p.correctIndex] ?? String(p.correctIndex);
    }
    case QuestionType.NUMERIC: {
      const p = q.answerPayload as { correctAnswer: number };
      return String(p.correctAnswer);
    }
    case QuestionType.TEXT: {
      const p = q.answerPayload as { correctAnswer: string };
      return p.correctAnswer;
    }
    case QuestionType.DATE: {
      const p = q.answerPayload as { correctDate: string };
      return p.correctDate;
    }
    default:
      return '';
  }
}

function evaluateAnswers(
  question: Question,
  attackerAnswer: string | null,
  defenderAnswer: string | null,
  attackerTime: number,
  defenderTime: number,
): { attackerCorrect: boolean; defenderCorrect: boolean; outcome: TurnOutcome } {
  let attackerCorrect = false;
  let defenderCorrect = false;
  let outcome: TurnOutcome = TurnOutcome.TIE;

  const parseAnswer = (a: string | null): number | null => {
    if (a === null || a === '') return null;
    const n = Number(a);
    return isNaN(n) ? null : n;
  };

  switch (question.type) {
    case QuestionType.MULTIPLE_CHOICE: {
      const p = question.answerPayload as { choices: string[]; correctIndex: number };
      const res = evaluateMultipleChoice(
        parseAnswer(attackerAnswer),
        parseAnswer(defenderAnswer),
        p.correctIndex,
        attackerTime,
        defenderTime,
      );
      attackerCorrect = res.attackerCorrect;
      defenderCorrect = res.defenderCorrect;
      outcome = res.winner === 'attacker' ? TurnOutcome.ATTACKER_WIN : res.winner === 'defender' ? TurnOutcome.DEFENDER_WIN : TurnOutcome.TIE;
      break;
    }
    case QuestionType.NUMERIC: {
      const p = question.answerPayload as { correctAnswer: number };
      const res = evaluateNumeric(
        parseAnswer(attackerAnswer),
        parseAnswer(defenderAnswer),
        p.correctAnswer,
        attackerTime,
        defenderTime,
      );
      attackerCorrect = res.attackerCorrect;
      defenderCorrect = res.defenderCorrect;
      outcome = res.winner === 'attacker' ? TurnOutcome.ATTACKER_WIN : res.winner === 'defender' ? TurnOutcome.DEFENDER_WIN : TurnOutcome.TIE;
      break;
    }
    case QuestionType.TEXT: {
      const p = question.answerPayload as { correctAnswer: string };
      const res = evaluateText(
        attackerAnswer,
        defenderAnswer,
        p.correctAnswer,
        attackerTime,
        defenderTime,
      );
      attackerCorrect = res.attackerCorrect;
      defenderCorrect = res.defenderCorrect;
      outcome = res.winner === 'attacker' ? TurnOutcome.ATTACKER_WIN : res.winner === 'defender' ? TurnOutcome.DEFENDER_WIN : TurnOutcome.TIE;
      break;
    }
    case QuestionType.DATE: {
      const p = question.answerPayload as { correctDate: string };
      const res = evaluateDate(
        attackerAnswer,
        defenderAnswer,
        p.correctDate,
        attackerTime,
        defenderTime,
      );
      attackerCorrect = res.attackerCorrect;
      defenderCorrect = res.defenderCorrect;
      outcome = res.winner === 'attacker' ? TurnOutcome.ATTACKER_WIN : res.winner === 'defender' ? TurnOutcome.DEFENDER_WIN : TurnOutcome.TIE;
      break;
    }
    default:
      outcome = TurnOutcome.TIE;
  }

  return { attackerCorrect, defenderCorrect, outcome };
}

export class GameEngine {
  private gameId: string;
  private io: Server;
  private players: Player[];
  private territories: TerritoryOwnership[];
  private map: MapDefinition;
  private settings: LobbySettings;
  private lobbyId: string;
  private status: GameStatus;
  private currentPhase: GamePhase;
  private currentRound: number;
  private turnOrder: string[];
  private currentTurnIndex: number;
  private turnCounter: number;
  private activeTurn: ActiveTurn | null;
  private botTimers: Map<string, ReturnType<typeof setTimeout>>;

  constructor(
    gameId: string,
    lobbyId: string,
    players: Player[],
    map: MapDefinition,
    settings: LobbySettings,
    io: Server,
  ) {
    this.gameId = gameId;
    this.lobbyId = lobbyId;
    this.io = io;
    this.players = players.map((p) => ({ ...p }));
    this.map = map;
    this.settings = settings;
    this.territories = map.territories.map((t) => ({ territoryId: t.id, ownerId: null }));
    this.status = GameStatus.IN_PROGRESS;
    this.currentPhase = GamePhase.CLAIMING;
    this.currentRound = 1;
    this.turnOrder = players.map((p) => p.userId);
    this.currentTurnIndex = 0;
    this.turnCounter = 0;
    this.activeTurn = null;
    this.botTimers = new Map();
  }

  getState(): GameState {
    return {
      id: this.gameId,
      lobbyId: this.lobbyId,
      status: this.status,
      currentPhase: this.currentPhase,
      currentRound: this.currentRound,
      currentTurnOrder: this.turnOrder,
      activePlayerId: this.turnOrder[this.currentTurnIndex] ?? null,
      map: this.map,
      territories: this.territories,
      players: this.players,
      startedAt: new Date().toISOString(),
      winnerId: this.status === GameStatus.FINISHED ? this.players.find((p) => !p.isEliminated)?.userId : undefined,
    };
  }

  private getActivePlayer(): Player | undefined {
    const uid = this.turnOrder[this.currentTurnIndex];
    return this.players.find((p) => p.userId === uid);
  }

  private async fetchRandomQuestion(): Promise<Question | null> {
    const categories = this.settings.questionCategories ?? [];
    const where: Record<string, unknown> = { approved: true };
    if (categories.length > 0) {
      where['category'] = { in: categories };
    }
    if (this.settings.questionDifficulty && this.settings.questionDifficulty !== 'MIXED') {
      where['difficulty'] = this.settings.questionDifficulty;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const count = await prisma.question.count({ where: where as any });
    if (count === 0) return null;
    const skip = Math.floor(Math.random() * count);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const q = await prisma.question.findFirst({ where: where as any, skip });
    if (!q) return null;

    return {
      id: q.id,
      prompt: q.prompt,
      type: q.type as QuestionType,
      difficulty: q.difficulty as import('@honzivatel/shared').QuestionDifficulty,
      category: q.category as import('@honzivatel/shared').QuestionCategory,
      tags: JSON.parse(q.tags) as string[],
      explanation: q.explanation ?? undefined,
      mediaUrl: q.mediaUrl ?? undefined,
      answerPayload: JSON.parse(q.answerPayload) as import('@honzivatel/shared').AnswerPayload,
      createdBy: q.createdBy,
      approved: q.approved,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    };
  }

  async startClaimTurn(playerId: string, territoryId: string): Promise<{ error?: string }> {
    if (this.activeTurn && !this.activeTurn.resolved) {
      return { error: 'A turn is already in progress' };
    }
    if (this.currentPhase !== GamePhase.CLAIMING) {
      return { error: 'Not in claiming phase' };
    }

    const activePlayer = this.getActivePlayer();
    if (!activePlayer || activePlayer.userId !== playerId) {
      return { error: 'Not your turn' };
    }

    const territory = this.territories.find((t) => t.territoryId === territoryId);
    if (!territory) return { error: 'Territory not found' };
    if (territory.ownerId !== null) return { error: 'Territory already claimed' };

    const question = await this.fetchRandomQuestion();
    if (!question) return { error: 'No questions available' };

    this.turnCounter++;
    const turn: ActiveTurn = {
      turnId: uuidv4(),
      actionType: ActionType.CLAIM,
      actingPlayerId: playerId,
      targetTerritoryId: territoryId,
      question,
      questionPublic: buildQuestionPublic(question),
      timeLimit: this.settings.answerTimeLimit,
      startedAt: Date.now(),
      resolved: false,
      turnNumber: this.turnCounter,
    };
    this.activeTurn = turn;

    this.io.to(this.gameId).emit('game:turn_started', {
      turnId: turn.turnId,
      actingPlayerId: playerId,
      actionType: ActionType.CLAIM,
      targetTerritoryId: territoryId,
      question: turn.questionPublic,
      timeLimit: turn.timeLimit,
    });

    // Schedule timeout
    const timer = setTimeout(() => {
      if (this.activeTurn?.turnId === turn.turnId && !this.activeTurn.resolved) {
        this.submitAnswer(turn.turnId, playerId, '', this.settings.answerTimeLimit * 1000).catch(() => {});
      }
    }, (this.settings.answerTimeLimit + 2) * 1000);
    this.botTimers.set(turn.turnId + '_timeout', timer);

    // If player is bot, auto-answer
    if (activePlayer.isBot && activePlayer.botDifficulty) {
      const botAnswer = getBotAnswer(question, activePlayer.botDifficulty as BotDifficulty);
      const botTimer = setTimeout(() => {
        this.submitAnswer(turn.turnId, playerId, botAnswer.answer, botAnswer.delayMs).catch(() => {});
      }, botAnswer.delayMs);
      this.botTimers.set(turn.turnId + '_bot', botTimer);
    }

    return {};
  }

  async startAttackTurn(
    attackerId: string,
    sourceTerritoryId: string,
    targetTerritoryId: string,
  ): Promise<{ error?: string }> {
    if (this.activeTurn && !this.activeTurn.resolved) {
      return { error: 'A turn is already in progress' };
    }
    if (this.currentPhase !== GamePhase.ATTACKING) {
      return { error: 'Not in attacking phase' };
    }

    const activePlayer = this.getActivePlayer();
    if (!activePlayer || activePlayer.userId !== attackerId) {
      return { error: 'Not your turn' };
    }

    const sourceTerritory = this.territories.find((t) => t.territoryId === sourceTerritoryId);
    if (!sourceTerritory || sourceTerritory.ownerId !== attackerId) {
      return { error: 'Source territory not owned by you' };
    }

    const targetTerritory = this.territories.find((t) => t.territoryId === targetTerritoryId);
    if (!targetTerritory) return { error: 'Target territory not found' };
    if (targetTerritory.ownerId === attackerId) return { error: 'Cannot attack your own territory' };
    if (targetTerritory.ownerId === null) return { error: 'Target territory is unclaimed - use claim instead' };

    // Check adjacency
    const adjacentIds = this.map.adjacency[sourceTerritoryId] ?? [];
    if (!adjacentIds.includes(targetTerritoryId)) {
      return { error: 'Territories are not adjacent' };
    }

    const defenderPlayer = this.players.find((p) => p.userId === targetTerritory.ownerId && !p.isEliminated);
    if (!defenderPlayer) return { error: 'Defender not found' };

    const question = await this.fetchRandomQuestion();
    if (!question) return { error: 'No questions available' };

    this.turnCounter++;
    const turn: ActiveTurn = {
      turnId: uuidv4(),
      actionType: ActionType.ATTACK,
      actingPlayerId: attackerId,
      targetTerritoryId,
      sourceTerritoryId,
      question,
      questionPublic: buildQuestionPublic(question),
      defenderPlayerId: defenderPlayer.userId,
      timeLimit: this.settings.answerTimeLimit,
      startedAt: Date.now(),
      resolved: false,
      turnNumber: this.turnCounter,
    };
    this.activeTurn = turn;

    this.io.to(this.gameId).emit('game:turn_started', {
      turnId: turn.turnId,
      actingPlayerId: attackerId,
      actionType: ActionType.ATTACK,
      targetTerritoryId,
      sourceTerritoryId,
      question: turn.questionPublic,
      timeLimit: turn.timeLimit,
    });

    // Schedule timeout
    const timer = setTimeout(() => {
      if (this.activeTurn?.turnId === turn.turnId && !this.activeTurn.resolved) {
        const aAnswer = this.activeTurn.attackerAnswer ?? '';
        const dAnswer = this.activeTurn.defenderAnswer ?? '';
        if (!this.activeTurn.attackerAnswer) {
          this.activeTurn.attackerAnswer = aAnswer;
          this.activeTurn.attackerTimeMs = this.settings.answerTimeLimit * 1000;
        }
        if (!this.activeTurn.defenderAnswer) {
          this.activeTurn.defenderAnswer = dAnswer;
          this.activeTurn.defenderTimeMs = this.settings.answerTimeLimit * 1000;
        }
        this.resolveTurn().catch(() => {});
      }
    }, (this.settings.answerTimeLimit + 2) * 1000);
    this.botTimers.set(turn.turnId + '_timeout', timer);

    // Auto-answer for bot attacker
    if (activePlayer.isBot && activePlayer.botDifficulty) {
      const botAnswer = getBotAnswer(question, activePlayer.botDifficulty as BotDifficulty);
      const botTimer = setTimeout(() => {
        this.submitAnswer(turn.turnId, attackerId, botAnswer.answer, botAnswer.delayMs).catch(() => {});
      }, botAnswer.delayMs);
      this.botTimers.set(turn.turnId + '_bot_attacker', botTimer);
    }

    // Auto-answer for bot defender
    if (defenderPlayer.isBot && defenderPlayer.botDifficulty) {
      const botAnswer = getBotAnswer(question, defenderPlayer.botDifficulty as BotDifficulty);
      const botTimer = setTimeout(() => {
        this.submitAnswer(turn.turnId, defenderPlayer.userId, botAnswer.answer, botAnswer.delayMs).catch(() => {});
      }, botAnswer.delayMs);
      this.botTimers.set(turn.turnId + '_bot_defender', botTimer);
    }

    return {};
  }

  async submitAnswer(turnId: string, playerId: string, answer: string, timeMs: number): Promise<{ error?: string }> {
    if (!this.activeTurn || this.activeTurn.turnId !== turnId || this.activeTurn.resolved) {
      return { error: 'No active turn or wrong turnId' };
    }

    const turn = this.activeTurn;

    if (turn.actionType === ActionType.CLAIM) {
      if (turn.actingPlayerId !== playerId) return { error: 'Not the claiming player' };
      turn.attackerAnswer = answer;
      turn.attackerTimeMs = timeMs;

      this.io.to(this.gameId).emit('game:turn_answer_submitted', { userId: playerId, responseTimeMs: timeMs });
      await this.resolveTurn();
    } else if (turn.actionType === ActionType.ATTACK) {
      if (playerId === turn.actingPlayerId) {
        if (turn.attackerAnswer !== undefined) return { error: 'Already answered' };
        turn.attackerAnswer = answer;
        turn.attackerTimeMs = timeMs;
        this.io.to(this.gameId).emit('game:turn_answer_submitted', { userId: playerId, responseTimeMs: timeMs });
      } else if (playerId === turn.defenderPlayerId) {
        if (turn.defenderAnswer !== undefined) return { error: 'Already answered' };
        turn.defenderAnswer = answer;
        turn.defenderTimeMs = timeMs;
        this.io.to(this.gameId).emit('game:turn_answer_submitted', { userId: playerId, responseTimeMs: timeMs });
      } else {
        return { error: 'Not a participant in this turn' };
      }

      // Resolve when both have answered
      if (turn.attackerAnswer !== undefined && turn.defenderAnswer !== undefined) {
        await this.resolveTurn();
      }
    }

    return {};
  }

  private async resolveTurn(): Promise<void> {
    const turn = this.activeTurn;
    if (!turn || turn.resolved) return;
    turn.resolved = true;

    // Clear timers
    for (const [key, timer] of this.botTimers.entries()) {
      if (key.startsWith(turn.turnId)) {
        clearTimeout(timer);
        this.botTimers.delete(key);
      }
    }

    const attackerTime = turn.attackerTimeMs ?? this.settings.answerTimeLimit * 1000;
    const defenderTime = turn.defenderTimeMs ?? this.settings.answerTimeLimit * 1000;

    const correctAnswerStr = getCorrectAnswerString(turn.question);
    let turnResult: TurnResult;
    let attackResult: AttackResult;

    if (turn.actionType === ActionType.CLAIM) {
      const { attackerCorrect, outcome } = evaluateAnswers(
        turn.question,
        turn.attackerAnswer ?? null,
        null,
        attackerTime,
        defenderTime,
      );

      const territoryChanged = attackerCorrect;
      const updatedTerritories = [...this.territories];

      if (attackerCorrect) {
        const t = updatedTerritories.find((t) => t.territoryId === turn.targetTerritoryId);
        if (t) t.ownerId = turn.actingPlayerId;
        this.territories = updatedTerritories;

        const player = this.players.find((p) => p.userId === turn.actingPlayerId);
        if (player) {
          player.territories = [...player.territories, turn.targetTerritoryId];
          player.answersCorrect++;
          player.score += 10;
        }

        this.io.to(this.gameId).emit('game:territory_claimed', {
          territoryId: turn.targetTerritoryId,
          ownerId: turn.actingPlayerId,
        });
      }

      const claimOutcome = attackerCorrect ? TurnOutcome.ATTACKER_WIN : TurnOutcome.DEFENDER_WIN;
      turnResult = {
        id: uuidv4(),
        gameId: this.gameId,
        roundNumber: this.currentRound,
        turnNumber: turn.turnNumber,
        actingPlayerId: turn.actingPlayerId,
        actionType: ActionType.CLAIM,
        questionId: turn.question.id,
        targetTerritoryId: turn.targetTerritoryId,
        attackerAnswer: turn.attackerAnswer,
        attackerTime,
        outcome: claimOutcome,
        createdAt: new Date().toISOString(),
      };

      attackResult = {
        outcome: claimOutcome,
        attackerCorrect,
        correctAnswer: correctAnswerStr,
        territoryChanged,
        updatedTerritories,
      };

      // Update player stats
      const p = this.players.find((pl) => pl.userId === turn.actingPlayerId);
      if (p) {
        p.answersTotal++;
        p.avgResponseTime = (p.avgResponseTime * (p.answersTotal - 1) + attackerTime) / p.answersTotal;
      }

      void outcome; // used in attackerCorrect
    } else {
      const { attackerCorrect, defenderCorrect, outcome } = evaluateAnswers(
        turn.question,
        turn.attackerAnswer ?? null,
        turn.defenderAnswer ?? null,
        attackerTime,
        defenderTime,
      );

      const updatedTerritories = [...this.territories];
      let territoryChanged = false;

      if (outcome === TurnOutcome.ATTACKER_WIN) {
        const t = updatedTerritories.find((t2) => t2.territoryId === turn.targetTerritoryId);
        if (t) {
          t.ownerId = turn.actingPlayerId;
          territoryChanged = true;
        }
        this.territories = updatedTerritories;

        // Update player territories
        const attacker = this.players.find((p) => p.userId === turn.actingPlayerId);
        const defender = this.players.find((p) => p.userId === turn.defenderPlayerId);
        if (attacker) {
          attacker.territories = [...attacker.territories, turn.targetTerritoryId];
          attacker.score += 20;
          attacker.answersCorrect++;
        }
        if (defender) {
          defender.territories = defender.territories.filter((id) => id !== turn.targetTerritoryId);
          if (defender.territories.length === 0) {
            defender.isEliminated = true;
            this.io.to(this.gameId).emit('game:player_eliminated', defender.userId);
          }
        }
      }

      // Update stats
      const attacker = this.players.find((p) => p.userId === turn.actingPlayerId);
      const defender = this.players.find((p) => p.userId === turn.defenderPlayerId);
      if (attacker) {
        attacker.answersTotal++;
        attacker.avgResponseTime = (attacker.avgResponseTime * (attacker.answersTotal - 1) + attackerTime) / attacker.answersTotal;
        if (attackerCorrect) attacker.answersCorrect++;
      }
      if (defender) {
        defender.answersTotal++;
        defender.avgResponseTime = (defender.avgResponseTime * (defender.answersTotal - 1) + defenderTime) / defender.answersTotal;
        if (defenderCorrect) defender.answersCorrect++;
      }

      turnResult = {
        id: uuidv4(),
        gameId: this.gameId,
        roundNumber: this.currentRound,
        turnNumber: turn.turnNumber,
        actingPlayerId: turn.actingPlayerId,
        actionType: ActionType.ATTACK,
        questionId: turn.question.id,
        targetTerritoryId: turn.targetTerritoryId,
        sourceTerritoryId: turn.sourceTerritoryId,
        attackerAnswer: turn.attackerAnswer,
        defenderAnswer: turn.defenderAnswer,
        attackerTime,
        defenderTime,
        outcome,
        createdAt: new Date().toISOString(),
      };

      attackResult = {
        outcome,
        attackerCorrect,
        defenderCorrect,
        correctAnswer: correctAnswerStr,
        territoryChanged,
        updatedTerritories,
      };
    }

    this.io.to(this.gameId).emit('game:turn_result', { ...turnResult, attackResult });

    // Check win condition
    const activePlayers = this.players.filter((p) => !p.isEliminated);
    if (activePlayers.length === 1) {
      this.status = GameStatus.FINISHED;
      const finalState = this.getState();
      this.io.to(this.gameId).emit('game:ended', { winnerId: activePlayers[0].userId, finalState });
      activeGames.delete(this.gameId);
      return;
    }

    // Check if claiming phase is complete
    if (this.currentPhase === GamePhase.CLAIMING) {
      const unclaimedCount = this.territories.filter((t) => t.ownerId === null).length;
      if (unclaimedCount === 0) {
        this.currentPhase = GamePhase.ATTACKING;
        this.io.to(this.gameId).emit('game:phase_changed', GamePhase.ATTACKING, this.currentRound);
      }
    }

    this.advanceTurn();
  }

  advanceTurn(): void {
    // Move to next non-eliminated player
    const total = this.turnOrder.length;
    let next = (this.currentTurnIndex + 1) % total;
    let checked = 0;
    while (checked < total) {
      const uid = this.turnOrder[next];
      const player = this.players.find((p) => p.userId === uid);
      if (player && !player.isEliminated) break;
      next = (next + 1) % total;
      checked++;
    }

    if (next <= this.currentTurnIndex && this.currentPhase === GamePhase.ATTACKING) {
      this.currentRound++;
      if (this.currentRound > this.settings.rounds) {
        // End game by most territories
        this.status = GameStatus.FINISHED;
        const sorted = [...this.players].sort((a, b) => b.territories.length - a.territories.length);
        const winnerId = sorted[0]?.userId ?? '';
        const finalState = this.getState();
        this.io.to(this.gameId).emit('game:ended', { winnerId, finalState });
        activeGames.delete(this.gameId);
        return;
      }
      this.io.to(this.gameId).emit('game:phase_changed', this.currentPhase, this.currentRound);
    }

    this.currentTurnIndex = next;
    this.activeTurn = null;
    this.io.to(this.gameId).emit('game:state_update', this.getState());
  }
}
