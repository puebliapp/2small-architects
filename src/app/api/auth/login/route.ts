import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, isValidPassword } from '@/lib/auth';

export async function POST(req: NextRequest) {
    const body = await req.json().catch(() => null);

    if (await isValidPassword(body?.password)) {
        const response = NextResponse.json({ success: true });
        response.cookies.set(SESSION_COOKIE, await createSessionToken(), {
            httpOnly: true,
            path: '/',
            maxAge: SESSION_MAX_AGE,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
        });
        return response;
    }

    return NextResponse.json({ success: false }, { status: 401 });
}
