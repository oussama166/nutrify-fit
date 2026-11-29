'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Coffee,
  Cookie,
  Flame,
  History,
  Info,
  Minus,
  Moon,
  Plus,
  ScanBarcode,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import {
  formatBarcodeForDisplay,
  type BarcodeFormatCode,
  type NormalizedScannedProduct,
} from '@/lib/domain/barcode';
import {
  calculateFoodNutrition,
  FOOD_UNIT_SHORT_LABELS,
  getCompatibleUnitsForFood,
  type FoodUnitCode,
} from '@/lib/domain/nutrition';
import type {
  BarcodeLookupResult,
  RecentScannedFoodItem,
} from '@/lib/services/barcode-service';
import type { MealCategory } from '@/generated/prisma/client';
import { cn } from '@/lib/cn';

export interface BarcodeScannerClientProps {
  initialRecentScanned: RecentScannedFoodItem[];
  defaultDayDate: string;
  initialMealCategory?: MealCategory;
}

type CameraStatus = 'idle' | 'active' | 'denied' | 'unsupported' | 'unrecognized';

const MEAL_SLOTS: Array<{
  code: MealCategory;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { code: 'BREAKFAST', label: 'Petit-déjeuner', hint: 'Matin', icon: Coffee },
  { code: 'LUNCH', label: 'Déjeuner', hint: 'Midi', icon: Sun },
  { code: 'SNACK', label: 'Collation', hint: 'Pause', icon: Cookie },
  { code: 'DINNER', label: 'Dîner', hint: 'Soir', icon: Moon },
];

const MISSING_FIELD_LABELS: Record<string, string> = {
  calories: 'Calories',
  proteinG: 'Protéines',
  carbsG: 'Glucides',
  fatG: 'Lipides',
  fiberG: 'Fibres',
};

const SOURCE_BADGES: Record<
  NormalizedScannedProduct['source'],
  { label: string; variant: 'primary' | 'secondary' | 'neutral' }
> = {
  USER_CATALOG: { label: 'Mon catalogue', variant: 'primary' },
  OPEN_FOOD_FACTS: { label: 'Open Food Facts', variant: 'secondary' },
  OPEN_FOOD_FACTS_CACHE: { label: 'Open Food Facts (cache)', variant: 'secondary' },
};

function parseNullableFloat(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 10) / 10;
}

