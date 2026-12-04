/**
 * Moteur déterministe de diagnostic nutritionnel & plan d'entraînement personnalisé.
 *
 * Règles strictes :
 * - Formule transparente Mifflin-St Jeor (clairement présentée comme estimation mathématique).
 * - Garde-fous de sécurité physiologique : jamais de déficit drastique (plafonné à -15 % / -400 kcal,
 *   plancher absolu >= 1 400 kcal), minimum de lipides (0,7 g/kg), hydratation bornée (1 800–4 000 ml).
 * - Aucune prétention médicale : repères personnels ajustables selon votre ressenti.
 */

export type BiologicalSexCode = 'FEMALE' | 'MALE' | 'UNSPECIFIED';
export type ActivityLevelCode =
  | 'SEDENTARY'
  | 'LIGHT'
  | 'MODERATE'
  | 'ACTIVE'
  | 'VERY_ACTIVE';
export type PrimaryGoalCode = 'CUT' | 'MAINTAIN' | 'BULK' | 'RECOMP';
export type ExperienceLevelCode = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type TrainingPreferenceCode = 'STRENGTH' | 'CARDIO' | 'COMBAT' | 'HYBRID';
export type EquipmentAccessCode =
  | 'BODYWEIGHT'
  | 'HOME_DUMBBELLS'
  | 'GYM'
  | 'COMBAT_CLUB';

export interface DiagnosticProfileInput {
  biologicalSex: BiologicalSexCode;
  ageYears: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg?: number | null;
  activityLevel: ActivityLevelCode;
  primaryGoal: PrimaryGoalCode;
  experienceLevel: ExperienceLevelCode;
  trainingPreference: TrainingPreferenceCode;
  equipmentAccess: EquipmentAccessCode;
  weeklySessions: number; // 2..6
  sessionDurationMin: number; // 30 | 45 | 60
  dietaryNotes?: string | null;
  physicalConstraints?: string | null;
}

export interface MealDistributionSlot {
  category: 'BREAKFAST' | 'LUNCH' | 'SNACK' | 'DINNER';
  label: string;
  sharePct: number;
  caloriesKcal: number;
  proteinG: number;
}

export interface RecommendedSessionBlock {
  name: string;
  prescription: string;
}

export interface RecommendedWorkoutDay {
  dayLabel: string;
  title: string;
  focus: 'STRENGTH' | 'CARDIO' | 'COMBAT' | 'MOBILITY';
  durationMin: number;
  targetRpe: string;
  blocks: RecommendedSessionBlock[];
}

export interface WeightProjection {
  currentKg: number;
  targetKg: number;
  deltaKg: number;
  recommendedWeeklyRateKg: number;
  estimatedWeeks: number | null;
  cautionNote: string | null;
}

export interface FullCoachingDiagnostic {
  methodLabel: string;
  bmi: number;
  bmiCategory: string;
  bmrKcal: number;
  tdeeKcal: number;
  dailyCaloriesTarget: number;
  calorieDeltaFromTdee: number;
  proteinTargetG: number;
  proteinPerKg: number;
  carbsTargetG: number;
  fatTargetG: number;
  fatPerKg: number;
  fiberTargetG: number;
  dailyWaterTargetMl: number;
  mealDistribution: MealDistributionSlot[];
  weightProjection: WeightProjection | null;
  workoutPlan: {
    programTitle: string;
    summary: string;
    weeklySessions: number;
    sessionDurationMin: number;
    sessions: RecommendedWorkoutDay[];
    constraintAdaptations: string[];
  };
  coachingNotes: string[];
  disclaimer: string;
}

export const ACTIVITY_LEVEL_LABELS: Record<
  ActivityLevelCode,
  { label: string; detail: string; multiplier: number; waterBonusMl: number }
> = {
  SEDENTARY: {
    label: 'Sédentaire',
    detail: 'Travail assis, peu de marche au quotidien',
    multiplier: 1.2,
    waterBonusMl: 0,
  },
  LIGHT: {
    label: 'Légèrement actif',
    detail: 'Marche quotidienne ou 1 à 2 séances par semaine',
    multiplier: 1.375,
    waterBonusMl: 200,
  },
  MODERATE: {
    label: 'Modérément actif',
    detail: '3 à 4 séances par semaine ou journée active',
    multiplier: 1.55,
    waterBonusMl: 350,
  },
  ACTIVE: {
    label: 'Très actif',
    detail: '5 à 6 séances par semaine ou métier physique',
    multiplier: 1.725,
    waterBonusMl: 500,
  },
  VERY_ACTIVE: {
    label: 'Sportif intensif',
    detail: 'Entraînements quotidiens soutenus',
    multiplier: 1.9,
    waterBonusMl: 650,
  },
};

