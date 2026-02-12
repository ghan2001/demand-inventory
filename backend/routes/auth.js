const express = require('express');
const router = express.Router();
const db = require('../db');

// Login endpoint
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        // Query user from database
        const [results] = await db.query('SELECT id, username, role, image_url FROM users WHERE username = ? AND password = ?', [username, password]);

        if (results.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const user = results[0];

        // Fetch user permissions based on their role
        const [permResults] = await db.query(`
            SELECT p.resource, p.action 
            FROM permissions p
            JOIN role_permissions rp ON p.id = rp.permission_id
            JOIN roles r ON rp.role_id = r.id
            WHERE r.name = ?
        `, [user.role]);

        const permissions = permResults.map(p => `${p.resource}:${p.action}`);

        res.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                image_url: user.image_url,
                permissions: permissions
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get current user (for checking if logged in)
router.get('/me', (req, res) => {
    res.json({ message: 'Auth check endpoint' });
});

// Logout endpoint
router.post('/logout', (req, res) => {
    res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