function formatMetric(val: number | null, suffix = ''): string {
  if (val === null) return 'Non renseigné';
  const formatted = val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function BarcodeScannerClient({
  initialRecentScanned,
  defaultDayDate,
  initialMealCategory = 'LUNCH',
}: BarcodeScannerClientProps) {
  const router = useRouter();
  const { addToast } = useToast();

  // Vue active : viseur / résultat trouvé / produit introuvable
  const [view, setView] = React.useState<'scanner' | 'result' | 'not_found'>(
    'scanner'
  );
  const [recentScanned, setRecentScanned] =
    React.useState<RecentScannedFoodItem[]>(initialRecentScanned);

  // État caméra + saisie manuelle
  const [cameraStatus, setCameraStatus] = React.useState<CameraStatus>('idle');
  const [manualCode, setManualCode] = React.useState('');
  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [lookupError, setLookupError] = React.useState<string | null>(null);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const zxingControlsRef = React.useRef<{ stop: () => void } | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const scanLockedRef = React.useRef(false);

  // Produit trouvé (Vue 2 — Figma 2001:370)
  const [scannedProduct, setScannedProduct] =
    React.useState<NormalizedScannedProduct | null>(null);
  const [quantity, setQuantity] = React.useState('100');
  const [unit, setUnit] = React.useState<FoodUnitCode>('G');
  const [mealCategory, setMealCategory] =
    React.useState<MealCategory>(initialMealCategory);
  const [dayDate, setDayDate] = React.useState(defaultDayDate);
  const [saveToCatalog, setSaveToCatalog] = React.useState(true);
  const [editingMissing, setEditingMissing] = React.useState(false);
  const [overrideCalories, setOverrideCalories] = React.useState('');
  const [overrideProtein, setOverrideProtein] = React.useState('');
  const [overrideCarbs, setOverrideCarbs] = React.useState('');
  const [overrideFat, setOverrideFat] = React.useState('');
  const [overrideFiber, setOverrideFiber] = React.useState('');
  const [confirming, setConfirming] = React.useState(false);

  // Produit introuvable (Vue 3 — Figma 2001:877)
  const [missingBarcode, setMissingBarcode] = React.useState('');
  const [missingFormat, setMissingFormat] =
    React.useState<BarcodeFormatCode>('EAN_13');
  const [missingReason, setMissingReason] = React.useState('');
  const [newName, setNewName] = React.useState('');
  const [newBrand, setNewBrand] = React.useState('');
  const [newRefMode, setNewRefMode] = React.useState<'100g' | '100ml' | 'portion'>(
    '100g'
  );
  const [newCalories, setNewCalories] = React.useState('');
  const [newProtein, setNewProtein] = React.useState('');
  const [newCarbs, setNewCarbs] = React.useState('');
  const [newFat, setNewFat] = React.useState('');
  const [newFiber, setNewFiber] = React.useState('');
  const [newConsumedQty, setNewConsumedQty] = React.useState('100');
  const [newFavorite, setNewFavorite] = React.useState(true);
  const [creatingManual, setCreatingManual] = React.useState(false);

  const stopCamera = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (zxingControlsRef.current) {
      try {
        zxingControlsRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      zxingControlsRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const performLookup = React.useCallback(
    async (rawCode: string) => {
      const trimmed = rawCode.trim();
      if (!trimmed) {
        setLookupError('Veuillez saisir un code-barres EAN-13, EAN-8, UPC-A ou QR GS1.');
        return;
      }

      setLookupError(null);
      setLookupLoading(true);
      stopCamera();
      setCameraStatus('idle');

      try {
        const response = await fetch(
          `/api/foods/barcode/${encodeURIComponent(trimmed)}`
        );
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          setLookupError(
            data.error ?? 'Code-barres invalide ou non reconnu.'
          );
          setCameraStatus('unrecognized');
          return;
        }

        const result = data as BarcodeLookupResult;

        if (result.status === 'found') {
          const p = result.product;
          setScannedProduct(p);
          setUnit(p.referenceUnit);
          setQuantity(
            String(
              p.servingSize && p.servingUnit === p.referenceUnit
                ? p.servingSize
                : p.referenceQuantity
            )
          );
          setOverrideCalories(p.calories !== null ? String(p.calories) : '');
          setOverrideProtein(p.proteinG !== null ? String(p.proteinG) : '');
          setOverrideCarbs(p.carbsG !== null ? String(p.carbsG) : '');
          setOverrideFat(p.fatG !== null ? String(p.fatG) : '');
          setOverrideFiber(p.fiberG !== null ? String(p.fiberG) : '');
          setEditingMissing(false);
          setSaveToCatalog(p.source !== 'USER_CATALOG');
          setView('result');
          return;
        }

        // Produit introuvable ou Open Food Facts indisponible -> Vue création manuelle
        setMissingBarcode(result.barcode);
        setMissingFormat(result.format);
        setMissingReason(result.message);
        setNewName('');
        setNewBrand('');
        setNewRefMode('100g');
        setNewCalories('');
        setNewProtein('');
        setNewCarbs('');
        setNewFat('');
        setNewFiber('');
        setNewConsumedQty('100');
        setNewFavorite(true);
        setView('not_found');
      } catch {
        setLookupError(
          'Erreur réseau lors de la recherche. Réessayez ou créez l’aliment manuellement.'
        );
      } finally {
        setLookupLoading(false);
        scanLockedRef.current = false;
      }
    },
    [stopCamera]
  );

  async function startCamera() {
    setLookupError(null);
    scanLockedRef.current = false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraStatus('unsupported');
      return;
    }

    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraStatus('active');

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      // 1. Utilise BarcodeDetector natif si disponible (Chrome / Android / Edge)
      type NativeBarcodeDetectorCtor = new (opts: { formats: string[] }) => {
        detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
      };
      const BarcodeDetectorCtor = (
        window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor }
      ).BarcodeDetector;

      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'qr_code'],
        });

        const tick = async () => {
          if (!videoRef.current || scanLockedRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const detected = barcodes[0]?.rawValue?.trim();
            if (detected) {
              scanLockedRef.current = true;
              setManualCode(detected);
              await performLookup(detected);
              return;
            }
          } catch {
            // Continue scanning frames
          }
          rafRef.current = requestAnimationFrame(() => {
            void tick();
          });
        };

        rafRef.current = requestAnimationFrame(() => {
          void tick();
        });
        return;
      }

      // 2. Fallback universel (iPhone Safari / Firefox) via @zxing/browser chargé dynamiquement
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromStream(
        stream,
        video,
        (result) => {
          if (result && !scanLockedRef.current) {
            const text = result.getText()?.trim();
            if (text) {
              scanLockedRef.current = true;
              setManualCode(text);
              void performLookup(text);
            }
          }
        }
      );
      zxingControlsRef.current = controls;
    } catch {
      stopCamera();
      setCameraStatus('denied');
    }
  }

  function resetToScanner() {
    setView('scanner');
    setScannedProduct(null);
    setLookupError(null);
  }

  // Valeurs de référence effectives sur la vue Résultat (incluant compléments manuels éventuels)
  const effectiveProduct = React.useMemo(() => {
    if (!scannedProduct) return null;
    if (!editingMissing) return scannedProduct;
    return {
      ...scannedProduct,
      calories: parseNullableFloat(overrideCalories),
      proteinG: parseNullableFloat(overrideProtein),
      carbsG: parseNullableFloat(overrideCarbs),
      fatG: parseNullableFloat(overrideFat),
      fiberG: parseNullableFloat(overrideFiber),
    };
  }, [
    scannedProduct,
    editingMissing,
    overrideCalories,
    overrideProtein,
    overrideCarbs,
    overrideFat,
    overrideFiber,
  ]);

  const compatibleUnits = React.useMemo(() => {
    if (!effectiveProduct) return ['G'] as FoodUnitCode[];
    return getCompatibleUnitsForFood({
      referenceQuantity: effectiveProduct.referenceQuantity,
      referenceUnit: effectiveProduct.referenceUnit,
      servingSize: effectiveProduct.servingSize,
      servingUnit: effectiveProduct.servingUnit,
    });
  }, [effectiveProduct]);

  const previewCalc = React.useMemo(() => {
    if (!effectiveProduct) return null;
    const qty = Number(quantity.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: 'Saisissez une quantité strictement positive.' };
    }
    try {
      const calc = calculateFoodNutrition(
        {
          name: effectiveProduct.productName,
          referenceQuantity: effectiveProduct.referenceQuantity,
          referenceUnit: effectiveProduct.referenceUnit,
          servingSize: effectiveProduct.servingSize,
          servingUnit: effectiveProduct.servingUnit,
          calories: effectiveProduct.calories,
          proteinG: effectiveProduct.proteinG,
          carbsG: effectiveProduct.carbsG,
          fatG: effectiveProduct.fatG,
          fiberG: effectiveProduct.fiberG,
        },
        qty,
        unit
      );
      return { calc };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unité incompatible.',
      };
    }
  }, [effectiveProduct, quantity, unit]);

  async function handleConfirmScanned() {
    if (!effectiveProduct || !previewCalc || 'error' in previewCalc) return;
    setConfirming(true);
    try {
      const qty = Number(quantity.replace(',', '.'));
      const response = await fetch('/api/foods/barcode/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barcode: effectiveProduct.barcode,
          barcodeFormat: effectiveProduct.barcodeFormat,
          existingFoodId: effectiveProduct.foodId ?? null,
          externalSource:
            effectiveProduct.source === 'USER_CATALOG'
              ? null
              : 'OPEN_FOOD_FACTS',
          externalSourceId: effectiveProduct.externalId ?? null,
          nutriScore: effectiveProduct.nutriScore,
          productName: effectiveProduct.productName,
          brand: effectiveProduct.brand,
          category: effectiveProduct.category,
          referenceQuantity: effectiveProduct.referenceQuantity,
          referenceUnit: effectiveProduct.referenceUnit,
          servingSize: effectiveProduct.servingSize,
          servingUnit: effectiveProduct.servingUnit,
          calories: effectiveProduct.calories,
          proteinG: effectiveProduct.proteinG,
          carbsG: effectiveProduct.carbsG,
          fatG: effectiveProduct.fatG,
          fiberG: effectiveProduct.fiberG,
          quantity: qty,
          unit,
          mealCategory,
          dayDate,
          saveToCatalog,
          isFavorite: false,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        addToast({
          title: 'Enregistrement refusé',
          description: data.error ?? 'Vérifiez la quantité et les données.',
          variant: 'error',
        });
        return;
      }

      if (saveToCatalog && data.foodId) {
        setRecentScanned((prev) => [
          {
            id: data.foodId,
            name: effectiveProduct.productName,
            brand: effectiveProduct.brand,
            barcode: effectiveProduct.barcode,
            calories: effectiveProduct.calories,
            proteinG: effectiveProduct.proteinG,
            carbsG: effectiveProduct.carbsG,
            referenceQuantity: effectiveProduct.referenceQuantity,
            referenceUnit: effectiveProduct.referenceUnit,
            nutriScore: effectiveProduct.nutriScore,
          },
          ...prev.filter((item) => item.barcode !== effectiveProduct.barcode),
        ]);
      }

      addToast({
        title: 'Aliment ajouté au journal',
        description: `${effectiveProduct.productName} (${qty} ${FOOD_UNIT_SHORT_LABELS[unit]}) calculé et enregistré côté serveur.`,
        variant: 'success',
      });

      router.push(`/meals?date=${dayDate}`);
      router.refresh();
    } catch {
      addToast({
        title: 'Erreur réseau',
        description: 'Impossible d’enregistrer cet aliment pour le moment.',
        variant: 'error',
      });
    } finally {
      setConfirming(false);
    }
  }

  async function handleCreateManualFromBarcode(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!newName.trim()) return;

    const refQuantity = newRefMode === 'portion' ? 1 : 100;
    const refUnit: FoodUnitCode =
      newRefMode === '100ml'
        ? 'ML'
        : newRefMode === 'portion'
          ? 'PORTION'
          : 'G';
    const consumedQty = Number(newConsumedQty.replace(',', '.'));

    if (!Number.isFinite(consumedQty) || consumedQty <= 0) {
      addToast({
        title: 'Quantité invalide',
        description: 'Indiquez une quantité consommée strictement positive.',
        variant: 'error',
      });
      return;
    }

    setCreatingManual(true);
    try {
      const response = await fetch('/api/foods/barcode/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barcode: missingBarcode,
          barcodeFormat: missingFormat,
          productName: newName.trim(),
          brand: newBrand.trim() || null,
          referenceQuantity: refQuantity,
          referenceUnit: refUnit,
          calories: parseNullableFloat(newCalories),
          proteinG: parseNullableFloat(newProtein),
          carbsG: parseNullableFloat(newCarbs),
          fatG: parseNullableFloat(newFat),
          fiberG: parseNullableFloat(newFiber),
          quantity: consumedQty,
          unit: refUnit,
          mealCategory,
          dayDate,
          saveToCatalog: true,
          isFavorite: newFavorite,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        addToast({
          title: 'Création impossible',
          description: data.error ?? 'Vérifiez les valeurs saisies.',
          variant: 'error',
        });
        return;
      }

      addToast({
        title: 'Aliment créé et ajouté au repas',
        description: `${newName.trim()} est maintenant associé au code ${missingBarcode}.`,
        variant: 'success',
      });
      router.push(`/meals?date=${dayDate}`);
      router.refresh();
    } catch {
      addToast({
        title: 'Erreur réseau',
        description: 'Impossible d’enregistrer cet aliment.',
        variant: 'error',
      });
    } finally {
      setCreatingManual(false);
    }
  }

  // ===========================================================================
  // VUE 2 — RÉSULTAT DU SCAN (Figma 2001:370)
  // ===========================================================================
  if (view === 'result' && effectiveProduct) {
    const sourceBadge = SOURCE_BADGES[effectiveProduct.source];
    const calc = previewCalc && 'calc' in previewCalc ? previewCalc.calc : null;
    const quickQuantities = Array.from(
      new Set([
        effectiveProduct.referenceQuantity,
        ...(effectiveProduct.servingSize &&
        effectiveProduct.servingUnit === unit
          ? [effectiveProduct.servingSize]
          : []),
        effectiveProduct.referenceQuantity * 1.5,
        effectiveProduct.referenceQuantity * 2,
      ])
    ).slice(0, 4);

    const macroTotalG =
      (calc?.proteinG ?? 0) + (calc?.carbsG ?? 0) + (calc?.fatG ?? 0);
    const pPct =
      macroTotalG > 0 ? Math.round(((calc?.proteinG ?? 0) / macroTotalG) * 100) : 0;
    const cPct =
      macroTotalG > 0 ? Math.round(((calc?.carbsG ?? 0) / macroTotalG) * 100) : 0;
    const fPct = macroTotalG > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetToScanner}
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-body transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Retour au scanner</span>
          </button>
          <Badge variant={sourceBadge.variant}>{sourceBadge.label}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="scanned-barcode-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-high px-3 py-1 text-xs font-semibold text-body font-mono"
          >
            <ScanBarcode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Code : {formatBarcodeForDisplay(effectiveProduct.barcode)}
          </span>
          {effectiveProduct.nutriScore && (
            <Badge variant="primary">
              Nutri-Score {effectiveProduct.nutriScore}
            </Badge>
          )}
        </div>

        {/* Fiche produit */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              {effectiveProduct.brand && (
                <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                  {effectiveProduct.brand}
                </p>
              )}
              <h1
                data-testid="scanned-product-name"
                className="text-2xl font-extrabold tracking-tight text-body mt-0.5"
              >
                {effectiveProduct.productName}
              </h1>
              <p className="text-xs text-muted mt-1">
                Référence : {effectiveProduct.referenceQuantity}{' '}
                {FOOD_UNIT_SHORT_LABELS[effectiveProduct.referenceUnit]}
                {effectiveProduct.servingSize && effectiveProduct.servingUnit
                  ? ` · 1 portion = ${effectiveProduct.servingSize} ${FOOD_UNIT_SHORT_LABELS[effectiveProduct.servingUnit]}`
                  : ''}
              </p>
            </div>
          </div>

          {effectiveProduct.hasMissingNutrients && (
            <div
              data-testid="missing-nutrients-banner"
              className="rounded-2xl border border-tertiary-accent/40 bg-tertiary-accent/10 p-3.5 space-y-2"
            >
              <div className="flex items-start gap-2.5 text-xs text-body">
                <Info
                  className="h-4 w-4 text-tertiary-accent shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Données partielles dans la source ({effectiveProduct.missingFields.map((f) => MISSING_FIELD_LABELS[f]).join(', ')})
                  </p>
                  <p className="text-muted">
                    Les valeurs absentes restent « Non renseigné » (jamais remplacées par 0 ni inventées).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingMissing((prev) => !prev)}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                {editingMissing
                  ? 'Masquer l’édition des valeurs de référence'
                  : 'Compléter manuellement les valeurs manquantes'}
              </button>
            </div>
          )}

          {editingMissing && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
              <Input
                label="kcal"
                type="number"
                step="any"
                min={0}
                value={overrideCalories}
                onChange={(e) => setOverrideCalories(e.target.value)}
              />
              <Input
                label="Protéines (g)"
                type="number"
                step="any"
                min={0}
                value={overrideProtein}
                onChange={(e) => setOverrideProtein(e.target.value)}
              />
              <Input
                label="Glucides (g)"
                type="number"
                step="any"
                min={0}
                value={overrideCarbs}
                onChange={(e) => setOverrideCarbs(e.target.value)}
              />
              <Input
                label="Lipides (g)"
                type="number"
                step="any"
                min={0}
                value={overrideFat}
                onChange={(e) => setOverrideFat(e.target.value)}
              />
              <Input
                label="Fibres (g)"
                type="number"
                step="any"
                min={0}
                value={overrideFiber}
                onChange={(e) => setOverrideFiber(e.target.value)}
              />
            </div>
          )}
        </Card>

        {/* Portion choisie */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-body">Portion choisie</h2>
            <span className="text-sm font-extrabold text-primary metric-numeral">
              {quantity || '0'} {FOOD_UNIT_SHORT_LABELS[unit]}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {quickQuantities.map((q) => {
              const active = Number(quantity.replace(',', '.')) === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(String(q))}
                  className={cn(
                    'rounded-xl border px-2 py-2 text-xs font-bold transition-colors cursor-pointer',
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-line bg-surface-low text-body hover:bg-surface-high'
                  )}
                >
                  {q} {FOOD_UNIT_SHORT_LABELS[unit]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7 flex items-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                aria-label="Diminuer la quantité"
                onClick={() => {
                  const current = Number(quantity.replace(',', '.')) || 0;
                  const step = unit === 'PORTION' || unit === 'UNIT' ? 0.5 : 25;
                  setQuantity(String(Math.max(step, Math.round((current - step) * 10) / 10)));
                }}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </Button>
              <div className="flex-1">
                <Input
                  label="Quantité"
                  type="number"
                  step="any"
                  min={0.1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  data-testid="scan-quantity-input"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                aria-label="Augmenter la quantité"
                onClick={() => {
                  const current = Number(quantity.replace(',', '.')) || 0;
                  const step = unit === 'PORTION' || unit === 'UNIT' ? 0.5 : 25;
                  setQuantity(String(Math.round((current + step) * 10) / 10));
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="sm:col-span-5">
              <Select
                label="Unité"
                value={unit}
                onChange={(e) => setUnit(e.target.value as FoodUnitCode)}
                options={compatibleUnits.map((u) => ({
                  value: u,
                  label: FOOD_UNIT_SHORT_LABELS[u],
                }))}
              />
            </div>
          </div>

          {previewCalc && 'error' in previewCalc && (
            <p role="alert" className="text-xs font-semibold text-danger">
              {previewCalc.error}
            </p>
          )}
        </Card>

        {/* Apports nutritionnels calculés */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Apports nutritionnels (calculés côté serveur à l’ajout)
            </h2>
            <span className="text-xs font-semibold text-muted">
              Rappel {effectiveProduct.referenceQuantity}{' '}
              {FOOD_UNIT_SHORT_LABELS[effectiveProduct.referenceUnit]} :{' '}
              {formatMetric(effectiveProduct.calories, 'kcal')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-surface-low p-4 border border-line-subtle">
              <p className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>Énergie</span>
                <Flame className="h-4 w-4 text-tertiary-accent" aria-hidden="true" />
              </p>
              <p
                data-testid="scan-preview-calories"
                className="mt-2 text-2xl font-extrabold text-body metric-numeral"
              >
                {calc ? formatMetric(calc.calories, 'kcal') : '—'}
              </p>
            </div>
            <div className="rounded-2xl bg-primary p-4 text-on-primary">
              <p className="text-xs font-semibold text-emerald-100">Protéines</p>
              <p
                data-testid="scan-preview-protein"
                className="mt-2 text-2xl font-extrabold metric-numeral"
              >
                {calc ? formatMetric(calc.proteinG, 'g') : '—'}
              </p>
            </div>
          </div>

          {macroTotalG > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Répartition des macros connues</span>
                <span className="font-semibold text-body">
                  P {pPct}% · G {cPct}% · L {fPct}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-high">
                <div className="bg-primary" style={{ width: `${pPct}%` }} />
                <div className="bg-tertiary-accent" style={{ width: `${cPct}%` }} />
                <div className="bg-secondary" style={{ width: `${fPct}%` }} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-surface-low p-3">
              <p className="text-xs text-muted">Glucides</p>
              <p
                data-testid="scan-preview-carbs"
                className="mt-1 text-sm font-bold text-body metric-numeral"
              >
                {calc ? formatMetric(calc.carbsG, 'g') : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-low p-3">
              <p className="text-xs text-muted">Lipides</p>
              <p
                data-testid="scan-preview-fat"
                className="mt-1 text-sm font-bold text-body metric-numeral"
              >
                {calc ? formatMetric(calc.fatG, 'g') : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-low p-3">
              <p className="text-xs text-muted">Fibres</p>
              <p
                data-testid="scan-preview-fiber"
                className="mt-1 text-sm font-bold text-body metric-numeral"
              >
                {calc ? formatMetric(calc.fiberG, 'g') : '—'}
              </p>
            </div>
          </div>
        </Card>

        {/* Destination du repas & confirmation */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-body">Destination du repas</h2>
            <input
              type="date"
              aria-label="Date du repas"
              value={dayDate}
              onChange={(e) => setDayDate(e.target.value)}
              className="rounded-xl border border-line bg-surface-low px-3 py-1.5 text-xs font-semibold text-body"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {MEAL_SLOTS.map((slot) => {
              const Icon = slot.icon;
              const selected = mealCategory === slot.code;
              return (
                <button
                  key={slot.code}
                  type="button"
                  onClick={() => setMealCategory(slot.code)}
                  aria-pressed={selected}
                  data-testid={`scan-meal-${slot.code}`}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors cursor-pointer',
                    selected
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-line bg-surface-low text-body hover:bg-surface-high'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold leading-tight">{slot.label}</p>
                    <p
                      className={cn(
                        'text-[11px]',
                        selected ? 'text-emerald-100' : 'text-muted'
                      )}
                    >
                      {slot.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {effectiveProduct.source !== 'USER_CATALOG' && (
            <label className="flex items-center gap-2.5 text-xs text-muted cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={saveToCatalog}
                onChange={(e) => setSaveToCatalog(e.target.checked)}
                className="h-4 w-4 rounded border-line accent-primary"
              />
              <span>
                Enregistrer aussi ce produit dans mon catalogue personnel (scan instantané la prochaine fois)
              </span>
            </label>
          )}

          <div className="space-y-2 pt-2">
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={confirming || !calc}
              onClick={handleConfirmScanned}
              data-testid="confirm-scanned-food-btn"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {confirming
                  ? 'Enregistrement...'
                  : `Ajouter au ${MEAL_SLOTS.find((s) => s.code === mealCategory)?.label ?? 'repas'}${calc?.calories !== null && calc?.calories !== undefined ? ` (${calc.calories} kcal)` : ''}`}
              </span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={resetToScanner}
            >
              Annuler et scanner un autre produit
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // ===========================================================================
  // VUE 3 — PRODUIT INTROUVABLE & CRÉATION MANUELLE (Figma 2001:877)
  // ===========================================================================
  if (view === 'not_found') {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={resetToScanner}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-body transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Retour au scanner</span>
        </button>

        <Card padding="lg" className="text-center space-y-3">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-tertiary-accent/15 text-tertiary-accent mx-auto">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <span
              data-testid="not-found-barcode-badge"
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-high px-3 py-1 text-xs font-semibold text-body font-mono"
            >
              <ScanBarcode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Code : {formatBarcodeForDisplay(missingBarcode)}
            </span>
          </div>
          <h1 className="text-xl font-extrabold text-body">
            Aliment non répertorié dans la base
          </h1>
          <p className="text-sm text-muted max-w-md mx-auto">{missingReason}</p>
          <div className="pt-1">
            <Link
              href="/foods"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rechercher par mot-clé dans mon catalogue</span>
            </Link>
          </div>
        </Card>

        <Card padding="lg">
          <form onSubmit={handleCreateManualFromBarcode} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-body">
                  Créer et associer au code-barres
                </h2>
                <p className="text-xs text-muted">
                  Lié au code {missingBarcode} — laissez vide tout nutriment inconnu.
                </p>
              </div>
              <Badge variant="primary">Privé</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Nom de l’aliment"
                type="text"
                placeholder="Ex. Pâtes complètes Barilla"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                data-testid="manual-food-name"
                required
              />
              <Input
                label="Marque (facultatif)"
                type="text"
                placeholder="Ex. Barilla"
                value={newBrand}
                onChange={(e) => setNewBrand(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: '100g', label: 'Pour 100 g', defaultQty: '100' },
                  { id: '100ml', label: 'Pour 100 ml', defaultQty: '250' },
                  { id: 'portion', label: 'Par portion', defaultQty: '1' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setNewRefMode(opt.id);
                    setNewConsumedQty(opt.defaultQty);
                  }}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer',
                    newRefMode === opt.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-line bg-surface-low text-muted hover:text-body'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <Input
                label="Énergie (kcal)"
                type="number"
                step="any"
                min={0}
                placeholder="Ex. 350"
                value={newCalories}
                onChange={(e) => setNewCalories(e.target.value)}
                data-testid="manual-food-calories"
              />
              <Input
                label="Protéines (g)"
                type="number"
                step="any"
                min={0}
                placeholder="Ex. 13"
                value={newProtein}
                onChange={(e) => setNewProtein(e.target.value)}
                data-testid="manual-food-protein"
              />
              <Input
                label="Glucides (g)"
                type="number"
                step="any"
                min={0}
                placeholder="Ex. 65"
                value={newCarbs}
                onChange={(e) => setNewCarbs(e.target.value)}
                data-testid="manual-food-carbs"
              />
              <Input
                label="Lipides (g)"
                type="number"
                step="any"
                min={0}
                placeholder="Ex. 2.5"
                value={newFat}
                onChange={(e) => setNewFat(e.target.value)}
                data-testid="manual-food-fat"
              />
              <Input
                label="Fibres (g)"
                type="number"
                step="any"
                min={0}
                placeholder="Optionnel"
                value={newFiber}
                onChange={(e) => setNewFiber(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label={`Quantité consommée (${newRefMode === '100ml' ? 'ml' : newRefMode === 'portion' ? 'portion' : 'g'})`}
                type="number"
                step="any"
                min={0.1}
                value={newConsumedQty}
                onChange={(e) => setNewConsumedQty(e.target.value)}
                data-testid="manual-food-consumed-qty"
                required
              />
              <Select
                label="Repas"
                value={mealCategory}
                onChange={(e) => setMealCategory(e.target.value as MealCategory)}
                options={MEAL_SLOTS.map((s) => ({
                  value: s.code,
                  label: s.label,
                }))}
              />
              <Input
                label="Date"
                type="date"
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newFavorite}
                onChange={(e) => setNewFavorite(e.target.checked)}
                className="h-4 w-4 rounded border-line accent-primary"
              />
              <span>Enregistrer dans mes aliments favoris</span>
            </label>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={creatingManual || !newName.trim()}
              data-testid="manual-food-submit-btn"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {creatingManual
                  ? 'Enregistrement...'
                  : 'Enregistrer et ajouter au repas'}
              </span>
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted pt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>
                Vos aliments créés restent strictement privés dans votre compte NutriFit.
              </span>
            </p>
          </form>
        </Card>
      </div>
    );
  }

  // ===========================================================================
  // VUE 1 — VISEUR CAMÉRA & SAISIE MANUELLE (Figma 2001:3)
  // ===========================================================================
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/foods"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-body mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bibliothèque alimentaire</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Scanner un aliment
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Codes-barres EAN-13, EAN-8, UPC-A et QR codes GS1 · Catalogue personnel + Open Food Facts.
          </p>
        </div>

        <Badge
          variant={
            cameraStatus === 'active'
              ? 'primary'
              : cameraStatus === 'denied' || cameraStatus === 'unrecognized'
                ? 'danger'
                : 'secondary'
          }
        >
          {cameraStatus === 'active'
            ? 'Détection active'
            : cameraStatus === 'denied'
              ? 'Accès caméra refusé'
              : cameraStatus === 'unsupported'
                ? 'Caméra indisponible'
                : cameraStatus === 'unrecognized'
                  ? 'Non reconnu'
                  : 'Prêt à scanner'}
        </Badge>
      </div>

      {/* Viseur caméra */}
      <Card padding="md" className="space-y-4">
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 aspect-[16/10] sm:aspect-[16/9] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={cn(
              'h-full w-full object-cover',
              cameraStatus === 'active' ? 'opacity-100' : 'opacity-0 absolute inset-0'
            )}
          />

          {/* Cadre de visée Vitality Core */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <ScanBarcode className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Alignez le code-barres dans la zone
            </span>

            <div className="relative w-56 sm:w-72 h-28 sm:h-36">
              <span className="absolute left-0 top-0 h-6 w-6 border-l-4 border-t-4 border-emerald-400 rounded-tl-xl" />
              <span className="absolute right-0 top-0 h-6 w-6 border-r-4 border-t-4 border-emerald-400 rounded-tr-xl" />
              <span className="absolute left-0 bottom-0 h-6 w-6 border-l-4 border-b-4 border-emerald-400 rounded-bl-xl" />
              <span className="absolute right-0 bottom-0 h-6 w-6 border-r-4 border-b-4 border-emerald-400 rounded-br-xl" />
              {cameraStatus === 'active' && (
                <span className="absolute left-3 right-3 top-1/2 h-0.5 bg-emerald-400/90 shadow-[0_0_12px_#10b981]" />
              )}
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-emerald-200 backdrop-blur-sm">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {cameraStatus === 'active'
                ? 'Lecture EAN-13 · EAN-8 · UPC-A · QR GS1'
                : 'Autorisez la caméra HTTPS ou utilisez la saisie manuelle'}
            </span>
          </div>

          {cameraStatus !== 'active' && (
            <div className="relative z-10 flex flex-col items-center gap-3 px-4 text-center">
              {cameraStatus === 'denied' || cameraStatus === 'unsupported' ? (
                <>
                  <CameraOff className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="text-xs text-slate-200 max-w-xs">
                    {cameraStatus === 'denied'
                      ? 'Accès caméra refusé par le navigateur. Utilisez la saisie manuelle ci-dessous ou réautorisez la caméra.'
                      : 'Aucune caméra compatible détectée sur cet appareil. Utilisez la saisie manuelle ci-dessous.'}
                  </p>
                </>
              ) : null}
              <Button type="button" onClick={startCamera}>
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Activer la caméra</span>
              </Button>
            </div>
          )}
        </div>

        {cameraStatus === 'active' && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                stopCamera();
                setCameraStatus('idle');
              }}
            >
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              <span>Mettre la caméra en pause</span>
            </Button>
          </div>
        )}
      </Card>

      {/* Saisie manuelle du code-barres */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-body">
              Saisir le code-barres manuellement
            </h2>
            <p className="text-xs text-muted">
              Entrez un code EAN-13 (13 chiffres), EAN-8 (8), UPC-A (12) ou une URL QR GS1.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void performLookup(manualCode);
          }}
          className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1">
            <Input
              label="Code-barres ou QR GS1"
              type="text"
              placeholder="Ex. 3017620422003"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              data-testid="manual-barcode-input"
              required
            />
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={lookupLoading || !manualCode.trim()}
            data-testid="manual-barcode-submit"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{lookupLoading ? 'Recherche...' : 'Rechercher'}</span>
          </Button>
        </form>

        {lookupError && (
          <div
            role="alert"
            data-testid="barcode-lookup-error"
            className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger"
          >
            {lookupError}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/foods"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface-low px-4 text-xs font-semibold text-body hover:bg-surface-high transition-colors"
          >
            <Search className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Recherche texte dans le catalogue</span>
          </Link>
        </div>
      </Card>

      {/* Derniers articles scannés */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-body">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Derniers articles scannés</span>
          </h2>
          <span className="text-xs text-muted">
            {recentScanned.length} produit(s)
          </span>
        </div>

        {recentScanned.length === 0 ? (
          <p className="text-xs text-muted py-3">
            Aucun produit scanné pour le moment. Vos articles enregistrés avec un code-barres apparaîtront ici pour un ajout en un clic.
          </p>
        ) : (
          <div
            data-testid="recent-scanned-list"
            className="divide-y divide-line-subtle"
          >
            {recentScanned.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void performLookup(item.barcode)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-surface-low/70 rounded-xl px-2 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-body truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-muted">
                    {formatMetric(item.calories, 'kcal')} ·{' '}
                    {formatMetric(item.proteinG, 'g prot.')} /{' '}
                    {item.referenceQuantity}{' '}
                    {FOOD_UNIT_SHORT_LABELS[item.referenceUnit]}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.nutriScore && (
                    <Badge variant="primary">Nutri-Score {item.nutriScore}</Badge>
                  )}
                  <span className="text-[11px] font-mono text-subtle hidden sm:inline">
                    {item.barcode}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
