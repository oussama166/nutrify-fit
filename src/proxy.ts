import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';

const PUBLIC_AUTH_PAGES = new Set(['/login', '/register', '/forgot-password']);
const REDIRECT_WHEN_AUTHED = new Set(['/login', '/register']);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Routes API publiques (santé, authentification, et API Shortcuts authentifiée par Bearer)
  if (
    pathname === '/api/health' ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/v1/shortcut/')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Protection des API métier privées
  if (pathname.startsWith('/api/')) {
    if (!session) {
      return NextResponse.json(
        { error: 'Authentification requise.' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Pages publiques d'authentification
  if (PUBLIC_AUTH_PAGES.has(pathname)) {
    if (session && REDIRECT_WHEN_AUTHED.has(pathname)) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  // Toutes les autres pages de l'application sont privées
  if (!session) {
    const loginUrl = new URL('/login', request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath && nextPath !== '/') {
      loginUrl.searchParams.set('next', nextPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
