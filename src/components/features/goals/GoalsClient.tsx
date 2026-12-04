'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ClipboardCheck,
  Droplets,
  Dumbbell,
  Flame,
  Globe,
  Save,
  Scale,
  Target,
  Trophy,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import type { UserGoalsAndProfile } from '@/lib/services/goals-service';
import { SUPPORTED_TIMEZONES } from '@/lib/domain/date';

export function GoalsClient({
  initialGoals,
}: {
  initialGoals: UserGoalsAndProfile;
}) {
  const { addToast } = useToast();
  const [goals, setGoals] = React.useState<UserGoalsAndProfile>(initialGoals);
  const [caloriesTarget, setCaloriesTarget] = React.useState(
    String(initialGoals.caloriesTarget)
  );
  const [proteinTargetG, setProteinTargetG] = React.useState(
    String(initialGoals.proteinTargetG)
  );
  const [carbsTargetG, setCarbsTargetG] = React.useState(
    String(initialGoals.carbsTargetG)
  );
  const [fatTargetG, setFatTargetG] = React.useState(
    String(initialGoals.fatTargetG)
  );
  const [fiberTargetG, setFiberTargetG] = React.useState(
    initialGoals.fiberTargetG !== null ? String(initialGoals.fiberTargetG) : ''
  );
  const [dailyWaterTargetMl, setDailyWaterTargetMl] = React.useState(
    String(initialGoals.dailyWaterTargetMl)
  );
  const [targetWeightKg, setTargetWeightKg] = React.useState(
    initialGoals.targetWeightKg !== null
      ? String(initialGoals.targetWeightKg)
      : ''
  );
  const [weeklyWorkoutTarget, setWeeklyWorkoutTarget] = React.useState(
    String(initialGoals.weeklyWorkoutTarget)
  );
  const [timezone, setTimezone] = React.useState(initialGoals.timezone);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const pNum = Number(proteinTargetG) || 0;
  const cNum = Number(carbsTargetG) || 0;
  const fNum = Number(fatTargetG) || 0;
  const pKcal = Math.round(pNum * 4);
  const cKcal = Math.round(cNum * 4);
  const fKcal = Math.round(fNum * 9);
  const macroSumKcal = pKcal + cKcal + fKcal;

  const pPct = macroSumKcal > 0 ? Math.round((pKcal / macroSumKcal) * 100) : 0;
  const cPct = macroSumKcal > 0 ? Math.round((cKcal / macroSumKcal) * 100) : 0;
  const fPct = macroSumKcal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const payload = {
      caloriesTarget: Math.round(Number(caloriesTarget)),
      proteinTargetG: Number(proteinTargetG),
      carbsTargetG: Number(carbsTargetG),
      fatTargetG: Number(fatTargetG),
      fiberTargetG: fiberTargetG.trim() === '' ? null : Number(fiberTargetG),
      dailyWaterTargetMl: Math.round(Number(dailyWaterTargetMl)),
      targetWeightKg:
        targetWeightKg.trim() === '' ? null : Number(targetWeightKg),
      weeklyWorkoutTarget: Math.round(Number(weeklyWorkoutTarget)),
      timezone,
    };

    try {
      setSaving(true);
      const res = await fetch('/api/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Veuillez vérifier les valeurs saisies.');
        return;
      }

      setGoals(data.goals);
      addToast({
        title: 'Objectifs enregistrés',
        description: `Cible ${data.goals.caloriesTarget} kcal/j • Fuseau ${data.goals.timezone}`,
        variant: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
              Objectifs &amp; Cibles
            </h1>
            <Badge variant="neutral">
              <Globe className="h-3 w-3" aria-hidden="true" />
              {goals.timezone}
            </Badge>
          </div>
          <p className="text-sm text-muted mt-1">
            Vos repères quotidiens en calories, macronutriments, hydratation et poids.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/onboarding"
            data-testid="open-onboarding-from-goals-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Mon bilan &amp; plan</span>
          </Link>
          <Link
            href="/challenges"
            data-testid="open-challenges-from-goals-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Challenges &amp; parcours</span>
          </Link>
        </div>
      </div>

      {/* 4 cartes de synthèse */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Cible calorique
              </span>
              <span
                data-testid="goals-summary-calories"
                className="metric-numeral text-xl font-extrabold text-body"
              >
                {goals.caloriesTarget.toLocaleString('fr-FR')} kcal
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
              <Droplets className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Hydratation
              </span>
              <span className="metric-numeral text-xl font-extrabold text-body">
                {goals.dailyWaterTargetMl.toLocaleString('fr-FR')} ml
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container text-tertiary-on-container">
              <Scale className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Poids cible
              </span>
              <span className="metric-numeral text-xl font-extrabold text-body">
                {goals.targetWeightKg !== null
                  ? `${goals.targetWeightKg.toFixed(1).replace('.', ',')} kg`
                  : 'Non défini'}
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-high text-primary">
              <Dumbbell className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Entraînements
              </span>
              <span className="metric-numeral text-xl font-extrabold text-body">
                {goals.weeklyWorkoutTarget} / sem
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Formulaire de configuration + répartition macros en direct */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <CardHeader className="mb-0">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
                <Target className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Cibles nutritionnelles</CardTitle>
                <CardDescription>
                  Paramètres personnels appliqués immédiatement au Journal et au Dashboard
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger-container px-4 py-3 text-xs font-semibold text-danger-on-container"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Objectif calorique (kcal/jour)"
              type="number"
              min={800}
              max={10000}
              data-testid="input-calories-target"
              value={caloriesTarget}
              onChange={(e) => setCaloriesTarget(e.target.value)}
              required
            />
            <Input
              label="Protéines (g/jour)"
              type="number"
              step="any"
              min={10}
              max={600}
              data-testid="input-protein-target"
              value={proteinTargetG}
              onChange={(e) => setProteinTargetG(e.target.value)}
              required
            />
            <Input
              label="Glucides (g/jour)"
              type="number"
              step="any"
              min={0}
              max={1200}
              data-testid="input-carbs-target"
              value={carbsTargetG}
              onChange={(e) => setCarbsTargetG(e.target.value)}
              required
            />
            <Input
              label="Lipides (g/jour)"
              type="number"
              step="any"
              min={10}
              max={400}
              data-testid="input-fat-target"
              value={fatTargetG}
              onChange={(e) => setFatTargetG(e.target.value)}
              required
            />
            <Input
              label="Fibres (g/jour — optionnel)"
              type="number"
              step="any"
              min={0}
              max={150}
              placeholder="Ex. 30"
              value={fiberTargetG}
              onChange={(e) => setFiberTargetG(e.target.value)}
            />
          </div>

          <div className="pt-4 border-t border-line-subtle space-y-4">
            <h3 className="text-sm font-bold text-body">
              Profil, hydratation &amp; fuseau horaire
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Objectif hydratation (ml/jour)"
                type="number"
                min={500}
                max={10000}
                step={50}
                value={dailyWaterTargetMl}
                onChange={(e) => setDailyWaterTargetMl(e.target.value)}
                required
              />
              <Input
                label="Poids cible (kg — optionnel)"
                type="number"
                step="0.1"
                min={30}
                max={300}
                placeholder="Ex. 72.0"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
              />
              <Input
                label="Séances cibles / semaine"
                type="number"
                min={0}
                max={14}
                value={weeklyWorkoutTarget}
                onChange={(e) => setWeeklyWorkoutTarget(e.target.value)}
                required
              />
              <Select
                label="Fuseau horaire de la journée"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={SUPPORTED_TIMEZONES}
                helperText="Détermine la date courante de vos repas et résumés."
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              loading={saving}
              data-testid="save-goals-btn"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Enregistrer les objectifs</span>
            </Button>
          </div>
        </Card>

        {/* Aperçu répartition calorique des macros */}
        <Card padding="lg" className="lg:col-span-5 space-y-5">
          <CardHeader className="mb-0">
            <div>
              <CardTitle>Répartition énergétique</CardTitle>
              <CardDescription>
                Calculée selon 4 kcal/g (P/G) et 9 kcal/g (L)
              </CardDescription>
            </div>
            <Badge variant="neutral">Total macros : {macroSumKcal} kcal</Badge>
          </CardHeader>

          <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-high">
            <div className="bg-primary-accent" style={{ width: `${pPct}%` }} />
            <div className="bg-tertiary-accent" style={{ width: `${cPct}%` }} />
            <div className="bg-secondary-accent" style={{ width: `${fPct}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-surface-low p-3">
              <span className="text-xs font-semibold text-primary block">
                Protéines
              </span>
              <span className="metric-numeral text-lg font-extrabold text-body">
                {pNum} g
              </span>
              <span className="block text-[11px] text-muted">
                {pPct}% ({pKcal} kcal)
              </span>
            </div>
            <div className="rounded-xl bg-surface-low p-3">
              <span className="text-xs font-semibold text-tertiary block">
                Glucides
              </span>
              <span className="metric-numeral text-lg font-extrabold text-body">
                {cNum} g
              </span>
              <span className="block text-[11px] text-muted">
                {cPct}% ({cKcal} kcal)
              </span>
            </div>
            <div className="rounded-xl bg-surface-low p-3">
              <span className="text-xs font-semibold text-secondary block">
                Lipides
              </span>
              <span className="metric-numeral text-lg font-extrabold text-body">
                {fNum} g
              </span>
              <span className="block text-[11px] text-muted">
                {fPct}% ({fKcal} kcal)
              </span>
            </div>
          </div>

          <p className="text-xs text-muted leading-relaxed">
            La somme énergétique des macros ({macroSumKcal.toLocaleString('fr-FR')} kcal)
            est affichée à titre indicatif pour vérifier la cohérence avec votre cible
            calorique ({Number(caloriesTarget || 0).toLocaleString('fr-FR')} kcal).
          </p>
        </Card>
      </form>
    </div>
  );
}
