'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  Input,
} from '@/components/ui';

export interface LoginClientProps {
  nextPath?: string;
  showDemoHint?: boolean;
  demoEmail?: string;
  demoPassword?: string;
}

function sanitizeNextPath(nextPath?: string): string {
  if (!nextPath) return '/';
  if (nextPath.startsWith('/') && !nextPath.startsWith('//')) {
    return nextPath;
  }
  return '/';
}

export function LoginClient({
  nextPath,
  showDemoHint = false,
  demoEmail = 'demo@nutrifit.local',
  demoPassword = '',
}: LoginClientProps) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath);

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [rememberMe, setRememberMe] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const [step, setStep] = React.useState<'credentials' | '2fa'>('credentials');
  const [pendingEmail, setPendingEmail] = React.useState('');
  const [totpCode, setTotpCode] = React.useState('');

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? 'Connexion impossible. Vérifiez vos identifiants.');
        return;
      }

      if (data.requires2fa) {
        setPendingEmail(data.email ?? email);
        setTotpCode('');
        setStep('2fa');
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTotpSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? 'Code de vérification invalide.');
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError('Erreur réseau lors de la vérification 2FA.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleFillDemo() {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
      {/* Colonne éditoriale desktop (référence Stitch connexion_nutrifit) */}
      <section
        aria-label="Présentation NutriFit"
        className="hidden lg:flex lg:col-span-6 flex-col justify-between rounded-3xl bg-gradient-to-br from-primary via-primary to-emerald-800 p-8 text-on-primary shadow-ambient relative overflow-hidden"
      >
        <div className="space-y-4 relative z-10">
          <Badge className="bg-white/15 text-white border border-white/25">
            Vitality Core · Espace personnel
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
            Suivez votre nutrition, vos séances et votre progression en toute confidentialité.
          </h2>
          <p className="text-sm text-emerald-50/90 leading-relaxed max-w-md">
            Chaque compte NutriFit dispose d’un espace isolé avec calculs nutritionnels déterministes,
            historique figé par snapshot et sessions sécurisées par cookie signé.
          </p>
        </div>

        <ul className="space-y-3 mt-8 relative z-10">
          {[
            'Calculs déterministes calories, macros, hydratation et poids',
            'Isolation stricte des données par compte utilisateur',
            'Double authentification TOTP optionnelle (compatible Authenticator)',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm text-emerald-50">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-200" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 pt-5 border-t border-white/15 flex items-center justify-between text-xs text-emerald-100/90 relative z-10">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Cookie HttpOnly signé (HS256)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            MVP personnel
          </span>
        </div>
      </section>

      {/* Formulaire connexion / 2FA */}
      <div className="lg:col-span-6 flex items-center justify-center">
        <Card padding="lg" className="w-full max-w-md shadow-ambient">
          {step === 'credentials' ? (
            <>
              <CardHeader>
                <div className="space-y-1.5">
                  <Badge variant="primary" className="mb-1">
                    Espace sécurisé
                  </Badge>
                  <h1 className="text-2xl font-bold tracking-tight text-body">
                    Connexion à NutriFit
                  </h1>
                  <CardDescription>
                    Accédez à votre journal nutritionnel, vos entraînements et vos statistiques.
                  </CardDescription>
                </div>
              </CardHeader>

              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger"
                  >
                    {error}
                  </div>
                )}

                <Input
                  label="Adresse e-mail"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="vous@exemple.fr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <div className="relative">
                  <Input
                    label="Mot de passe"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? 'Masquer le mot de passe'
                        : 'Afficher le mot de passe'
                    }
                    className="absolute right-3 top-[34px] flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-body"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                  <label className="inline-flex items-center gap-2 text-muted cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-line accent-primary"
                    />
                    <span>Rester connecté (30 jours)</span>
                  </label>
                  <Link
                    href="/forgot-password"
                    className="font-semibold text-primary hover:underline"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={submitting || !email.trim() || !password}
                >
                  {submitting ? 'Connexion en cours...' : 'Se connecter'}
                </Button>
              </form>

              {showDemoHint && demoPassword && (
                <div className="mt-5 rounded-2xl border border-line bg-surface-low p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-body">
                      <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Compte de démonstration local
                    </span>
                    <Badge variant="secondary">Données fictives</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    E-mail : <code className="font-mono text-body">{demoEmail}</code>
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={handleFillDemo}
                  >
                    Remplir le compte démo
                  </Button>
                </div>
              )}

              <p className="mt-6 text-center text-sm text-muted">
                Pas encore de compte ?{' '}
                <Link
                  href="/register"
                  className="font-semibold text-primary hover:underline"
                >
                  Créer un compte
                </Link>
              </p>
            </>
          ) : (
            <>
              <CardHeader>
                <div className="space-y-1.5">
                  <Badge variant="primary" className="mb-1 inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Vérification 2FA (TOTP)
                  </Badge>
                  <h1 className="text-2xl font-bold tracking-tight text-body">
                    Entrez votre code à 6 chiffres
                  </h1>
                  <CardDescription>
                    Ouvrez votre application d’authentification pour le compte{' '}
                    <span className="font-semibold text-body">{pendingEmail}</span>.
                  </CardDescription>
                </div>
              </CardHeader>

              <form onSubmit={handleTotpSubmit} className="space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger"
                  >
                    {error}
                  </div>
                )}

                <Input
                  label="Code TOTP (6 chiffres)"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                />

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={submitting || totpCode.length !== 6}
                >
                  {submitting ? 'Vérification...' : 'Valider le code'}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setStep('credentials');
                    setError(null);
                  }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Revenir à la connexion</span>
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
