'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Save,
  Timer,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/ui';
import {
  COMBAT_SESSION_TYPE_LABELS,
  formatDurationHuman,
  formatSecondsClock,
  getRpeLabel,
} from '@/lib/domain/combat';
import type { SerializedCombatSession } from '@/lib/services/combat-service';

export function CombatSessionDetailClient({
  initialSession,
}: {
  initialSession: SerializedCombatSession;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [session, setSession] = React.useState(initialSession);
  const [notes, setNotes] = React.useState(initialSession.notes ?? '');
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleSaveNotes() {
    setSaving(true);
    try {
      const res = await fetch(`/api/combat/sessions/${session.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notes.trim() || null }),
      });
      if (!res.ok) {
        addToast({ title: 'Mise à jour impossible', variant: 'error' });
        return;
      }
      const data = await res.json();
      setSession(data.session);
      addToast({ title: 'Notes enregistrées', variant: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/combat/sessions/${session.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        addToast({ title: 'Suppression impossible', variant: 'error' });
        return;
      }
      addToast({
        title: 'Séance supprimée',
        description: session.title,
        variant: 'info',
      });
      router.push('/combat');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const timerParams = new URLSearchParams({
    disciplineId: session.disciplineId,
    rounds: String(session.roundCount),
    roundSec: String(session.roundDurationSec),
    restSec: String(session.restDurationSec),
  }).toString();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/combat"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-body"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retour aux sports de combat</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="primary">{session.disciplineName}</Badge>
            <Badge variant="neutral">
              {COMBAT_SESSION_TYPE_LABELS[session.sessionType]}
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {session.dayDate}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            {session.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/combat/timer?${timerParams}`}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>Relancer au minuteur</span>
          </Link>
          <Button
            type="button"
            variant="danger"
            disabled={deleting}
            onClick={handleDelete}
            data-testid="combat-detail-delete-btn"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{deleting ? 'Suppression...' : 'Supprimer'}</span>
          </Button>
        </div>
      </div>

      {/* Métriques de la séance (aucune calorie brûlée inventée) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Rounds
          </span>
          <span
            data-testid="combat-detail-rounds"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {session.roundCount}
          </span>
          <span className="text-xs text-muted">
            {formatSecondsClock(session.roundDurationSec)} / round
          </span>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Temps actif
          </span>
          <span
            data-testid="combat-detail-work"
            className="metric-numeral block text-2xl font-extrabold text-body"
          >
            {formatDurationHuman(session.workDurationSec)}
          </span>
          <span className="text-xs text-muted">
            Repos : {formatSecondsClock(session.restDurationSec)} / pause
          </span>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Durée totale
          </span>
          <span className="metric-numeral block text-2xl font-extrabold text-body">
            {formatDurationHuman(session.totalDurationSec)}
          </span>
          <span className="text-xs text-muted">travail + repos</span>
        </Card>

        <Card padding="md" className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Intensité (RPE)
          </span>
          <span
            data-testid="combat-detail-rpe"
            className="metric-numeral block text-2xl font-extrabold text-primary"
          >
            {session.perceivedIntensity}/10
          </span>
          <span className="text-xs text-muted">
            {getRpeLabel(session.perceivedIntensity)}
          </span>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-5 space-y-3">
          <h2 className="text-base font-bold text-body">
            Techniques travaillées
          </h2>
          {session.techniques.length === 0 ? (
            <p className="text-sm text-muted">
              Aucune technique spécifique rattachée à cette séance.
            </p>
          ) : (
            <div
              data-testid="combat-detail-techniques"
              className="flex flex-wrap gap-2"
            >
              {session.techniques.map((t) => (
                <span
                  key={t.id}
                  className="rounded-full bg-surface-low border border-line px-3 py-1.5 text-xs font-semibold text-body"
                >
                  {t.name}
                </span>
              ))}
            </div>
          )}
          <p className="text-xs text-subtle pt-2">
            Dépense calorique non estimée automatiquement.
          </p>
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-body">
            Notes &amp; axes d’amélioration
          </h2>
          <textarea
            rows={4}
            aria-label="Notes de séance"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ajoutez vos ressentis techniques, points forts et points à retravailler..."
            className="w-full rounded-2xl border border-line bg-surface-low px-3.5 py-2.5 text-sm text-body placeholder:text-subtle focus:outline-none focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/20"
          />
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSaveNotes}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer les notes'}</span>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
