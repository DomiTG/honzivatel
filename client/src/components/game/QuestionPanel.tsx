import { useState, useEffect, useRef } from 'react';
import type { QuestionPublic } from '@honzivatel/shared/types/index.js';
import { QuestionType } from '@honzivatel/shared/types/index.js';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface QuestionPanelProps {
  question: QuestionPublic;
  turnId: string;
  timeLimit: number;
  startedAt: number;
  onSubmit: (answer: string, responseTimeMs: number) => void;
  disabled?: boolean;
}

export default function QuestionPanel({ question, turnId, timeLimit, startedAt, onSubmit, disabled }: QuestionPanelProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setSelected(null);
    setTextAnswer('');
    setSubmitted(false);
    setTimeLeft(timeLimit);
  }, [turnId, timeLimit]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, timeLimit * 1000 - elapsed);
      setTimeLeft(Math.ceil(remaining / 1000));
      if (remaining === 0 && timerRef.current) clearInterval(timerRef.current);
    }, 200);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [startedAt, timeLimit]);

  function handleSubmit() {
    if (submitted || disabled) return;
    const answer = question.type === QuestionType.MULTIPLE_CHOICE ? selected ?? '' : textAnswer.trim();
    if (!answer) return;
    const responseTimeMs = Date.now() - startedAt;
    setSubmitted(true);
    onSubmit(answer, responseTimeMs);
  }

  const isMultipleChoice = question.type === QuestionType.MULTIPLE_CHOICE && question.choices;
  const timerPct = (timeLeft / timeLimit) * 100;
  const timerColor = timerPct > 50 ? 'bg-green-500' : timerPct > 25 ? 'bg-yellow-500' : 'bg-red-500';

  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-gray-400 uppercase tracking-wide">{question.category} · {question.difficulty}</span>
        <div className="flex items-center gap-1 text-sm font-mono">
          <Clock size={14} className="text-gray-400" />
          <span className={clsx(timeLeft <= 5 ? 'text-red-400 animate-pulse' : 'text-gray-300')}>{timeLeft}s</span>
        </div>
      </div>
      <div className="w-full bg-gray-700 rounded-full h-1.5">
        <div className={clsx('h-1.5 rounded-full transition-all duration-200', timerColor)} style={{ width: `${timerPct}%` }} />
      </div>
      <p className="text-white font-medium text-sm leading-relaxed">{question.prompt}</p>
      {isMultipleChoice ? (
        <div className="grid grid-cols-2 gap-2">
          {question.choices!.map((choice, i) => (
            <button
              key={i}
              onClick={() => !submitted && !disabled && setSelected(String(i))}
              disabled={submitted || disabled}
              className={clsx(
                'rounded-lg border px-3 py-2 text-sm text-left transition-colors',
                selected === String(i)
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-gray-600 bg-gray-700 text-gray-200 hover:border-indigo-500 hover:bg-gray-600',
                (submitted || disabled) && 'cursor-not-allowed opacity-70',
              )}
            >
              <span className="font-medium text-gray-400 mr-2">{String.fromCharCode(65 + i)}.</span>
              {choice}
            </button>
          ))}
        </div>
      ) : (
        <Input
          value={textAnswer}
          onChange={(e) => setTextAnswer(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder="Type your answer..."
          disabled={submitted || disabled}
        />
      )}
      <Button
        onClick={handleSubmit}
        disabled={submitted || disabled || (isMultipleChoice ? !selected : !textAnswer.trim())}
        loading={submitted}
        className="w-full"
      >
        {submitted ? 'Submitted' : 'Submit Answer'}
      </Button>
    </div>
  );
}
