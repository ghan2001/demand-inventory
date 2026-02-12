const express = require('express');
const router = express.Router();
const db = require('../db');
const { checkRole } = require('../middleware/auth');

// Get all permissions grouped by resource
router.get('/', checkRole(['admin']), async (req, res) => {
    try {
        const [permissions] = await db.query(`
            SELECT 
                id,
                resource,
                action,
                description
            FROM permissions
            ORDER BY resource, action
        `);

        // Group by resource
        const grouped = permissions.reduce((acc, perm) => {
            if (!acc[perm.resource]) {
                acc[perm.resource] = [];
            }
            acc[perm.resource].push({
                id: perm.id,
                action: perm.action,
                description: perm.description
            });
            return acc;
        }, {});

        res.json(grouped);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
