'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Flame,
  Play,
  Plus,
  Search,
  Swords,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Card,
  EmptyState,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import {
  COMBAT_SESSION_TYPE_LABELS,
  COMBAT_SESSION_TYPES,
  COMBAT_TIMER_PRESETS,
  formatDurationHuman,
  formatSecondsClock,
  getRpeLabel,
  type CombatStatsPeriod,
} from '@/lib/domain/combat';
import type { CombatOverview } from '@/lib/services/combat-service';
import { CombatDisciplineChart } from './CombatCharts';
import { cn } from '@/lib/cn';

const PERIODS: Array<{ value: CombatStatsPeriod; label: string }> = [
  { value: '7d', label: '7 j' },
  { value: '30d', label: '30 j' },
  { value: '90d', label: '90 j' },
  { value: 'all', label: 'Tout' },
];

export function CombatDashboardClient({
  initialOverview,
}: {
  initialOverview: CombatOverview;
}) {
  const { addToast } = useToast();
  const [overview, setOverview] = React.useState<CombatOverview>(initialOverview);
  const [period, setPeriod] = React.useState<CombatStatsPeriod>(
    initialOverview.period
  );
  const [selectedDiscipline, setSelectedDiscipline] =
    React.useState<string>('ALL');
  const [selectedType, setSelectedType] = React.useState<string>('ALL');
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  async function refreshOverview(nextPeriod: CombatStatsPeriod) {
    setLoading(true);
    try {
      const res = await fetch(`/api/combat/stats?period=${nextPeriod}`);
      if (!res.ok) return;
      const data = await res.json();
      setOverview(data.overview);
      setPeriod(nextPeriod);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteSession(id: string, title: string) {
    const res = await fetch(`/api/combat/sessions/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        variant: 'error',
      });
      return;
    }
    addToast({
      title: 'Séance supprimée',
      description: title,
      variant: 'info',
    });
    await refreshOverview(period);
  }

  const filteredSessions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return overview.sessions.filter((s) => {
      if (selectedDiscipline !== 'ALL' && s.disciplineId !== selectedDiscipline) {
        return false;
      }
      if (selectedType !== 'ALL' && s.sessionType !== selectedType) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        s.title,
        s.disciplineName,
        COMBAT_SESSION_TYPE_LABELS[s.sessionType],
        s.notes ?? '',
        ...s.techniques.map((t) => t.name),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [overview.sessions, selectedDiscipline, selectedType, search]);

  const latestSession = overview.sessions[0] ?? null;
  const { stats } = overview;

  return (
    <div className={cn('space-y-6 transition-opacity', loading && 'opacity-70')}>
      {/* En-tête sobre (Unslop U1/U2) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Sports de combat
          </h1>
          <p className="text-sm text-muted mt-1">
            Rounds, techniques travaillées, intensité perçue et minuteur intégré.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/combat/techniques"
            data-testid="combat-techniques-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <BookOpen className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>Disciplines &amp; Techniques</span>
          </Link>
          <Link
            href="/combat/new"
            data-testid="combat-new-session-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Enregistrer une séance</span>
          </Link>
          <Link
            href="/combat/timer"
            data-testid="combat-timer-link"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary shadow-subtle hover:bg-primary-hover transition-colors"
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>Minuteur</span>
          </Link>
        </div>
      </div>

      {/* Sélecteur de période + 4 KPI réels (aucune calorie brûlée inventée) */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex rounded-full border border-line bg-surface-card p-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              data-testid={`combat-period-${p.value}`}
              onClick={() => void refreshOverview(p.value)}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                period === p.value
                  ? 'bg-primary text-on-primary'
                  : 'text-muted hover:text-body'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted">
          Dépense calorique non estimée automatiquement
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Temps de travail
          </span>
          <span
            data-testid="combat-kpi-work"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {stats.totalWorkSec > 0
              ? formatDurationHuman(stats.totalWorkSec)
              : '0 min'}
          </span>
          <p className="text-xs text-muted">
            Repos cumulé : {formatDurationHuman(stats.totalRestSec)}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Séances
          </span>
          <span
            data-testid="combat-kpi-sessions"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {stats.totalSessions}
          </span>
          <p className="text-xs text-muted">
            {stats.byDiscipline.length} discipline(s) active(s)
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Volume rounds
          </span>
          <span
            data-testid="combat-kpi-rounds"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {stats.totalRounds}
          </span>
          <p className="text-xs text-muted">rounds enregistrés</p>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Intensité moyenne
          </span>
          <span
            data-testid="combat-kpi-rpe"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {stats.avgRpe !== null ? `${stats.avgRpe}/10` : '—'}
          </span>
          <p className="text-xs text-muted">
            {stats.avgRpe !== null
              ? getRpeLabel(Math.round(stats.avgRpe))
              : 'RPE non mesuré'}
          </p>
        </Card>
      </div>

      {/* Grille asymétrique 8 / 4 (Figma 2001:2154) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Colonne principale (8 cols) : Dernière séance + Historique */}
        <div className="lg:col-span-8 space-y-6">
          {latestSession && (
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{latestSession.disciplineName}</Badge>
                    <Badge variant="neutral">
                      {COMBAT_SESSION_TYPE_LABELS[latestSession.sessionType]}
                    </Badge>
                    <span className="text-xs text-muted">
                      {latestSession.dayDate}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-body">
                    {latestSession.title}
                  </h2>
                  <p className="text-xs text-primary font-semibold">
                    {latestSession.roundCount} rounds ×{' '}
                    {formatSecondsClock(latestSession.roundDurationSec)} (repos{' '}
                    {formatSecondsClock(latestSession.restDurationSec)}) ·{' '}
                    {formatDurationHuman(latestSession.totalDurationSec)} total
                  </p>
                </div>

                <Badge variant="secondary">
                  RPE {latestSession.perceivedIntensity}/10 ·{' '}
                  {getRpeLabel(latestSession.perceivedIntensity)}
                </Badge>
              </div>

              {latestSession.techniques.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {latestSession.techniques.map((t) => (
                    <span
                      key={t.id}
                      className="rounded-full bg-surface-low px-2.5 py-1 text-xs font-medium text-body"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>
              )}

              {latestSession.notes && (
                <p className="text-sm text-muted border-l-2 border-primary/40 pl-3 italic">
                  « {latestSession.notes} »
                </p>
              )}

              <div className="flex justify-end pt-1">
                <Link
                  href={`/combat/${latestSession.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                >
                  <span>Consulter la séance</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          )}

          {/* Historique & filtres */}
          <Card padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-body">
                Historique des séances
              </h2>
              <span className="text-xs text-muted">
                {filteredSessions.length} séance(s)
              </span>
            </div>

            {/* Filtres disciplines */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDiscipline('ALL')}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  selectedDiscipline === 'ALL'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-low text-muted hover:text-body'
                )}
              >
                Toutes ({overview.sessions.length})
              </button>
              {overview.disciplines.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDiscipline(d.id)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    selectedDiscipline === d.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-low text-muted hover:text-body'
                  )}
                >
                  {d.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <Input
                  placeholder="Rechercher un titre, une technique, une note..."
                  aria-label="Rechercher une séance combat"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
                />
              </div>
              <div className="sm:col-span-5">
                <Select
                  aria-label="Filtrer par type de séance"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'Tous les types' },
                    ...COMBAT_SESSION_TYPES.map((code) => ({
                      value: code,
                      label: COMBAT_SESSION_TYPE_LABELS[code],
                    })),
                  ]}
                />
              </div>
            </div>

            {filteredSessions.length === 0 ? (
              <EmptyState
                icon={<Swords className="h-6 w-6" />}
                title="Aucune séance enregistrée"
                description="Démarrez un minuteur de rounds ou enregistrez une séance de boxe, kickboxing, Muay Thaï ou autre discipline."
                action={
                  <Link
                    href="/combat/new"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Nouvelle séance</span>
                  </Link>
                }
              />
            ) : (
              <div
                data-testid="combat-sessions-list"
                className="divide-y divide-line-subtle"
              >
                {filteredSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="neutral">{session.disciplineName}</Badge>
                        <span className="text-xs font-semibold text-muted">
                          {COMBAT_SESSION_TYPE_LABELS[session.sessionType]}
                        </span>
                        <span className="text-xs text-subtle">
                          · {session.dayDate}
                        </span>
                      </div>
                      <Link
                        href={`/combat/${session.id}`}
                        className="block text-sm font-bold text-body hover:text-primary transition-colors truncate"
                      >
                        {session.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {session.roundCount} rd ×{' '}
                          {formatSecondsClock(session.roundDurationSec)} (repos{' '}
                          {formatSecondsClock(session.restDurationSec)})
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-body">
                          <Flame className="h-3.5 w-3.5 text-tertiary-accent" aria-hidden="true" />
                          RPE {session.perceivedIntensity}/10
                        </span>
                      </div>
                      {session.techniques.length > 0 && (
                        <p className="text-[11px] text-subtle truncate">
                          Techniques :{' '}
                          {session.techniques.map((t) => t.name).join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/combat/${session.id}`}
                        className="inline-flex h-8 items-center rounded-full border border-line bg-surface-low px-3 text-xs font-semibold text-body hover:bg-surface-high transition-colors"
                      >
                        Consulter
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDeleteSession(session.id, session.title)
                        }
                        aria-label={`Supprimer la séance ${session.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-danger/10 hover:text-danger transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Colonne droite (4 cols) : Stats Recharts + Presets Minuteur */}
        <div className="lg:col-span-4 space-y-6">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-body">
                Rounds par discipline
              </h2>
              <span className="text-xs text-muted">
                {PERIODS.find((p) => p.value === period)?.label}
              </span>
            </div>

            <CombatDisciplineChart byDiscipline={stats.byDiscipline} />

            {stats.byDiscipline.length > 0 && (
              <div className="divide-y divide-line-subtle pt-1">
                {stats.byDiscipline.map((item) => (
                  <div
                    key={item.disciplineId}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <span className="font-semibold text-body">
                      {item.disciplineName}
                    </span>
                    <span className="text-muted metric-numeral">
                      {item.sessionCount} s. · {item.totalRounds} rd ·{' '}
                      <strong className="text-body">{item.percentage}%</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <h2 className="text-base font-bold text-body">
              Presets minuteur
            </h2>
            <div className="divide-y divide-line-subtle">
              {COMBAT_TIMER_PRESETS.map((preset) => (
                <Link
                  key={preset.id}
                  href={`/combat/timer?rounds=${preset.roundCount}&roundSec=${preset.roundDurationSec}&restSec=${preset.restDurationSec}`}
                  className="flex items-center justify-between gap-3 py-3 group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-body group-hover:text-primary transition-colors truncate">
                      {preset.label}
                    </p>
                    <p className="text-xs text-muted">{preset.subtitle}</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
