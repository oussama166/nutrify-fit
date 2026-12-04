'use client';

import * as React from 'react';
import { HeartPulse, Upload } from 'lucide-react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  useToast,
} from '@/components/ui';
import type { AppleHealthImportSummary } from '@/lib/services/apple-health-service';

export function AppleHealthCard() {
  const { addToast } = useToast();
  const [rawContent, setRawContent] = React.useState('');
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<AppleHealthImportSummary | null>(
    null
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setPreview(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError(
        'Le fichier dépasse 2 Mo. Extrayez uniquement vos entrées récentes (poids ou hydratation) ou utilisez Raccourcis iOS.'
      );
      return;
    }

    const text = await file.text();
    setFileName(file.name);
    setRawContent(text);
    await runImport(text, true);
  }

  async function runImport(content: string, dryRun: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/import/apple-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, dryRun }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Impossible d’analyser ce fichier.');
        return;
      }
      setPreview(data.summary);
      if (!dryRun) {
        addToast({
          title: 'Import Apple Santé terminé',
          description: `${data.summary.importedWeights} pesée(s) et ${data.summary.importedWaters} prise(s) d’eau ajoutées.`,
          variant: 'success',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padding="lg" data-testid="apple-health-card" className="space-y-4">
      <CardHeader className="mb-0">
        <div>
          <CardTitle>Apple Santé</CardTitle>
          <CardDescription>
            Les navigateurs web n’ont pas d’accès direct à HealthKit. Importez
            un extrait XML/JSON ou synchronisez automatiquement depuis
            Raccourcis iOS.
          </CardDescription>
        </div>
        <HeartPulse className="h-5 w-5 text-muted" aria-hidden="true" />
      </CardHeader>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger-container px-3.5 py-2.5 text-sm text-danger-on-container"
        >
          {error}
        </div>
      )}

      <div className="rounded-xl bg-surface-low p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-body">
              Importer un extrait Apple Santé (XML ou JSON)
            </p>
            <p className="text-xs text-muted">
              Mesures prises en charge : poids corporel et hydratation. Les
              doublons déjà importés sont ignorés automatiquement.
            </p>
          </div>

          <label className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-high transition-colors cursor-pointer">
            <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{fileName ? 'Changer de fichier' : 'Choisir un fichier'}</span>
            <input
              type="file"
              accept=".xml,.json,text/xml,application/json"
              onChange={handleFileSelect}
              data-testid="apple-health-file-input"
              className="sr-only"
            />
          </label>
        </div>

        {preview && (
          <div
            data-testid="apple-health-preview"
            className="rounded-xl bg-surface-card p-3.5 text-sm space-y-2.5 border border-line-subtle"
          >
            <p className="font-semibold text-body">
              {preview.dryRun
                ? `Aperçu (${fileName ?? 'fichier'})`
                : 'Résultat de l’import'}
            </p>
            <p className="text-xs text-muted">
              {preview.dryRun
                ? `${preview.detectedWeights} pesée(s) et ${preview.detectedWaters} prise(s) d’eau détectées (${preview.ignoredRecords} autre(s) entrée(s) ignorée(s)).`
                : `${preview.importedWeights} pesée(s) et ${preview.importedWaters} prise(s) d’eau importées, ${preview.skippedDuplicates} doublon(s) ignoré(s).`}
            </p>
            {preview.dryRun &&
              preview.detectedWeights + preview.detectedWaters > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => runImport(rawContent, false)}
                  data-testid="apple-health-confirm-btn"
                >
                  {busy ? 'Import en cours…' : 'Confirmer l’import'}
                </Button>
              )}
          </div>
        )}
      </div>

      <p className="text-xs text-muted">
        Pour une synchronisation automatique quotidienne depuis votre iPhone,
        utilisez l’app Raccourcis d’Apple (« Trouver des échantillons de santé »)
        avec un jeton ci-dessus pointant vers{' '}
        <code className="font-mono text-body">/api/v1/shortcut/weight</code> ou{' '}
        <code className="font-mono text-body">/api/v1/shortcut/water</code>.
      </p>
    </Card>
  );
}
