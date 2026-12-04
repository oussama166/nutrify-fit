'use client';

import * as React from 'react';
import { Download, FileSpreadsheet, FileJson } from 'lucide-react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import type { ExportCsvDataset } from '@/lib/domain/export';

const CSV_OPTIONS: Array<{ dataset: ExportCsvDataset; label: string }> = [
  { dataset: 'meals', label: 'Journal des repas' },
  { dataset: 'water', label: 'Hydratation' },
  { dataset: 'weight', label: 'Suivi du poids' },
  { dataset: 'workouts', label: 'Entraînements' },
  { dataset: 'combat', label: 'Sports de combat' },
];

export function DataExportCard() {
  return (
    <Card padding="lg" data-testid="data-export-card" className="space-y-5">
      <CardHeader className="mb-0">
        <div>
          <CardTitle>Export de vos données</CardTitle>
          <CardDescription>
            Téléchargez votre historique personnel en JSON complet ou en
            tableaux CSV.
          </CardDescription>
        </div>
        <Download className="h-5 w-5 text-muted" aria-hidden="true" />
      </CardHeader>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-surface-low p-4">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-body">
            Archive complète (JSON)
          </p>
          <p className="text-xs text-muted">
            Inclut profil, objectifs, aliments, repas, séances, combat, eau,
            poids, challenges, parcours et rappels. Aucun mot de passe ni jeton
            secret n’est exporté.
          </p>
        </div>
        <a
          href="/api/export?format=json"
          download
          data-testid="export-json-link"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
        >
          <FileJson className="h-4 w-4" aria-hidden="true" />
          <span>Télécharger JSON</span>
        </a>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Exports par tableau (CSV)
        </p>
        <div className="flex flex-wrap gap-2">
          {CSV_OPTIONS.map((opt) => (
            <a
              key={opt.dataset}
              href={`/api/export?format=csv&dataset=${opt.dataset}`}
              download
              data-testid={`export-csv-${opt.dataset}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface-card px-3.5 text-xs font-semibold text-body hover:bg-surface-low transition-colors"
            >
              <FileSpreadsheet
                className="h-3.5 w-3.5 text-primary"
                aria-hidden="true"
              />
              <span>{opt.label}</span>
            </a>
          ))}
        </div>
      </div>
    </Card>
  );
}
