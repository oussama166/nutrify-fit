'use client';

import * as React from 'react';
import {
  Check,
  Copy,
  Key,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import type { SerializedShortcutToken } from '@/lib/services/shortcut-service';
import { cn } from '@/lib/cn';

export interface ShortcutTokensCardProps {
  initialTokens: SerializedShortcutToken[];
}

function formatDateFr(iso: string | null): string {
  if (!iso) return 'Jamais utilisé';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export function ShortcutTokensCard({ initialTokens }: ShortcutTokensCardProps) {
  const [tokens, setTokens] = React.useState<SerializedShortcutToken[]>(initialTokens);
  const [name, setName] = React.useState('');
  const [expiresInDays, setExpiresInDays] = React.useState('90');
  const [creating, setCreating] = React.useState(false);
  const [revokingId, setRevokingId] = React.useState<string | null>(null);
  const [revealedToken, setRevealedToken] = React.useState<{
    name: string;
    rawToken: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function handleCreateToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setCreating(true);

    try {
      const payload: { name: string; expiresInDays?: number | null } = {
        name: name.trim(),
        expiresInDays: expiresInDays === 'never' ? null : Number(expiresInDays),
      };

      const response = await fetch('/api/shortcut-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: data.error ?? 'Impossible de créer ce token.',
        });
        return;
      }

      setTokens((prev) => [data.token, ...prev]);
      setRevealedToken({ name: data.token.name, rawToken: data.rawToken });
      setName('');
      setFeedback({
        type: 'success',
        text: `Token "${data.token.name}" généré. Copiez-le maintenant.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(tokenId: string) {
    setFeedback(null);
    setRevokingId(tokenId);
    try {
      const response = await fetch(`/api/shortcut-tokens/${tokenId}`, {
        method: 'DELETE',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: data.error ?? 'Impossible de révoquer ce token.',
        });
        return;
      }

      setTokens((prev) =>
        prev.map((item) => (item.id === tokenId ? data.token : item))
      );
      setFeedback({
        type: 'success',
        text: `Token "${data.token.name}" révoqué immédiatement.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setRevokingId(null);
    }
  }

  async function handleCopy() {
    if (!revealedToken) return;
    try {
      await navigator.clipboard.writeText(revealedToken.rawToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard indisponible en contexte HTTP non-localhost
    }
  }

  return (
    <Card padding="lg" id="apple-shortcuts">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>API Apple Shortcuts</CardTitle>
            <CardDescription>
              Tokens dédiés révocables pour enregistrer repas, eau, poids et séances depuis iPhone.
            </CardDescription>
          </div>
        </div>
        <Badge variant="primary">/api/v1/shortcut/*</Badge>
      </CardHeader>

      <div className="space-y-5">
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={cn(
              'rounded-xl px-3.5 py-2.5 text-sm font-medium border',
              feedback.type === 'error'
                ? 'border-danger/30 bg-danger/10 text-danger'
                : 'border-primary/30 bg-primary/10 text-primary'
            )}
          >
            {feedback.text}
          </div>
        )}

        {revealedToken && (
          <div
            data-testid="shortcut-token-reveal"
            className="rounded-2xl border border-primary/40 bg-primary/10 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-body">
                Nouveau token « {revealedToken.name} » — affichage unique
              </p>
              <button
                type="button"
                onClick={() => setRevealedToken(null)}
                className="text-xs font-semibold text-muted hover:text-body"
              >
                Fermer
              </button>
            </div>
            <p className="text-xs text-muted">
              Copiez ce token dans votre raccourci iPhone (<code className="font-mono">Authorization: Bearer ...</code>). Par sécurité, il ne sera plus jamais réaffiché.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-card px-3 py-2">
              <code
                data-testid="new-shortcut-token-value"
                className="text-xs font-mono font-bold text-body break-all"
              >
                {revealedToken.rawToken}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copier le token Apple Shortcuts"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-high hover:text-body"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* Formulaire de création */}
        <form
          onSubmit={handleCreateToken}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-6">
            <Input
              label="Nom du raccourci / appareil"
              type="text"
              placeholder="Ex. iPhone — Raccourci Hydratation"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="shortcut-token-name-input"
              required
            />
          </div>
          <div className="sm:col-span-3">
            <Select
              label="Expiration"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              options={[
                { value: '30', label: '30 jours' },
                { value: '90', label: '90 jours' },
                { value: '365', label: '1 an' },
                { value: 'never', label: 'Sans expiration' },
              ]}
            />
          </div>
          <div className="sm:col-span-3">
            <Button
              type="submit"
              className="w-full"
              disabled={creating || name.trim().length < 2}
              data-testid="create-shortcut-token-btn"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{creating ? 'Création...' : 'Générer'}</span>
            </Button>
          </div>
        </form>

        {/* Liste des tokens */}
        <div className="space-y-2.5" data-testid="shortcut-tokens-list">
          {tokens.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface-low p-5 text-center">
              <Key className="h-5 w-5 text-muted mx-auto mb-1.5" aria-hidden="true" />
              <p className="text-sm font-semibold text-body">
                Aucun token Apple Shortcuts créé
              </p>
              <p className="text-xs text-muted mt-0.5">
                Générez un token dédié pour connecter vos raccourcis iOS en toute sécurité.
              </p>
            </div>
          ) : (
            tokens.map((token) => (
              <div
                key={token.id}
                data-testid={`shortcut-token-row-${token.id}`}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-line bg-surface-low px-4 py-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-body truncate">
                      {token.name}
                    </span>
                    <Badge
                      variant={
                        token.status === 'active'
                          ? 'primary'
                          : token.status === 'revoked'
                            ? 'danger'
                            : 'secondary'
                      }
                    >
                      {token.status === 'active'
                        ? 'Actif'
                        : token.status === 'revoked'
                          ? 'Révoqué'
                          : 'Expiré'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted font-mono">
                    {token.tokenPrefix}••••••••••••
                  </p>
                  <p className="text-[11px] text-subtle">
                    Créé : {formatDateFr(token.createdAt)} · Dernière utilisation :{' '}
                    {formatDateFr(token.lastUsedAt)}
                    {token.expiresAt ? ` · Expire : ${formatDateFr(token.expiresAt)}` : ''}
                  </p>
                </div>

                {token.status === 'active' && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={revokingId === token.id}
                    onClick={() => handleRevoke(token.id)}
                    aria-label={`Révoquer le token ${token.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {revokingId === token.id ? 'Révocation...' : 'Révoquer'}
                    </span>
                  </Button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Aide rapide des 5 endpoints */}
        <div className="rounded-2xl border border-line bg-surface-low p-4 space-y-2 text-xs text-muted">
          <p className="font-bold text-body">
            Endpoints disponibles (Header <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>) :
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px]">
            <li>POST /api/v1/shortcut/water</li>
            <li>POST /api/v1/shortcut/weight</li>
            <li>POST /api/v1/shortcut/food</li>
            <li>POST /api/v1/shortcut/workout</li>
            <li>GET /api/v1/shortcut/today</li>
          </ul>
          <p className="text-[11px] text-subtle pt-1">
            Ajoutez l’en-tête optionnel <code className="font-mono">Idempotency-Key</code> pour éviter tout doublon en cas de relance réseau. Guide complet iPhone dans <code className="font-mono">docs/apple-shortcuts.md</code>.
          </p>
        </div>
      </div>
    </Card>
  );
}
