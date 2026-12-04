'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  KeyRound,
  LogOut,
  Moon,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Sun,
  User,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui';
import { useTheme } from '@/components/layout/ThemeProvider';
import { ShortcutTokensCard } from '@/components/features/settings/ShortcutTokensCard';
import { DataExportCard } from '@/components/features/settings/DataExportCard';
import { RemindersCard } from '@/components/features/settings/RemindersCard';
import { AppleHealthCard } from '@/components/features/settings/AppleHealthCard';
import type { SafeSessionUser } from '@/lib/auth/current-user';
import type { SerializedShortcutToken } from '@/lib/services/shortcut-service';
import type { ReminderItem } from '@/lib/domain/reminders';
import { cn } from '@/lib/cn';

export interface SettingsClientProps {
  initialUser: SafeSessionUser;
  initialShortcutTokens: SerializedShortcutToken[];
  initialReminders: ReminderItem[];
  profileSummary: {
    timezone: string;
    weightUnit: string;
    waterUnit: string;
  };
}

export function SettingsClient({
  initialUser,
  initialShortcutTokens,
  initialReminders,
  profileSummary,
}: SettingsClientProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const [user, setUser] = React.useState<SafeSessionUser>(initialUser);
  const [name, setName] = React.useState(initialUser.name);
  const [profileSaving, setProfileSaving] = React.useState(false);
  const [profileMsg, setProfileMsg] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Changement de mot de passe
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [passwordSaving, setPasswordSaving] = React.useState(false);
  const [passwordMsg, setPasswordMsg] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // 2FA TOTP
  const [totpSetup, setTotpSetup] = React.useState<{
    secret: string;
    otpauthUrl: string;
  } | null>(null);
  const [totpCode, setTotpCode] = React.useState('');
  const [disablePassword, setDisablePassword] = React.useState('');
  const [totpBusy, setTotpBusy] = React.useState(false);
  const [copiedSecret, setCopiedSecret] = React.useState(false);
  const [totpMsg, setTotpMsg] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [loggingOut, setLoggingOut] = React.useState(false);

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileMsg(null);
    setProfileSaving(true);

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setProfileMsg({
          type: 'error',
          text: data.error ?? 'Impossible de mettre à jour le profil.',
        });
        return;
      }
      setUser(data.user);
      setProfileMsg({
        type: 'success',
        text: 'Nom du profil enregistré.',
      });
      router.refresh();
    } catch {
      setProfileMsg({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 8) {
      setPasswordMsg({
        type: 'error',
        text: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'La confirmation ne correspond pas au nouveau mot de passe.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPasswordMsg({
          type: 'error',
          text: data.error ?? 'Impossible de modifier le mot de passe.',
        });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMsg({
        type: 'success',
        text: 'Mot de passe mis à jour avec succès.',
      });
    } catch {
      setPasswordMsg({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleStartTotpSetup() {
    setTotpMsg(null);
    setTotpBusy(true);
    try {
      const response = await fetch('/api/auth/2fa/setup', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setTotpMsg({
          type: 'error',
          text: data.error ?? 'Impossible d’initialiser la 2FA.',
        });
        return;
      }
      setTotpSetup({ secret: data.secret, otpauthUrl: data.otpauthUrl });
      setTotpCode('');
    } catch {
      setTotpMsg({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleEnableTotp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTotpMsg(null);
    setTotpBusy(true);
    try {
      const response = await fetch('/api/auth/2fa/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setTotpMsg({
          type: 'error',
          text: data.error ?? 'Code TOTP invalide.',
        });
        return;
      }
      setUser(data.user);
      setTotpSetup(null);
      setTotpCode('');
      setTotpMsg({
        type: 'success',
        text: 'Double authentification TOTP activée.',
      });
      router.refresh();
    } catch {
      setTotpMsg({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleDisableTotp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTotpMsg(null);
    setTotpBusy(true);
    try {
      const response = await fetch('/api/auth/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: disablePassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setTotpMsg({
          type: 'error',
          text: data.error ?? 'Impossible de désactiver la 2FA.',
        });
        return;
      }
      setUser(data.user);
      setDisablePassword('');
      setTotpMsg({
        type: 'success',
        text: 'Double authentification TOTP désactivée.',
      });
      router.refresh();
    } catch {
      setTotpMsg({ type: 'error', text: 'Erreur réseau.' });
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleCopySecret() {
    if (!totpSetup) return;
    try {
      await navigator.clipboard.writeText(totpSetup.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      // Clipboard indisponible dans certains contextes non-HTTPS
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            Paramètres &amp; Sécurité
          </h1>
          <p className="text-sm text-muted mt-1">
            Gérez votre profil, votre apparence, votre mot de passe et votre double authentification.
          </p>
        </div>

        <Button
          type="button"
          variant="danger"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{loggingOut ? 'Déconnexion...' : 'Se déconnecter'}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Colonne gauche : Profil + Apparence + Préférences */}
        <div className="lg:col-span-6 space-y-6">
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-subtle">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Profil personnel</CardTitle>
                  <CardDescription>{user.email}</CardDescription>
                </div>
              </div>
              <Badge variant="primary">Compte actif</Badge>
            </CardHeader>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileMsg && (
                <div
                  role={profileMsg.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'rounded-xl px-3.5 py-2.5 text-sm font-medium border',
                    profileMsg.type === 'error'
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : 'border-primary/30 bg-primary/10 text-primary'
                  )}
                >
                  {profileMsg.text}
                </div>
              )}

              <Input
                label="Nom affiché"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <Input
                label="Adresse e-mail"
                type="email"
                value={user.email}
                disabled
                helperText="Identifiant unique de votre compte NutriFit."
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={profileSaving || name.trim().length < 2}
                >
                  {profileSaving ? 'Enregistrement...' : 'Enregistrer le profil'}
                </Button>
              </div>
            </form>
          </Card>

          <Card padding="lg">
            <CardHeader>
              <div>
                <CardTitle>Apparence</CardTitle>
                <CardDescription>
                  Mode d’affichage de l’interface.
                </CardDescription>
              </div>
            </CardHeader>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer',
                  theme === 'light'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-line bg-surface-low text-muted hover:text-body'
                )}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Clair</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer',
                  theme === 'dark'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-line bg-surface-low text-muted hover:text-body'
                )}
              >
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Sombre</span>
              </button>
            </div>
          </Card>

          <Card padding="lg">
            <CardHeader>
              <div>
                <CardTitle>Préférences &amp; Intégrations</CardTitle>
                <CardDescription>
                  Fuseau horaire, unités et futures connexions.
                </CardDescription>
              </div>
              <SlidersHorizontal className="h-5 w-5 text-muted" aria-hidden="true" />
            </CardHeader>

            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-surface-low p-3">
                <dt className="text-xs text-muted">Fuseau</dt>
                <dd className="font-semibold text-body mt-0.5 truncate">
                  {profileSummary.timezone}
                </dd>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <dt className="text-xs text-muted">Poids</dt>
                <dd className="font-semibold text-body mt-0.5">
                  {profileSummary.weightUnit}
                </dd>
              </div>
              <div className="rounded-xl bg-surface-low p-3">
                <dt className="text-xs text-muted">Eau</dt>
                <dd className="font-semibold text-body mt-0.5">
                  {profileSummary.waterUnit}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-line bg-surface-low p-3.5">
              <p className="text-xs text-muted leading-relaxed">
                Les objectifs caloriques, unités et fuseau horaire se configurent dans Objectifs.
                Aucune plateforme santé externe (Apple Health, Garmin) n’est connectée.
              </p>
              <Link
                href="/goals"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card px-4 text-xs font-semibold text-body hover:bg-surface-high transition-colors"
              >
                Modifier mes objectifs
              </Link>
            </div>
          </Card>
        </div>

        {/* Colonne droite : Mot de passe + 2FA TOTP */}
        <div className="lg:col-span-6 space-y-6">
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface-high text-primary">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Mot de passe</CardTitle>
                  <CardDescription>
                    8 caractères minimum.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordMsg && (
                <div
                  role={passwordMsg.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'rounded-xl px-3.5 py-2.5 text-sm font-medium border',
                    passwordMsg.type === 'error'
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : 'border-primary/30 bg-primary/10 text-primary'
                  )}
                >
                  {passwordMsg.text}
                </div>
              )}

              <Input
                label="Mot de passe actuel"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Nouveau mot de passe"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <Input
                  label="Confirmer le nouveau"
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={
                    passwordSaving ||
                    !currentPassword ||
                    !newPassword ||
                    !confirmNewPassword
                  }
                >
                  {passwordSaving
                    ? 'Mise à jour...'
                    : 'Modifier le mot de passe'}
                </Button>
              </div>
            </form>
          </Card>

          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface-high text-primary">
                  {user.totpEnabled ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ShieldOff className="h-5 w-5 text-muted" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <CardTitle>Double authentification (2FA TOTP)</CardTitle>
                  <CardDescription>
                    Compatible Apple Mots de passe, 1Password, Authy et Google Authenticator.
                  </CardDescription>
                </div>
              </div>
              <Badge variant={user.totpEnabled ? 'primary' : 'secondary'}>
                {user.totpEnabled ? 'Activée' : 'Désactivée'}
              </Badge>
            </CardHeader>

            <div className="space-y-4">
              {totpMsg && (
                <div
                  role={totpMsg.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'rounded-xl px-3.5 py-2.5 text-sm font-medium border',
                    totpMsg.type === 'error'
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : 'border-primary/30 bg-primary/10 text-primary'
                  )}
                >
                  {totpMsg.text}
                </div>
              )}

              {!user.totpEnabled && !totpSetup && (
                <div className="space-y-3">
                  <p className="text-sm text-muted">
                    Ajoutez un code à 6 chiffres renouvelé toutes les 30 secondes lors de la connexion.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleStartTotpSetup}
                    disabled={totpBusy}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {totpBusy
                        ? 'Génération du secret...'
                        : 'Configurer la 2FA TOTP'}
                    </span>
                  </Button>
                </div>
              )}

              {!user.totpEnabled && totpSetup && (
                <form onSubmit={handleEnableTotp} className="space-y-4">
                  <div className="rounded-2xl border border-line bg-surface-low p-4 space-y-3">
                    <p className="text-xs font-semibold text-body">
                      1. Ajoutez cette clé secrète dans votre application Authenticator :
                    </p>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-card px-3 py-2">
                      <code
                        data-testid="totp-secret-value"
                        className="text-xs font-mono font-bold tracking-wider text-body break-all"
                      >
                        {totpSetup.secret}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopySecret}
                        aria-label="Copier la clé secrète TOTP"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-high hover:text-body"
                      >
                        {copiedSecret ? (
                          <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-muted break-all">
                      URI otpauth : <code className="font-mono">{totpSetup.otpauthUrl}</code>
                    </p>
                  </div>

                  <Input
                    label="2. Saisissez le code à 6 chiffres généré pour confirmer"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) =>
                      setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    required
                  />

                  <div className="flex items-center gap-2 justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setTotpSetup(null);
                        setTotpCode('');
                      }}
                    >
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      disabled={totpBusy || totpCode.length !== 6}
                    >
                      {totpBusy ? 'Validation...' : 'Activer la 2FA'}
                    </Button>
                  </div>
                </form>
              )}

              {user.totpEnabled && (
                <form onSubmit={handleDisableTotp} className="space-y-4">
                  <p className="text-sm text-muted">
                    Votre compte est protégé par TOTP. Pour désactiver cette protection, confirmez votre mot de passe.
                  </p>
                  <Input
                    label="Mot de passe du compte"
                    type="password"
                    autoComplete="current-password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    required
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="danger"
                      disabled={totpBusy || !disablePassword}
                    >
                      {totpBusy ? 'Désactivation...' : 'Désactiver la 2FA'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Section dédiée Apple Shortcuts (Sprint 8) */}
      <ShortcutTokensCard initialTokens={initialShortcutTokens} />

      {/* Rappels, Export des données & Apple Santé (Sprint 13) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <RemindersCard initialReminders={initialReminders} />
        <div className="space-y-6">
          <DataExportCard />
          <AppleHealthCard />
        </div>
      </div>
    </div>
  );
}
