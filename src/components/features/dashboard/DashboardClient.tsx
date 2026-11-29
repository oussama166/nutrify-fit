'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flag,
  Globe,
  Plus,
  Scale,
  Target,
  TrendingDown,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
} from '@/components/ui';
import type { DynamicDashboardData } from '@/lib/services/dashboard-service';
import { formatFrenchDayLabel, shiftDayDate } from '@/lib/domain/date';
import { cn } from '@/lib/cn';

function formatFrenchNumber(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

function formatLiters(ml: number): string {
  return (ml / 1000).toFixed(2).replace('.', ',');
}

export function DashboardClient({
  initialData,
}: {
  initialData: DynamicDashboardData;
}) {
  const router = useRouter();
  const [data, setData] = React.useState<DynamicDashboardData>(initialData);
  const [loadingDay, setLoadingDay] = React.useState(false);

  const handleSelectDate = async (nextDate: string) => {
    if (!nextDate || nextDate === data.journal.dayDate) return;
    try {
      setLoadingDay(true);
      const res = await fetch(
        `/api/dashboard?date=${encodeURIComponent(nextDate)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const json = await res.json();
        setData(json.summary);
        router.replace(`/?date=${nextDate}`, { scroll: false });
      }
    } finally {
      setLoadingDay(false);
    }
  };

  const { journal, water, workout, weight } = data;
  const { goals, dailyTotals, sections, dayDate, todayDayDate, timezone } =
    journal;

  const consumedCalories = dailyTotals.calories.total ?? 0;
  const consumedProtein = dailyTotals.proteinG.total ?? 0;
  const consumedCarbs = dailyTotals.carbsG.total ?? 0;
  const consumedFat = dailyTotals.fatG.total ?? 0;

  const caloriePct = Math.min(
    100,
    Math.round((consumedCalories / goals.caloriesTarget) * 100)
  );
  const remainingCalories = Math.max(
    0,
    Math.round(goals.caloriesTarget - consumedCalories)
  );

  const proteinPct = Math.min(
    100,
    Math.round((consumedProtein / goals.proteinTargetG) * 100)
  );
  const carbsPct = Math.min(
    100,
    Math.round((consumedCarbs / (goals.carbsTargetG || 1)) * 100)
  );
  const fatPct = Math.min(
    100,
    Math.round((consumedFat / goals.fatTargetG) * 100)
  );

  const waterPct = Math.min(
    100,
    Math.round((water.totalMl / (water.targetMl || 1)) * 100)
  );
  const waterRemainingMl = Math.max(0, water.targetMl - water.totalMl);

  const loggedSectionsCount = sections.filter(
    (section) => section.entries.length > 0
  ).length;

  // Jauge circulaire SVG (r = 68 => circonférence ≈ 427.26)
  const ringCircumference = 2 * Math.PI * 68;
  const ringOffset = ringCircumference * (1 - caloriePct / 100);

  return (
    <div className={cn('space-y-6 transition-opacity', loadingDay && 'opacity-70')}>
      {/* En-tête Salutation + Date + Actions rapides */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" dot>
              Données Prisma en direct
            </Badge>
            <Badge variant="neutral">
              <Globe className="h-3 w-3" aria-hidden="true" />
              {timezone}
            </Badge>
            <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-card px-1.5 py-0.5">
              <button
                type="button"
                aria-label="Jour précédent sur le tableau de bord"
                data-testid="dashboard-prev-day"
                onClick={() => handleSelectDate(shiftDayDate(dayDate, -1))}
                className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-surface-low hover:text-body cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid="dashboard-date-label"
                className="inline-flex items-center gap-1 px-1.5 text-xs font-semibold text-body"
              >
                <Calendar className="h-3 w-3 text-primary" aria-hidden="true" />
                {formatFrenchDayLabel(dayDate, todayDayDate)}
              </span>
              <button
                type="button"
                aria-label="Jour suivant sur le tableau de bord"
                data-testid="dashboard-next-day"
                onClick={() => handleSelectDate(shiftDayDate(dayDate, 1))}
                className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-surface-low hover:text-body cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {dayDate !== todayDayDate && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => handleSelectDate(todayDayDate)}
              >
                Aujourd’hui
              </Button>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Bonjour {data.userName}
          </h1>
          <p className="text-sm text-muted">
            {dailyTotals.entryCount > 0
              ? `${dailyTotals.entryCount} entrée(s) alimentaire(s) enregistrée(s) pour cette journée.`
              : 'Aucune entrée alimentaire enregistrée pour cette journée — commencez depuis le journal.'}
          </p>
        </div>

        {/* Actions rapides */}
        <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-2">
          <Link
            href={`/meals?date=${dayDate}`}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full bg-primary px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-on-primary shadow-subtle hover:bg-primary-hover transition-colors"
          >
            <Utensils className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>+ Repas</span>
          </Link>

          <Link
            href="/foods"
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Plus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Aliments</span>
          </Link>

          <Link
            href="/goals"
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-secondary hover:bg-surface-low transition-colors"
          >
            <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Objectifs</span>
          </Link>

          <Link
            href="/workouts"
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-2xl sm:rounded-full border border-line bg-surface-card px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-tertiary hover:bg-surface-low transition-colors"
          >
            <Dumbbell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Séances</span>
          </Link>
        </div>
      </section>

      {/* Grille 12 colonnes (8 gauche + 4 droite sur desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE PRINCIPALE (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* 1. Bilan Énergétique & Macronutriments */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Bilan Énergétique &amp; Macronutriments</CardTitle>
                  <CardDescription>
                    Calculé en direct depuis vos repas enregistrés
                    {dailyTotals.calories.isPartial &&
                      ' (certaines entrées ont des nutriments non renseignés)'}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="primary" dot data-testid="calorie-quota-badge">
                {caloriePct}% du quota
              </Badge>
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Jauge circulaire */}
              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-surface-low p-5">
                <div className="relative h-44 w-44 flex items-center justify-center">
                  <svg
                    className="h-full w-full -rotate-90"
                    viewBox="0 0 160 160"
                    aria-hidden="true"
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r="68"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="12"
                      className="text-surface-highest"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="68"
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="text-primary transition-all duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Consommées
                    </span>
                    <span
                      data-testid="calories-consumed"
                      className="metric-numeral text-3xl font-extrabold text-body mt-0.5"
                    >
                      {formatFrenchNumber(consumedCalories)}
                    </span>
                    <span
                      data-testid="calories-target"
                      className="text-xs font-medium text-muted"
                    >
                      / {formatFrenchNumber(goals.caloriesTarget)} kcal
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-line px-3 py-1 text-xs font-bold text-primary shadow-subtle">
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reste : {formatFrenchNumber(remainingCalories)} kcal</span>
                  </span>
                </div>
              </div>

              {/* Barres des 3 macronutriments */}
              <div className="md:col-span-7 flex flex-col gap-3.5">
                {/* Protéines */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-primary-accent" />
                      <span className="font-semibold text-body">Protéines</span>
                      <span className="text-xs text-muted">{proteinPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span
                        data-testid="dashboard-protein-consumed"
                        className="text-primary font-bold"
                      >
                        {formatFrenchNumber(consumedProtein)} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {formatFrenchNumber(goals.proteinTargetG)} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={consumedProtein}
                    max={goals.proteinTargetG}
                    label="Progression protéines"
                    variant="primary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Reste{' '}
                      {formatFrenchNumber(
                        Math.max(0, goals.proteinTargetG - consumedProtein)
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>

                {/* Glucides */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-tertiary-accent" />
                      <span className="font-semibold text-body">Glucides</span>
                      <span className="text-xs text-muted">{carbsPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span
                        data-testid="dashboard-carbs-consumed"
                        className="text-tertiary font-bold"
                      >
                        {formatFrenchNumber(consumedCarbs)} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {formatFrenchNumber(goals.carbsTargetG)} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={consumedCarbs}
                    max={goals.carbsTargetG || 1}
                    label="Progression glucides"
                    variant="tertiary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Reste{' '}
                      {formatFrenchNumber(
                        Math.max(0, goals.carbsTargetG - consumedCarbs)
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>

                {/* Lipides */}
                <div className="rounded-xl bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-secondary-accent" />
                      <span className="font-semibold text-body">Lipides</span>
                      <span className="text-xs text-muted">{fatPct}%</span>
                    </div>
                    <div className="metric-numeral font-semibold">
                      <span
                        data-testid="dashboard-fat-consumed"
                        className="text-secondary font-bold"
                      >
                        {formatFrenchNumber(consumedFat)} g
                      </span>{' '}
                      <span className="text-muted font-normal">
                        / {formatFrenchNumber(goals.fatTargetG)} g
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={consumedFat}
                    max={goals.fatTargetG}
                    label="Progression lipides"
                    variant="secondary"
                  />
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Reste{' '}
                      {formatFrenchNumber(
                        Math.max(0, goals.fatTargetG - consumedFat)
                      )}{' '}
                      g
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Repas de la journée (données Prisma) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
                  <Utensils className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Repas de la journée</CardTitle>
                  <CardDescription>
                    {loggedSectionsCount} catégorie(s) renseignée(s) sur 4
                  </CardDescription>
                </div>
              </div>
              <Link
                href={`/meals?date=${dayDate}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <span>Gérer le journal</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {sections.map((section) => {
                const hasEntries = section.entries.length > 0;
                const kcal = section.totals.calories.total ?? 0;
                const protein = section.totals.proteinG.total ?? 0;
                const previewText = hasEntries
                  ? section.entries
                      .map((e) => e.foodNameSnapshot)
                      .slice(0, 2)
                      .join(', ')
                  : 'Aucun aliment saisi';

                return (
                  <article
                    key={section.category}
                    className={cn(
                      'flex flex-col justify-between rounded-xl border p-3.5 transition-colors',
                      hasEntries
                        ? 'border-line-subtle bg-surface-low hover:border-line'
                        : 'border-dashed border-line bg-surface-low/40'
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {section.entries.length} item(s)
                        </span>
                        {hasEntries ? (
                          <Badge variant="primary">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Saisi
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Vide</Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-body">
                        {section.label}
                      </h3>
                      <p className="mt-1 text-xs text-muted line-clamp-2">
                        {previewText}
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-line-subtle flex items-center justify-between gap-2">
                      <span className="metric-numeral text-xs font-bold text-body">
                        {formatFrenchNumber(kcal)} kcal
                      </span>
                      {hasEntries ? (
                        <span className="rounded-md bg-surface-card border border-line-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {formatFrenchNumber(protein)} g P
                        </span>
                      ) : (
                        <Link
                          href={`/meals?date=${dayDate}`}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          + Ajouter
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </Card>

          {/* 3. Activité & Entraînement (sans calories brûlées inventées) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tertiary-container text-tertiary-on-container">
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Activité &amp; Entraînement</CardTitle>
                  <CardDescription>
                    {workout.todayWorkout
                      ? 'Séance enregistrée pour cette journée'
                      : 'Aucune séance enregistrée à cette date'}
                  </CardDescription>
                </div>
              </div>
              {workout.todayWorkout ? (
                <Badge variant="primary">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Enregistrée
                </Badge>
              ) : (
                <Badge variant="neutral">Repos</Badge>
              )}
            </CardHeader>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-7 rounded-2xl border border-line-subtle bg-surface-low p-4 flex flex-col justify-between gap-4">
                {workout.todayWorkout ? (
                  <>
                    <div>
                      <Badge variant="neutral" className="mb-2">
                        {workout.todayWorkout.category}
                      </Badge>
                      <h3 className="text-base font-bold text-body">
                        {workout.todayWorkout.title}
                      </h3>
                      {workout.todayWorkout.exercisesPreview && (
                        <p className="text-xs text-muted mt-1">
                          {workout.todayWorkout.exercisesPreview}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                        <span className="block text-[11px] text-muted">Durée</span>
                        <span className="metric-numeral text-sm font-bold text-body">
                          {workout.todayWorkout.durationMin !== null
                            ? `${workout.todayWorkout.durationMin} min`
                            : '—'}
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                        <span className="block text-[11px] text-muted">
                          Exercices
                        </span>
                        <span className="metric-numeral text-sm font-bold text-primary">
                          {workout.todayWorkout.exerciseCount}
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5 text-center">
                        <span className="block text-[11px] text-muted">Volume</span>
                        <span className="metric-numeral text-sm font-bold text-body">
                          {workout.todayWorkout.totalSets} séries
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-4 text-center space-y-2">
                    <p className="text-sm font-semibold text-body">
                      Pas de séance enregistrée ce jour
                    </p>
                    <p className="text-xs text-muted">
                      Le suivi complet des séances et exercices arrivera au Sprint 5.
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Dépense calorique non estimée
                  </span>
                  <Link
                    href="/workouts"
                    className="font-bold text-primary hover:underline"
                  >
                    Voir les séances →
                  </Link>
                </div>
              </div>

              <div className="md:col-span-5 rounded-2xl border border-line-subtle bg-surface-low p-4 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-body">
                    7 derniers jours
                  </span>
                  <span className="text-xs font-bold text-primary">
                    {workout.weeklyTarget > 0
                      ? `${Math.min(100, Math.round((workout.weeklyCompleted / workout.weeklyTarget) * 100))}%`
                      : '—'}
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="metric-numeral text-3xl font-extrabold text-body">
                      {workout.weeklyCompleted}
                    </span>
                    <span className="text-sm text-muted">
                      / {workout.weeklyTarget} séances
                    </span>
                  </div>
                  <Progress
                    value={workout.weeklyCompleted}
                    max={workout.weeklyTarget || 1}
                    label="Objectif hebdomadaire d'entraînements"
                    variant="primary"
                    className="mt-3"
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* COLONNE LATÉRALE DROITE (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* 4. Hydratation (données Prisma) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
                  <Droplets className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Hydratation</CardTitle>
                  <CardDescription>
                    Objectif {formatLiters(water.targetMl)} Litres
                  </CardDescription>
                </div>
              </div>
              <span
                data-testid="water-percentage"
                className="metric-numeral text-sm font-extrabold text-secondary"
              >
                {waterPct}%
              </span>
            </CardHeader>

            <div className="rounded-2xl bg-surface-low p-4 space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Consommé
                </span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    data-testid="water-total-liters"
                    className="metric-numeral text-3xl font-extrabold text-secondary"
                  >
                    {formatLiters(water.totalMl)}
                  </span>
                  <span className="text-sm font-medium text-muted">
                    / {formatLiters(water.targetMl)} L
                  </span>
                </div>
                <p className="text-xs text-muted mt-1">
                  {waterRemainingMl > 0
                    ? `Encore ${waterRemainingMl.toLocaleString('fr-FR')} ml pour atteindre la cible`
                    : 'Objectif quotidien atteint !'}
                </p>
              </div>
              <Progress
                value={water.totalMl}
                max={water.targetMl}
                label="Progression hydratation quotidienne"
                variant="secondary"
                size="lg"
              />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-subtle">
                  Historique du jour
                </h3>
                <Link
                  href="/water"
                  className="text-xs font-semibold text-secondary hover:underline"
                >
                  Suivi eau (Sprint 6)
                </Link>
              </div>
              {water.entries.length === 0 ? (
                <p className="text-xs text-muted rounded-xl bg-surface-low px-3 py-3 text-center">
                  Aucune prise d’eau enregistrée à cette date.
                </p>
              ) : (
                <ul className="space-y-2">
                  {water.entries.slice(0, 5).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface-low/80 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="h-1.5 w-1.5 rounded-full bg-secondary-accent shrink-0" />
                        <span className="font-medium text-body truncate">
                          {entry.label}
                        </span>
                      </span>
                      <span className="shrink-0 flex items-center gap-2">
                        <strong className="metric-numeral font-bold text-secondary">
                          {entry.amountMl} ml
                        </strong>
                        <span className="text-subtle">{entry.time}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {/* 5. Poids & Mesures (données Prisma) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Poids &amp; Mesures</CardTitle>
                  <CardDescription>
                    {weight.latestDayDate
                      ? `Dernière mesure : ${weight.latestDayDate}`
                      : 'Aucune pesée enregistrée'}
                  </CardDescription>
                </div>
              </div>
              {weight.deltaKg !== null && (
                <Badge variant={weight.deltaKg <= 0 ? 'primary' : 'tertiary'}>
                  {weight.deltaKg <= 0 ? (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {weight.deltaKg > 0 ? '+' : ''}
                  {weight.deltaKg.toFixed(1).replace('.', ',')} kg
                </Badge>
              )}
            </CardHeader>

            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  Dernière pesée
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="metric-numeral text-3xl font-extrabold text-body">
                    {weight.latestKg !== null
                      ? weight.latestKg.toFixed(1).replace('.', ',')
                      : '—'}
                  </span>
                  {weight.latestKg !== null && (
                    <span className="text-sm font-medium text-muted">kg</span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  Cible fixée
                </span>
                <div className="flex items-baseline justify-end gap-1 mt-0.5">
                  <span className="metric-numeral text-2xl font-bold text-primary">
                    {weight.targetKg !== null
                      ? weight.targetKg.toFixed(1).replace('.', ',')
                      : '—'}
                  </span>
                  {weight.targetKg !== null && (
                    <span className="text-xs font-medium text-muted">kg</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-line-subtle flex items-center justify-between text-xs">
              <Link
                href="/goals"
                className="font-semibold text-muted hover:text-body"
              >
                Modifier la cible
              </Link>
              <Link
                href="/weight"
                className="font-bold text-primary hover:underline"
              >
                Historique (Sprint 6) →
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
