const db = require('../db');

// Cache for role permissions (refresh every 5 minutes)
let permissionsCache = {};
let lastCacheUpdate = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const loadPermissionsCache = async () => {
    try {
        const [results] = await db.query(`
            SELECT 
                r.name as role_name,
                p.resource,
                p.action
            FROM roles r
            JOIN role_permissions rp ON r.id = rp.role_id
            JOIN permissions p ON rp.permission_id = p.id
        `);

        const cache = {};
        results.forEach(row => {
            if (!cache[row.role_name]) {
                cache[row.role_name] = {};
            }
            if (!cache[row.role_name][row.resource]) {
                cache[row.role_name][row.resource] = new Set();
            }
            cache[row.role_name][row.resource].add(row.action);
        });

        permissionsCache = cache;
        lastCacheUpdate = Date.now();
    } catch (err) {
        console.error('Error loading permissions cache:', err);
    }
};

// Check if user has permission (dynamic from database)
const checkPermission = async (userRole, resource, action) => {
    // Refresh cache if needed
    if (Date.now() - lastCacheUpdate > CACHE_DURATION) {
        await loadPermissionsCache();
    }

    const normalizedRole = userRole.toLowerCase();
    return permissionsCache[normalizedRole]?.[resource]?.has(action) || false;
};

const checkRole = (allowedRoles) => {
    return (req, res, next) => {
        const userRole = req.headers['x-user-role'];

        if (!userRole) {
            return res.status(401).json({ error: 'Unauthorized: No user role provided' });
        }

        const normalizedUserRole = userRole.toLowerCase();
        const normalizedAllowedRoles = allowedRoles.map(r => r.toLowerCase());

        if (normalizedAllowedRoles.includes(normalizedUserRole)) {
            next();
        } else {
            res.status(403).json({ error: `Forbidden: Access denied for ${userRole}` });
        }
    };
};

// Advanced permission check (for specific resource/action)
const requirePermission = (resource, action) => {
    return async (req, res, next) => {
        const userRole = req.headers['x-user-role'];

        if (!userRole) {
            return res.status(401).json({ error: 'Unauthorized: No user role provided' });
        }

        const hasPermission = await checkPermission(userRole, resource, action);

        if (hasPermission) {
            next();
        } else {
            res.status(403).json({ error: `Forbidden: ${userRole} cannot ${action} ${resource}` });
        }
    };
};

// Initialize cache on module load
loadPermissionsCache();

module.exports = { checkRole, requirePermission, loadPermissionsCache };
