'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button, Card, Input, Select } from '@/components/ui';
import {
  advanceTimerPhase,
  COMBAT_TIMER_PRESETS,
  computeCombatSessionMetrics,
  createInitialTimerState,
  formatDurationHuman,
  formatSecondsClock,
  pauseTimer,
  resetCurrentPhase,
  startOrResumeTimer,
  tickTimerState,
  type CombatTimerConfig,
  type CombatTimerState,
} from '@/lib/domain/combat';
import type { SerializedCombatDiscipline } from '@/lib/services/combat-service';
import { cn } from '@/lib/cn';

export interface CombatTimerClientProps {
  disciplines: SerializedCombatDiscipline[];
  initialConfig: CombatTimerConfig;
  initialDisciplineId?: string;
}

function playGongTone(type: 'round' | 'rest' | 'finish') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = type === 'round' ? 880 : type === 'rest' ? 520 : 660;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Web Audio indisponible ou bloqué
  }
}

export function CombatTimerClient({
  disciplines,
  initialConfig,
  initialDisciplineId,
}: CombatTimerClientProps) {
  const [disciplineId, setDisciplineId] = React.useState(
    initialDisciplineId || disciplines[0]?.id || ''
  );
  const [config, setConfig] = React.useState<CombatTimerConfig>(initialConfig);
  const [timer, setTimer] = React.useState<CombatTimerState>(() =>
    createInitialTimerState(initialConfig)
  );
  const [soundEnabled, setSoundEnabled] = React.useState(true);

  const configRef = React.useRef(config);
  const soundRef = React.useRef(soundEnabled);
  React.useEffect(() => {
    configRef.current = config;
  }, [config]);
  React.useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  React.useEffect(() => {
    if (!timer.isRunning) return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        const { state: next, phaseChanged } = tickTimerState(
          prev,
          configRef.current,
          Date.now()
        );
        if (phaseChanged && soundRef.current) {
          if (next.phase === 'round') playGongTone('round');
          else if (next.phase === 'rest') playGongTone('rest');
          else if (next.phase === 'finished') playGongTone('finish');
        }
        return next;
      });
    }, 150);

    return () => window.clearInterval(interval);
  }, [timer.isRunning]);

  function applyNewConfig(nextConfig: CombatTimerConfig) {
    setConfig(nextConfig);
    setTimer(createInitialTimerState(nextConfig));
  }

  function handleStartPause() {
    const now = Date.now();
    if (timer.isRunning) {
      setTimer((prev) => pauseTimer(prev, now));
    } else {
      if (timer.phase === 'idle' && soundEnabled) {
        playGongTone('round');
      }
      setTimer((prev) => startOrResumeTimer(prev, config, now));
    }
  }

  function handleSkipPhase() {
    setTimer((prev) => advanceTimerPhase(prev, config, Date.now(), prev.isRunning));
  }

  function handleResetPhase() {
    setTimer((prev) => resetCurrentPhase(prev, config, Date.now()));
  }

  function handleFullReset() {
    setTimer(createInitialTimerState(config));
  }

  const remainingSec = Math.ceil(timer.remainingMs / 1000);
  const elapsedSec = Math.max(
    0,
    Math.round((timer.phaseDurationMs - timer.remainingMs) / 1000)
  );
  const progressRatio =
    timer.phaseDurationMs > 0
      ? Math.min(1, Math.max(0, 1 - timer.remainingMs / timer.phaseDurationMs))
      : timer.phase === 'finished'
        ? 1
        : 0;

  const ringRadius = 96;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const metrics = computeCombatSessionMetrics(config);

  const phaseBannerClass =
    timer.phase === 'round'
      ? 'bg-primary text-on-primary'
      : timer.phase === 'rest'
        ? 'bg-tertiary-accent text-slate-950'
        : timer.phase === 'finished'
          ? 'bg-surface-high text-body'
          : 'bg-surface-low text-body border border-line';

  const phaseTitle =
    timer.phase === 'round'
      ? 'Round en cours'
      : timer.phase === 'rest'
        ? 'Repos'
        : timer.phase === 'finished'
          ? 'Séance terminée'
          : 'Prêt';

  const prefillParams = new URLSearchParams({
    ...(disciplineId ? { disciplineId } : {}),
    rounds: String(
      timer.completedRounds > 0 ? timer.completedRounds : config.roundCount
    ),
    roundSec: String(config.roundDurationSec),
    restSec: String(config.restDurationSec),
  }).toString();

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/combat"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-body transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Sports de combat</span>
        </Link>

        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          aria-pressed={soundEnabled}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface-card px-3.5 text-xs font-semibold text-body hover:bg-surface-low transition-colors cursor-pointer"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4 text-muted" aria-hidden="true" />
          )}
          <span>{soundEnabled ? 'Gong activé' : 'Muet'}</span>
        </button>
      </div>

      <h1 className="text-2xl font-extrabold tracking-tight text-body">
        Minuteur de rounds
      </h1>

      {/* Bandeau phase haute lisibilité (Figma 2001:2704) */}
      <div
        data-testid="timer-phase-banner"
        className={cn(
          'rounded-2xl px-5 py-4 flex items-center justify-between gap-4 transition-colors',
          phaseBannerClass
        )}
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
            Phase actuelle
          </p>
          <p data-testid="timer-phase-label" className="text-xl font-extrabold">
            {phaseTitle}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
            Round
          </p>
          <p
            data-testid="timer-round-counter"
            className="text-xl font-extrabold metric-numeral"
          >
            {timer.currentRound} / {config.roundCount}
          </p>
        </div>
      </div>

      {/* Cadran circulaire géant */}
      <Card padding="lg" className="flex flex-col items-center space-y-5">
        <div className="relative flex items-center justify-center">
          <svg
            width="224"
            height="224"
            viewBox="0 0 224 224"
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="112"
              cy="112"
              r={ringRadius}
              fill="none"
              stroke="var(--nf-surface-high)"
              strokeWidth="12"
            />
            <circle
              cx="112"
              cy="112"
              r={ringRadius}
              fill="none"
              stroke={
                timer.phase === 'rest'
                  ? 'var(--nf-tertiary-accent)'
                  : 'var(--nf-primary)'
              }
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              className="transition-[stroke-dashoffset] duration-150"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Temps restant
            </span>
            <span
              data-testid="timer-clock"
              className="text-5xl font-extrabold tracking-tight text-body metric-numeral mt-1"
            >
              {formatSecondsClock(remainingSec)}
            </span>
            <span className="mt-2 rounded-full bg-surface-low px-3 py-0.5 text-xs font-semibold text-muted">
              Repos : {formatSecondsClock(config.restDurationSec)}
            </span>
          </div>
        </div>

        <div className="w-full grid grid-cols-3 text-center text-xs text-muted border-t border-line-subtle pt-4">
          <div>
            <span className="block text-[11px]">Écoulé</span>
            <strong className="text-body metric-numeral">
              {formatSecondsClock(elapsedSec)}
            </strong>
          </div>
          <div>
            <span className="block text-[11px]">Travail prévu</span>
            <strong className="text-body metric-numeral">
              {formatDurationHuman(metrics.workDurationSec)}
            </strong>
          </div>
          <div>
            <span className="block text-[11px]">Total séance</span>
            <strong className="text-body metric-numeral">
              {formatDurationHuman(metrics.totalDurationSec)}
            </strong>
          </div>
        </div>

        {/* Contrôles principaux */}
        <div className="w-full grid grid-cols-3 gap-2.5 pt-1">
          <Button
            type="button"
            variant="secondary"
            onClick={handleResetPhase}
            data-testid="timer-reset-phase-btn"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={handleStartPause}
            data-testid="timer-toggle-btn"
          >
            {timer.isRunning ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>
                  {timer.phase === 'idle' || timer.phase === 'finished'
                    ? 'Démarrer'
                    : 'Reprendre'}
                </span>
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleSkipPhase}
            disabled={timer.phase === 'finished'}
            data-testid="timer-skip-btn"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
            <span>Passer</span>
          </Button>
        </div>

        <div className="w-full flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleFullReset}
            data-testid="timer-full-reset-btn"
            className="text-xs font-semibold text-muted hover:text-body cursor-pointer"
          >
            Réinitialiser le cycle
          </button>
          <Link
            href={`/combat/new?${prefillParams}`}
            data-testid="timer-save-session-link"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Enregistrer cette séance</span>
          </Link>
        </div>
      </Card>

      {/* Configuration rapide */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-body">Réglages du cycle</h2>
          <div className="flex flex-wrap gap-1.5">
            {COMBAT_TIMER_PRESETS.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={timer.isRunning}
                onClick={() =>
                  applyNewConfig({
                    roundCount: p.roundCount,
                    roundDurationSec: p.roundDurationSec,
                    restDurationSec: p.restDurationSec,
                  })
                }
                className="rounded-full bg-surface-low px-2.5 py-1 text-[11px] font-semibold text-muted hover:text-body disabled:opacity-50 cursor-pointer"
              >
                {p.roundCount}×{formatSecondsClock(p.roundDurationSec)}
              </button>
            ))}
          </div>
        </div>

        {disciplines.length > 0 && (
          <Select
            label="Discipline"
            value={disciplineId}
            disabled={timer.isRunning}
            onChange={(e) => setDisciplineId(e.target.value)}
            options={disciplines.map((d) => ({ value: d.id, label: d.name }))}
          />
        )}

        <div className="grid grid-cols-3 gap-3">
          <Input
            label="Rounds"
            type="number"
            min={1}
            max={50}
            disabled={timer.isRunning}
            value={String(config.roundCount)}
            onChange={(e) =>
              applyNewConfig({
                ...config,
                roundCount: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
              })
            }
          />
          <Input
            label="Round (sec)"
            type="number"
            min={10}
            max={1800}
            disabled={timer.isRunning}
            value={String(config.roundDurationSec)}
            onChange={(e) =>
              applyNewConfig({
                ...config,
                roundDurationSec: Math.max(
                  10,
                  Math.min(1800, Number(e.target.value) || 10)
                ),
              })
            }
          />
          <Input
            label="Repos (sec)"
            type="number"
            min={0}
            max={600}
            disabled={timer.isRunning}
            value={String(config.restDurationSec)}
            onChange={(e) =>
              applyNewConfig({
                ...config,
                restDurationSec: Math.max(
                  0,
                  Math.min(600, Number(e.target.value) || 0)
                ),
              })
            }
          />
        </div>
      </Card>
    </div>
  );
}
