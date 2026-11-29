import { NextResponse } from 'next/server';
import {
  getClearedCookieOptions,
  PENDING_2FA_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session';

export async function POST(request: Request) {
  const response = NextResponse.json({ loggedOut: true });
  const cleared = getClearedCookieOptions(request);
  response.cookies.set(SESSION_COOKIE_NAME, '', cleared);
  response.cookies.set(PENDING_2FA_COOKIE_NAME, '', cleared);
  return response;
}
