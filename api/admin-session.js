export default async function handler(req, res) {

    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'POST') {

        if (req.body?.action !== 'logout') {
            return res.status(400).json({
                error: 'Invalid action'
            });
        }

        res.setHeader(
            'Set-Cookie',
            '__Host-admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'
        );

        return res.status(200).json({
            success: true
        });
    }

    if (req.method !== 'GET') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    const url = process.env.SUPABASE_URL;
    const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
    const secret = process.env.SUPABASE_SECRET_KEY;

    try {
        const cookie = (req.headers.cookie || '')
            .split(';')
            .map(c => c.trim())
            .find(c => c.startsWith('__Host-admin_session='));

        if (!cookie) {
            return res.status(401).json({
                error: 'Not authenticated'
            });
        }

        const token = decodeURIComponent(
            cookie.substring('__Host-admin_session='.length)
        );

        const auth = await fetch(
            `${url}/auth/v1/user`,
            {
                headers: {
                    apikey: publishable,
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!auth.ok) {
            return res.status(401).json({
                error: 'Invalid session'
            });
        }

        const user = await auth.json();

        const check = await fetch(
            `${url}/rest/v1/admin_users?user_id=eq.${user.id}&active=eq.true&select=role`,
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

        return res.status(200).json({
            email: user.email,
            role: 'admin'
        });

    } catch (error) {
        return res.status(500).json({
            error: 'Server error'
        });
    }
}