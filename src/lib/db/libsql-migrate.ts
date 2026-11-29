import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';

export interface MigrationRunResult {
  applied: string[];
  skipped: string[];
  totalMigrations: number;
}

export interface ApplyMigrationsOptions {
  url: string;
  authToken?: string;
  migrationsDir?: string;
}

function listMigrationDirs(migrationsDir: string): string[] {
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }
  return fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) =>
      fs.existsSync(path.join(migrationsDir, name, 'migration.sql'))
    )
    .sort((a, b) => a.localeCompare(b));
}

function sha256(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

/**
 * Applique de manière idempotente et ordonnée toutes les migrations Prisma SQL
 * sur une base SQLite locale ou Turso/libSQL distante via `@libsql/client`.
 *
 * Compatible Turso sans nécessiter le binaire CLI `turso`.
 */
export async function applyLibsqlMigrations(
  options: ApplyMigrationsOptions
): Promise<MigrationRunResult> {
  const migrationsDir =
    options.migrationsDir ?? path.resolve(process.cwd(), 'prisma/migrations');
  const migrationNames = listMigrationDirs(migrationsDir);

  const client: Client = createClient({
    url: options.url,
    ...(options.authToken ? { authToken: options.authToken } : {}),
  });

  try {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS "_nutrifit_migrations" (
        "name" TEXT NOT NULL PRIMARY KEY,
        "checksum" TEXT NOT NULL,
        "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const existingRows = await client.execute(
      'SELECT "name", "checksum" FROM "_nutrifit_migrations"'
    );
    const appliedMap = new Map<string, string>();
    for (const row of existingRows.rows) {
      appliedMap.set(String(row.name), String(row.checksum));
    }

    // Si la base a déjà été migrée via Prisma Migrate (`_prisma_migrations`), on synchronise l'historique sans ré-exécuter
    const prismaTableCheck = await client.execute(
      `SELECT name FROM sqlite_master WHERE type='table' AND name='_prisma_migrations'`
    );
    const prismaAppliedNames = new Set<string>();
    if (prismaTableCheck.rows.length > 0) {
      const prismaRows = await client.execute(
        'SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL'
      );
      for (const row of prismaRows.rows) {
        prismaAppliedNames.add(String(row.migration_name));
      }
    }

    const applied: string[] = [];
    const skipped: string[] = [];

    for (const name of migrationNames) {
      const sqlPath = path.join(migrationsDir, name, 'migration.sql');
      const sql = fs.readFileSync(sqlPath, 'utf8');
      const checksum = sha256(sql);

      const previousChecksum = appliedMap.get(name);
      if (previousChecksum) {
        if (previousChecksum !== checksum) {
          throw new Error(
            `Checksum modifié pour la migration déjà appliquée "${name}". Ne jamais éditer une migration déjà appliquée.`
          );
        }
        skipped.push(name);
        continue;
      }

      if (prismaAppliedNames.has(name)) {
        await client.execute({
          sql: 'INSERT INTO "_nutrifit_migrations" ("name", "checksum") VALUES (?, ?)',
          args: [name, checksum],
        });
        skipped.push(name);
        continue;
      }

      await client.executeMultiple(sql);
      await client.execute({
        sql: 'INSERT INTO "_nutrifit_migrations" ("name", "checksum") VALUES (?, ?)',
        args: [name, checksum],
      });
      applied.push(name);
    }

    return {
      applied,
      skipped,
      totalMigrations: migrationNames.length,
    };
  } finally {
    client.close();
  }
}
