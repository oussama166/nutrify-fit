import Link from 'next/link';
import { ArrowLeft, Info, KeyRound, Settings } from 'lucide-react';
import { Badge, Card, CardDescription, CardHeader } from '@/components/ui';

export default function ForgotPasswordPage() {
  return (
    <div className="max-w-md mx-auto">
      <Card padding="lg" className="shadow-ambient space-y-5">
        <CardHeader>
          <div className="space-y-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <Badge variant="secondary" className="mb-1.5">
                MVP local · Sans envoi d’e-mail
              </Badge>
              <h1 className="text-2xl font-bold tracking-tight text-body">
                Mot de passe oublié
              </h1>
              <CardDescription className="mt-1">
                Aucun fournisseur d’e-mail transactionnel (SMTP / Resend) n’est branché dans ce MVP.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="rounded-2xl border border-line bg-surface-low p-4 space-y-2 text-sm text-muted">
          <p className="flex items-center gap-2 font-semibold text-body">
            <Info className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            Comment changer ou récupérer votre accès ?
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed">
            <li>
              Si vous êtes déjà connecté sur un appareil, modifiez directement votre mot de passe depuis{' '}
              <Link href="/settings" className="font-semibold text-primary hover:underline">
                Paramètres &amp; Sécurité
              </Link>
              .
            </li>
            <li>
              En environnement personnel auto-hébergé, une réinitialisation manuelle doit être effectuée
              côté administrateur de la base de données (ou en ré-exécutant le seed pour le compte démo).
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Retour à la connexion</span>
          </Link>
          <Link
            href="/settings"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface-card px-5 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
          >
            <Settings className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>Aller aux paramètres (si connecté)</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
