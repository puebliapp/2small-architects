// Signed admin session. Uses Web Crypto so it works both in the middleware (edge) and in Node.
export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE = 60 * 60 * 24; // 1 day, in seconds

const encoder = new TextEncoder();

async function hmac(message: string, secret: string) {
    const key = await crypto.subtle.importKey(
        'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
    return Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, '0')).join('');
}

// Compares every character so the response time doesn't reveal how much matched
function safeEqual(a: string, b: string) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export async function isValidPassword(password: unknown) {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || typeof password !== 'string' || !password) return false;
    return safeEqual(await hmac('login', password), await hmac('login', expected));
}

// Changing ADMIN_PASSWORD invalidates every existing session
export async function createSessionToken() {
    const secret = process.env.ADMIN_PASSWORD;
    if (!secret) throw new Error('ADMIN_PASSWORD is not configured');
    const expires = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
    return `${expires}.${await hmac(`session:${expires}`, secret)}`;
}

export async function isValidSession(token: string | undefined) {
    const secret = process.env.ADMIN_PASSWORD;
    if (!secret || !token) return false;
    const [expires, signature] = token.split('.');
    if (!/^\d+$/.test(expires) || !signature) return false;
    if (Number(expires) < Date.now() / 1000) return false;
    return safeEqual(signature, await hmac(`session:${expires}`, secret));
}
