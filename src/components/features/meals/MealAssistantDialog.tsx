'use client';

import * as React from 'react';
import { Check, Plus } from 'lucide-react';
import { Button, Dialog, Select, useToast } from '@/components/ui';
import type { SerializedFood } from '@/components/features/foods/FoodsCatalogClient';
import type { MealAssistSuggestion } from '@/lib/services/meal-assistant-service';
import type { CiqualReferenceFood } from '@/lib/domain/ciqual-reference';
import {
  calculateFoodNutrition,
  FOOD_UNIT_SHORT_LABELS,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';

type MealCategoryCode = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';

const MEAL_OPTIONS: Array<{ value: MealCategoryCode; label: string }> = [
  { value: 'BREAKFAST', label: 'Petit-déjeuner' },
  { value: 'LUNCH', label: 'Déjeuner' },
  { value: 'DINNER', label: 'Dîner' },
  { value: 'SNACK', label: 'Collation' },
];

const CREATE_NEW_FOOD_VALUE = '__CREATE_NEW__';

interface EditableSuggestion {
  query: string;
  quantity: number;
  unit: FoodUnitCode;
  selected: boolean;
  /** ID d'un aliment du catalogue existant, ou CREATE_NEW_FOOD_VALUE pour créer un nouvel aliment (enrichi via CIQUAL si trouvé). */
  targetFoodId: string;
  ciqualReference: CiqualReferenceFood | null;
  customCaloriesPerRef: string;
  customProteinPerRef: string;
  customCarbsPerRef: string;
  customFatPerRef: string;
  unitMismatchWarning: string | null;
}

interface PreviewMacros {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

function parseOptionalNumber(raw: string): number | null {
  if (!raw.trim()) return null;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function formatMacro(val: number | null): string {
  if (val === null) return '—';
  return `${Math.round(val * 10) / 10} g`;
}

export function MealAssistantDialog({
  open,
  onClose,
  dayDate,
  catalogFoods,
  onEntriesAdded,
}: {
  open: boolean;
  onClose: () => void;
  dayDate: string;
  catalogFoods: SerializedFood[];
  onEntriesAdded: () => Promise<void>;
}) {
  const { addToast } = useToast();
  const [configured, setConfigured] = React.useState<boolean | null>(null);
  const [description, setDescription] = React.useState('');
  const [mealCategory, setMealCategory] =
    React.useState<MealCategoryCode>('LUNCH');
  const [analyzing, setAnalyzing] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [disclaimer, setDisclaimer] = React.useState<string | null>(null);
  const [suggestions, setSuggestions] = React.useState<EditableSuggestion[]>(
    []
  );

  const foodsById = React.useMemo(
    () => new Map(catalogFoods.map((f) => [f.id, f])),
    [catalogFoods]
  );

  React.useEffect(() => {
    if (!open || configured !== null) return;
    fetch('/api/ai/meal-assist')
      .then((r) => r.json())
      .then((d) => setConfigured(Boolean(d.configured)))
      .catch(() => setConfigured(false));
  }, [open, configured]);

  async function handleAnalyze(event: React.FormEvent) {
    event.preventDefault();
    if (description.trim().length < 3) return;
    setAnalyzing(true);
    setError(null);
    setSuggestions([]);
    try {
      const res = await fetch('/api/ai/meal-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Analyse impossible pour le moment.');
        return;
      }
      setDisclaimer(data.disclaimer ?? null);
      const raw = (data.suggestions as MealAssistSuggestion[]) ?? [];
      setSuggestions(
        raw.map((s) => ({
          query: s.query,
          quantity: s.quantity,
          unit: s.unit,
          selected: true,
          targetFoodId: s.matchedFood ? s.matchedFood.id : CREATE_NEW_FOOD_VALUE,
          ciqualReference: s.ciqualReference,
          customCaloriesPerRef: '',
          customProteinPerRef: '',
          customCarbsPerRef: '',
          customFatPerRef: '',
          unitMismatchWarning: s.unitMismatchWarning,
        }))
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function updateSuggestion(
    index: number,
    patch: Partial<EditableSuggestion>
  ) {
    setSuggestions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function computePreviewMacros(item: EditableSuggestion): PreviewMacros {
    if (item.targetFoodId !== CREATE_NEW_FOOD_VALUE) {
      const food = foodsById.get(item.targetFoodId);
      if (!food) {
        return { calories: null, proteinG: null, carbsG: null, fatG: null };
      }
      try {
        const calc = calculateFoodNutrition(
          {
            name: food.name,
            referenceQuantity: food.referenceQuantity,
            referenceUnit: food.referenceUnit,
            servingSize: food.servingSize,
            servingUnit: food.servingUnit,
            calories: food.calories,
            proteinG: food.proteinG,
            carbsG: food.carbsG,
            fatG: food.fatG,
            fiberG: food.fiberG,
          },
          item.quantity,
          item.unit
        );
        return {
          calories: calc.calories !== null ? Math.round(calc.calories) : null,
          proteinG: calc.proteinG,
          carbsG: calc.carbsG,
          fatG: calc.fatG,
        };
      } catch {
        return { calories: null, proteinG: null, carbsG: null, fatG: null };
      }
    }

    // Nouvel aliment basé sur la table ANSES-CIQUAL
    if (item.ciqualReference) {
      try {
        const calc = calculateFoodNutrition(
          {
            name: item.ciqualReference.name,
            referenceQuantity: item.ciqualReference.referenceQuantity,
            referenceUnit: item.ciqualReference.referenceUnit,
            servingSize: item.ciqualReference.servingSize,
            servingUnit: item.ciqualReference.servingUnit,
            calories: item.ciqualReference.calories,
            proteinG: item.ciqualReference.proteinG,
            carbsG: item.ciqualReference.carbsG,
            fatG: item.ciqualReference.fatG,
            fiberG: item.ciqualReference.fiberG,
          },
          item.quantity,
          item.unit
        );
        return {
          calories: calc.calories !== null ? Math.round(calc.calories) : null,
          proteinG: calc.proteinG,
          carbsG: calc.carbsG,
          fatG: calc.fatG,
        };
      } catch {
        return { calories: null, proteinG: null, carbsG: null, fatG: null };
      }
    }

    // Nouvel aliment totalement inconnu -> calcul à partir des champs saisis par l'utilisateur
    const kcal = parseOptionalNumber(item.customCaloriesPerRef);
    const prot = parseOptionalNumber(item.customProteinPerRef);
    const carbs = parseOptionalNumber(item.customCarbsPerRef);
    const fat = parseOptionalNumber(item.customFatPerRef);
    const refQty = item.unit === 'G' || item.unit === 'ML' ? 100 : 1;
    const ratio = item.quantity / refQty;
    return {
      calories: kcal !== null ? Math.round(kcal * ratio) : null,
      proteinG: prot !== null ? Math.round(prot * ratio * 10) / 10 : null,
      carbsG: carbs !== null ? Math.round(carbs * ratio * 10) / 10 : null,
      fatG: fat !== null ? Math.round(fat * ratio * 10) / 10 : null,
    };
  }

  async function handleConfirmSelected() {
    const chosen = suggestions.filter((s) => s.selected && s.quantity > 0);
    if (chosen.length === 0) return;

    setConfirming(true);
    setError(null);
    try {
      for (const item of chosen) {
        let foodId = item.targetFoodId;
        let entryUnit: FoodUnitCode = item.unit;

        if (foodId === CREATE_NEW_FOOD_VALUE) {
          const ref = item.ciqualReference;
          const refQty = ref
            ? ref.referenceQuantity
            : item.unit === 'G' || item.unit === 'ML'
              ? 100
              : 1;
          const refUnit = ref ? ref.referenceUnit : item.unit;

          const createRes = await fetch('/api/foods', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: ref ? ref.name : item.query.trim(),
              category: ref ? ref.category : null,
              referenceQuantity: refQty,
              referenceUnit: refUnit,
              servingSize: ref ? ref.servingSize : null,
              servingUnit: ref ? ref.servingUnit : null,
              calories: ref
                ? ref.calories
                : parseOptionalNumber(item.customCaloriesPerRef),
              proteinG: ref
                ? ref.proteinG
                : parseOptionalNumber(item.customProteinPerRef),
              carbsG: ref
                ? ref.carbsG
                : parseOptionalNumber(item.customCarbsPerRef),
              fatG: ref
                ? ref.fatG
                : parseOptionalNumber(item.customFatPerRef),
              fiberG: ref ? ref.fiberG : null,
              isFavorite: false,
            }),
          });
          const createData = await createRes.json().catch(() => ({}));
          if (!createRes.ok || !createData.food?.id) {
            setError(
              createData.error ??
                `Impossible de créer l’aliment « ${item.query} ».`
            );
            return;
          }
          foodId = createData.food.id;
        } else {
          const matched = foodsById.get(foodId);
          if (matched) {
            try {
              calculateFoodNutrition(
                {
                  name: matched.name,
                  referenceQuantity: matched.referenceQuantity,
                  referenceUnit: matched.referenceUnit,
                  servingSize: matched.servingSize,
                  servingUnit: matched.servingUnit,
                  calories: matched.calories,
                  proteinG: matched.proteinG,
                  carbsG: matched.carbsG,
                  fatG: matched.fatG,
                  fiberG: matched.fiberG,
                },
                item.quantity,
                entryUnit
              );
            } catch {
              entryUnit = matched.referenceUnit;
            }
          }
        }

        const res = await fetch('/api/food-entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            foodId,
            dayDate,
            mealCategory,
            quantity: item.quantity,
            unit: entryUnit,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(
            data.error ?? `Impossible d’ajouter « ${item.query} » au journal.`
          );
          return;
        }
      }

      await onEntriesAdded();
      addToast({
        title: `${chosen.length} aliment(s) ajouté(s) au journal`,
        variant: 'success',
      });
      setDescription('');
      setSuggestions([]);
      onClose();
    } finally {
      setConfirming(false);
    }
  }

  const selectedItems = suggestions.filter(
    (s) => s.selected && s.quantity > 0
  );

  const mealPreviewTotal = selectedItems.reduce(
    (acc, item) => {
      const m = computePreviewMacros(item);
      if (m.calories !== null) acc.calories += m.calories;
      if (m.proteinG !== null) acc.proteinG += m.proteinG;
      if (m.carbsG !== null) acc.carbsG += m.carbsG;
      if (m.fatG !== null) acc.fatG += m.fatG;
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Décrire un repas"
      description="Décomposez votre repas et vérifiez les apports avant de l’enregistrer."
      className="max-w-xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-4">
        {configured === false && (
          <div
            data-testid="ai-not-configured-notice"
            className="rounded-xl bg-surface-low p-3.5 text-xs text-muted space-y-1"
          >
            <p className="font-semibold text-body">
              Assistant Gemini non activé sur cet environnement
            </p>
            <p>
              Pour activer la décomposition assistée, définissez{' '}
              <code className="font-mono text-body">
                GOOGLE_GENERATIVE_AI_API_KEY
              </code>{' '}
              côté serveur. Toutes les fonctions de NutriFit restent utilisables
              sans IA.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger-container px-3.5 py-2.5 text-sm text-danger-on-container"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleAnalyze} className="space-y-3">
          <Select
            label="Repas cible"
            value={mealCategory}
            onChange={(e) =>
              setMealCategory(e.target.value as MealCategoryCode)
            }
            options={MEAL_OPTIONS}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="meal-assist-text"
              className="block text-sm font-semibold text-body"
            >
              Description du repas
            </label>
            <textarea
              id="meal-assist-text"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex. Trois œufs, une tomate, 30 g de fromage râpé et 1 cuillère à soupe d’huile d’olive"
              data-testid="meal-assist-input"
              className="w-full rounded-xl border border-line bg-surface-card px-3.5 py-2.5 text-sm text-body placeholder:text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="text-xs text-muted">
              Les calories et macros sont calculées depuis votre catalogue ou la
              table de référence ANSES-CIQUAL, jamais par l’IA.
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Fermer
            </Button>
            <Button
              type="submit"
              disabled={
                analyzing ||
                description.trim().length < 3 ||
                configured === false
              }
              data-testid="meal-assist-analyze-btn"
            >
              {analyzing ? 'Analyse…' : 'Proposer les aliments'}
            </Button>
          </div>
        </form>

        {suggestions.length > 0 && (
          <div className="space-y-3 border-t border-line-subtle pt-4">
            {disclaimer && <p className="text-xs text-muted">{disclaimer}</p>}

            {/* Résumé macros du repas sélectionné */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-low px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-body">
                Total sélectionné ({selectedItems.length})
              </span>
              <span className="metric-numeral font-bold text-body">
                {Math.round(mealPreviewTotal.calories)} kcal · P{' '}
                {Math.round(mealPreviewTotal.proteinG * 10) / 10} g · G{' '}
                {Math.round(mealPreviewTotal.carbsG * 10) / 10} g · L{' '}
                {Math.round(mealPreviewTotal.fatG * 10) / 10} g
              </span>
            </div>

            <ul
              data-testid="meal-assist-suggestions"
              className="divide-y divide-line-subtle"
            >
              {suggestions.map((item, idx) => {
                const isNew = item.targetFoodId === CREATE_NEW_FOOD_VALUE;
                const matched = !isNew
                  ? foodsById.get(item.targetFoodId) ?? null
                  : null;
                const macros = computePreviewMacros(item);
                const refLabel =
                  item.unit === 'G' || item.unit === 'ML'
                    ? `100 ${FOOD_UNIT_SHORT_LABELS[item.unit]}`
                    : `1 ${FOOD_UNIT_SHORT_LABELS[item.unit]}`;

                return (
                  <li key={`${item.query}-${idx}`} className="py-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) =>
                            updateSuggestion(idx, {
                              selected: e.target.checked,
                            })
                          }
                          data-testid={`meal-assist-check-${idx}`}
                          className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary cursor-pointer"
                        />
                        <div>
                          <p className="text-sm font-semibold text-body">
                            {matched ? matched.name : item.query}
                          </p>
                          <p className="text-xs text-muted metric-numeral">
                            {macros.calories !== null
                              ? `${macros.calories} kcal · P ${formatMacro(macros.proteinG)} · G ${formatMacro(macros.carbsG)} · L ${formatMacro(macros.fatG)}`
                              : 'Apports non renseignés (à saisir ici ou plus tard dans Aliments)'}
                          </p>
                          {item.unitMismatchWarning && (
                            <p className="text-xs text-tertiary-accent">
                              {item.unitMismatchWarning}
                            </p>
                          )}
                        </div>
                      </label>

                      {matched ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-primary shrink-0">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Catalogue</span>
                        </span>
                      ) : item.ciqualReference ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-primary shrink-0">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Base CIQUAL</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-muted shrink-0">
                          Non répertorié
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pl-6">
                      <div className="sm:col-span-4 flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          aria-label={`Quantité pour ${item.query}`}
                          value={item.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            updateSuggestion(idx, {
                              quantity: Number.isFinite(val) ? val : 0,
                            });
                          }}
                          className="h-9 w-full rounded-lg border border-line bg-surface-card px-2.5 text-sm text-body metric-numeral focus:border-primary focus:outline-none"
                        />
                        <span className="text-xs font-semibold text-muted shrink-0">
                          {FOOD_UNIT_SHORT_LABELS[item.unit]}
                        </span>
                      </div>

                      <div className="sm:col-span-8">
                        <select
                          aria-label={`Aliment associé pour ${item.query}`}
                          value={item.targetFoodId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            const nextFood = foodsById.get(nextId);
                            updateSuggestion(idx, {
                              targetFoodId: nextId,
                              selected: true,
                              unitMismatchWarning: null,
                              ...(nextFood
                                ? { unit: nextFood.referenceUnit }
                                : {}),
                            });
                          }}
                          className="h-9 w-full rounded-lg border border-line bg-surface-card px-2.5 text-xs text-body focus:border-primary focus:outline-none"
                        >
                          <option value={CREATE_NEW_FOOD_VALUE}>
                            {item.ciqualReference
                              ? `Ajouter « ${item.ciqualReference.name} » (réf. CIQUAL)`
                              : `Créer « ${item.query} » dans mon catalogue`}
                          </option>
                          {catalogFoods.map((f) => (
                            <option key={f.id} value={f.id}>
                              Catalogue : {f.name}
                              {f.brand ? ` (${f.brand})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {isNew && !item.ciqualReference && (
                        <div className="sm:col-span-12 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`Calories pour ${refLabel}`}
                            placeholder={`kcal / ${refLabel}`}
                            value={item.customCaloriesPerRef}
                            onChange={(e) =>
                              updateSuggestion(idx, {
                                customCaloriesPerRef: e.target.value,
                              })
                            }
                            className="h-8 rounded-lg border border-line-subtle bg-surface-low px-2 text-xs text-body placeholder:text-subtle focus:border-primary focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`Protéines (g) pour ${refLabel}`}
                            placeholder="Protéines (g)"
                            value={item.customProteinPerRef}
                            onChange={(e) =>
                              updateSuggestion(idx, {
                                customProteinPerRef: e.target.value,
                              })
                            }
                            className="h-8 rounded-lg border border-line-subtle bg-surface-low px-2 text-xs text-body placeholder:text-subtle focus:border-primary focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`Glucides (g) pour ${refLabel}`}
                            placeholder="Glucides (g)"
                            value={item.customCarbsPerRef}
                            onChange={(e) =>
                              updateSuggestion(idx, {
                                customCarbsPerRef: e.target.value,
                              })
                            }
                            className="h-8 rounded-lg border border-line-subtle bg-surface-low px-2 text-xs text-body placeholder:text-subtle focus:border-primary focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`Lipides (g) pour ${refLabel}`}
                            placeholder="Lipides (g)"
                            value={item.customFatPerRef}
                            onChange={(e) =>
                              updateSuggestion(idx, {
                                customFatPerRef: e.target.value,
                              })
                            }
                            className="h-8 rounded-lg border border-line-subtle bg-surface-low px-2 text-xs text-body placeholder:text-subtle focus:border-primary focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={confirming || selectedItems.length === 0}
                onClick={handleConfirmSelected}
                data-testid="meal-assist-confirm-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {confirming
                    ? 'Ajout…'
                    : `Ajouter (${selectedItems.length}) au journal`}
                </span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
