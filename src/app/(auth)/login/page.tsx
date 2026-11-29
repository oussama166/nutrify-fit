import Link from 'next/link';
import { Badge, Card, CardDescription, CardHeader, CardTitle, Input } from '@/components/ui';

export default function LoginPlaceholderPage() {
  return (
    <Card padding="lg">
      <CardHeader>
        <div>
          <Badge variant="secondary" className="mb-2">
            Sprint 7 — Placeholder
          </Badge>
          <CardTitle>Connexion NutriFit</CardTitle>
          <CardDescription>
            L’authentification par cookie signé (jose + bcryptjs) sera activée au Sprint 7.
          </CardDescription>
        </div>
      </CardHeader>
      <div className="space-y-4">
        <Input label="Adresse e-mail" type="email" placeholder="vous@exemple.fr" disabled />
        <Input label="Mot de passe" type="password" placeholder="••••••••" disabled />
        <div className="flex items-center justify-between text-xs pt-2">
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Créer un compte
          </Link>
          <Link href="/forgot-password" className="font-semibold text-muted hover:text-body">
            Mot de passe oublié ?
          </Link>
        </div>
        <Link
          href="/"
          className="inline-flex h-10 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
        >
          Retour au tableau de bord
        </Link>
      </div>
    </Card>
  );
}
