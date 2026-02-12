const express = require('express');
const router = express.Router();
const db = require('../db');
const { checkRole, loadPermissionsCache } = require('../middleware/auth');

// Get all roles with their permissions
router.get('/', checkRole(['admin']), async (req, res) => {
    try {
        const [roles] = await db.query(`
            SELECT 
                r.id,
                r.name,
                r.description,
                r.created_at,
                GROUP_CONCAT(
                    CONCAT(p.resource, ':', p.action) 
                    ORDER BY p.resource, p.action
                ) as permissions
            FROM roles r
            LEFT JOIN role_permissions rp ON r.id = rp.role_id
            LEFT JOIN permissions p ON rp.permission_id = p.id
            GROUP BY r.id
            ORDER BY r.id
        `);

        // Parse permissions into structured format
        const rolesWithPermissions = roles.map(role => ({
            ...role,
            permissions: role.permissions ? role.permissions.split(',').map(perm => {
                const [resource, action] = perm.split(':');
                return { resource, action };
            }) : []
        }));

        res.json(rolesWithPermissions);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get specific role by ID
router.get('/:id', checkRole(['admin']), async (req, res) => {
    try {
        const [roles] = await db.query(`
            SELECT 
                r.id,
                r.name,
                r.description,
                r.created_at
            FROM roles r
            WHERE r.id = ?
        `, [req.params.id]);

        if (roles.length === 0) {
            return res.status(404).json({ message: 'Role not found' });
        }

        const [permissions] = await db.query(`
            SELECT p.id, p.resource, p.action, p.description
            FROM permissions p
            JOIN role_permissions rp ON p.id = rp.permission_id
            WHERE rp.role_id = ?
            ORDER BY p.resource, p.action
        `, [req.params.id]);

        res.json({
            ...roles[0],
            permissions
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update permissions for a role
router.put('/:id/permissions', checkRole(['admin']), async (req, res) => {
    const { permissionIds } = req.body;

    if (!Array.isArray(permissionIds)) {
        return res.status(400).json({ error: 'permissionIds must be an array' });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Remove all existing permissions for this role
        await connection.query('DELETE FROM role_permissions WHERE role_id = ?', [req.params.id]);

        // Insert new permissions
        if (permissionIds.length > 0) {
            const values = permissionIds.map(permId => [req.params.id, permId]);
            await connection.query(
                'INSERT INTO role_permissions (role_id, permission_id) VALUES ?',
                [values]
            );
        }

        await connection.commit();

        // Refresh the backend permission cache immediately
        await loadPermissionsCache();

        res.json({ message: 'Permissions updated successfully' });
    } catch (err) {
        if (connection) await connection.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
