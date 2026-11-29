'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Globe,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import { HydrationBarChart } from '@/components/features/charts/BiometricsCharts';
import type {
  SerializedWaterEntry,
  WaterOverview,
} from '@/lib/services/water-service';
import {
  formatWaterAmount,
  mlToOz,
  type WaterUnitCode,
} from '@/lib/domain/biometrics';
import { formatFrenchDayLabel, shiftDayDate } from '@/lib/domain/date';
import { cn } from '@/lib/cn';

const QUICK_PRESETS = [
  { ml: 150, label: 'Tasse / Espresso' },
  { ml: 250, label: 'Verre standard' },
  { ml: 500, label: 'Gourde sport' },
  { ml: 750, label: 'Grande bouteille' },
];

export function WaterClient({
  initialOverview,
}: {
  initialOverview: WaterOverview;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [overview, setOverview] = React.useState<WaterOverview>(initialOverview);
  const [displayUnit, setDisplayUnit] = React.useState<WaterUnitCode>(
    initialOverview.preferredUnit
  );
  const [periodDays, setPeriodDays] = React.useState<number>(7);
  const [loading, setLoading] = React.useState(false);

  // Saisie personnalisée
  const [customAmount, setCustomAmount] = React.useState('');
  const [customUnit, setCustomUnit] = React.useState<WaterUnitCode>(
    initialOverview.preferredUnit
  );
  const [customLabel, setCustomLabel] = React.useState('');
  const [adding, setAdding] = React.useState(false);

  // Modale édition
  const [editing, setEditing] = React.useState<SerializedWaterEntry | null>(null);
  const [editAmount, setEditAmount] = React.useState('');
  const [editLabel, setEditLabel] = React.useState('');
  const [savingEdit, setSavingEdit] = React.useState(false);

  const refresh = React.useCallback(
    async (targetDate: string, days: number, syncUrl = false) => {
      try {
        setLoading(true);
        const res = await fetch(
          `/api/water?date=${encodeURIComponent(targetDate)}&days=${days}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        setOverview(data.overview);
        if (syncUrl) {
          router.replace(`/water?date=${targetDate}`, { scroll: false });
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  const handleQuickAdd = async (amountMl: number, label: string) => {
    try {
      setAdding(true);
      const res = await fetch('/api/water', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountMl,
          unit: 'ML',
          dayDate: overview.dayDate,
          label,
        }),
      });
      if (!res.ok) {
        addToast({ title: 'Erreur d’enregistrement', variant: 'error' });
        return;
      }
      await refresh(overview.dayDate, periodDays, false);
      addToast({
        title: `+${formatWaterAmount(amountMl, displayUnit)} ajoutés`,
        description: label,
        variant: 'info',
      });
    } finally {
      setAdding(false);
    }
  };

  const handleCustomSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const num = Number(customAmount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      addToast({
        title: 'Quantité invalide',
        description: 'Saisissez une quantité positive.',
        variant: 'error',
      });
      return;
    }

    try {
      setAdding(true);
      const res = await fetch('/api/water', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: num,
          unit: customUnit,
          dayDate: overview.dayDate,
          label: customLabel.trim() || 'Prise personnalisée',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: 'Refusé',
          description: data.error ?? 'Vérifiez la quantité.',
          variant: 'error',
        });
        return;
      }

      setCustomAmount('');
      setCustomLabel('');
      await refresh(overview.dayDate, periodDays, false);
      addToast({
        title: 'Prise d’eau enregistrée',
        description: formatWaterAmount(data.entry.amountMl, displayUnit),
        variant: 'success',
      });
    } finally {
      setAdding(false);
    }
  };

  const openEdit = (entry: SerializedWaterEntry) => {
    setEditing(entry);
    setEditAmount(String(entry.amountMl));
    setEditLabel(entry.label ?? '');
  };

  const handleConfirmEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;

    try {
      setSavingEdit(true);
      const res = await fetch(`/api/water/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(editAmount.replace(',', '.')),
          unit: 'ML',
          label: editLabel.trim() || null,
        }),
      });
      if (!res.ok) {
        addToast({ title: 'Modification refusée', variant: 'error' });
        return;
      }
      setEditing(null);
      await refresh(overview.dayDate, periodDays, false);
      addToast({ title: 'Prise d’eau mise à jour', variant: 'success' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (entry: SerializedWaterEntry) => {
    const res = await fetch(`/api/water/${entry.id}`, { method: 'DELETE' });
    if (!res.ok) {
      addToast({ title: 'Suppression impossible', variant: 'error' });
      return;
    }
    await refresh(overview.dayDate, periodDays, false);
    addToast({ title: 'Prise d’eau supprimée', variant: 'info' });
  };

  const pct = Math.min(
    100,
    Math.round((overview.todayTotalMl / (overview.dailyTargetMl || 1)) * 100)
  );
  const remainingMl = Math.max(0, overview.dailyTargetMl - overview.todayTotalMl);
  const ringCircumference = 2 * Math.PI * 64;
  const ringOffset = ringCircumference * (1 - pct / 100);

  return (
    <div className={cn('space-y-6 transition-opacity', loading && 'opacity-70')}>
      {/* En-tête + Date + Unité */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="secondary" dot>
              Suivi hydrique Prisma
            </Badge>
            <Badge variant="neutral">
              <Globe className="h-3 w-3" aria-hidden="true" />
              {overview.timezone}
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Hydratation quotidienne
          </h1>
          <p className="text-sm text-muted mt-1">
            Enregistrez vos prises d’eau en millilitres ou onces liquides (fl oz) et suivez votre régularité.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sélecteur unité d'affichage */}
          <div className="inline-flex rounded-full border border-line bg-surface-card p-0.5">
            {(['ML', 'OZ'] as WaterUnitCode[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setDisplayUnit(u)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  displayUnit === u
                    ? 'bg-secondary text-white'
                    : 'text-muted hover:text-body'
                )}
              >
                {u === 'ML' ? 'ml' : 'fl oz'}
              </button>
            ))}
          </div>

          {/* Sélecteur date */}
          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-card px-1.5 py-1">
            <button
              type="button"
              aria-label="Jour précédent"
              onClick={() =>
                void refresh(shiftDayDate(overview.dayDate, -1), periodDays, true)
              }
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-low hover:text-body cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold text-body">
              <Calendar className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              {formatFrenchDayLabel(overview.dayDate, overview.todayDayDate)}
            </span>
            <button
              type="button"
              aria-label="Jour suivant"
              onClick={() =>
                void refresh(shiftDayDate(overview.dayDate, 1), periodDays, true)
              }
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-low hover:text-body cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Grille principale 12 cols */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne gauche (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Jauge principale */}
          <Card padding="lg">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative h-40 w-40 shrink-0 flex items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 150 150" aria-hidden="true">
                  <circle
                    cx="75"
                    cy="75"
                    r="64"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-surface-highest"
                  />
                  <circle
                    cx="75"
                    cy="75"
                    r="64"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="text-secondary transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <Droplets className="h-4 w-4 text-secondary mb-0.5" aria-hidden="true" />
                  <span
                    data-testid="water-page-total"
                    className="metric-numeral text-2xl font-extrabold text-body"
                  >
                    {displayUnit === 'OZ'
                      ? mlToOz(overview.todayTotalMl)
                      : overview.todayTotalMl.toLocaleString('fr-FR')}
                  </span>
                  <span className="text-[11px] font-medium text-muted">
                    / {formatWaterAmount(overview.dailyTargetMl, displayUnit)}
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-2 text-center sm:text-left">
                <Badge variant="secondary" data-testid="water-page-pct">
                  {pct}% de l’objectif quotidien
                </Badge>
                <h2 className="text-xl font-bold text-body">
                  {remainingMl === 0
                    ? 'Objectif hydrique atteint !'
                    : `Reste ${formatWaterAmount(remainingMl, displayUnit)} aujourd’hui`}
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  {overview.todayEntries.length} prise(s) enregistrée(s) le{' '}
                  {overview.dayDate}. Moyenne sur les {overview.periodSummary.loggedDaysCount} jour(s)
                  renseigné(s) :{' '}
                  <strong className="text-body">
                    {overview.periodSummary.averageMlLoggedDays !== null
                      ? formatWaterAmount(
                          overview.periodSummary.averageMlLoggedDays,
                          displayUnit
                        )
                      : '—'}
                  </strong>
                  .
                </p>
              </div>
            </div>
          </Card>

          {/* Enregistrement rapide + personnalisé */}
          <Card padding="lg" className="space-y-4">
            <CardHeader className="mb-0">
              <div>
                <CardTitle>Enregistrement rapide</CardTitle>
                <CardDescription>
                  Ajoutez un volume prédéfini ou saisissez une quantité en ml ou fl oz
                </CardDescription>
              </div>
            </CardHeader>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.ml}
                  type="button"
                  disabled={adding}
                  data-testid={`water-quick-${preset.ml}`}
                  onClick={() => handleQuickAdd(preset.ml, preset.label)}
                  className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface-low px-3 py-3 text-center hover:border-secondary hover:bg-secondary-container/40 active:scale-95 transition-all cursor-pointer"
                >
                  <span className="metric-numeral text-sm font-extrabold text-secondary">
                    +{formatWaterAmount(preset.ml, displayUnit)}
                  </span>
                  <span className="text-[11px] text-muted mt-0.5">
                    {preset.label}
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCustomSubmit}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-line-subtle items-end"
            >
              <div className="sm:col-span-4">
                <Input
                  label="Quantité"
                  type="number"
                  step="any"
                  min="1"
                  placeholder={customUnit === 'OZ' ? 'Ex. 12' : 'Ex. 330'}
                  data-testid="water-custom-amount"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  label="Unité"
                  data-testid="water-custom-unit"
                  value={customUnit}
                  onChange={(e) =>
                    setCustomUnit(e.target.value as WaterUnitCode)
                  }
                  options={[
                    { value: 'ML', label: 'ml' },
                    { value: 'OZ', label: 'fl oz' },
                  ]}
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  label="Libellé (opt.)"
                  placeholder="Ex. Thé vert"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  loading={adding}
                  data-testid="water-custom-submit"
                  className="w-full h-11"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Ajouter</span>
                </Button>
              </div>
            </form>
          </Card>

          {/* Journal des prises du jour */}
          <Card padding="lg">
            <CardHeader>
              <div>
                <CardTitle>Journal des prises du jour</CardTitle>
                <CardDescription>
                  Total cumulé : {formatWaterAmount(overview.todayTotalMl, displayUnit)}
                </CardDescription>
              </div>
            </CardHeader>

            {overview.todayEntries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-surface-low/50 py-6 text-center text-xs text-muted">
                Aucune prise d’eau enregistrée pour cette journée.
              </p>
            ) : (
              <ul className="space-y-2" data-testid="water-entries-list">
                {overview.todayEntries.map((entry) => (
                  <li
                    key={entry.id}
                    data-testid={`water-entry-${entry.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface-low px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-body truncate">
                        {entry.label ?? 'Prise d’eau'}
                      </p>
                      <p className="text-xs text-muted">{entry.timeLabel}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="metric-numeral text-sm font-bold text-secondary mr-1">
                        {formatWaterAmount(entry.amountMl, displayUnit)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Modifier ${entry.label ?? 'prise d’eau'}`}
                        onClick={() => openEdit(entry)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:text-danger"
                        aria-label={`Supprimer ${entry.label ?? 'prise d’eau'}`}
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
        </div>

        {/* Colonne droite (5 cols) : Graphique Recharts */}
        <div className="lg:col-span-5 space-y-6">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Adhérence hydrique</CardTitle>
                <CardDescription>
                  {overview.periodSummary.goalReachedDaysCount} /{' '}
                  {overview.periodSummary.daysCount} jour(s) à l’objectif
                </CardDescription>
              </div>

              <div className="inline-flex rounded-full bg-surface-low p-0.5">
                {[7, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setPeriodDays(d);
                      void refresh(overview.dayDate, d, false);
                    }}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold cursor-pointer',
                      periodDays === d
                        ? 'bg-primary text-on-primary'
                        : 'text-muted hover:text-body'
                    )}
                  >
                    {d} j
                  </button>
                ))}
              </div>
            </div>

            <HydrationBarChart
              series={overview.periodSummary.series}
              targetMl={overview.dailyTargetMl}
              unit={displayUnit}
            />
          </Card>
        </div>
      </div>

      {/* Modale modification d'une prise */}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Modifier une prise d’eau"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="edit-water-form"
              loading={savingEdit}
              data-testid="water-edit-submit"
            >
              Enregistrer
            </Button>
          </>
        }
      >
        <form id="edit-water-form" onSubmit={handleConfirmEdit} className="space-y-4">
          <Input
            label="Volume (ml)"
            type="number"
            min={10}
            max={5000}
            data-testid="water-edit-amount"
            value={editAmount}
            onChange={(e) => setEditAmount(e.target.value)}
            required
          />
          <Input
            label="Libellé"
            value={editLabel}
            onChange={(e) => setEditLabel(e.target.value)}
          />
        </form>
      </Dialog>
    </div>
  );
}
