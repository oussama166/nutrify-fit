'use client';

import * as React from 'react';
import {
  Droplets,
  Dumbbell,
  Flame,
  Globe,
  Scale,
} from 'lucide-react';
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import {
  HydrationBarChart,
  NutritionCaloriesChart,
  WeightTrendChart,
  WorkoutActivityChart,
} from '@/components/features/charts/BiometricsCharts';
import type {
  StatsOverview,
  StatsRange,
} from '@/lib/services/stats-service';
import { cn } from '@/lib/cn';

const RANGES: Array<{ value: StatsRange; label: string }> = [
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
  { value: '90d', label: '90 jours' },
];

export function StatsClient({
  initialOverview,
}: {
  initialOverview: StatsOverview;
}) {
  const [overview, setOverview] = React.useState<StatsOverview>(initialOverview);
  const [loading, setLoading] = React.useState(false);

  const handleSelectPeriod = async (period: StatsRange) => {
    if (period === overview.period) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/stats?period=${period}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setOverview(data.overview);
    } finally {
      setLoading(false);
    }
  };

  const { nutrition, hydration, weight, workouts } = overview;

  return (
    <div className={cn('space-y-6 transition-opacity', loading && 'opacity-70')}>
      {/* En-tête + sélecteur de période */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="primary" dot>
              Données réelles Prisma
            </Badge>
            <Badge variant="neutral">
              <Globe className="h-3 w-3" aria-hidden="true" />
              {overview.timezone}
            </Badge>
            <span className="text-xs text-muted">
              {overview.startDayDate} → {overview.endDayDate}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Statistiques &amp; Tendances
          </h1>
          <p className="text-sm text-muted mt-1">
            Vue consolidée de votre nutrition, hydratation, poids et régularité sportive sans métriques inventées.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-line bg-surface-card p-1">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              data-testid={`stats-period-${r.value}`}
              onClick={() => void handleSelectPeriod(r.value)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                overview.period === r.value
                  ? 'bg-primary text-on-primary shadow-subtle'
                  : 'text-muted hover:text-body'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 cartes KPI consolidées */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Moy. calorique
            </span>
            <Flame className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {nutrition.avgCaloriesOnLoggedDays !== null
              ? `${nutrition.avgCaloriesOnLoggedDays.toLocaleString('fr-FR')} kcal`
              : '—'}
          </span>
          <p className="text-[11px] text-muted">
            Sur {nutrition.loggedDaysCount} jour(s) saisi(s) • cible{' '}
            {overview.calorieTarget} kcal
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Évolution poids
            </span>
            <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {weight.trend.status === 'trend' && weight.trend.deltaKg !== null
              ? `${weight.trend.deltaKg > 0 ? '+' : ''}${weight.trend.deltaKg.toFixed(1).replace('.', ',')} kg`
              : '—'}
          </span>
          <p className="text-[11px] text-muted">
            {weight.trend.status === 'empty'
              ? 'Aucune pesée sur la période'
              : weight.trend.status === 'single_point'
                ? `1 pesée (${weight.trend.latestKg} kg) — pas de tendance`
                : `${weight.trend.firstKg} → ${weight.trend.latestKg} kg (${weight.trend.count} mesures)`}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Hydratation moy.
            </span>
            <Droplets className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-secondary block">
            {hydration.averageMlLoggedDays !== null
              ? `${hydration.averageMlLoggedDays.toLocaleString('fr-FR')} ml`
              : '—'}
          </span>
          <p className="text-[11px] text-muted">
            {hydration.goalReachedDaysCount} jour(s) ≥ {overview.dailyWaterTargetMl} ml
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Activité sportive
            </span>
            <Dumbbell className="h-4 w-4 text-tertiary" aria-hidden="true" />
          </div>
          <span className="metric-numeral text-2xl font-extrabold text-body block">
            {workouts.totalSessions} séance(s)
          </span>
          <p className="text-[11px] text-muted">
            {workouts.totalDurationMin} min •{' '}
            {workouts.totalVolumeKg.toLocaleString('fr-FR')} kg déplacés
          </p>
        </Card>
      </div>

      {/* 4 panneaux Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Évolution du poids</CardTitle>
              <CardDescription>
                Mesures enregistrées entre le {overview.startDayDate} et le{' '}
                {overview.endDayDate}
              </CardDescription>
            </div>
          </CardHeader>
          <WeightTrendChart
            points={weight.points}
            targetKg={overview.targetWeightKg}
          />
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Hydratation quotidienne</CardTitle>
              <CardDescription>
                Volume cumulé par jour (ligne verte : cible{' '}
                {overview.dailyWaterTargetMl} ml)
              </CardDescription>
            </div>
          </CardHeader>
          <HydrationBarChart
            series={hydration.series}
            targetMl={overview.dailyWaterTargetMl}
          />
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Apports caloriques journaliers</CardTitle>
              <CardDescription>
                Totaux recalculés depuis les repas enregistrés (ligne ambre : cible{' '}
                {overview.calorieTarget} kcal)
              </CardDescription>
            </div>
          </CardHeader>
          <NutritionCaloriesChart
            series={nutrition.series}
            calorieTarget={overview.calorieTarget}
          />
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Durée des séances d’entraînement</CardTitle>
              <CardDescription>
                Minutes enregistrées par jour (aucune calorie brûlée estimée)
              </CardDescription>
            </div>
          </CardHeader>
          <WorkoutActivityChart series={workouts.series} />
        </Card>
      </div>
    </div>
  );
}
