'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Apple,
  Calculator,
  Database,
  Heart,
  Minus,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  Star,
  Trash2,
  Utensils,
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
import {
  FOOD_UNIT_LABELS,
  FOOD_UNIT_SHORT_LABELS,
  calculateFoodNutrition,
  getCompatibleUnitsForFood,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import { cn } from '@/lib/cn';

export interface SerializedFood {
  id: string;
  name: string;
  brand: string | null;
  category: string | null;
  referenceQuantity: number;
  referenceUnit: FoodUnitCode;
  servingSize: number | null;
  servingUnit: FoodUnitCode | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  isFavorite: boolean;
  source: string;
}

type MealCategoryCode = 'BREAKFAST' | 'LUNCH' | 'SNACK' | 'DINNER';

const MEAL_SLOTS: Array<{ code: MealCategoryCode; label: string }> = [
  { code: 'BREAKFAST', label: 'Petit-déj' },
  { code: 'LUNCH', label: 'Déjeuner' },
  { code: 'SNACK', label: 'Collation' },
  { code: 'DINNER', label: 'Dîner' },
];

const UNIT_OPTIONS = (Object.keys(FOOD_UNIT_LABELS) as FoodUnitCode[]).map((code) => ({
  value: code,
  label: FOOD_UNIT_LABELS[code],
}));

interface FoodFormState {
  name: string;
  brand: string;
  category: string;
  referenceQuantity: string;
  referenceUnit: FoodUnitCode;
  servingSize: string;
  servingUnit: FoodUnitCode | '';
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  fiberG: string;
  isFavorite: boolean;
}

const EMPTY_FORM: FoodFormState = {
  name: '',
  brand: '',
  category: '',
  referenceQuantity: '100',
  referenceUnit: 'G',
  servingSize: '',
  servingUnit: '',
  calories: '',
  proteinG: '',
  carbsG: '',
  fatG: '',
  fiberG: '',
  isFavorite: false,
};

function parseNullableNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function formatNutrientValue(value: number | null, suffix: string): string {
  if (value === null) return 'Non renseigné';
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${suffix}`;
}

export function FoodsCatalogClient({
  initialFoods,
  sourceName,
}: {
  initialFoods: SerializedFood[];
  sourceName: string;
}) {
  const { addToast } = useToast();
  const [foods, setFoods] = React.useState<SerializedFood[]>(initialFoods);
  const [search, setSearch] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<string>('ALL');
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);

  // Modale création / édition d'aliment
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingFoodId, setEditingFoodId] = React.useState<string | null>(null);
  const [formState, setFormState] = React.useState<FoodFormState>(EMPTY_FORM);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submittingForm, setSubmittingForm] = React.useState(false);

  // Modale ajout à un repas (calculateur portion en temps réel)
  const [loggingFood, setLoggingFood] = React.useState<SerializedFood | null>(null);
  const [logCategory, setLogCategory] = React.useState<MealCategoryCode>('LUNCH');
  const [logQuantity, setLogQuantity] = React.useState<string>('100');
  const [logUnit, setLogUnit] = React.useState<FoodUnitCode>('G');
  const [loggingBusy, setLoggingBusy] = React.useState(false);

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    for (const food of foods) {
      if (food.category) set.add(food.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [foods]);

  const filteredFoods = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((food) => {
      if (favoritesOnly && !food.isFavorite) return false;
      if (selectedCategory !== 'ALL' && food.category !== selectedCategory) return false;
      if (q) {
        const hay = `${food.name} ${food.brand ?? ''} ${food.category ?? ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [foods, search, selectedCategory, favoritesOnly]);

  const favoritesCount = React.useMemo(
    () => foods.filter((f) => f.isFavorite).length,
    [foods]
  );

  const openCreateModal = () => {
    setEditingFoodId(null);
    setFormState(EMPTY_FORM);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (food: SerializedFood) => {
    setEditingFoodId(food.id);
    setFormState({
      name: food.name,
      brand: food.brand ?? '',
      category: food.category ?? '',
      referenceQuantity: String(food.referenceQuantity),
      referenceUnit: food.referenceUnit,
      servingSize: food.servingSize !== null ? String(food.servingSize) : '',
      servingUnit: food.servingUnit ?? '',
      calories: food.calories !== null ? String(food.calories) : '',
      proteinG: food.proteinG !== null ? String(food.proteinG) : '',
      carbsG: food.carbsG !== null ? String(food.carbsG) : '',
      fatG: food.fatG !== null ? String(food.fatG) : '',
      fiberG: food.fiberG !== null ? String(food.fiberG) : '',
      isFavorite: food.isFavorite,
    });
    setFormError(null);
    setEditorOpen(true);
  };

  const openLogModal = (food: SerializedFood) => {
    setLoggingFood(food);
    setLogCategory('LUNCH');
    setLogQuantity(String(food.referenceQuantity));
    setLogUnit(food.referenceUnit);
  };

  const handleToggleFavorite = async (food: SerializedFood) => {
    const nextVal = !food.isFavorite;
    setFoods((prev) =>
      prev.map((item) => (item.id === food.id ? { ...item, isFavorite: nextVal } : item))
    );

    const res = await fetch(`/api/foods/${food.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: nextVal }),
    });

    if (!res.ok) {
      setFoods((prev) =>
        prev.map((item) =>
          item.id === food.id ? { ...item, isFavorite: !nextVal } : item
        )
      );
      addToast({
        title: 'Erreur lors de la mise à jour',
        description: 'Impossible de modifier le statut favori.',
        variant: 'error',
      });
      return;
    }

    addToast({
      title: nextVal ? 'Ajouté aux favoris' : 'Retiré des favoris',
      description: food.name,
      variant: 'info',
    });
  };

  const handleDeleteFood = async (food: SerializedFood) => {
    const res = await fetch(`/api/foods/${food.id}`, { method: 'DELETE' });
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        description: 'Cet aliment n’a pas pu être supprimé.',
        variant: 'error',
      });
      return;
    }

    setFoods((prev) => prev.filter((item) => item.id !== food.id));
    addToast({
      title: 'Aliment supprimé du catalogue',
      description: 'Les repas historiques conservent leur snapshot nutritionnel.',
      variant: 'success',
    });
  };

  const handleSaveFood = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const refQty = parseNullableNumber(formState.referenceQuantity);
    const servingSize = parseNullableNumber(formState.servingSize);
    const calories = parseNullableNumber(formState.calories);
    const proteinG = parseNullableNumber(formState.proteinG);
    const carbsG = parseNullableNumber(formState.carbsG);
    const fatG = parseNullableNumber(formState.fatG);
    const fiberG = parseNullableNumber(formState.fiberG);

    if (refQty === null || Number.isNaN(refQty) || refQty <= 0) {
      setFormError('La quantité de référence doit être un nombre positif.');
      return;
    }

    const numericFields = [servingSize, calories, proteinG, carbsG, fatG, fiberG];
    if (numericFields.some((val) => typeof val === 'number' && Number.isNaN(val))) {
      setFormError('Veuillez saisir des valeurs numériques valides ou laisser vide si inconnu.');
      return;
    }

    const payload = {
      name: formState.name.trim(),
      brand: formState.brand.trim() || null,
      category: formState.category.trim() || null,
      referenceQuantity: refQty,
      referenceUnit: formState.referenceUnit,
      servingSize: servingSize,
      servingUnit: formState.servingUnit ? formState.servingUnit : null,
      calories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      isFavorite: formState.isFavorite,
    };

    try {
      setSubmittingForm(true);
      const url = editingFoodId ? `/api/foods/${editingFoodId}` : '/api/foods';
      const method = editingFoodId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? 'Validation refusée par le serveur.');
        return;
      }

      const savedFood: SerializedFood = data.food;
      if (editingFoodId) {
        setFoods((prev) =>
          prev.map((item) => (item.id === savedFood.id ? savedFood : item))
        );
        addToast({
          title: 'Aliment mis à jour',
          description: `${savedFood.name} (les repas passés restent inchangés).`,
          variant: 'success',
        });
      } else {
        setFoods((prev) => [savedFood, ...prev]);
        addToast({
          title: 'Aliment créé',
          description: savedFood.name,
          variant: 'success',
        });
      }

      setEditorOpen(false);
    } finally {
      setSubmittingForm(false);
    }
  };

  // Calcul temps réel dans la modale d'ajout au repas
  const compatibleLogUnits = React.useMemo(() => {
    if (!loggingFood) return [];
    return getCompatibleUnitsForFood(loggingFood);
  }, [loggingFood]);

  const liveCalculation = React.useMemo(() => {
    if (!loggingFood) return null;
    const qty = Number(logQuantity.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: 'Saisissez une quantité strictement positive.' as const };
    }
    try {
      return { result: calculateFoodNutrition(loggingFood, qty, logUnit) };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unité incompatible.',
      };
    }
  }, [loggingFood, logQuantity, logUnit]);

  const handleStepQuantity = (delta: number) => {
    const current = Number(logQuantity.replace(',', '.')) || 0;
    const step = logUnit === 'G' || logUnit === 'ML' ? 25 : 0.5;
    const next = Math.max(step, Math.round((current + delta * step) * 10) / 10);
    setLogQuantity(String(next));
  };

  const handleConfirmLogEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!loggingFood || !liveCalculation || 'error' in liveCalculation) return;

    try {
      setLoggingBusy(true);
      const qty = Number(logQuantity.replace(',', '.'));
      const res = await fetch('/api/food-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          foodId: loggingFood.id,
          quantity: qty,
          unit: logUnit,
          mealCategory: logCategory,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: 'Enregistrement refusé',
          description: data.error ?? 'Vérifiez la quantité et l’unité choisie.',
          variant: 'error',
        });
        return;
      }

      const calText =
        data.entry.caloriesSnapshot !== null
          ? `${data.entry.caloriesSnapshot} kcal`
          : 'calories non renseignées';

      addToast({
        title: 'Entrée ajoutée au repas',
        description: `${loggingFood.name} (${qty} ${FOOD_UNIT_SHORT_LABELS[logUnit]}) — ${calText}`,
        variant: 'success',
      });
      setLoggingFood(null);
    } finally {
      setLoggingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="primary" dot>
              Moteur déterministe actif
            </Badge>
            <Badge variant="neutral">Source : {sourceName}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Bibliothèque alimentaire
          </h1>
          <p className="text-sm text-muted mt-1">
            Gérez vos aliments, unités de référence, favoris et calculez vos portions avec snapshot historique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/foods/scan"
            data-testid="open-scanner-link"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 text-xs sm:text-sm font-semibold text-primary hover:bg-primary/15 transition-colors"
          >
            <ScanBarcode className="h-4 w-4" aria-hidden="true" />
            <span>Scanner</span>
          </Link>
          <Button
            variant={favoritesOnly ? 'secondary' : 'outline'}
            size="md"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            data-testid="filter-favorites-btn"
          >
            <Star
              className={cn(
                'h-4 w-4',
                favoritesOnly && 'fill-tertiary-accent text-tertiary-accent'
              )}
              aria-hidden="true"
            />
            <span>Favoris ({favoritesCount})</span>
          </Button>

          <Button onClick={openCreateModal} data-testid="open-create-food-btn">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Créer un aliment</span>
          </Button>
        </div>
      </div>

      {/* 4 cartes KPI synthèse (inspirées Stitch bibliothèque alimentaire) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary-on-container">
              <Apple className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Aliments locaux
              </span>
              <span
                data-testid="foods-total-count"
                className="metric-numeral text-xl font-extrabold text-body"
              >
                {foods.length}
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container text-tertiary-on-container">
              <Heart className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Favoris rapides
              </span>
              <span
                data-testid="foods-favorites-count"
                className="metric-numeral text-xl font-extrabold text-body"
              >
                {favoritesCount}
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-secondary-on-container">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Calcul macros
              </span>
              <span className="text-sm font-bold text-body block truncate">
                Déterministe &amp; snapshot
              </span>
            </div>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-high text-primary">
              <Database className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
                Base active
              </span>
              <span className="text-sm font-bold text-body block truncate">
                SQLite / Prisma 7
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Barre de recherche & filtres catégories */}
      <Card padding="md" className="space-y-3">
        <Input
          placeholder="Rechercher un aliment, une marque ou une catégorie..."
          aria-label="Rechercher un aliment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="foods-search-input"
          leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              selectedCategory === 'ALL'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-low text-muted hover:text-body'
            )}
          >
            Tous ({foods.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                selectedCategory === cat
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-low text-muted hover:text-body'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>

      {/* Grille des aliments */}
      {filteredFoods.length === 0 ? (
        <EmptyState
          icon={<Apple className="h-6 w-6" />}
          title="Aucun aliment trouvé"
          description="Modifiez votre recherche ou créez votre premier aliment personnalisé avec ses valeurs de référence."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Créer un aliment</span>
            </Button>
          }
        />
      ) : (
        <div
          data-testid="foods-grid"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          {filteredFoods.map((food) => {
            const pKcal = (food.proteinG ?? 0) * 4;
            const cKcal = (food.carbsG ?? 0) * 4;
            const fKcal = (food.fatG ?? 0) * 9;
            const macroTotalKcal = pKcal + cKcal + fKcal;

            return (
              <Card
                key={food.id}
                padding="md"
                data-testid={`food-card-${food.id}`}
                className="flex flex-col justify-between gap-4 hover:border-line-strong transition-colors"
              >
                <div className="space-y-3">
                  {/* En-tête carte */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {food.category && (
                          <Badge variant="neutral">{food.category}</Badge>
                        )}
                        {food.source === 'DEMO' && (
                          <Badge variant="secondary">Démo</Badge>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-body leading-snug">
                        {food.name}
                      </h2>
                      {food.brand && (
                        <p className="text-xs text-muted">{food.brand}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(food)}
                      aria-label={
                        food.isFavorite
                          ? `Retirer ${food.name} des favoris`
                          : `Ajouter ${food.name} aux favoris`
                      }
                      aria-pressed={food.isFavorite}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-low text-muted hover:text-tertiary-accent transition-colors cursor-pointer"
                    >
                      <Star
                        className={cn(
                          'h-4 w-4',
                          food.isFavorite &&
                            'fill-tertiary-accent text-tertiary-accent'
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Calories & référence */}
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="metric-numeral text-2xl font-extrabold text-body">
                        {food.calories !== null ? food.calories : '—'}
                      </span>{' '}
                      <span className="text-xs font-medium text-muted">
                        {food.calories !== null ? 'kcal' : 'kcal inconnues'} /{' '}
                        {food.referenceQuantity}{' '}
                        {FOOD_UNIT_SHORT_LABELS[food.referenceUnit]}
                      </span>
                    </div>
                    {food.servingSize !== null && food.servingUnit && (
                      <span className="text-[11px] text-muted">
                        1 portion = {food.servingSize}{' '}
                        {FOOD_UNIT_SHORT_LABELS[food.servingUnit]}
                      </span>
                    )}
                  </div>

                  {/* Grille Protéines / Glucides / Lipides */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-low p-2.5 text-center">
                    <div>
                      <span className="block text-[11px] font-semibold text-primary">
                        Protéines
                      </span>
                      <span className="metric-numeral text-xs font-bold text-body">
                        {formatNutrientValue(food.proteinG, 'g')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-tertiary">
                        Glucides
                      </span>
                      <span className="metric-numeral text-xs font-bold text-body">
                        {formatNutrientValue(food.carbsG, 'g')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-secondary">
                        Lipides
                      </span>
                      <span className="metric-numeral text-xs font-bold text-body">
                        {formatNutrientValue(food.fatG, 'g')}
                      </span>
                    </div>
                  </div>

                  {/* Barre de répartition macros si au moins 1 macro connue > 0 */}
                  {macroTotalKcal > 0 && (
                    <div
                      className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-high"
                      aria-hidden="true"
                    >
                      <div
                        className="bg-primary-accent"
                        style={{ width: `${(pKcal / macroTotalKcal) * 100}%` }}
                      />
                      <div
                        className="bg-tertiary-accent"
                        style={{ width: `${(cKcal / macroTotalKcal) * 100}%` }}
                      />
                      <div
                        className="bg-secondary-accent"
                        style={{ width: `${(fKcal / macroTotalKcal) * 100}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-line-subtle">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => openLogModal(food)}
                  >
                    <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ajouter à un repas</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={`Modifier ${food.name}`}
                    onClick={() => openEditModal(food)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 hover:text-danger hover:border-danger/40"
                    aria-label={`Supprimer ${food.name}`}
                    onClick={() => handleDeleteFood(food)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modale Création / Édition d'aliment */}
      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingFoodId ? 'Modifier un aliment' : 'Créer un aliment personnalisé'}
        description="Laissez un champ nutritionnel vide si la valeur est inconnue ; saisissez 0 uniquement si elle vaut zéro."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="food-editor-form"
              loading={submittingForm}
              data-testid="save-food-submit"
            >
              {editingFoodId ? 'Enregistrer' : 'Créer l’aliment'}
            </Button>
          </>
        }
      >
        <form id="food-editor-form" onSubmit={handleSaveFood} className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger-container px-3.5 py-2.5 text-xs font-semibold text-danger-on-container"
            >
              {formError}
            </div>
          )}

          <Input
            label="Nom de l’aliment *"
            placeholder="Ex. Blanc de poulet cuit"
            value={formState.name}
            onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Marque (optionnel)"
              placeholder="Ex. Bio Village"
              value={formState.brand}
              onChange={(e) => setFormState((s) => ({ ...s, brand: e.target.value }))}
            />
            <Input
              label="Catégorie (optionnel)"
              placeholder="Ex. Protéines, Féculents..."
              value={formState.category}
              onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantité de référence *"
              type="number"
              step="any"
              min="0.1"
              value={formState.referenceQuantity}
              onChange={(e) =>
                setFormState((s) => ({ ...s, referenceQuantity: e.target.value }))
              }
              required
            />
            <Select
              label="Unité de référence *"
              value={formState.referenceUnit}
              onChange={(e) =>
                setFormState((s) => ({
                  ...s,
                  referenceUnit: e.target.value as FoodUnitCode,
                }))
              }
              options={UNIT_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-low p-3">
            <Input
              label="Équivalence portion (opt.)"
              type="number"
              step="any"
              min="0.1"
              placeholder="Ex. 150"
              value={formState.servingSize}
              onChange={(e) =>
                setFormState((s) => ({ ...s, servingSize: e.target.value }))
              }
              helperText="Ex. 1 portion = 150 g"
            />
            <Select
              label="Unité de portion"
              value={formState.servingUnit}
              onChange={(e) =>
                setFormState((s) => ({
                  ...s,
                  servingUnit: e.target.value as FoodUnitCode | '',
                }))
              }
              options={[{ value: '', label: 'Aucune' }, ...UNIT_OPTIONS]}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Input
              label="Calories (kcal)"
              type="number"
              step="any"
              min="0"
              placeholder="Inconnu"
              value={formState.calories}
              onChange={(e) =>
                setFormState((s) => ({ ...s, calories: e.target.value }))
              }
            />
            <Input
              label="Protéines (g)"
              type="number"
              step="any"
              min="0"
              placeholder="Inconnu"
              value={formState.proteinG}
              onChange={(e) =>
                setFormState((s) => ({ ...s, proteinG: e.target.value }))
              }
            />
            <Input
              label="Glucides (g)"
              type="number"
              step="any"
              min="0"
              placeholder="Inconnu"
              value={formState.carbsG}
              onChange={(e) =>
                setFormState((s) => ({ ...s, carbsG: e.target.value }))
              }
            />
            <Input
              label="Lipides (g)"
              type="number"
              step="any"
              min="0"
              placeholder="Inconnu"
              value={formState.fatG}
              onChange={(e) =>
                setFormState((s) => ({ ...s, fatG: e.target.value }))
              }
            />
            <Input
              label="Fibres (g)"
              type="number"
              step="any"
              min="0"
              placeholder="Inconnu"
              value={formState.fiberG}
              onChange={(e) =>
                setFormState((s) => ({ ...s, fiberG: e.target.value }))
              }
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-body cursor-pointer">
            <input
              type="checkbox"
              checked={formState.isFavorite}
              onChange={(e) =>
                setFormState((s) => ({ ...s, isFavorite: e.target.checked }))
              }
              className="h-4 w-4 rounded border-line accent-primary"
            />
            <span>Épingler dans mes aliments favoris</span>
          </label>
        </form>
      </Dialog>

      {/* Modale Calculateur de Portion & Ajout au Repas (inspirée Stitch ajouter_un_aliment) */}
      <Dialog
        open={loggingFood !== null}
        onClose={() => setLoggingFood(null)}
        title={loggingFood ? `Ajouter « ${loggingFood.name} »` : 'Ajouter au repas'}
        description="Les valeurs sont calculées de manière déterministe et enregistrées en snapshot immuable."
        footer={
          <>
            <Button variant="ghost" onClick={() => setLoggingFood(null)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="log-food-entry-form"
              loading={loggingBusy}
              disabled={!liveCalculation || 'error' in liveCalculation}
              data-testid="confirm-log-food-btn"
            >
              Enregistrer dans le repas
            </Button>
          </>
        }
      >
        {loggingFood && (
          <form
            id="log-food-entry-form"
            onSubmit={handleConfirmLogEntry}
            className="space-y-4"
          >
            {/* Sélection de catégorie de repas */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
                Sélection du repas
              </span>
              <div className="grid grid-cols-4 gap-2">
                {MEAL_SLOTS.map((slot) => (
                  <button
                    key={slot.code}
                    type="button"
                    onClick={() => setLogCategory(slot.code)}
                    className={cn(
                      'rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer',
                      logCategory === slot.code
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-low text-muted hover:text-body'
                    )}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantité + Unité */}
            <div className="rounded-2xl bg-surface-low p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label
                    htmlFor="log-quantity-input"
                    className="block text-xs font-semibold text-muted mb-1.5"
                  >
                    Quantité consommée
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      aria-label="Diminuer la quantité"
                      onClick={() => handleStepQuantity(-1)}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <input
                      id="log-quantity-input"
                      data-testid="log-quantity-input"
                      type="number"
                      step="any"
                      min="0.1"
                      value={logQuantity}
                      onChange={(e) => setLogQuantity(e.target.value)}
                      className="h-10 w-full rounded-lg border border-line bg-surface-card px-3 text-center metric-numeral text-lg font-extrabold text-body"
                      required
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      aria-label="Augmenter la quantité"
                      onClick={() => handleStepQuantity(1)}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <Select
                  label="Unité compatible"
                  value={logUnit}
                  onChange={(e) => setLogUnit(e.target.value as FoodUnitCode)}
                  options={compatibleLogUnits.map((u) => ({
                    value: u,
                    label: FOOD_UNIT_LABELS[u],
                  }))}
                />
              </div>

              {/* Aperçu du calcul déterministe */}
              {liveCalculation && 'error' in liveCalculation ? (
                <p role="alert" className="text-xs font-semibold text-danger">
                  {liveCalculation.error}
                </p>
              ) : liveCalculation?.result ? (
                <div className="space-y-3 pt-2 border-t border-line-subtle">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-muted">
                      Énergie calculée
                    </span>
                    <span
                      data-testid="live-calculated-calories"
                      className="metric-numeral text-2xl font-extrabold text-primary"
                    >
                      {liveCalculation.result.calories !== null
                        ? `${liveCalculation.result.calories} kcal`
                        : 'Non renseigné'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5">
                      <span className="block text-[11px] font-semibold text-primary">
                        Protéines
                      </span>
                      <span
                        data-testid="live-calculated-protein"
                        className="metric-numeral text-sm font-bold text-body"
                      >
                        {formatNutrientValue(liveCalculation.result.proteinG, 'g')}
                      </span>
                    </div>
                    <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5">
                      <span className="block text-[11px] font-semibold text-tertiary">
                        Glucides
                      </span>
                      <span className="metric-numeral text-sm font-bold text-body">
                        {formatNutrientValue(liveCalculation.result.carbsG, 'g')}
                      </span>
                    </div>
                    <div className="rounded-xl bg-surface-card border border-line-subtle p-2.5">
                      <span className="block text-[11px] font-semibold text-secondary">
                        Lipides
                      </span>
                      <span className="metric-numeral text-sm font-bold text-body">
                        {formatNutrientValue(liveCalculation.result.fatG, 'g')}
                      </span>
                    </div>
                  </div>

                  {liveCalculation.result.hasMissingNutrients && (
                    <p className="text-[11px] text-muted">
                      Certains nutriments ne sont pas renseignés pour cet aliment ; ils resteront explicitement marqués comme inconnus (jamais remplacés par 0).
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
