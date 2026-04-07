// Pure answer evaluators - no side effects, fully testable

export type EvalResult = {
  winner: 'attacker' | 'defender' | 'tie';
  attackerCorrect: boolean;
  defenderCorrect: boolean;
};

// ─── Text normalization ───────────────────────────────────────────────────────

const DIACRITICS_MAP: Record<string, string> = {
  á: 'a', č: 'c', ď: 'd', é: 'e', ě: 'e', í: 'i', ň: 'n',
  ó: 'o', ř: 'r', š: 's', ť: 't', ú: 'u', ů: 'u', ý: 'y', ž: 'z',
  Á: 'a', Č: 'c', Ď: 'd', É: 'e', Ě: 'e', Í: 'i', Ň: 'n',
  Ó: 'o', Ř: 'r', Š: 's', Ť: 't', Ú: 'u', Ů: 'u', Ý: 'y', Ž: 'z',
};

export function normalizeText(text: string): string {
  return text
    .split('')
    .map((c) => DIACRITICS_MAP[c] ?? c)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function isFuzzyMatch(answer: string, correct: string, threshold = 2): boolean {
  const norm = normalizeText(answer);
  const normCorrect = normalizeText(correct);
  return levenshtein(norm, normCorrect) <= threshold;
}

// ─── Evaluators ──────────────────────────────────────────────────────────────

export function evaluateMultipleChoice(
  attackerAnswer: number | null,
  defenderAnswer: number | null,
  correctIndex: number,
  attackerTime: number,
  defenderTime: number
): EvalResult {
  const aCorrect = attackerAnswer === correctIndex;
  const dCorrect = defenderAnswer === correctIndex;

  if (aCorrect && dCorrect) {
    const winner = attackerTime < defenderTime ? 'attacker' : defenderTime < attackerTime ? 'defender' : 'tie';
    return { winner, attackerCorrect: true, defenderCorrect: true };
  }
  if (aCorrect) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: false };
  if (dCorrect) return { winner: 'defender', attackerCorrect: false, defenderCorrect: true };
  return { winner: 'tie', attackerCorrect: false, defenderCorrect: false };
}

export function evaluateNumeric(
  attackerAnswer: number | null,
  defenderAnswer: number | null,
  correctAnswer: number,
  attackerTime: number,
  defenderTime: number
): EvalResult {
  const aDist = attackerAnswer !== null ? Math.abs(attackerAnswer - correctAnswer) : Infinity;
  const dDist = defenderAnswer !== null ? Math.abs(defenderAnswer - correctAnswer) : Infinity;

  if (aDist === Infinity && dDist === Infinity) {
    return { winner: 'tie', attackerCorrect: false, defenderCorrect: false };
  }
  if (aDist < dDist) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: false };
  if (dDist < aDist) return { winner: 'defender', attackerCorrect: false, defenderCorrect: true };
  // equal distance → faster wins
  const winner = attackerTime < defenderTime ? 'attacker' : defenderTime < attackerTime ? 'defender' : 'tie';
  return { winner, attackerCorrect: true, defenderCorrect: true };
}

export function evaluateText(
  attackerAnswer: string | null,
  defenderAnswer: string | null,
  correctAnswer: string,
  attackerTime: number,
  defenderTime: number,
  fuzzyThreshold = 2
): EvalResult {
  const aCorrect = attackerAnswer !== null && isFuzzyMatch(attackerAnswer, correctAnswer, fuzzyThreshold);
  const dCorrect = defenderAnswer !== null && isFuzzyMatch(defenderAnswer, correctAnswer, fuzzyThreshold);

  if (aCorrect && dCorrect) {
    const winner = attackerTime < defenderTime ? 'attacker' : defenderTime < attackerTime ? 'defender' : 'tie';
    return { winner, attackerCorrect: true, defenderCorrect: true };
  }
  if (aCorrect) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: false };
  if (dCorrect) return { winner: 'defender', attackerCorrect: false, defenderCorrect: true };
  return { winner: 'tie', attackerCorrect: false, defenderCorrect: false };
}

export function evaluateDate(
  attackerAnswer: string | null,
  defenderAnswer: string | null,
  correctAnswer: string,
  attackerTime: number,
  defenderTime: number
): EvalResult {
  const MS_PER_DAY = 86400000;
  const correct = new Date(correctAnswer).getTime();

  const aDist = attackerAnswer !== null ? Math.abs(new Date(attackerAnswer).getTime() - correct) / MS_PER_DAY : Infinity;
  const dDist = defenderAnswer !== null ? Math.abs(new Date(defenderAnswer).getTime() - correct) / MS_PER_DAY : Infinity;

  if (aDist === Infinity && dDist === Infinity) {
    return { winner: 'tie', attackerCorrect: false, defenderCorrect: false };
  }
  if (aDist < dDist) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: false };
  if (dDist < aDist) return { winner: 'defender', attackerCorrect: false, defenderCorrect: true };
  const winner = attackerTime < defenderTime ? 'attacker' : defenderTime < attackerTime ? 'defender' : 'tie';
  return { winner, attackerCorrect: true, defenderCorrect: true };
}

export function evaluateLocation(
  attackerAnswer: { x: number; y: number } | null,
  defenderAnswer: { x: number; y: number } | null,
  correctPoint: { x: number; y: number },
  tolerance: number,
  attackerTime: number,
  defenderTime: number
): EvalResult {
  function dist(p: { x: number; y: number } | null): number {
    if (!p) return Infinity;
    return Math.sqrt(Math.pow(p.x - correctPoint.x, 2) + Math.pow(p.y - correctPoint.y, 2));
  }

  const aDist = dist(attackerAnswer);
  const dDist = dist(defenderAnswer);

  const aHit = aDist <= tolerance;
  const dHit = dDist <= tolerance;

  if (aHit && dHit) {
    // both in zone → closer wins, else faster
    if (aDist < dDist) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: true };
    if (dDist < aDist) return { winner: 'defender', attackerCorrect: true, defenderCorrect: true };
    const winner = attackerTime < defenderTime ? 'attacker' : defenderTime < attackerTime ? 'defender' : 'tie';
    return { winner, attackerCorrect: true, defenderCorrect: true };
  }
  if (aHit) return { winner: 'attacker', attackerCorrect: true, defenderCorrect: false };
  if (dHit) return { winner: 'defender', attackerCorrect: false, defenderCorrect: true };

  // neither in zone → closer to correct point wins
  if (aDist < dDist) return { winner: 'attacker', attackerCorrect: false, defenderCorrect: false };
  if (dDist < aDist) return { winner: 'defender', attackerCorrect: false, defenderCorrect: false };
  return { winner: 'tie', attackerCorrect: false, defenderCorrect: false };
}
