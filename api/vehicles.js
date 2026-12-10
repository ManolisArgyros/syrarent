export default async function handler(req, res) {

    if (req.method !== 'GET') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!url || !key) {
        return res.status(500).json({
            error: 'Missing server configuration'
        });
    }

    try {
        const response = await fetch(
            `${url}/rest/v1/vehicles?select=id,brand,model,transmission,fuel_type,seats,doors,air_condition,image_url,vehicle_categories(name,vehicle_type)&status=eq.active&order=id`,
            {
                headers: {
                    apikey: key,
                    Accept: 'application/json'
                }
            }
        );

        if (!response.ok) {
            return res.status(502).json({
                error: 'Database request failed'
            });
        }

        const vehicles = await response.json();

        return res.status(200).json(vehicles);

    } catch (error) {
        return res.status(500).json({
            error: 'Unable to load vehicles'
        });
    }
}