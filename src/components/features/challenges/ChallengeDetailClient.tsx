'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Progress,
  useToast,
} from '@/components/ui';
import {
  CHALLENGE_METRIC_LABELS,
  CHALLENGE_METRIC_SOURCE_LINKS,
  CHALLENGE_STATUS_LABELS,
  formatShortDateFr,
  type ChallengeStatusCode,
} from '@/lib/domain/challenges';
import type { SerializedChallenge } from '@/lib/services/challenge-service';
import { cn } from '@/lib/cn';
import { getChallengeStatusVariant } from './challenge-ui-helpers';

export function ChallengeDetailClient({
  initialChallenge,
  todayDayDate,
}: {
  initialChallenge: SerializedChallenge;
  todayDayDate: string;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [challenge, setChallenge] =
    React.useState<SerializedChallenge>(initialChallenge);
  const [logValue, setLogValue] = React.useState('1');
  const [logDayDate, setLogDayDate] = React.useState(todayDayDate);
  const [logNotes, setLogNotes] = React.useState('');
  const [savingLog, setSavingLog] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const sourceLink = CHALLENGE_METRIC_SOURCE_LINKS[challenge.metricType];

  async function handleStatusChange(nextStatus: ChallengeStatusCode) {
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/challenges/${challenge.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Mise à jour impossible',
          description: data.error ?? 'Transition refusée.',
          variant: 'error',
        });
        return;
      }
      setChallenge(data.challenge);
      addToast({
        title: `Statut : ${CHALLENGE_STATUS_LABELS[nextStatus]}`,
        variant: 'success',
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddLog(event: React.FormEvent) {
    event.preventDefault();
    setSavingLog(true);
    try {
      const res = await fetch(`/api/challenges/${challenge.id}/logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayDate: logDayDate,
          value: Number(logValue),
          notes: logNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Enregistrement impossible',
          description: data.error ?? 'Vérifiez la valeur saisie.',
          variant: 'error',
        });
        return;
      }
      setChallenge(data.challenge);
      setLogValue('1');
      setLogNotes('');
      addToast({
        title: 'Progression enregistrée',
        variant: 'success',
      });
    } finally {
      setSavingLog(false);
    }
  }

  async function handleDeleteLog(logId: string) {
    const res = await fetch(
      `/api/challenges/${challenge.id}/logs/${logId}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      addToast({ title: 'Suppression impossible', variant: 'error' });
      return;
    }
    const data = await res.json();
    setChallenge(data.challenge);
    addToast({ title: 'Entrée supprimée', variant: 'info' });
  }

  async function handleDeleteChallenge() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/challenges/${challenge.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        addToast({ title: 'Suppression impossible', variant: 'error' });
        return;
      }
      addToast({
        title: 'Challenge supprimé',
        description: challenge.title,
        variant: 'info',
      });
      router.push('/challenges');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/challenges"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-body transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Challenges &amp; parcours</span>
        </Link>

        <Button
          variant="ghost"
          size="sm"
          onClick={handleDeleteChallenge}
          disabled={deleting}
          data-testid="challenge-delete-btn"
          className="text-danger hover:bg-danger-container"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Supprimer</span>
        </Button>
      </div>

      {/* En-tête du challenge */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={getChallengeStatusVariant(challenge.status)}
            data-testid="challenge-detail-status"
          >
            {CHALLENGE_STATUS_LABELS[challenge.status]}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {formatShortDateFr(challenge.startDate)} –{' '}
              {formatShortDateFr(challenge.endDate)} ({challenge.progress.daysTotal}{' '}
              j)
            </span>
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
          {challenge.title}
        </h1>
        <p className="text-sm text-muted">
          {CHALLENGE_METRIC_LABELS[challenge.metricType]}
          {challenge.metricType === 'WATER_DAYS' && challenge.dailyThreshold
            ? ` · Seuil : ${challenge.dailyThreshold} ml / jour`
            : ''}
        </p>
        {challenge.description && (
          <p className="text-sm text-body/90 pt-1">{challenge.description}</p>
        )}
      </div>

      {/* Avancement principal + grille jour par jour (inspiré Figma 2001:641) */}
      <Card padding="lg" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">État d’avancement</p>
            <p
              data-testid="challenge-detail-value"
              className="metric-numeral text-2xl font-extrabold text-body mt-0.5"
            >
              {challenge.progress.currentValue} / {challenge.targetValue}{' '}
              <span className="text-base font-semibold text-muted">
                {challenge.unit}
              </span>
            </p>
          </div>
          <div className="text-right">
            <p
              data-testid="challenge-detail-percent"
              className="metric-numeral text-3xl font-extrabold text-primary"
            >
              {challenge.progress.percentage}%
            </p>
            <p className="text-xs text-muted">
              {challenge.progress.daysRemaining > 0
                ? `${challenge.progress.daysRemaining} j restants`
                : 'Période terminée'}
            </p>
          </div>
        </div>

        <Progress
          value={challenge.progress.percentage}
          size="lg"
          label={`Progression de ${challenge.title}`}
          variant={challenge.status === 'COMPLETED' ? 'secondary' : 'primary'}
        />

        {/* Frise chronologique des jours (jusqu'à 14 jours affichés proprement) */}
        {challenge.dailyBreakdown.length > 0 &&
          challenge.dailyBreakdown.length <= 31 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-muted">
                Suivi jour par jour
              </p>
              <div className="grid grid-cols-7 gap-2">
                {challenge.dailyBreakdown.map((cell, index) => (
                  <div
                    key={cell.dayDate}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl py-2 px-1 text-center',
                      cell.achieved
                        ? 'bg-primary-container/60 text-primary-on-container'
                        : cell.isToday
                          ? 'bg-surface-low ring-1 ring-primary text-body'
                          : 'bg-surface-low text-muted'
                    )}
                  >
                    <span className="text-[10px] font-bold">J{index + 1}</span>
                    <span
                      className={cn(
                        'mt-1 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold',
                        cell.achieved
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-card text-muted'
                      )}
                    >
                      {cell.achieved ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        cell.isToday ? 'Auj.' : '·'
                      )}
                    </span>
                    {challenge.metricType === 'WATER_DAYS' && cell.value > 0 && (
                      <span className="mt-1 text-[10px] metric-numeral font-medium">
                        {(cell.value / 1000).toFixed(1)} L
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Contrôles de cycle de vie */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line-subtle">
          {challenge.status === 'DRAFT' && (
            <Button
              size="sm"
              disabled={updatingStatus}
              onClick={() => handleStatusChange('ACTIVE')}
              data-testid="challenge-activate-btn"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Démarrer</span>
            </Button>
          )}
          {challenge.status === 'ACTIVE' && (
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('PAUSED')}
                data-testid="challenge-pause-btn"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Mettre en pause</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('COMPLETED')}
                data-testid="challenge-complete-btn"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Marquer terminé</span>
              </Button>
            </>
          )}
          {challenge.status === 'PAUSED' && (
            <Button
              size="sm"
              disabled={updatingStatus}
              onClick={() => handleStatusChange('ACTIVE')}
              data-testid="challenge-resume-btn"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Reprendre</span>
            </Button>
          )}
          {(challenge.status === 'COMPLETED' ||
            challenge.status === 'ABANDONED') && (
            <Button
              variant="secondary"
              size="sm"
              disabled={updatingStatus}
              onClick={() => handleStatusChange('ACTIVE')}
              data-testid="challenge-reactivate-btn"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Réactiver</span>
            </Button>
          )}
          {challenge.status !== 'ABANDONED' &&
            challenge.status !== 'COMPLETED' && (
              <Button
                variant="ghost"
                size="sm"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('ABANDONED')}
                data-testid="challenge-abandon-btn"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Abandonner</span>
              </Button>
            )}
        </div>
      </Card>

      {/* Enregistrement de progression ou raccourci vers les données liées */}
      {challenge.metricType === 'MANUAL_COUNT' ? (
        <Card padding="md" className="space-y-4">
          <h2 className="text-base font-bold text-body">
            Enregistrer une progression
          </h2>
          <form
            onSubmit={handleAddLog}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <Input
                label={`Quantité (${challenge.unit})`}
                type="number"
                min={0.5}
                max={500}
                step="0.5"
                value={logValue}
                onChange={(e) => setLogValue(e.target.value)}
                required
                data-testid="challenge-log-value-input"
              />
            </div>
            <div className="sm:col-span-3">
              <Input
                label="Date"
                type="date"
                value={logDayDate}
                onChange={(e) => setLogDayDate(e.target.value)}
                required
                data-testid="challenge-log-date-input"
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                label="Note (optionnel)"
                placeholder="Ex. Session du matin"
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                data-testid="challenge-log-notes-input"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                className="w-full"
                disabled={savingLog || challenge.status === 'ABANDONED'}
                data-testid="challenge-log-submit-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Ajouter</span>
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        sourceLink && (
          <Card
            padding="md"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-body">
                Suivi alimenté automatiquement par vos entrées
              </p>
              <p className="text-xs text-muted">
                {challenge.metricType === 'WATER_DAYS'
                  ? `Aujourd’hui : ${challenge.todayValue} / ${challenge.dailyThreshold ?? 2000} ml enregistrés.`
                  : `Aujourd’hui : ${challenge.todayValue} entrée${challenge.todayValue > 1 ? 's' : ''} comptabilisée${challenge.todayValue > 1 ? 's' : ''}.`}
              </p>
            </div>
            <Link
              href={sourceLink.href}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
            >
              <span>{sourceLink.label}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Card>
        )
      )}

      {/* Historique des validations manuelles */}
      {challenge.logs.length > 0 && (
        <Card padding="md" className="space-y-3">
          <h2 className="text-base font-bold text-body">
            Journal des validations ({challenge.logs.length})
          </h2>
          <ul
            data-testid="challenge-logs-list"
            className="divide-y divide-line-subtle"
          >
            {challenge.logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-body metric-numeral">
                    +{log.value} {challenge.unit}
                  </span>
                  <span className="text-xs text-muted ml-2">
                    {formatShortDateFr(log.dayDate)}
                  </span>
                  {log.notes && (
                    <p className="text-xs text-muted mt-0.5">{log.notes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLog(log.id)}
                  aria-label="Supprimer cette validation"
                  className="rounded-lg p-1.5 text-muted hover:text-danger hover:bg-danger-container transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
