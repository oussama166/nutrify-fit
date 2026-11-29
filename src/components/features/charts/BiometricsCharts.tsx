'use client';

import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  kgToLb,
  mlToOz,
  type DailyWaterPoint,
  type WaterUnitCode,
  type WeightUnitCode,
} from '@/lib/domain/biometrics';
import type {
  DailyNutritionPoint,
  DailyWorkoutPoint,
} from '@/lib/services/stats-service';

export function HydrationBarChart({
  series,
  targetMl,
  unit = 'ML',
}: {
  series: DailyWaterPoint[];
  targetMl: number;
  unit?: WaterUnitCode;
}) {
  const hasAny = series.some((d) => d.totalMl > 0);
  if (!hasAny) {
    return (
      <div
        data-testid="hydration-chart-empty"
        className="flex h-56 items-center justify-center rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center text-xs text-muted"
      >
        Aucune prise d’eau enregistrée sur cette période. Ajoutez une prise pour afficher le graphique.
      </div>
    );
  }

  const chartData = series.map((pt) => ({
    label: pt.shortLabel,
    value: unit === 'OZ' ? mlToOz(pt.totalMl) : pt.totalMl,
  }));
  const targetVal = unit === 'OZ' ? mlToOz(targetMl) : targetMl;
  const suffix = unit === 'OZ' ? 'oz' : 'ml';

  return (
    <div className="h-60 w-full" data-testid="hydration-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--nf-line)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(val) => [`${val} ${suffix}`, 'Hydratation']}
            contentStyle={{
              backgroundColor: 'var(--nf-surface-card)',
              borderColor: 'var(--nf-line)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--nf-body)',
            }}
          />
          {targetVal > 0 && (
            <ReferenceLine
              y={targetVal}
              stroke="var(--nf-primary)"
              strokeDasharray="4 4"
            />
          )}
          <Bar
            dataKey="value"
            fill="var(--nf-secondary-accent)"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeightTrendChart({
  points,
  targetKg,
  unit = 'KG',
}: {
  points: Array<{ dayDate: string; shortLabel: string; weightKg: number }>;
  targetKg: number | null;
  unit?: WeightUnitCode;
}) {
  if (points.length === 0) {
    return (
      <div
        data-testid="weight-chart-empty"
        className="flex h-60 items-center justify-center rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center text-xs text-muted"
      >
        Aucune pesée enregistrée sur cette période. Ajoutez votre première mesure pour suivre votre évolution.
      </div>
    );
  }

  const suffix = unit === 'LB' ? 'lb' : 'kg';
  const toDisplay = (kg: number) =>
    unit === 'LB' ? kgToLb(kg) : Math.round(kg * 10) / 10;

  if (points.length === 1) {
    const only = points[0];
    return (
      <div
        data-testid="weight-chart-single"
        className="flex h-60 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center"
      >
        <span className="metric-numeral text-3xl font-extrabold text-primary">
          {toDisplay(only.weightKg).toFixed(1).replace('.', ',')} {suffix}
        </span>
        <p className="text-xs font-semibold text-body">
          Mesure unique le {only.dayDate}
        </p>
        <p className="max-w-sm text-xs text-muted">
          Ajoutez au moins une seconde pesée sur une autre date pour tracer une courbe d’évolution fiable sans tendance trompeuse.
        </p>
      </div>
    );
  }

  const chartData = points.map((p) => ({
    label: p.shortLabel,
    weight: toDisplay(p.weightKg),
  }));
  const targetDisplay = targetKg !== null ? toDisplay(targetKg) : null;

  const allVals = chartData.map((d) => d.weight);
  if (targetDisplay !== null) allVals.push(targetDisplay);
  const minDomain = Math.floor(Math.min(...allVals) - 1);
  const maxDomain = Math.ceil(Math.max(...allVals) + 1);

  return (
    <div className="h-64 w-full" data-testid="weight-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 14, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="weightAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--nf-primary-accent)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--nf-primary-accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--nf-line)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[minDomain, maxDomain]}
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(val) => [`${val} ${suffix}`, 'Poids']}
            contentStyle={{
              backgroundColor: 'var(--nf-surface-card)',
              borderColor: 'var(--nf-line)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--nf-body)',
            }}
          />
          {targetDisplay !== null && (
            <ReferenceLine
              y={targetDisplay}
              stroke="var(--nf-tertiary-accent)"
              strokeDasharray="4 4"
            />
          )}
          <Area
            type="monotone"
            dataKey="weight"
            stroke="var(--nf-primary)"
            strokeWidth={2.5}
            fill="url(#weightAreaFill)"
            dot={{ r: 4, fill: 'var(--nf-primary)' }}
            activeDot={{ r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function NutritionCaloriesChart({
  series,
  calorieTarget,
}: {
  series: DailyNutritionPoint[];
  calorieTarget: number;
}) {
  const hasAny = series.some((d) => d.hasEntries);
  if (!hasAny) {
    return (
      <div
        data-testid="nutrition-chart-empty"
        className="flex h-60 items-center justify-center rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center text-xs text-muted"
      >
        Aucun repas enregistré sur cette période.
      </div>
    );
  }

  return (
    <div className="h-60 w-full" data-testid="nutrition-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--nf-line)" vertical={false} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(val) => [`${val} kcal`, 'Calories']}
            contentStyle={{
              backgroundColor: 'var(--nf-surface-card)',
              borderColor: 'var(--nf-line)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--nf-body)',
            }}
          />
          <ReferenceLine
            y={calorieTarget}
            stroke="var(--nf-tertiary-accent)"
            strokeDasharray="4 4"
          />
          <Bar
            dataKey="calories"
            fill="var(--nf-primary-accent)"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkoutActivityChart({
  series,
}: {
  series: DailyWorkoutPoint[];
}) {
  const hasAny = series.some((d) => d.sessionCount > 0);
  if (!hasAny) {
    return (
      <div
        data-testid="workouts-chart-empty"
        className="flex h-60 items-center justify-center rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center text-xs text-muted"
      >
        Aucune séance d’entraînement enregistrée sur cette période.
      </div>
    );
  }

  return (
    <div className="h-60 w-full" data-testid="workouts-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--nf-line)" vertical={false} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(val, name) => [
              name === 'durationMin' ? `${val} min` : `${val} séance(s)`,
              name === 'durationMin' ? 'Durée' : 'Séances',
            ]}
            contentStyle={{
              backgroundColor: 'var(--nf-surface-card)',
              borderColor: 'var(--nf-line)',
              borderRadius: '12px',
              fontSize: '12px',
              color: 'var(--nf-body)',
            }}
          />
          <Bar
            dataKey="durationMin"
            fill="var(--nf-tertiary-accent)"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
