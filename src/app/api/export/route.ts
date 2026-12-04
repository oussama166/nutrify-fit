import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import {
  EXPORT_CSV_DATASETS,
  type ExportCsvDataset,
} from '@/lib/domain/export';
import { createExportService } from '@/lib/services/export-service';

export async function GET(request: Request) {
  try {
    const userId = await requireApiUserId();
    const limit = checkRateLimit(`export:${userId}`, {
      windowMs: 15 * 60 * 1000,
      maxAttempts: 20,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Trop de demandes d’export. Réessayez dans quelques minutes.' },
        {
          status: 429,
          headers: { 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get('format') ?? 'json').toLowerCase();
    const service = createExportService(getPrisma(), userId);

    if (format === 'json') {
      const payload = await service.exportJson();
      const today = new Date().toISOString().slice(0, 10);
      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="nutrifit-export-${today}.json"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'csv') {
      const dataset = (searchParams.get('dataset') ?? 'meals') as ExportCsvDataset;
      if (!EXPORT_CSV_DATASETS.includes(dataset)) {
        return NextResponse.json(
          { error: 'Jeu de données CSV inconnu.' },
          { status: 400 }
        );
      }
      const result = await service.exportCsv(dataset);
      return new NextResponse(result.csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${result.filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json(
      { error: 'Format d’export non pris en charge (json ou csv).' },
      { status: 400 }
    );
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/export error:', error);
    return NextResponse.json(
      { error: 'Impossible de générer l’export.' },
      { status: 500 }
    );
  }
}
