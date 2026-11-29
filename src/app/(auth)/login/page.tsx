import { LoginClient } from '@/components/features/auth/LoginClient';
import { DEMO_USER_EMAIL, DEMO_USER_PASSWORD } from '../../../../prisma/seed';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const isLocalDevOrTest = process.env.VERCEL !== '1';

  return (
    <LoginClient
      nextPath={params.next}
      showDemoHint={isLocalDevOrTest}
      demoEmail={DEMO_USER_EMAIL}
      demoPassword={isLocalDevOrTest ? DEMO_USER_PASSWORD : ''}
    />
  );
}
