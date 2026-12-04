import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/db/prisma';
import {
  isUnauthorizedError,
  requireApiUserId,
  unauthorizedResponse,
} from '@/lib/auth/current-user';
import { onboardingDiagnosticSchema } from '@/lib/validation/onboarding';
import { createOnboardingService } from '@/lib/services/onboarding-service';

export async function GET() {
  try {
    const userId = await requireApiUserId();
    const state = await createOnboardingService(getPrisma(), userId).getState();
    return NextResponse.json(state);
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('GET /api/onboarding error:', error);
    return NextResponse.json(
      { error: 'Impossible de charger votre bilan.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireApiUserId();
    const body = await request.json().catch(() => null);
    const parsed = onboardingDiagnosticSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            'Certaines informations du bilan sont invalides.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const result = await createOnboardingService(
      getPrisma(),
      userId
    ).saveAndApplyPlan(parsed.data);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (isUnauthorizedError(error)) return unauthorizedResponse();
    console.error('POST /api/onboarding error:', error);
    return NextResponse.json(
      { error: 'Impossible d’enregistrer votre diagnostic.' },
      { status: 500 }
    );
  }
}
