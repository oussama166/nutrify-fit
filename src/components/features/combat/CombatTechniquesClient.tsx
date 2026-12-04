'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Select, useToast } from '@/components/ui';
import type {
  SerializedCombatDiscipline,
  SerializedCombatTechnique,
} from '@/lib/services/combat-service';

export function CombatTechniquesClient({
  initialDisciplines,
  initialTechniques,
}: {
  initialDisciplines: SerializedCombatDiscipline[];
  initialTechniques: SerializedCombatTechnique[];
}) {
  const { addToast } = useToast();
  const [disciplines, setDisciplines] =
    React.useState<SerializedCombatDiscipline[]>(initialDisciplines);
  const [techniques, setTechniques] =
    React.useState<SerializedCombatTechnique[]>(initialTechniques);

  // Ajout discipline personnalisée
  const [newDisciplineName, setNewDisciplineName] = React.useState('');
  const [creatingDisc, setCreatingDisc] = React.useState(false);

  // Ajout technique
  const [techDisciplineId, setTechDisciplineId] = React.useState(
    initialDisciplines[0]?.id ?? ''
  );
  const [techName, setTechName] = React.useState('');
  const [techCategory, setTechCategory] = React.useState('');
  const [creatingTech, setCreatingTech] = React.useState(false);
  const [filterDiscId, setFilterDiscId] = React.useState('ALL');

  async function handleAddDiscipline(event: React.FormEvent) {
    event.preventDefault();
    if (newDisciplineName.trim().length < 2) return;
    setCreatingDisc(true);
    try {
      const res = await fetch('/api/combat/disciplines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newDisciplineName.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Création impossible',
          description: data.error ?? 'Vérifiez le nom saisi.',
          variant: 'error',
        });
        return;
      }
      setDisciplines((prev) => [...prev, data.discipline]);
      setTechDisciplineId(data.discipline.id);
      setNewDisciplineName('');
      addToast({
        title: 'Discipline ajoutée',
        description: data.discipline.name,
        variant: 'success',
      });
    } finally {
      setCreatingDisc(false);
    }
  }

  async function handleDeleteDiscipline(id: string, name: string) {
    const res = await fetch(`/api/combat/disciplines/${id}`, {
      method: 'DELETE',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        description: data.error ?? 'Cette discipline est utilisée par des séances.',
        variant: 'error',
      });
      return;
    }
    setDisciplines((prev) => prev.filter((d) => d.id !== id));
    setTechniques((prev) => prev.filter((t) => t.disciplineId !== id));
    addToast({ title: 'Discipline supprimée', description: name, variant: 'info' });
  }

  async function handleAddTechnique(event: React.FormEvent) {
    event.preventDefault();
    if (!techDisciplineId || techName.trim().length < 2) return;
    setCreatingTech(true);
    try {
      const res = await fetch('/api/combat/techniques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disciplineId: techDisciplineId,
          name: techName.trim(),
          category: techCategory.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Ajout refusé',
          description: data.error ?? 'Vérifiez les informations saisies.',
          variant: 'error',
        });
        return;
      }
      setTechniques((prev) => [data.technique, ...prev]);
      setTechName('');
      setTechCategory('');
      addToast({
        title: 'Technique ajoutée',
        description: data.technique.name,
        variant: 'success',
      });
    } finally {
      setCreatingTech(false);
    }
  }

  async function handleDeleteTechnique(id: string, name: string) {
    const res = await fetch(`/api/combat/techniques/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      addToast({ title: 'Suppression impossible', variant: 'error' });
      return;
    }
    setTechniques((prev) => prev.filter((t) => t.id !== id));
    addToast({
      title: 'Technique supprimée',
      description: `${name} (les séances passées conservent son nom).`,
      variant: 'info',
    });
  }

  const visibleTechniques = React.useMemo(
    () =>
      filterDiscId === 'ALL'
        ? techniques
        : techniques.filter((t) => t.disciplineId === filterDiscId),
    [techniques, filterDiscId]
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <Link
          href="/combat"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-body mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sports de combat</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
          Disciplines &amp; Techniques
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Colonne gauche : Disciplines extensibles */}
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold text-body">Disciplines</h2>

          <form onSubmit={handleAddDiscipline} className="flex gap-2 items-end">
            <div className="flex-1">
              <Input
                label="Ajouter une discipline"
                placeholder="Ex. MMA, Lutte, Jiu-Jitsu..."
                value={newDisciplineName}
                onChange={(e) => setNewDisciplineName(e.target.value)}
                data-testid="new-discipline-input"
              />
            </div>
            <Button
              type="submit"
              disabled={creatingDisc || newDisciplineName.trim().length < 2}
              data-testid="add-discipline-btn"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter</span>
            </Button>
          </form>

          <div
            data-testid="disciplines-list"
            className="divide-y divide-line-subtle"
          >
            {disciplines.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-body truncate">
                    {d.name}
                  </p>
                  <p className="text-xs text-muted">
                    {d.sessionCount} séance(s) · {d.techniqueCount} technique(s)
                  </p>
                </div>
                {!d.isDefault && d.sessionCount === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteDiscipline(d.id, d.name)}
                    aria-label={`Supprimer la discipline ${d.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-danger/10 hover:text-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Colonne droite : Catalogue de techniques */}
        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-body">
              Catalogue de techniques
            </h2>
            <Select
              aria-label="Filtrer les techniques par discipline"
              value={filterDiscId}
              onChange={(e) => setFilterDiscId(e.target.value)}
              options={[
                { value: 'ALL', label: 'Toutes les disciplines' },
                ...disciplines.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />
          </div>

          <form
            onSubmit={handleAddTechnique}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-4">
              <Select
                label="Discipline"
                value={techDisciplineId}
                onChange={(e) => setTechDisciplineId(e.target.value)}
                options={disciplines.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                label="Nom de la technique"
                placeholder="Ex. Low kick intérieur"
                value={techName}
                onChange={(e) => setTechName(e.target.value)}
                data-testid="new-technique-input"
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Catégorie"
                placeholder="Jambes"
                value={techCategory}
                onChange={(e) => setTechCategory(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                className="w-full"
                disabled={creatingTech || techName.trim().length < 2}
                data-testid="add-technique-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </form>

          <div
            data-testid="techniques-list"
            className="divide-y divide-line-subtle"
          >
            {visibleTechniques.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-body truncate">{t.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted">{t.disciplineName}</span>
                    {t.category && (
                      <Badge variant="neutral">{t.category}</Badge>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteTechnique(t.id, t.name)}
                  aria-label={`Supprimer la technique ${t.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-danger/10 hover:text-danger transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
