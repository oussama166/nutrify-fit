import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from '@/components/ui';

export interface PlaceholderPageProps {
  title: string;
  subtitle: string;
  sprintLabel: string;
  icon: React.ReactNode;
  plannedFeatures: string[];
}

export function PlaceholderPage({
  title,
  subtitle,
  sprintLabel,
  icon,
  plannedFeatures,
}: PlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Badge variant="secondary">{sprintLabel}</Badge>
            <Badge variant="neutral">Route placeholder</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-body">
            {title}
          </h1>
          <p className="text-sm text-muted mt-1">{subtitle}</p>
        </div>

        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface-card px-4 text-sm font-semibold text-body hover:bg-surface-low transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Retour au tableau de bord</span>
        </Link>
      </div>

      <EmptyState
        icon={icon}
        title={`Module « ${title} » prêt pour ${sprintLabel}`}
        description="La route, la navigation responsive et les tokens Vitality Core sont en place. L'interface métier complète et la persistance Prisma seront livrées dans le sprint dédié."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Périmètre planifié</CardTitle>
              <CardDescription>
                Fonctionnalités prévues d’après les écrans Stitch
              </CardDescription>
            </div>
          </CardHeader>
          <ul className="space-y-2 text-sm text-muted">
            {plannedFeatures.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-accent"
                  aria-hidden="true"
                />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Aperçu état de chargement</CardTitle>
              <CardDescription>
                Composant Skeleton du design system Vitality Core
              </CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-3">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-12 w-full" rounded="xl" />
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-16 w-full" rounded="xl" />
              <Skeleton className="h-16 w-full" rounded="xl" />
              <Skeleton className="h-16 w-full" rounded="xl" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
