import { createHmac, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, error) => res.status(status).json({ error });
    if (req.method !== 'POST') return fail(405, 'Method not allowed');
    const url = process.env.SUPABASE_URL;
    const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !publishable || !secret) return fail(503, 'Login unavailable');
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' ||
        email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        !password.length || password.length > 1024) return fail(400, 'Invalid email or password');
    // Vercel overwrites X-Forwarded-For for direct deployments. No untrusted fallback.
    const ip = req.headers['x-forwarded-for'];
    if (typeof ip !== 'string' || !isIP(ip.trim())) return fail(503, 'Login unavailable');
    const hash = createHmac('sha256', secret).update('admin-login:' + ip.trim()).digest('hex');
    const id = randomUUID();
    const db = (path, options = {}) => fetch(`${url}/rest/v1/${path}`, {
        ...options, headers: { apikey: secret, 'Content-Type': 'application/json', ...options.headers },
        signal: AbortSignal.timeout(8000)
    });
    try {
        const guard = await db('rpc/admin_login_reserve', {
            method: 'POST', body: JSON.stringify({p_hash: hash, p_id: id})
        });
        if (!guard.ok) return fail(503, 'Login unavailable');
        const wait = await guard.json();
        if (!Number.isInteger(wait) || wait < 0) return fail(503, 'Login unavailable');
        if (wait > 0) {
            res.setHeader('Retry-After', String(wait));
            return fail(429, 'Too many login attempts. Try again later.');
        }
        const auth = await fetch(`${url}/auth/v1/token?grant_type=password`, {
            method: 'POST', headers: { apikey: publishable, 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password }), signal: AbortSignal.timeout(8000)
        });
        if (auth.status === 429) return fail(429, 'Too many login attempts. Try again later.');
        if (!auth.ok) return fail(auth.status >= 500 ? 503 : 401, 'Login failed');
        const session = await auth.json();
        const check = await db(`admin_users?user_id=eq.${encodeURIComponent(session.user.id)}&active=eq.true&select=role`);
        if (!check.ok) return fail(502, 'Authorization check failed');
        const admins = await check.json();
        if (!admins.some(a => a.role === 'admin')) return fail(403, 'Access denied');
        // Remove only this successful attempt, never other failed or pending attempts.
        const cleanup = await db(`admin_login_attempts?attempt_id=eq.${id}&ip_hash=eq.${hash}`, {method:'DELETE'});
        if (!cleanup.ok) return fail(503, 'Login unavailable');
        const maxAge = Math.min(session.expires_in || 3600, 3600);
        res.setHeader('Set-Cookie', `__Host-admin_session=${encodeURIComponent(session.access_token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`);
        return res.status(200).json({ success: true });
    } catch {
        return fail(503, 'Login unavailable');
    }
}
