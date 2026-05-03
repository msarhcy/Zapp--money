const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

// Middleware to validate Supabase JWT
const authMiddleware = async (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];

    if (!token) return res.status(401).send('Unauthorized: No token provided');

    try {
        const { data, error } = await supabase.auth.api.getUser(token);
        if (error || !data) return res.status(401).send('Unauthorized: Invalid token');

        req.user = data;  // Attach user data to request
        next();  // Proceed to the next middleware
    } catch (err) {
        return res.status(500).send('Server Error');
    }
};

module.exports = authMiddleware;