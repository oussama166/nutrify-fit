'use client';

import * as React from 'react';
import {
  Flag,
  Info,
  Pencil,
  Plus,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import { WeightTrendChart } from '@/components/features/charts/BiometricsCharts';
import type {
  SerializedWeightEntry,
  WeightOverview,
} from '@/lib/services/weight-service';
import {
  formatWeightValue,
  kgToLb,
  type StatsPeriod,
  type WeightUnitCode,
} from '@/lib/domain/biometrics';
import { cn } from '@/lib/cn';

const PERIODS: Array<{ value: StatsPeriod; label: string }> = [
  { value: '7d', label: '7 j' },
  { value: '30d', label: '30 j' },
  { value: '90d', label: '90 j' },
  { value: 'all', label: 'Tout' },
];

export function WeightClient({
  initialOverview,
}: {
  initialOverview: WeightOverview;
}) {
  const { addToast } = useToast();
  const [overview, setOverview] = React.useState<WeightOverview>(initialOverview);
  const [displayUnit, setDisplayUnit] = React.useState<WeightUnitCode>(
    initialOverview.preferredUnit
  );
  const [loading, setLoading] = React.useState(false);

  // Modale ajout / édition
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SerializedWeightEntry | null>(
    null
  );
  const [weightInput, setWeightInput] = React.useState('');
  const [unitInput, setUnitInput] = React.useState<WeightUnitCode>(
    initialOverview.preferredUnit
  );
  const [dateInput, setDateInput] = React.useState(initialOverview.todayDayDate);
  const [notesInput, setNotesInput] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async (period: StatsPeriod) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/weight?period=${period}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setOverview(data.overview);
    } finally {
      setLoading(false);
    }
  }, []);

  const openCreate = () => {
    setEditing(null);
    setWeightInput('');
    setUnitInput(displayUnit);
    setDateInput(overview.todayDayDate);
    setNotesInput('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (entry: SerializedWeightEntry) => {
    setEditing(entry);
    setWeightInput(
      displayUnit === 'LB'
        ? String(kgToLb(entry.weightKg))
        : String(entry.weightKg)
    );
    setUnitInput(displayUnit);
    setDateInput(entry.dayDate);
    setNotesInput(entry.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsedWeight = Number(weightInput.replace(',', '.'));
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setFormError('Veuillez saisir un poids valide.');
      return;
    }

    try {
      setSaving(true);
      const url = editing ? `/api/weight/${editing.id}` : '/api/weight';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weight: parsedWeight,
          unit: unitInput,
          dayDate: dateInput,
          notes: notesInput.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? 'Pesée invalide.');
        return;
      }

      setModalOpen(false);
      await refresh(overview.period);
      addToast({
        title: editing ? 'Pesée mise à jour' : 'Pesée enregistrée',
        description: formatWeightValue(data.entry.weightKg, displayUnit),
        variant: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: SerializedWeightEntry) => {
    const res = await fetch(`/api/weight/${entry.id}`, { method: 'DELETE' });
    if (!res.ok) {
      addToast({ title: 'Suppression impossible', variant: 'error' });
      return;
    }
    await refresh(overview.period);
    addToast({ title: 'Pesée supprimée', variant: 'info' });
  };

  const { trend } = overview;

  return (
    <div className={cn('space-y-6 transition-opacity', loading && 'opacity-70')}>
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="primary" dot className="mb-1.5">
            Suivi pondéral Prisma
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Poids &amp; Progression
          </h1>
          <p className="text-sm text-muted mt-1">
            Historique de vos pesées en kilogrammes ou livres, avec graphique Recharts sans tendance trompeuse.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-line bg-surface-card p-0.5">
            {(['KG', 'LB'] as WeightUnitCode[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setDisplayUnit(u)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold cursor-pointer',
                  displayUnit === u
                    ? 'bg-primary text-on-primary'
                    : 'text-muted hover:text-body'
                )}
              >
                {u.toLowerCase()}
              </button>
            ))}
          </div>

          <Button onClick={openCreate} data-testid="open-add-weight-btn">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Enregistrer une pesée</span>
          </Button>
        </div>
      </div>

      {/* 3 cartes KPI honnêtes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Dernière pesée
            </span>
            <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span
            data-testid="weight-latest-value"
            className="metric-numeral text-2xl font-extrabold text-body block"
          >
            {trend.latestKg !== null
              ? formatWeightValue(trend.latestKg, displayUnit)
              : '—'}
          </span>
          <p className="text-xs text-muted">
            {overview.entries[0]
              ? `Mesurée le ${overview.entries[0].dayDate}`
              : 'Aucune mesure sur cette période'}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Objectif cible
            </span>
            <Flag className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-primary block">
            {overview.targetWeightKg !== null
              ? formatWeightValue(overview.targetWeightKg, displayUnit)
              : 'Non défini'}
          </span>
          <p className="text-xs text-muted">
            {overview.targetWeightKg !== null && trend.latestKg !== null
              ? `Écart : ${formatWeightValue(
                  Math.abs(trend.latestKg - overview.targetWeightKg),
                  displayUnit
                )}`
              : 'Configurable dans Objectifs'}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Évolution sur période
            </span>
            {trend.deltaKg !== null && trend.deltaKg > 0 ? (
              <TrendingUp className="h-4 w-4 text-tertiary" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-4 w-4 text-primary" aria-hidden="true" />
            )}
          </div>
          <span
            data-testid="weight-delta-value"
            className="metric-numeral text-2xl font-extrabold text-body block"
          >
            {trend.status === 'trend' && trend.deltaKg !== null
              ? `${trend.deltaKg > 0 ? '+' : ''}${formatWeightValue(
                  Math.abs(trend.deltaKg),
                  displayUnit
                ).replace(/^/, trend.deltaKg < 0 ? '-' : '')}`
              : '—'}
          </span>
          <p className="text-xs text-muted">
            {trend.status === 'empty'
              ? 'Aucune donnée sur la période'
              : trend.status === 'single_point'
                ? 'Mesure unique (tendance non calculable)'
                : `Sur ${trend.count} mesures`}
          </p>
        </Card>
      </div>

      {/* Graphique Recharts */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Évolution du poids</CardTitle>
            <CardDescription>
              Courbe réelle de vos pesées enregistrées
              {overview.targetWeightKg !== null &&
                ` • Ligne pointillée : cible ${formatWeightValue(
                  overview.targetWeightKg,
                  displayUnit
                )}`}
            </CardDescription>
          </div>

          <div className="inline-flex rounded-full bg-surface-low p-0.5">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                data-testid={`weight-period-${p.value}`}
                onClick={() => void refresh(p.value)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors',
                  overview.period === p.value
                    ? 'bg-primary text-on-primary'
                    : 'text-muted hover:text-body'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <WeightTrendChart
          points={overview.chartPoints}
          targetKg={overview.targetWeightKg}
          unit={displayUnit}
        />
      </Card>

      {/* Historique des pesées */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Historique des pesées ({overview.entries.length})</CardTitle>
              <CardDescription>
                Modifiez ou supprimez une pesée directement depuis la liste
              </CardDescription>
            </div>
          </CardHeader>

          {overview.entries.length === 0 ? (
            <EmptyState
              icon={<Scale className="h-6 w-6" />}
              title="Aucune pesée sur cette période"
              description="Enregistrez une pesée ou élargissez la période sélectionnée."
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Ajouter une pesée</span>
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2" data-testid="weight-entries-list">
              {overview.entries.map((entry) => (
                <li
                  key={entry.id}
                  data-testid={`weight-entry-${entry.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface-low px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-body">
                        {entry.dayDate}
                      </span>
                      <Badge variant="neutral">{entry.inputUnit}</Badge>
                    </div>
                    {entry.notes && (
                      <p className="text-xs text-muted truncate mt-0.5">
                        {entry.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="metric-numeral text-base font-extrabold text-body mr-1">
                      {formatWeightValue(entry.weightKg, displayUnit)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={`Modifier la pesée du ${entry.dayDate}`}
                      onClick={() => openEdit(entry)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-danger"
                      aria-label={`Supprimer la pesée du ${entry.dayDate}`}
                      onClick={() => handleDelete(entry)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="md" className="lg:col-span-4 bg-surface-low border-line-subtle" elevated={false}>
          <div className="flex items-start gap-2.5 text-xs text-muted leading-relaxed">
            <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="font-bold text-body">Comprendre les variations</p>
              <p>
                Le poids varie naturellement de 0,5 à 1,5 kg d’un jour à l’autre
                selon l’hydratation, le sel et le glycogène. Observez la tendance
                sur plusieurs mesures plutôt qu’une seule pesée isolée.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Modale ajout / édition pesée */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier une pesée' : 'Enregistrer une pesée'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="weight-entry-form"
              loading={saving}
              data-testid="weight-form-submit"
            >
              {editing ? 'Mettre à jour' : 'Enregistrer'}
            </Button>
          </>
        }
      >
        <form id="weight-entry-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger-container px-3.5 py-2.5 text-xs font-semibold text-danger-on-container"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Poids *"
              type="number"
              step="any"
              min={20}
              max={770}
              placeholder={unitInput === 'LB' ? 'Ex. 163.5' : 'Ex. 74.0'}
              data-testid="weight-value-input"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              required
            />
            <Select
              label="Unité"
              value={unitInput}
              onChange={(e) => setUnitInput(e.target.value as WeightUnitCode)}
              options={[
                { value: 'KG', label: 'Kilogrammes (kg)' },
                { value: 'LB', label: 'Livres (lb)' },
              ]}
            />
          </div>

          <Input
            label="Date de mesure *"
            type="date"
            data-testid="weight-date-input"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            required
          />

          <Input
            label="Note (optionnel)"
            placeholder="Ex. À jeun le matin"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
          />
        </form>
      </Dialog>
    </div>
  );
}
