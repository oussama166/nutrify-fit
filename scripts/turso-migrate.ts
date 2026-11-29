import dotenv from 'dotenv';
import { getDatabaseEnv } from '../src/lib/env';
import { applyLibsqlMigrations } from '../src/lib/db/libsql-migrate';

// Charge .env.local (convention Next.js) puis .env sans écraser les variables déjà définies en ligne de commande
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

async function main() {
  const dbEnv = getDatabaseEnv();
  const mode = dbEnv.isRemoteTurso ? 'Turso/libSQL distant' : 'SQLite local';
  console.log(`[NutriFit] Application des migrations sur ${mode}...`);

  const result = await applyLibsqlMigrations({
    url: dbEnv.url,
    authToken: dbEnv.authToken,
  });

  console.log(
    `[NutriFit] Terminé : ${result.applied.length} appliquée(s), ${result.skipped.length} déjà à jour (total : ${result.totalMigrations}).`
  );
  if (result.applied.length > 0) {
    console.log('Migrations appliquées :', result.applied.join(', '));
  }
}

main().catch((error) => {
  console.error(
    '[NutriFit] Échec de la migration libSQL :',
    error instanceof Error ? error.message : 'Erreur inconnue'
  );
  process.exitCode = 1;
});