export const PRIMARY_GOAL_LABELS: Record<
  PrimaryGoalCode,
  { label: string; detail: string }
> = {
  CUT: {
    label: 'Perte de masse grasse',
    detail: 'Déficit modéré et durable tout en protégeant la masse musculaire',
  },
  RECOMP: {
    label: 'Recomposition corporelle',
    detail: 'Tonifier et affiner progressivement autour de la maintenance',
  },
  MAINTAIN: {
    label: 'Maintien & vitalité',
    detail: 'Stabiliser le poids, l’énergie et la régularité',
  },
  BULK: {
    label: 'Prise de muscle maîtrisée',
    detail: 'Léger surplus contrôlé pour progresser sans excès',
  },
};

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevelCode, string> = {
  BEGINNER: 'Débutant (reprise ou < 6 mois)',
  INTERMEDIATE: 'Intermédiaire (pratique régulière)',
  ADVANCED: 'Avancé (pratique structurée > 2 ans)',
};

export const TRAINING_PREFERENCE_LABELS: Record<TrainingPreferenceCode, string> =
  {
    STRENGTH: 'Musculation / Renforcement',
    CARDIO: 'Cardio & Endurance',
    COMBAT: 'Sports de combat (Boxe, Muay Thaï, Kickboxing)',
    HYBRID: 'Mixte (Renforcement + Cardio / Combat)',
  };

export const EQUIPMENT_ACCESS_LABELS: Record<EquipmentAccessCode, string> = {
  BODYWEIGHT: 'Poids du corps (sans matériel)',
  HOME_DUMBBELLS: 'Haltères / élastiques à la maison',
  GYM: 'Salle de sport équipée',
  COMBAT_CLUB: 'Club / Sac de frappe / Paos',
};

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function getBmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'Insuffisance pondérale (repère indicatif)';
  if (bmi < 25) return 'Zone de référence standard';
  if (bmi < 30) return 'Surpoids modéré (repère indicatif)';
  return 'Indice élevé (suivi médical conseillé)';
}

