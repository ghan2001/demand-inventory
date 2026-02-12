const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');
const { checkAndNotifyLowStock } = require('../utils/notifier');

// Get inventory with product details (Paginated)
router.get('/', requirePermission('inventory', 'view'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const search = req.query.search || '';
        const params = [];
        let whereClause = '';

        if (search) {
            whereClause = ' WHERE p.name LIKE ? OR p.sku LIKE ?';
            params.push(`%${search}%`, `%${search}%`);
        }

        const [countResult] = await db.query('SELECT COUNT(*) as total FROM inventory i JOIN products p ON i.product_id = p.id' + whereClause, params);
        const total = countResult[0].total;

        const query = `
            SELECT i.*, p.name as product_name, p.sku, p.price 
            FROM inventory i 
            JOIN products p ON i.product_id = p.id
            ${whereClause}
            ORDER BY i.id DESC
            LIMIT ? OFFSET ?
        `;
        const [results] = await db.query(query, [...params, limit, offset]);

        // Add low stock flag
        const data = results.map(item => ({
            ...item,
            low_stock: item.quantity < 10
        }));

        res.json({
            data,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get low stock alerts specifically
router.get('/alerts', async (req, res) => {
    try {
        const query = `
            SELECT i.*, p.name as product_name 
            FROM inventory i 
            JOIN products p ON i.product_id = p.id 
            WHERE i.quantity < 10
        `;
        const [results] = await db.query(query);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get single inventory item
router.get('/:id', async (req, res) => {
    try {
        const query = `
            SELECT i.*, p.name as product_name, p.sku, p.price 
            FROM inventory i 
            JOIN products p ON i.product_id = p.id
            WHERE i.id = ?
        `;
        const [results] = await db.query(query, [req.params.id]);
        if (results.length === 0) return res.status(404).json({ error: 'Item not found' });
        res.json(results[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update inventory stock level
router.put('/:id', requirePermission('inventory', 'update'), async (req, res) => {
    const { quantity } = req.body;
    try {
        await db.query('UPDATE inventory SET quantity = ? WHERE id = ?', [quantity, req.params.id]);

        // Fetch product name for alert
        const [results] = await db.query(
            'SELECT p.name FROM products p JOIN inventory i ON p.id = i.product_id WHERE i.id = ?',
            [req.params.id]
        );
        if (results.length > 0) {
            checkAndNotifyLowStock(quantity, { name: results[0].name });
        }

        res.json({ message: 'Inventory updated' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
