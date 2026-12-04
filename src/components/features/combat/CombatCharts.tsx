'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CombatDisciplineBreakdown } from '@/lib/domain/combat';

export function CombatDisciplineChart({
  byDiscipline,
}: {
  byDiscipline: CombatDisciplineBreakdown[];
}) {
  if (byDiscipline.length === 0) {
    return (
      <div
        data-testid="combat-chart-empty"
        className="flex h-48 items-center justify-center rounded-xl border border-dashed border-line bg-surface-low/50 px-4 text-center text-xs text-muted"
      >
        Enregistrez une première séance pour visualiser la répartition par discipline.
      </div>
    );
  }

  const data = byDiscipline.map((item) => ({
    name: item.disciplineName,
    rounds: item.totalRounds,
    minutes: Math.round(item.totalWorkSec / 60),
    sessions: item.sessionCount,
  }));

  return (
    <div className="h-52 w-full" data-testid="combat-discipline-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--nf-line)"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: 'var(--nf-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value, name) => [
              name === 'rounds' ? `${value} rounds` : `${value} min`,
              name === 'rounds' ? 'Volume' : 'Travail',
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
            dataKey="rounds"
            fill="var(--nf-primary)"
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
