import type { Question } from '@honzivatel/shared';
import { BotDifficulty, QuestionType } from '@honzivatel/shared';

export interface BotAnswerResult {
  answer: string;
  delayMs: number;
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function getBotAnswer(question: Question, difficulty: BotDifficulty): BotAnswerResult {
  const { type, answerPayload } = question;

  let correctRate: number;
  let delayMs: number;

  switch (difficulty) {
    case BotDifficulty.EASY:
      correctRate = 0.4;
      delayMs = randomBetween(2000, 3000);
      break;
    case BotDifficulty.MEDIUM:
      correctRate = 0.65;
      delayMs = randomBetween(1000, 2000);
      break;
    case BotDifficulty.HARD:
      correctRate = 0.85;
      delayMs = randomBetween(500, 1000);
      break;
    default:
      correctRate = 0.5;
      delayMs = randomBetween(1000, 2000);
  }

  const isCorrect = Math.random() < correctRate;

  if (type === QuestionType.MULTIPLE_CHOICE) {
    const payload = answerPayload as { choices: string[]; correctIndex: number };
    if (isCorrect) {
      return { answer: String(payload.correctIndex), delayMs };
    }
    const wrongChoices = payload.choices
      .map((_, i) => i)
      .filter((i) => i !== payload.correctIndex);
    const wrongIdx = wrongChoices[Math.floor(Math.random() * wrongChoices.length)] ?? 0;
    return { answer: String(wrongIdx), delayMs };
  }

  if (!isCorrect) {
    return { answer: '', delayMs };
  }

  if (type === QuestionType.NUMERIC) {
    const payload = answerPayload as { correctAnswer: number };
    return { answer: String(payload.correctAnswer), delayMs };
  }

  if (type === QuestionType.TEXT) {
    const payload = answerPayload as { correctAnswer: string };
    return { answer: payload.correctAnswer, delayMs };
  }

  if (type === QuestionType.DATE) {
    const payload = answerPayload as { correctDate: string };
    return { answer: payload.correctDate, delayMs };
  }

  return { answer: '', delayMs };
}
