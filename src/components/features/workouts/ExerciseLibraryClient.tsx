'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Dumbbell,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import type { SerializedExercise } from '@/lib/services/workout-service';
import {
  EXERCISE_TYPE_LABELS,
  type ExerciseTypeCode,
} from '@/lib/domain/workout';
import { cn } from '@/lib/cn';

const TYPE_OPTIONS: Array<{ value: ExerciseTypeCode; label: string }> = [
  { value: 'STRENGTH', label: 'Musculation' },
  { value: 'CARDIO', label: 'Cardio' },
  { value: 'MOBILITY', label: 'Mobilité' },
  { value: 'OTHER', label: 'Autre' },
];

interface ExerciseFormState {
  name: string;
  type: ExerciseTypeCode;
  muscleGroup: string;
  defaultUnit: string;
  notes: string;
  isFavorite: boolean;
}

const EMPTY_FORM: ExerciseFormState = {
  name: '',
  type: 'STRENGTH',
  muscleGroup: '',
  defaultUnit: 'kg',
  notes: '',
  isFavorite: false,
};

export function ExerciseLibraryClient({
  initialExercises,
}: {
  initialExercises: SerializedExercise[];
}) {
  const { addToast } = useToast();
  const [exercises, setExercises] =
    React.useState<SerializedExercise[]>(initialExercises);
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<ExerciseTypeCode | 'ALL'>(
    'ALL'
  );
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<ExerciseFormState>(EMPTY_FORM);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (favoritesOnly && !ex.isFavorite) return false;
      if (typeFilter !== 'ALL' && ex.type !== typeFilter) return false;
      if (q) {
        return `${ex.name} ${ex.muscleGroup ?? ''}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [exercises, search, typeFilter, favoritesOnly]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (ex: SerializedExercise) => {
    setEditingId(ex.id);
    setForm({
      name: ex.name,
      type: ex.type,
      muscleGroup: ex.muscleGroup ?? '',
      defaultUnit: ex.defaultUnit ?? '',
      notes: ex.notes ?? '',
      isFavorite: ex.isFavorite,
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleToggleFavorite = async (ex: SerializedExercise) => {
    const next = !ex.isFavorite;
    setExercises((prev) =>
      prev.map((item) => (item.id === ex.id ? { ...item, isFavorite: next } : item))
    );
    const res = await fetch(`/api/exercises/${ex.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: next }),
    });
    if (!res.ok) {
      setExercises((prev) =>
        prev.map((item) =>
          item.id === ex.id ? { ...item, isFavorite: !next } : item
        )
      );
    }
  };

  const handleDelete = async (ex: SerializedExercise) => {
    const res = await fetch(`/api/exercises/${ex.id}`, { method: 'DELETE' });
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        variant: 'error',
      });
      return;
    }
    setExercises((prev) => prev.filter((item) => item.id !== ex.id));
    addToast({
      title: 'Exercice supprimé',
      description: 'Les séances passées conservent le nom de l’exercice.',
      variant: 'info',
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const payload = {
      name: form.name.trim(),
      type: form.type,
      muscleGroup: form.muscleGroup.trim() || null,
      defaultUnit: form.defaultUnit.trim() || null,
      notes: form.notes.trim() || null,
      isFavorite: form.isFavorite,
    };

    try {
      setSaving(true);
      const url = editingId ? `/api/exercises/${editingId}` : '/api/exercises';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? 'Validation refusée.');
        return;
      }

      const saved: SerializedExercise = data.exercise;
      if (editingId) {
        setExercises((prev) =>
          prev.map((item) => (item.id === saved.id ? saved : item))
        );
        addToast({ title: 'Exercice mis à jour', description: saved.name, variant: 'success' });
      } else {
        setExercises((prev) => [saved, ...prev]);
        addToast({ title: 'Exercice ajouté', description: saved.name, variant: 'success' });
      }
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Link
            href="/workouts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retour aux entraînements</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Bibliothèque d’exercices
          </h1>
          <p className="text-sm text-muted mt-1">
            Gérez vos exercices de musculation, cardio et mobilité réutilisables dans vos séances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={favoritesOnly ? 'secondary' : 'outline'}
            onClick={() => setFavoritesOnly((v) => !v)}
          >
            <Star
              className={cn(
                'h-4 w-4',
                favoritesOnly && 'fill-tertiary-accent text-tertiary-accent'
              )}
              aria-hidden="true"
            />
            <span>Favoris</span>
          </Button>
          <Button onClick={openCreate} data-testid="open-create-exercise-btn">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nouvel exercice</span>
          </Button>
        </div>
      </div>

      <Card padding="md" className="space-y-3">
        <Input
          placeholder="Rechercher par nom ou groupe musculaire..."
          aria-label="Rechercher un exercice"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="exercise-search-input"
          leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
        />

        <div className="flex flex-wrap gap-2">
          {[{ value: 'ALL' as const, label: `Tous (${exercises.length})` }, ...TYPE_OPTIONS].map(
            (opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  typeFilter === opt.value
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-low text-muted hover:text-body'
                )}
              >
                {opt.label}
              </button>
            )
          )}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-6 w-6" />}
          title="Aucun exercice trouvé"
          description="Créez votre premier exercice personnalisé pour l'ajouter à vos séances."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Créer un exercice</span>
            </Button>
          }
        />
      ) : (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          data-testid="exercises-grid"
        >
          {filtered.map((ex) => (
            <Card
              key={ex.id}
              padding="md"
              data-testid={`exercise-card-${ex.id}`}
              className="flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant={
                        ex.type === 'CARDIO'
                          ? 'secondary'
                          : ex.type === 'MOBILITY'
                            ? 'tertiary'
                            : 'primary'
                      }
                    >
                      {EXERCISE_TYPE_LABELS[ex.type]}
                    </Badge>
                    {ex.muscleGroup && (
                      <Badge variant="neutral">{ex.muscleGroup}</Badge>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(ex)}
                    aria-label={
                      ex.isFavorite
                        ? `Retirer ${ex.name} des favoris`
                        : `Ajouter ${ex.name} aux favoris`
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-low text-muted hover:text-tertiary-accent cursor-pointer"
                  >
                    <Star
                      className={cn(
                        'h-4 w-4',
                        ex.isFavorite &&
                          'fill-tertiary-accent text-tertiary-accent'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <h2 className="text-base font-bold text-body">{ex.name}</h2>
                {ex.notes && (
                  <p className="text-xs text-muted line-clamp-2">{ex.notes}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
                <span className="text-xs text-muted">
                  Unité : <strong className="text-body">{ex.defaultUnit ?? 'Libre'}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={`Modifier ${ex.name}`}
                    onClick={() => openEdit(ex)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 hover:text-danger"
                    aria-label={`Supprimer ${ex.name}`}
                    onClick={() => handleDelete(ex)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingId ? 'Modifier un exercice' : 'Créer un exercice'}
        description="Définissez le type d'exercice pour adapter automatiquement les champs lors de la création de séance."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="exercise-editor-form"
              loading={saving}
              data-testid="save-exercise-submit"
            >
              {editingId ? 'Enregistrer' : 'Créer'}
            </Button>
          </>
        }
      >
        <form id="exercise-editor-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger-container px-3.5 py-2.5 text-xs font-semibold text-danger-on-container"
            >
              {formError}
            </div>
          )}

          <Input
            label="Nom de l’exercice *"
            placeholder="Ex. Course à pied endurance"
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Type d’exercice *"
              value={form.type}
              onChange={(e) => {
                const nextType = e.target.value as ExerciseTypeCode;
                setForm((s) => ({
                  ...s,
                  type: nextType,
                  defaultUnit:
                    nextType === 'CARDIO'
                      ? 'km'
                      : nextType === 'MOBILITY'
                        ? 'min'
                        : 'kg',
                }));
              }}
              options={TYPE_OPTIONS}
            />
            <Input
              label="Groupe musculaire / zone"
              placeholder="Ex. Pectoraux, Jambes, Cardio"
              value={form.muscleGroup}
              onChange={(e) =>
                setForm((s) => ({ ...s, muscleGroup: e.target.value }))
              }
            />
          </div>

          <Input
            label="Unité par défaut"
            placeholder="Ex. kg, km, min"
            value={form.defaultUnit}
            onChange={(e) =>
              setForm((s) => ({ ...s, defaultUnit: e.target.value }))
            }
          />

          <Input
            label="Notes techniques (optionnel)"
            placeholder="Ex. Tempo contrôlé, prise largeur épaules"
            value={form.notes}
            onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
          />

          <label className="flex items-center gap-2 text-sm text-body cursor-pointer">
            <input
              type="checkbox"
              checked={form.isFavorite}
              onChange={(e) =>
                setForm((s) => ({ ...s, isFavorite: e.target.checked }))
              }
              className="h-4 w-4 accent-primary"
            />
            <span>Marquer comme favori</span>
          </label>
        </form>
      </Dialog>
    </div>
  );
}