function detectConstraintFlags(raw?: string | null) {
  const norm = (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return {
    knees: /genou|menisque|rotule|cheville/.test(norm),
    back: /dos|lombaire|hernie|sciatique|colonne/.test(norm),
    shoulders: /epaule|coiffe|poignet|coude/.test(norm),
    hasAny: norm.trim().length > 0,
  };
}

function buildWorkoutPlan(
  input: DiagnosticProfileInput
): FullCoachingDiagnostic['workoutPlan'] {
  const constraints = detectConstraintFlags(input.physicalConstraints);
  const weekly = Math.max(2, Math.min(6, Math.round(input.weeklySessions)));
  const dur = input.sessionDurationMin;
  const setsLabel =
    input.experienceLevel === 'BEGINNER'
      ? '3 × 10–12'
      : input.experienceLevel === 'INTERMEDIATE'
        ? '4 × 8–10'
        : '4 × 6–8';
  const rpeTarget =
    input.experienceLevel === 'BEGINNER'
      ? 'RPE 6–7/10'
      : input.experienceLevel === 'INTERMEDIATE'
        ? 'RPE 7–8/10'
        : 'RPE 8–9/10';

  const squatExercise = constraints.knees
    ? 'Pont fessier / Hip thrust contrôlé (ménage les genoux)'
    : input.equipmentAccess === 'GYM'
      ? 'Presse à cuisses ou Squat guidé'
      : input.equipmentAccess === 'HOME_DUMBBELLS'
        ? 'Goblet squat haltère'
        : 'Squat au poids du corps maîtrisé';

  const hingeExercise = constraints.back
    ? 'Bird-dog & gainage planche (protection lombaire)'
    : input.equipmentAccess === 'GYM'
      ? 'Soulevé de terre jambes tendues haltères'
      : input.equipmentAccess === 'HOME_DUMBBELLS'
        ? 'Romanian deadlift haltères'
        : 'Hip thrust unilatéral au sol';

  const pushExercise = constraints.shoulders
    ? 'Développé incliné prise neutre amplitude confortable'
    : input.equipmentAccess === 'GYM'
      ? 'Développé couché ou poitrine machine'
      : input.equipmentAccess === 'HOME_DUMBBELLS'
        ? 'Développé haltères au sol ou banc'
        : 'Pompes (au sol ou inclinées)';

  const pullExercise =
    input.equipmentAccess === 'GYM'
      ? 'Tirage vertical ou rowing poulie'
      : input.equipmentAccess === 'HOME_DUMBBELLS'
        ? 'Rowing unilatéral haltère'
        : 'Rowing inversé ou tirage serviette / élastique';

  const combatRounds =
    input.experienceLevel === 'BEGINNER'
      ? '4 rounds × 2 min · 1 min repos'
      : input.experienceLevel === 'INTERMEDIATE'
        ? '6 rounds × 3 min · 1 min repos'
        : '8 rounds × 3 min · 1 min repos';

  const cardioBlock = constraints.knees
    ? `Vélo, rameur ou marche inclinée (${Math.max(20, dur - 10)} min en zone 2)`
    : `Footing souple ou vélo (${Math.max(20, dur - 10)} min en zone 2)`;

  const dayNames = ['Jour 1', 'Jour 2', 'Jour 3', 'Jour 4', 'Jour 5', 'Jour 6'];
  const sessions: RecommendedWorkoutDay[] = [];

  if (input.trainingPreference === 'COMBAT') {
    const template: Array<Omit<RecommendedWorkoutDay, 'dayLabel'>> = [
      {
        title: 'Boxe / Pieds-poings — Technique & Shadow',
        focus: 'COMBAT',
        durationMin: dur,
        targetRpe: 'RPE 6–7/10',
        blocks: [
          { name: 'Échauffement articulaire & déplacements', prescription: '8 min' },
          { name: 'Shadow boxing (garde, jab-cross, sorties)', prescription: combatRounds },
          { name: 'Gainage & mobilité hanches/épaules', prescription: '3 × 45 s' },
        ],
      },
      {
        title:
          input.equipmentAccess === 'COMBAT_CLUB'
            ? 'Travail au sac / Paos — Rythme'
            : 'Renforcement explosif combattant',
        focus: input.equipmentAccess === 'COMBAT_CLUB' ? 'COMBAT' : 'STRENGTH',
        durationMin: dur,
        targetRpe: rpeTarget,
        blocks:
          input.equipmentAccess === 'COMBAT_CLUB'
            ? [
                { name: 'Montée en rythme corde ou shadow', prescription: '6 min' },
                { name: 'Enchaînements 2–3 coups au sac / paos', prescription: combatRounds },
                { name: 'Retour au calme respiratoire', prescription: '5 min' },
              ]
            : [
                { name: squatExercise, prescription: setsLabel },
                { name: pushExercise, prescription: setsLabel },
                { name: pullExercise, prescription: setsLabel },
                { name: 'Gainage anti-rotation', prescription: '3 × 40 s' },
              ],
      },
      {
        title: 'Conditionnement cardio & récupération active',
        focus: 'CARDIO',
        durationMin: dur,
        targetRpe: 'RPE 6/10',
        blocks: [
          { name: cardioBlock, prescription: 'Allure conversationnelle' },
          { name: 'Mobilité thoracique et hanches', prescription: '8 min' },
        ],
      },
    ];

    for (let i = 0; i < weekly; i++) {
      const base = template[i % template.length];
      sessions.push({ ...base, dayLabel: dayNames[i] });
    }
  } else if (input.trainingPreference === 'CARDIO') {
    const template: Array<Omit<RecommendedWorkoutDay, 'dayLabel'>> = [
      {
        title: 'Endurance fondamentale (Zone 2)',
        focus: 'CARDIO',
        durationMin: dur,
        targetRpe: 'RPE 6/10',
        blocks: [
          { name: 'Mise en route progressive', prescription: '5 min' },
          { name: cardioBlock, prescription: 'Rythme régulier' },
          { name: 'Étirements doux', prescription: '5 min' },
        ],
      },
      {
        title: 'Renforcement protecteur (Full Body)',
        focus: 'STRENGTH',
        durationMin: dur,
        targetRpe: rpeTarget,
        blocks: [
          { name: squatExercise, prescription: setsLabel },
          { name: hingeExercise, prescription: setsLabel },
          { name: pushExercise, prescription: '3 × 10' },
          { name: pullExercise, prescription: '3 × 10' },
        ],
      },
      {
        title: 'Fractionné progressif contrôlé',
        focus: 'CARDIO',
        durationMin: dur,
        targetRpe: 'RPE 7–8/10',
        blocks: [
          { name: 'Échauffement', prescription: '8 min' },
          {
            name: constraints.knees
              ? 'Intervalles vélo ou rameur'
              : 'Intervalles 1 min soutenu / 1 min lent',
            prescription: '8 cycles',
          },
          { name: 'Retour au calme', prescription: '6 min' },
        ],
      },
    ];
    for (let i = 0; i < weekly; i++) {
      sessions.push({ ...template[i % template.length], dayLabel: dayNames[i] });
    }
  } else if (input.trainingPreference === 'HYBRID') {
    const template: Array<Omit<RecommendedWorkoutDay, 'dayLabel'>> = [
      {
        title: 'Renforcement Full Body A',
        focus: 'STRENGTH',
        durationMin: dur,
        targetRpe: rpeTarget,
        blocks: [
          { name: squatExercise, prescription: setsLabel },
          { name: pushExercise, prescription: setsLabel },
          { name: pullExercise, prescription: setsLabel },
          { name: 'Gainage planche', prescription: '3 × 45 s' },
        ],
      },
      {
        title: 'Cardio Zone 2 ou Shadow Boxing',
        focus: 'CARDIO',
        durationMin: dur,
        targetRpe: 'RPE 6–7/10',
        blocks: [
          { name: cardioBlock, prescription: 'Rythme maîtrisé' },
          { name: 'Travail technique shadow / mobilité', prescription: '10 min' },
        ],
      },
      {
        title: 'Renforcement Full Body B',
        focus: 'STRENGTH',
        durationMin: dur,
        targetRpe: rpeTarget,
        blocks: [
          { name: hingeExercise, prescription: setsLabel },
          { name: pullExercise, prescription: setsLabel },
          { name: pushExercise, prescription: setsLabel },
          { name: 'Fentes contrôlées ou élévations mollets', prescription: '3 × 12' },
        ],
      },
    ];
    for (let i = 0; i < weekly; i++) {
      sessions.push({ ...template[i % template.length], dayLabel: dayNames[i] });
    }
  } else {
    // STRENGTH (Musculation)
    const template: Array<Omit<RecommendedWorkoutDay, 'dayLabel'>> =
      weekly <= 3
        ? [
            {
              title: 'Full Body A — Force & Posture',
              focus: 'STRENGTH',
              durationMin: dur,
              targetRpe: rpeTarget,
              blocks: [
                { name: squatExercise, prescription: setsLabel },
                { name: pushExercise, prescription: setsLabel },
                { name: pullExercise, prescription: setsLabel },
                { name: 'Gainage abdominal', prescription: '3 × 45 s' },
              ],
            },
            {
              title: 'Full Body B — Chaîne postérieure',
              focus: 'STRENGTH',
              durationMin: dur,
              targetRpe: rpeTarget,
              blocks: [
                { name: hingeExercise, prescription: setsLabel },
                { name: pullExercise, prescription: setsLabel },
                { name: pushExercise, prescription: setsLabel },
                { name: 'Mobilité & finition bras/épaules', prescription: '3 × 12' },
              ],
            },
          ]
        : [
            {
              title: 'Haut du corps — Poussée & Tirage',
              focus: 'STRENGTH',
              durationMin: dur,
              targetRpe: rpeTarget,
              blocks: [
                { name: pushExercise, prescription: setsLabel },
                { name: pullExercise, prescription: setsLabel },
                { name: 'Épaules / Oiseau contrôlé', prescription: '3 × 12–15' },
                { name: 'Gainage creux', prescription: '3 × 45 s' },
              ],
            },
            {
              title: 'Bas du corps & Tronc',
              focus: 'STRENGTH',
              durationMin: dur,
              targetRpe: rpeTarget,
              blocks: [
                { name: squatExercise, prescription: setsLabel },
                { name: hingeExercise, prescription: setsLabel },
                { name: 'Mollets / Stabilité bassin', prescription: '3 × 15' },
                { name: 'Mobilité hanches', prescription: '6 min' },
              ],
            },
          ];

    for (let i = 0; i < weekly; i++) {
      sessions.push({ ...template[i % template.length], dayLabel: dayNames[i] });
    }
  }

  const constraintAdaptations: string[] = [];
  if (constraints.knees) {
    constraintAdaptations.push(
      'Genoux ménagés : sauts et impacts remplacés par des mouvements contrôlés (hip thrust, vélo/rameur).'
    );
  }
  if (constraints.back) {
    constraintAdaptations.push(
      'Dos ménagé : charges axiales lourdes remplacées par du gainage stabilisateur et des amplitudes contrôlées.'
    );
  }
  if (constraints.shoulders) {
    constraintAdaptations.push(
      'Épaules ménagées : privilégiez les prises neutres et arrêtez tout mouvement déclenchant une douleur.'
    );
  }

  const programTitle = `${TRAINING_PREFERENCE_LABELS[input.trainingPreference].split(' (')[0]} — ${weekly} séances / semaine`;
  const summary = `Plan ${EXPERIENCE_LEVEL_LABELS[input.experienceLevel].split(' (')[0].toLowerCase()} adapté à votre matériel (${EQUIPMENT_ACCESS_LABELS[input.equipmentAccess].toLowerCase()}), format ${dur} min par séance.`;

  return {
    programTitle,
    summary,
    weeklySessions: weekly,
    sessionDurationMin: dur,
    sessions,
    constraintAdaptations,
  };
}

export function buildCoachingDiagnostic(
  input: DiagnosticProfileInput
): FullCoachingDiagnostic {
  const heightM = input.heightCm / 100;
  const bmi = Math.round((input.currentWeightKg / (heightM * heightM)) * 10) / 10;

  // Formule Mifflin-St Jeor : 10*kg + 6.25*cm - 5*âge + constante (+5 H / -161 F / -78 neutre)
  const sexConstant =
    input.biologicalSex === 'MALE'
      ? 5
      : input.biologicalSex === 'FEMALE'
        ? -161
        : -78;
  const bmrKcal = Math.round(
    10 * input.currentWeightKg + 6.25 * input.heightCm - 5 * input.ageYears + sexConstant
  );

  const activityMeta = ACTIVITY_LEVEL_LABELS[input.activityLevel];
  const tdeeKcal = roundTo(bmrKcal * activityMeta.multiplier, 10);

  // Ajustement calorique sûr et progressif selon l'objectif
  let rawCaloriesTarget = tdeeKcal;
  if (input.primaryGoal === 'CUT') {
    const safeDeficit = Math.min(400, Math.round(tdeeKcal * 0.15));
    rawCaloriesTarget = tdeeKcal - safeDeficit;
  } else if (input.primaryGoal === 'RECOMP') {
    rawCaloriesTarget = tdeeKcal - Math.min(180, Math.round(tdeeKcal * 0.06));
  } else if (input.primaryGoal === 'BULK') {
    rawCaloriesTarget = tdeeKcal + Math.min(280, Math.round(tdeeKcal * 0.1));
  }

  // Plancher physiologique strict : jamais sous 1400 kcal ni sous 95 % du BMR
  const safeFloor = Math.max(1400, Math.round(bmrKcal * 0.95));
  const dailyCaloriesTarget = roundTo(
    Math.max(safeFloor, Math.min(4500, rawCaloriesTarget)),
    10
  );
  const calorieDeltaFromTdee = dailyCaloriesTarget - tdeeKcal;

  // Macronutriments basés sur le poids corporel (référence nutrition sportive)
  // On plafonne le poids de référence pour les protéines à un IMC de 30 afin de rester réaliste
  const referenceLeanWeightKg = Math.min(
    input.currentWeightKg,
    Math.round(30 * heightM * heightM)
  );
  const proteinPerKg =
    input.primaryGoal === 'CUT' || input.primaryGoal === 'RECOMP'
      ? 1.9
      : input.primaryGoal === 'BULK'
        ? 1.8
        : 1.6;
  const fatPerKg = input.primaryGoal === 'CUT' ? 0.8 : 0.9;

  const proteinTargetG = Math.max(
    75,
    Math.min(230, Math.round(referenceLeanWeightKg * proteinPerKg))
  );
  const fatTargetG = Math.max(
    45,
    Math.min(120, Math.round(referenceLeanWeightKg * fatPerKg))
  );

  const remainingForCarbsKcal = Math.max(
    400,
    dailyCaloriesTarget - proteinTargetG * 4 - fatTargetG * 9
  );
  const carbsTargetG = Math.max(100, Math.round(remainingForCarbsKcal / 4));
  const fiberTargetG = Math.max(
    25,
    Math.min(38, Math.round((dailyCaloriesTarget / 1000) * 14))
  );

  const dailyWaterTargetMl = Math.max(
    1800,
    Math.min(
      4000,
      roundTo(input.currentWeightKg * 35 + activityMeta.waterBonusMl, 100)
    )
  );

  // Répartition indicative sur 4 prises quotidiennes
  const mealShares: Array<{
    category: MealDistributionSlot['category'];
    label: string;
    pct: number;
  }> = [
    { category: 'BREAKFAST', label: 'Petit-déjeuner', pct: 25 },
    { category: 'LUNCH', label: 'Déjeuner', pct: 35 },
    { category: 'SNACK', label: 'Collation', pct: 15 },
    { category: 'DINNER', label: 'Dîner', pct: 25 },
  ];
  const mealDistribution: MealDistributionSlot[] = mealShares.map((slot) => ({
    category: slot.category,
    label: slot.label,
    sharePct: slot.pct,
    caloriesKcal: Math.round((dailyCaloriesTarget * slot.pct) / 100),
    proteinG: Math.round((proteinTargetG * slot.pct) / 100),
  }));

  // Projection de poids si un poids cible est saisi
  let weightProjection: WeightProjection | null = null;
  if (
    input.targetWeightKg !== null &&
    input.targetWeightKg !== undefined &&
    Number.isFinite(input.targetWeightKg)
  ) {
    const deltaKg =
      Math.round((input.targetWeightKg - input.currentWeightKg) * 10) / 10;
    const absDelta = Math.abs(deltaKg);
    const rate = deltaKg < 0 ? 0.4 : 0.25;
    const estimatedWeeks =
      absDelta >= 0.5 ? Math.max(1, Math.round(absDelta / rate)) : 0;
    const targetBmi = input.targetWeightKg / (heightM * heightM);

    let cautionNote: string | null = null;
    if (targetBmi < 18.5) {
      cautionNote =
        'Ce poids cible correspond à un IMC inférieur à 18,5. Privilégiez un objectif plus prudent ou l’avis d’un professionnel de santé.';
    } else if (absDelta > 20) {
      cautionNote =
        'Objectif de long terme : avancez par paliers intermédiaires de 4 à 5 kg avec des pauses à maintenance.';
    }

    weightProjection = {
      currentKg: input.currentWeightKg,
      targetKg: input.targetWeightKg,
      deltaKg,
      recommendedWeeklyRateKg: rate,
      estimatedWeeks,
      cautionNote,
    };
  }

  const workoutPlan = buildWorkoutPlan(input);

  // Conseils personnalisés concrets (style coach attentif aux détails, ton calme unslop)
  const coachingNotes: string[] = [
    `Répartissez vos ${proteinTargetG} g de protéines sur 3 à 4 prises (environ ${Math.round(proteinTargetG / 4)} à ${Math.round(proteinTargetG / 3)} g par repas) pour favoriser la satiété et la récupération.`,
    `Visez ${(dailyWaterTargetMl / 1000).toFixed(1).replace('.', ',')} L d’eau par jour, dont un grand verre au réveil et 400 à 500 ml autour de vos entraînements.`,
    'Réévaluez vos calories après 2 à 3 semaines en observant la moyenne hebdomadaire de votre poids et votre niveau d’énergie (jamais sur une seule pesée).',
  ];

  if (input.dietaryNotes && input.dietaryNotes.trim().length > 0) {
    coachingNotes.push(
      `Contraintes alimentaires notées (« ${input.dietaryNotes.trim()} ») : pensez à enregistrer vos aliments habituels dans votre bibliothèque pour accélérer votre journal.`
    );
  }

  if (input.biologicalSex === 'UNSPECIFIED') {
    coachingNotes.push(
      'Sexe biologique non précisé : la dépense énergétique est calculée avec la constante neutre intermédiaire et reste ajustable manuellement sur Objectifs & Cibles.'
    );
  }

  return {
    methodLabel: 'Estimation Mifflin-St Jeor',
    bmi,
    bmiCategory: getBmiCategory(bmi),
    bmrKcal,
    tdeeKcal,
    dailyCaloriesTarget,
    calorieDeltaFromTdee,
    proteinTargetG,
    proteinPerKg,
    carbsTargetG,
    fatTargetG,
    fatPerKg,
    fiberTargetG,
    dailyWaterTargetMl,
    mealDistribution,
    weightProjection,
    workoutPlan,
    coachingNotes,
    disclaimer:
      'Ces valeurs sont des repères nutritionnels et sportifs personnalisés (estimation Mifflin-St Jeor). Elles ne remplacent pas un avis médical ou diététique.',
  };
}
