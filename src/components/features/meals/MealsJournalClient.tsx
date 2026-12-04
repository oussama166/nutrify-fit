'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Cookie,
  Flame,
  Globe,
  MessageSquareText,
  Minus,
  Moon,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  Progress,
  Select,
  useToast,
} from '@/components/ui';
import type {
  DailyMealJournal,
  SerializedFoodEntry,
} from '@/lib/services/meal-service';
import type { SerializedFood } from '@/components/features/foods/FoodsCatalogClient';
import { MealAssistantDialog } from '@/components/features/meals/MealAssistantDialog';
import {
  FOOD_UNIT_LABELS,
  FOOD_UNIT_SHORT_LABELS,
  calculateFoodNutrition,
  getCompatibleUnitsForFood,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import {
  formatFrenchDayLabel,
  getWeekStrip,
  shiftDayDate,
} from '@/lib/domain/date';
import type { MealCategory } from '@/generated/prisma/client';
import { cn } from '@/lib/cn';

const CATEGORY_ICONS: Record<MealCategory, React.ComponentType<{ className?: string }>> = {
  BREAKFAST: Coffee,
  LUNCH: Sun,
  SNACK: Cookie,
  DINNER: Moon,
};

const CATEGORY_OPTIONS: Array<{ value: MealCategory; label: string }> = [
  { value: 'BREAKFAST', label: 'Petit-déjeuner' },
  { value: 'LUNCH', label: 'Déjeuner' },
  { value: 'SNACK', label: 'Collation' },
  { value: 'DINNER', label: 'Dîner' },
];

function formatNumber(val: number | null, suffix = ''): string {
  if (val === null) return '—';
  const formatted = val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function MealsJournalClient({
  initialJournal,
  catalogFoods,
}: {
  initialJournal: DailyMealJournal;
  catalogFoods: SerializedFood[];
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [journal, setJournal] = React.useState<DailyMealJournal>(initialJournal);
  const [loadingDay, setLoadingDay] = React.useState(false);
  const [quickSearch, setQuickSearch] = React.useState('');

  // Modale Ajouter un aliment à un repas
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [addTargetCategory, setAddTargetCategory] =
    React.useState<MealCategory>('LUNCH');
  const [selectedFoodId, setSelectedFoodId] = React.useState<string>(
    catalogFoods[0]?.id ?? ''
  );
  const [addQuantity, setAddQuantity] = React.useState<string>('100');
  const [addUnit, setAddUnit] = React.useState<FoodUnitCode>('G');
  const [addSubmitting, setAddSubmitting] = React.useState(false);

  // Modale Modifier une entrée existante
  const [editingEntry, setEditingEntry] =
    React.useState<SerializedFoodEntry | null>(null);
  const [editQuantity, setEditQuantity] = React.useState<string>('');
  const [editUnit, setEditUnit] = React.useState<FoodUnitCode>('G');
  const [editCategory, setEditCategory] = React.useState<MealCategory>('LUNCH');
  const [editSubmitting, setEditSubmitting] = React.useState(false);

  const refreshJournal = React.useCallback(
    async (targetDate: string, syncUrl = false) => {
      try {
        setLoadingDay(true);
        const res = await fetch(`/api/meals?date=${encodeURIComponent(targetDate)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          addToast({
            title: 'Erreur de chargement',
            description: 'Impossible de charger les repas pour cette date.',
            variant: 'error',
          });
          return;
        }
        const data = await res.json();
        setJournal(data.journal);
        if (syncUrl) {
          router.replace(`/meals?date=${targetDate}`, { scroll: false });
        }
      } finally {
        setLoadingDay(false);
      }
    },
    [addToast, router]
  );

  const handleSelectDate = (nextDate: string) => {
    if (!nextDate || nextDate === journal.dayDate) return;
    void refreshJournal(nextDate, true);
  };

  const selectedFood = React.useMemo(
    () => catalogFoods.find((f) => f.id === selectedFoodId) ?? null,
    [catalogFoods, selectedFoodId]
  );

  const openAddModal = (
    category: MealCategory,
    preselectedFood?: SerializedFood
  ) => {
    const food = preselectedFood ?? selectedFood ?? catalogFoods[0] ?? null;
    setAddTargetCategory(category);
    if (food) {
      setSelectedFoodId(food.id);
      setAddQuantity(String(food.referenceQuantity));
      setAddUnit(food.referenceUnit);
    }
    setAddModalOpen(true);
  };

  const handleChangeSelectedFood = (foodId: string) => {
    setSelectedFoodId(foodId);
    const food = catalogFoods.find((f) => f.id === foodId);
    if (food) {
      setAddQuantity(String(food.referenceQuantity));
      setAddUnit(food.referenceUnit);
    }
  };

  const compatibleAddUnits = React.useMemo(() => {
    if (!selectedFood) return [];
    return getCompatibleUnitsForFood(selectedFood);
  }, [selectedFood]);

  const addLiveCalc = React.useMemo(() => {
    if (!selectedFood) return null;
    const qty = Number(addQuantity.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: 'Saisissez une quantité strictement positive.' };
    }
    try {
      return { result: calculateFoodNutrition(selectedFood, qty, addUnit) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unité incompatible.' };
    }
  }, [selectedFood, addQuantity, addUnit]);

  const handleConfirmAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFood || !addLiveCalc || 'error' in addLiveCalc) return;

    try {
      setAddSubmitting(true);
      const qty = Number(addQuantity.replace(',', '.'));
      const res = await fetch('/api/food-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          foodId: selectedFood.id,
          quantity: qty,
          unit: addUnit,
          mealCategory: addTargetCategory,
          dayDate: journal.dayDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: 'Ajout refusé',
          description: data.error ?? 'Vérifiez vos données.',
          variant: 'error',
        });
        return;
      }

      setAddModalOpen(false);
      await refreshJournal(journal.dayDate, false);
      addToast({
        title: 'Aliment ajouté au journal',
        description: `${selectedFood.name} (${qty} ${FOOD_UNIT_SHORT_LABELS[addUnit]})`,
        variant: 'success',
      });
    } finally {
      setAddSubmitting(false);
    }
  };

  const openEditModal = (entry: SerializedFoodEntry) => {
    setEditingEntry(entry);
    setEditQuantity(String(entry.quantity));
    setEditUnit(entry.unit);
    setEditCategory(entry.mealCategory);
  };

  const handleConfirmEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingEntry) return;

    const qty = Number(editQuantity.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      addToast({
        title: 'Quantité invalide',
        description: 'La quantité doit être strictement positive.',
        variant: 'error',
      });
      return;
    }

    try {
      setEditSubmitting(true);
      const res = await fetch(`/api/food-entries/${editingEntry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: qty,
          unit: editUnit,
          mealCategory: editCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          title: 'Modification refusée',
          description: data.error ?? 'Vérifiez l’unité et la quantité.',
          variant: 'error',
        });
        return;
      }

      setEditingEntry(null);
      await refreshJournal(journal.dayDate, false);
      addToast({
        title: 'Entrée mise à jour',
        description: `${editingEntry.foodNameSnapshot} mis à jour.`,
        variant: 'success',
      });
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteEntry = async (entry: SerializedFoodEntry) => {
    const res = await fetch(`/api/food-entries/${entry.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      addToast({
        title: 'Suppression impossible',
        description: 'Cette entrée n’a pas pu être supprimée.',
        variant: 'error',
      });
      return;
    }

    await refreshJournal(journal.dayDate, false);
    addToast({
      title: 'Entrée supprimée',
      description: entry.foodNameSnapshot,
      variant: 'info',
    });
  };

  const quickFilteredFoods = React.useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    const list = q
      ? catalogFoods.filter((f) =>
          `${f.name} ${f.brand ?? ''} ${f.category ?? ''}`
            .toLowerCase()
            .includes(q)
        )
      : catalogFoods;
    return list.slice(0, 6);
  }, [catalogFoods, quickSearch]);

  const weekStrip = React.useMemo(
    () => getWeekStrip(journal.dayDate, journal.todayDayDate),
    [journal.dayDate, journal.todayDayDate]
  );

  const totalCalories = journal.dailyTotals.calories.total ?? 0;
  const totalProtein = journal.dailyTotals.proteinG.total ?? 0;
  const totalCarbs = journal.dailyTotals.carbsG.total ?? 0;
  const totalFat = journal.dailyTotals.fatG.total ?? 0;

  const remainingCalories = Math.max(
    0,
    Math.round(journal.goals.caloriesTarget - totalCalories)
  );
  const caloriePct = Math.min(
    100,
    Math.round((totalCalories / journal.goals.caloriesTarget) * 100)
  );

  return (
    <div className="space-y-6">
      {/* En-tête + Barre de navigation de date */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
                Journal des repas
              </h1>
              <Badge variant="neutral" data-testid="journal-timezone-badge">
                <Globe className="h-3 w-3" aria-hidden="true" />
                {journal.timezone}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/foods/scan?date=${journal.dayDate}`}
              data-testid="journal-open-scanner-link"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-4 text-xs sm:text-sm font-semibold text-primary hover:bg-primary/15 transition-colors"
            >
              <ScanBarcode className="h-4 w-4" aria-hidden="true" />
              <span>Scanner</span>
            </Link>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              data-testid="journal-open-ai-assist-btn"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface-card px-4 text-xs sm:text-sm font-semibold text-body hover:bg-surface-low transition-colors cursor-pointer"
            >
              <MessageSquareText
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
              <span>Décrire un repas</span>
            </button>
            <Link
              href="/goals"
              className="inline-flex h-10 items-center rounded-full border border-line bg-surface-card px-4 text-xs sm:text-sm font-semibold text-body hover:bg-surface-low transition-colors"
            >
              Objectifs
            </Link>
            <Button
              onClick={() => openAddModal('LUNCH')}
              disabled={catalogFoods.length === 0}
              data-testid="journal-open-add-btn"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Ajouter un aliment</span>
            </Button>
          </div>
        </div>

        {/* Sélecteur de date + ruban 7 jours */}
        <Card padding="sm" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                aria-label="Jour précédent"
                data-testid="prev-day-btn"
                onClick={() =>
                  handleSelectDate(shiftDayDate(journal.dayDate, -1))
                }
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>

              <div className="flex items-center gap-2 rounded-full bg-surface-low px-3.5 py-1.5">
                <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                <span
                  data-testid="journal-date-label"
                  className="text-sm font-bold text-body"
                >
                  {formatFrenchDayLabel(journal.dayDate, journal.todayDayDate)}
                </span>
              </div>

              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                aria-label="Jour suivant"
                data-testid="next-day-btn"
                onClick={() =>
                  handleSelectDate(shiftDayDate(journal.dayDate, 1))
                }
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {journal.dayDate !== journal.todayDayDate && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSelectDate(journal.todayDayDate)}
                  data-testid="jump-today-btn"
                >
                  Aujourd’hui
                </Button>
              )}
              <input
                type="date"
                aria-label="Choisir une date"
                data-testid="journal-date-input"
                value={journal.dayDate}
                onChange={(e) => handleSelectDate(e.target.value)}
                className="h-9 rounded-full border border-line bg-surface-card px-3 text-xs font-semibold text-body cursor-pointer"
              />
            </div>
          </div>

          <div
            className="grid grid-cols-7 gap-1.5"
            aria-label="Jours de la semaine"
          >
            {weekStrip.map((day) => (
              <button
                key={day.dayDate}
                type="button"
                onClick={() => handleSelectDate(day.dayDate)}
                aria-pressed={day.isSelected}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl py-2 text-xs transition-colors cursor-pointer',
                  day.isSelected
                    ? 'bg-primary text-on-primary font-bold shadow-subtle'
                    : day.isToday
                      ? 'bg-primary-container/60 text-primary-on-container font-semibold'
                      : 'bg-surface-low text-muted hover:text-body'
                )}
              >
                <span className="text-[10px] uppercase">{day.weekdayShort}</span>
                <span className="metric-numeral text-sm mt-0.5">
                  {day.dayNumber}
                </span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* 4 cartes KPI journalières */}
      <div
        className={cn(
          'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 transition-opacity',
          loadingDay && 'opacity-60'
        )}
      >
        <Card padding="md" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Énergie journalière
            </span>
            <Flame className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-1">
            <span
              data-testid="journal-total-calories"
              className="metric-numeral text-2xl font-extrabold text-body"
            >
              {formatNumber(totalCalories)}
            </span>
            <span className="text-xs text-muted">
              / {journal.goals.caloriesTarget.toLocaleString('fr-FR')} kcal
            </span>
          </div>
          <Progress
            value={totalCalories}
            max={journal.goals.caloriesTarget}
            label="Progression calories journalières"
            variant="primary"
            size="sm"
          />
          <p className="text-[11px] font-medium text-primary">
            Reste {remainingCalories.toLocaleString('fr-FR')} kcal ({caloriePct}%)
            {journal.dailyTotals.calories.isPartial && ' • partiel'}
          </p>
        </Card>

        <Card padding="md" className="space-y-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
            Protéines
          </span>
          <div className="flex items-baseline gap-1">
            <span
              data-testid="journal-total-protein"
              className="metric-numeral text-2xl font-extrabold text-primary"
            >
              {formatNumber(totalProtein)}
            </span>
            <span className="text-xs text-muted">
              / {journal.goals.proteinTargetG} g
            </span>
          </div>
          <Progress
            value={totalProtein}
            max={journal.goals.proteinTargetG}
            label="Progression protéines journalières"
            variant="primary"
            size="sm"
          />
          <p className="text-[11px] text-muted">
            {Math.min(
              100,
              Math.round((totalProtein / journal.goals.proteinTargetG) * 100)
            )}
            % de l’objectif
          </p>
        </Card>

        <Card padding="md" className="space-y-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
            Glucides
          </span>
          <div className="flex items-baseline gap-1">
            <span
              data-testid="journal-total-carbs"
              className="metric-numeral text-2xl font-extrabold text-tertiary"
            >
              {formatNumber(totalCarbs)}
            </span>
            <span className="text-xs text-muted">
              / {journal.goals.carbsTargetG} g
            </span>
          </div>
          <Progress
            value={totalCarbs}
            max={journal.goals.carbsTargetG || 1}
            label="Progression glucides journaliers"
            variant="tertiary"
            size="sm"
          />
          <p className="text-[11px] text-muted">
            Encore {Math.max(0, Math.round(journal.goals.carbsTargetG - totalCarbs))} g dispo
          </p>
        </Card>

        <Card padding="md" className="space-y-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
            Lipides
          </span>
          <div className="flex items-baseline gap-1">
            <span
              data-testid="journal-total-fat"
              className="metric-numeral text-2xl font-extrabold text-secondary"
            >
              {formatNumber(totalFat)}
            </span>
            <span className="text-xs text-muted">
              / {journal.goals.fatTargetG} g
            </span>
          </div>
          <Progress
            value={totalFat}
            max={journal.goals.fatTargetG}
            label="Progression lipides journaliers"
            variant="secondary"
            size="sm"
          />
          <p className="text-[11px] text-muted">
            {Math.min(
              100,
              Math.round((totalFat / journal.goals.fatTargetG) * 100)
            )}
            % de l’objectif
          </p>
        </Card>
      </div>

      {/* Corps principal : 8 colonnes Repas + 4 colonnes Ajout Rapide (desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Liste des 4 catégories de repas */}
        <div className="lg:col-span-8 space-y-4">
          {journal.sections.map((section) => {
            const Icon = CATEGORY_ICONS[section.category];
            const sectionKcal = section.totals.calories.total;
            const sectionP = section.totals.proteinG.total;
            const sectionC = section.totals.carbsG.total;
            const sectionF = section.totals.fatG.total;

            const pKcal = (sectionP ?? 0) * 4;
            const cKcal = (sectionC ?? 0) * 4;
            const fKcal = (sectionF ?? 0) * 9;
            const macroKcal = pKcal + cKcal + fKcal;

            return (
              <Card
                key={section.category}
                padding="md"
                data-testid={`meal-section-${section.category}`}
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-low text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-body">
                        {section.label}
                      </h2>
                      <p className="text-xs text-muted truncate">
                        <strong
                          data-testid={`meal-subtotal-${section.category}`}
                          className="metric-numeral font-bold text-body"
                        >
                          {sectionKcal !== null ? `${sectionKcal} kcal` : '0 kcal'}
                        </strong>
                        {section.entries.length > 0 && (
                          <>
                            {' • '}P : {formatNumber(sectionP, 'g')} • G :{' '}
                            {formatNumber(sectionC, 'g')} • L :{' '}
                            {formatNumber(sectionF, 'g')}
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openAddModal(section.category)}
                    disabled={catalogFoods.length === 0}
                    data-testid={`add-to-${section.category}`}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </Button>
                </div>

                {macroKcal > 0 && (
                  <div
                    className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-high mb-3"
                    aria-hidden="true"
                  >
                    <div
                      className="bg-primary-accent"
                      style={{ width: `${(pKcal / macroKcal) * 100}%` }}
                    />
                    <div
                      className="bg-tertiary-accent"
                      style={{ width: `${(cKcal / macroKcal) * 100}%` }}
                    />
                    <div
                      className="bg-secondary-accent"
                      style={{ width: `${(fKcal / macroKcal) * 100}%` }}
                    />
                  </div>
                )}

                {section.entries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line bg-surface-low/50 px-4 py-5 text-center">
                    <p className="text-xs text-muted">
                      Aucun aliment enregistré pour « {section.label} » à cette date.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {section.entries.map((entry) => (
                      <li
                        key={entry.id}
                        data-testid={`meal-entry-${entry.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface-low px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-body truncate">
                            {entry.foodNameSnapshot}
                          </p>
                          <p className="text-xs text-muted">
                            <span className="metric-numeral font-medium text-body">
                              {entry.quantity}{' '}
                              {FOOD_UNIT_SHORT_LABELS[entry.unit]}
                            </span>
                            {' • '}P : {formatNumber(entry.proteinGSnapshot, 'g')} •
                            G : {formatNumber(entry.carbsGSnapshot, 'g')} • L :{' '}
                            {formatNumber(entry.fatGSnapshot, 'g')}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="metric-numeral text-sm font-bold text-body mr-1">
                            {entry.caloriesSnapshot !== null
                              ? `${entry.caloriesSnapshot} kcal`
                              : '— kcal'}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Modifier ${entry.foodNameSnapshot}`}
                            onClick={() => openEditModal(entry)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-danger"
                            aria-label={`Supprimer ${entry.foodNameSnapshot}`}
                            onClick={() => handleDeleteEntry(entry)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>

        {/* Colonne droite : Ajout rapide depuis la bibliothèque alimentaire */}
        <div className="lg:col-span-4 space-y-4">
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-body">Ajout Rapide</h2>
                <p className="text-xs text-muted">Favoris &amp; catalogue local</p>
              </div>
              <Link
                href="/foods"
                className="text-xs font-bold text-primary hover:underline"
              >
                Tout voir →
              </Link>
            </div>

            <Input
              placeholder="Rechercher un aliment..."
              aria-label="Rechercher dans l'ajout rapide"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
            />

            {quickFilteredFoods.length === 0 ? (
              <div className="rounded-xl bg-surface-low p-4 text-center space-y-2">
                <p className="text-xs text-muted">
                  Aucun aliment correspondant dans votre bibliothèque.
                </p>
                <Link
                  href="/foods"
                  className="inline-flex text-xs font-bold text-primary hover:underline"
                >
                  Créer un aliment dans la bibliothèque
                </Link>
              </div>
            ) : (
              <ul className="space-y-2">
                {quickFilteredFoods.map((food) => (
                  <li
                    key={food.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-low px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-body truncate">
                        {food.name}
                      </p>
                      <p className="text-[11px] text-muted">
                        {food.referenceQuantity}{' '}
                        {FOOD_UNIT_SHORT_LABELS[food.referenceUnit]} •{' '}
                        {food.calories !== null ? `${food.calories} kcal` : 'kcal —'}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      aria-label={`Ajout rapide ${food.name}`}
                      onClick={() => openAddModal('LUNCH', food)}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card padding="md" className="bg-surface-low border-line-subtle" elevated={false}>
            <div className="flex items-start gap-2.5 text-xs text-muted">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Les totaux par repas et par journée sont calculés pour le fuseau{' '}
                <strong className="text-body">{journal.timezone}</strong>.
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Modale Ajouter un aliment */}
      <Dialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Ajouter un aliment au journal"
        description={`Date sélectionnée : ${formatFrenchDayLabel(journal.dayDate, journal.todayDayDate)}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddModalOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="journal-add-entry-form"
              loading={addSubmitting}
              disabled={!addLiveCalc || 'error' in addLiveCalc}
              data-testid="journal-confirm-add-btn"
            >
              Enregistrer
            </Button>
          </>
        }
      >
        <form
          id="journal-add-entry-form"
          onSubmit={handleConfirmAdd}
          className="space-y-4"
        >
          <Select
            label="Catégorie de repas"
            value={addTargetCategory}
            onChange={(e) => setAddTargetCategory(e.target.value as MealCategory)}
            options={CATEGORY_OPTIONS}
          />

          <Select
            label="Aliment"
            value={selectedFoodId}
            onChange={(e) => handleChangeSelectedFood(e.target.value)}
            options={catalogFoods.map((f) => ({
              value: f.id,
              label: `${f.name} (${f.calories ?? '—'} kcal / ${f.referenceQuantity} ${FOOD_UNIT_SHORT_LABELS[f.referenceUnit]})`,
            }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantité"
              type="number"
              step="any"
              min="0.1"
              data-testid="journal-add-quantity"
              value={addQuantity}
              onChange={(e) => setAddQuantity(e.target.value)}
              required
            />
            <Select
              label="Unité"
              value={addUnit}
              onChange={(e) => setAddUnit(e.target.value as FoodUnitCode)}
              options={compatibleAddUnits.map((u) => ({
                value: u,
                label: FOOD_UNIT_LABELS[u],
              }))}
            />
          </div>

          {addLiveCalc && 'error' in addLiveCalc ? (
            <p role="alert" className="text-xs font-semibold text-danger">
              {addLiveCalc.error}
            </p>
          ) : addLiveCalc?.result ? (
            <div className="rounded-xl bg-surface-low p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-muted">
                <Utensils className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  P : {formatNumber(addLiveCalc.result.proteinG, 'g')} • G :{' '}
                  {formatNumber(addLiveCalc.result.carbsG, 'g')} • L :{' '}
                  {formatNumber(addLiveCalc.result.fatG, 'g')}
                </span>
              </div>
              <span className="metric-numeral text-lg font-extrabold text-primary">
                {addLiveCalc.result.calories !== null
                  ? `${addLiveCalc.result.calories} kcal`
                  : '— kcal'}
              </span>
            </div>
          ) : null}
        </form>
      </Dialog>

      {/* Modale Modifier une entrée existante */}
      <Dialog
        open={editingEntry !== null}
        onClose={() => setEditingEntry(null)}
        title={
          editingEntry
            ? `Modifier « ${editingEntry.foodNameSnapshot} »`
            : 'Modifier l’entrée'
        }
        description="Ajustez la quantité, l’unité ou le repas associé."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditingEntry(null)}>
              Annuler
            </Button>
            <Button
              type="submit"
              form="journal-edit-entry-form"
              loading={editSubmitting}
              data-testid="journal-confirm-edit-btn"
            >
              Mettre à jour
            </Button>
          </>
        }
      >
        {editingEntry && (
          <form
            id="journal-edit-entry-form"
            onSubmit={handleConfirmEdit}
            className="space-y-4"
          >
            <Select
              label="Repas"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as MealCategory)}
              options={CATEGORY_OPTIONS}
            />

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label
                  htmlFor="edit-entry-qty"
                  className="block text-sm font-semibold text-body mb-1.5"
                >
                  Quantité
                </label>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    aria-label="Diminuer"
                    onClick={() => {
                      const cur = Number(editQuantity.replace(',', '.')) || 0;
                      const step = editUnit === 'G' || editUnit === 'ML' ? 25 : 0.5;
                      setEditQuantity(String(Math.max(step, Math.round((cur - step) * 10) / 10)));
                    }}
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <input
                    id="edit-entry-qty"
                    data-testid="journal-edit-quantity"
                    type="number"
                    step="any"
                    min="0.1"
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="h-10 w-full rounded-lg border border-line bg-surface-card px-2 text-center metric-numeral font-bold text-body"
                    required
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    aria-label="Augmenter"
                    onClick={() => {
                      const cur = Number(editQuantity.replace(',', '.')) || 0;
                      const step = editUnit === 'G' || editUnit === 'ML' ? 25 : 0.5;
                      setEditQuantity(String(Math.round((cur + step) * 10) / 10));
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <Select
                label="Unité"
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value as FoodUnitCode)}
                options={editingEntry.compatibleUnits.map((u) => ({
                  value: u,
                  label: FOOD_UNIT_LABELS[u],
                }))}
              />
            </div>
          </form>
        )}
      </Dialog>

      <MealAssistantDialog
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        dayDate={journal.dayDate}
        catalogFoods={catalogFoods}
        onEntriesAdded={async () => {
          await refreshJournal(journal.dayDate, false);
          router.refresh();
        }}
      />
    </div>
  );
}
