'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, CheckCircle2, Plus } from 'lucide-react';
import { Button, Card, Input, useToast } from '@/components/ui';
import {
  COMBAT_SESSION_TYPE_LABELS,
  COMBAT_SESSION_TYPES,
  computeCombatSessionMetrics,
  formatDurationHuman,
  formatSecondsClock,
  getRpeLabel,
  type CombatSessionTypeCode,
} from '@/lib/domain/combat';
import type {
  SerializedCombatDiscipline,
  SerializedCombatTechnique,
} from '@/lib/services/combat-service';
import { cn } from '@/lib/cn';

export interface CombatSessionFormClientProps {
  initialDisciplines: SerializedCombatDiscipline[];
  initialTechniques: SerializedCombatTechnique[];
  defaultDayDate: string;
  prefill?: {
    disciplineId?: string;
    rounds?: number;
    roundSec?: number;
    restSec?: number;
  };
}

export function CombatSessionFormClient({
  initialDisciplines,
  initialTechniques,
  defaultDayDate,
  prefill,
}: CombatSessionFormClientProps) {
  const router = useRouter();
  const { addToast } = useToast();

  const disciplines = initialDisciplines;
  const [techniques, setTechniques] =
    React.useState<SerializedCombatTechnique[]>(initialTechniques);

  const [disciplineId, setDisciplineId] = React.useState(
    prefill?.disciplineId &&
      initialDisciplines.some((d) => d.id === prefill.disciplineId)
      ? prefill.disciplineId
      : (initialDisciplines[0]?.id ?? '')
  );
  const [sessionType, setSessionType] =
    React.useState<CombatSessionTypeCode>('SAC');
  const [title, setTitle] = React.useState('');
  const [dayDate, setDayDate] = React.useState(defaultDayDate);
  const [roundCount, setRoundCount] = React.useState(
    String(prefill?.rounds ?? 5)
  );
  const [roundDurationSec, setRoundDurationSec] = React.useState(
    String(prefill?.roundSec ?? 180)
  );
  const [restDurationSec, setRestDurationSec] = React.useState(
    String(prefill?.restSec ?? 60)
  );
  const [rpe, setRpe] = React.useState(7);
  const [selectedTechniqueIds, setSelectedTechniqueIds] = React.useState<
    string[]
  >([]);
  const [notes, setNotes] = React.useState('');

  // Ajout rapide technique inline
  const [quickTechName, setQuickTechName] = React.useState('');
  const [addingTech, setAddingTech] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const disciplineTechniques = React.useMemo(
    () => techniques.filter((t) => t.disciplineId === disciplineId),
    [techniques, disciplineId]
  );

  const metrics = React.useMemo(
    () =>
      computeCombatSessionMetrics({
        roundCount: Math.max(1, Number(roundCount) || 1),
        roundDurationSec: Math.max(10, Number(roundDurationSec) || 10),
        restDurationSec: Math.max(0, Number(restDurationSec) || 0),
      }),
    [roundCount, roundDurationSec, restDurationSec]
  );

  function toggleTechnique(id: string) {
    setSelectedTechniqueIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleQuickAddTechnique() {
    const trimmed = quickTechName.trim();
    if (!trimmed || !disciplineId) return;
    setAddingTech(true);
    try {
      const res = await fetch('/api/combat/techniques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disciplineId, name: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Ajout refusé',
          description: data.error ?? 'Impossible de créer cette technique.',
          variant: 'error',
        });
        return;
      }
      setTechniques((prev) => [...prev, data.technique]);
      setSelectedTechniqueIds((prev) => [...prev, data.technique.id]);
      setQuickTechName('');
    } finally {
      setAddingTech(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const activeDisc = disciplines.find((d) => d.id === disciplineId);
    const finalTitle =
      title.trim() ||
      `${activeDisc?.name ?? 'Combat'} — ${COMBAT_SESSION_TYPE_LABELS[sessionType]}`;

    setSubmitting(true);
    try {
      const res = await fetch('/api/combat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disciplineId,
          sessionType,
          title: finalTitle,
          dayDate,
          roundCount: Number(roundCount),
          roundDurationSec: Number(roundDurationSec),
          restDurationSec: Number(restDurationSec),
          perceivedIntensity: rpe,
          notes: notes.trim() || null,
          techniqueIds: selectedTechniqueIds,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Impossible d’enregistrer cette séance.');
        return;
      }

      addToast({
        title: 'Séance combat enregistrée',
        description: data.session.title,
        variant: 'success',
      });
      router.push(`/combat/${data.session.id}`);
      router.refresh();
    } catch {
      setError('Erreur réseau.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href="/combat"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-body mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sports de combat</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
          Nouvelle séance combat
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger"
          >
            {error}
          </div>
        )}

        {/* Discipline & Type */}
        <Card padding="lg" className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                Discipline
              </span>
              <Link
                href="/combat/techniques"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Gérer les disciplines
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {disciplines.map((d) => {
                const active = disciplineId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`select-discipline-${d.slug}`}
                    onClick={() => {
                      setDisciplineId(d.id);
                      setSelectedTechniqueIds([]);
                    }}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer',
                      active
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-line bg-surface-low text-body hover:bg-surface-high'
                    )}
                  >
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{d.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">
              Type de séance
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COMBAT_SESSION_TYPES.map((code) => {
                const active = sessionType === code;
                return (
                  <button
                    key={code}
                    type="button"
                    data-testid={`select-session-type-${code}`}
                    onClick={() => setSessionType(code)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer text-left',
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-line bg-surface-low text-body hover:bg-surface-high'
                    )}
                  >
                    {COMBAT_SESSION_TYPE_LABELS[code]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <Input
                label="Titre de la séance"
                type="text"
                placeholder="Ex. Paos & clinch — rythme soutenu"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="combat-title-input"
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                label="Date"
                type="date"
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value)}
                data-testid="combat-date-input"
                required
              />
            </div>
          </div>
        </Card>

        {/* Structure Rounds & RPE */}
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-body">
              Rounds &amp; intensité
            </h2>
            <span
              data-testid="combat-form-duration-preview"
              className="text-xs font-semibold text-primary metric-numeral"
            >
              Travail : {formatDurationHuman(metrics.workDurationSec)} · Total :{' '}
              {formatDurationHuman(metrics.totalDurationSec)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Rounds"
              type="number"
              min={1}
              max={50}
              value={roundCount}
              onChange={(e) => setRoundCount(e.target.value)}
              data-testid="combat-rounds-input"
              required
            />
            <Input
              label={`Durée round (s · ${formatSecondsClock(Number(roundDurationSec) || 0)})`}
              type="number"
              min={10}
              max={1800}
              value={roundDurationSec}
              onChange={(e) => setRoundDurationSec(e.target.value)}
              data-testid="combat-round-sec-input"
              required
            />
            <Input
              label={`Repos (s · ${formatSecondsClock(Number(restDurationSec) || 0)})`}
              type="number"
              min={0}
              max={600}
              value={restDurationSec}
              onChange={(e) => setRestDurationSec(e.target.value)}
              data-testid="combat-rest-sec-input"
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-body">
                Intensité perçue (RPE)
              </span>
              <span
                data-testid="combat-rpe-display"
                className="font-bold text-primary metric-numeral"
              >
                {rpe}/10 · {getRpeLabel(rpe)}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
                <button
                  key={level}
                  type="button"
                  data-testid={`combat-rpe-${level}`}
                  onClick={() => setRpe(level)}
                  aria-pressed={rpe === level}
                  className={cn(
                    'h-9 rounded-xl border text-xs font-bold metric-numeral transition-colors cursor-pointer',
                    rpe === level
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-line bg-surface-low text-body hover:bg-surface-high'
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Techniques associées & Notes */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-body">
              Techniques travaillées
            </h2>
            <span className="text-xs text-muted">
              {selectedTechniqueIds.length} sélectionnée(s)
            </span>
          </div>

          {disciplineTechniques.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {disciplineTechniques.map((tech) => {
                const selected = selectedTechniqueIds.includes(tech.id);
                return (
                  <button
                    key={tech.id}
                    type="button"
                    onClick={() => toggleTechnique(tech.id)}
                    aria-pressed={selected}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      selected
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-line bg-surface-low text-body hover:bg-surface-high'
                    )}
                  >
                    {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                    <span>{tech.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Input
                label="Ajouter une technique rapide"
                type="text"
                placeholder="Ex. Coude horizontal, crochet gauche..."
                value={quickTechName}
                onChange={(e) => setQuickTechName(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={addingTech || quickTechName.trim().length < 2}
              onClick={handleQuickAddTechnique}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter</span>
            </Button>
          </div>

          <div>
            <label
              htmlFor="combat-notes"
              className="block text-xs font-semibold text-body mb-1.5"
            >
              Notes &amp; ressentis (optionnel)
            </label>
            <textarea
              id="combat-notes"
              rows={3}
              placeholder="Garde haute sur les sorties d’échange, gestion du souffle sur les derniers rounds..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-testid="combat-notes-input"
              className="w-full rounded-2xl border border-line bg-surface-low px-3.5 py-2.5 text-sm text-body placeholder:text-subtle focus:outline-none focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/20"
            />
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Aucune estimation de calories brûlées n’est fabriquée.
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={submitting || !disciplineId}
            data-testid="combat-submit-btn"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {submitting ? 'Enregistrement...' : 'Enregistrer la séance'}
            </span>
          </Button>
        </div>
      </form>
    </div>
  );
}
