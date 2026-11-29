import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { getDatabaseEnv } from '../src/lib/env';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const TABLES_IN_ORDER = [
  'User',
  'Profile',
  'NutritionGoal',
  'Food',
  'Meal',
  'FoodEntry',
  'Exercise',
  'Workout',
  'WorkoutEntry',
  'WaterEntry',
  'WeightEntry',
  'ShortcutToken',
] as const;

async function main() {
  const dbEnv = getDatabaseEnv();
  const backupsDir = path.resolve(process.cwd(), 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outPath = path.join(backupsDir, `nutrifit-backup-${stamp}.json`);

  const client = createClient({
    url: dbEnv.url,
    ...(dbEnv.authToken ? { authToken: dbEnv.authToken } : {}),
  });

  try {
    const tables: Record<string, Array<Record<string, unknown>>> = {};
    const counts: Record<string, number> = {};

    for (const table of TABLES_IN_ORDER) {
      const res = await client.execute(`SELECT * FROM "${table}"`);
      const rows = res.rows.map((r) => ({ ...r }));
      tables[table] = rows;
      counts[table] = rows.length;
    }

    const payload = {
      format: 'nutrifit-logical-backup-v1',
      createdAt: new Date().toISOString(),
      mode: dbEnv.isRemoteTurso ? 'turso' : 'sqlite',
      counts,
      tables,
    };

    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });

    // Vérification immédiate d'intégrité JSON
    const parsed = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    if (parsed.format !== 'nutrifit-logical-backup-v1') {
      throw new Error('Vérification d’intégrité du fichier de sauvegarde échouée.');
    }

    console.log(`[NutriFit] Sauvegarde créée : ${outPath}`);
    console.log('[NutriFit] Lignes exportées :', JSON.stringify(counts));
  } finally {
    client.close();
  }
}

main().catch((error) => {
  console.error(
    '[NutriFit] Échec de la sauvegarde :',
    error instanceof Error ? error.message : 'Erreur inconnue'
  );
  process.exitCode = 1;
});
