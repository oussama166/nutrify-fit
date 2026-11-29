'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  Input,
} from '@/components/ui';
import type { GoalPreset } from '@/lib/validation/auth';
import { cn } from '@/lib/cn';

const GOAL_OPTIONS: Array<{
  value: GoalPreset;
  title: string;
  subtitle: string;
}> = [
  {
    value: 'balanced',
    title: 'Équilibre',
    subtitle: '2 200 kcal · 140 g P',
  },
  {
    value: 'cut',
    title: 'Déficit modéré',
    subtitle: '1 850 kcal · 150 g P',
  },
  {
    value: 'bulk',
    title: 'Prise de masse',
    subtitle: '2 700 kcal · 165 g P',
  },
];

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  barClass: string;
} {
  if (!password) return { score: 0, label: '', barClass: 'bg-line' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 25, label: 'Faible', barClass: 'bg-danger' };
  if (score === 2) return { score: 50, label: 'Correct', barClass: 'bg-tertiary-accent' };
  if (score === 3) return { score: 75, label: 'Bon', barClass: 'bg-primary-accent' };
  return { score: 100, label: 'Robuste', barClass: 'bg-primary' };
}

export function RegisterClient() {
  const router = useRouter();
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [goalPreset, setGoalPreset] = React.useState<GoalPreset>('balanced');
  const [showPassword, setShowPassword] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const strength = getPasswordStrength(password);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          goalPreset,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? 'Impossible de créer le compte.');
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
      <section
        aria-label="Avantages d'un compte NutriFit"
        className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-3xl bg-gradient-to-br from-primary via-primary to-emerald-800 p-8 text-on-primary shadow-ambient"
      >
        <div className="space-y-4">
          <Badge className="bg-white/15 text-white border border-white/25">
            Démarrage rapide
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
            Créez votre journal santé personnel.
          </h2>
          <p className="text-sm text-emerald-50/90 leading-relaxed">
            Votre compte démarre vierge avec des objectifs entièrement personnalisables à tout moment.
          </p>
        </div>

        <ul className="space-y-3 mt-8">
          {[
            'Aucune donnée partagée avec les autres comptes',
            'Mot de passe chiffré côté serveur avec bcrypt',
            'Activation de la 2FA TOTP disponible dans Paramètres',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm text-emerald-50">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-200" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 pt-5 border-t border-white/15 flex items-center gap-2 text-xs text-emerald-100/90">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Vos données restent strictement privées et modifiables.</span>
        </div>
      </section>

      <div className="lg:col-span-7 flex items-center justify-center">
        <Card padding="lg" className="w-full max-w-lg shadow-ambient">
          <CardHeader>
            <div className="space-y-1.5">
              <Badge variant="primary" className="mb-1">
                Nouveau compte
              </Badge>
              <h1 className="text-2xl font-bold tracking-tight text-body">
                Créer un compte NutriFit
              </h1>
              <CardDescription>
                Configurez votre profil en moins d’une minute.
              </CardDescription>
            </div>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger"
              >
                {error}
              </div>
            )}

            <Input
              label="Nom complet"
              type="text"
              name="name"
              autoComplete="name"
              placeholder="Camille Dupont"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="Adresse e-mail"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="camille@exemple.fr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <Input
                  label="Mot de passe"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  placeholder="8 caractères minimum"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute right-2.5 top-[34px] flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-body"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <Input
                label="Confirmer le mot de passe"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Répéter le mot de passe"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            {password.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Robustesse du mot de passe</span>
                  <span className="font-semibold text-body">{strength.label}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-high overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all', strength.barClass)}
                    style={{ width: `${strength.score}%` }}
                  />
                </div>
              </div>
            )}

            <fieldset className="space-y-2 pt-1">
              <legend className="text-xs font-semibold text-body">
                Objectif nutritionnel initial (modifiable ensuite)
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GOAL_OPTIONS.map((option) => {
                  const selected = goalPreset === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setGoalPreset(option.value)}
                      aria-pressed={selected}
                      className={cn(
                        'rounded-2xl border p-3 text-left transition-colors cursor-pointer',
                        selected
                          ? 'border-primary bg-primary/10 text-body'
                          : 'border-line bg-surface-low text-muted hover:border-primary/40 hover:text-body'
                      )}
                    >
                      <p className="text-xs font-bold text-body">{option.title}</p>
                      <p className="text-[11px] text-muted mt-0.5">{option.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={
                submitting ||
                !name.trim() ||
                !email.trim() ||
                !password ||
                !confirmPassword
              }
            >
              {submitting ? 'Création du compte...' : 'Créer mon compte'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Déjà inscrit ?{' '}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Se connecter
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
