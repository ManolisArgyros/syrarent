export default async function handler(req, res) {

    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'POST') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    const url = process.env.SUPABASE_URL;
    const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
    const secret = process.env.SUPABASE_SECRET_KEY;

    try {
        const { email, password } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                error: 'Email and password required'
            });
        }

        const auth = await fetch(
            `${url}/auth/v1/token?grant_type=password`,
            {
                method: 'POST',
                headers: {
                    apikey: publishable,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            }
        );

        if (!auth.ok) {
            return res.status(401).json({
                error: 'Login failed'
            });
        }

        const session = await auth.json();

        const check = await fetch(
            `${url}/rest/v1/admin_users?user_id=eq.${session.user.id}&active=eq.true&select=role`,
            {
                headers: {
                    apikey: secret
                }
            }
        );

        if (!check.ok) {
            return res.status(502).json({
                error: 'Authorization check failed'
            });
        }

        const admins = await check.json();

        if (!admins.some(a => a.role === 'admin')) {
            return res.status(403).json({
                error: 'Access denied'
            });
        }

        const maxAge = Math.min(session.expires_in || 3600, 3600);

        res.setHeader(
            'Set-Cookie',
            `__Host-admin_session=${encodeURIComponent(session.access_token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`
        );

        return res.status(200).json({
            success: true
        });

    } catch (error) {
        return res.status(500).json({
            error: 'Server error'
        });
    }
}