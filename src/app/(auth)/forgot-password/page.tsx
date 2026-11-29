import Link from 'next/link';
import { Badge, Card, CardDescription, CardHeader, CardTitle, Input } from '@/components/ui';

export default function ForgotPasswordPlaceholderPage() {
  return (
    <Card padding="lg">
      <CardHeader>
        <div>
          <Badge variant="secondary" className="mb-2">
            Sprint 7 — Placeholder
          </Badge>
          <CardTitle>Mot de passe oublié</CardTitle>
          <CardDescription>
            Le flux de réinitialisation sera implémenté au Sprint 7 selon le périmètre validé.
          </CardDescription>
        </div>
      </CardHeader>
      <div className="space-y-4">
        <Input label="Adresse e-mail" type="email" placeholder="vous@exemple.fr" disabled />
        <div className="flex items-center justify-between text-xs pt-2">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Retour à la connexion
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
