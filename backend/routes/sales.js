const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Get all sales with pagination
router.get('/', requirePermission('sales', 'view'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const search = req.query.search || '';
        const startDate = req.query.startDate;
        const endDate = req.query.endDate;
        const params = [];
        let whereClause = '';

        if (search) {
            whereClause = ' WHERE p.name LIKE ? OR p.sku LIKE ?';
            params.push(`%${search}%`, `%${search}%`);
        }

        if (startDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' s.sale_date >= ?';
            params.push(`${startDate} 00:00:00`);
        }

        if (endDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' s.sale_date <= ?';
            params.push(`${endDate} 23:59:59`);
        }

        const [countResult] = await db.query('SELECT COUNT(*) as total FROM sales s JOIN products p ON s.product_id = p.id' + whereClause, params);
        const total = countResult[0].total;

        const query = `
            SELECT s.*, p.name as product_name, p.sku 
            FROM sales s 
            JOIN products p ON s.product_id = p.id 
            ${whereClause}
            ORDER BY s.id DESC
            LIMIT ? OFFSET ?
        `;
        const [results] = await db.query(query, [...params, limit, offset]);

        res.json({
            data: results,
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

// Record new sale with inventory validation
router.post('/', requirePermission('sales', 'add'), async (req, res) => {
    const { product_id, quantity, total_price } = req.body;
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Check available inventory quantity
        const [inventoryResults] = await connection.query('SELECT quantity FROM inventory WHERE product_id = ?', [product_id]);

        if (inventoryResults.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Product not found in inventory' });
        }

        const availableQuantity = inventoryResults[0].quantity;

        // Validate: sale quantity should not exceed available quantity
        if (quantity > availableQuantity) {
            await connection.rollback();
            return res.status(400).json({
                error: `Cannot sell ${quantity} units. Only ${availableQuantity} units available in stock.`,
                availableQuantity: availableQuantity
            });
        }

        // 2. Insert Sale
        const [result] = await connection.query('INSERT INTO sales (product_id, quantity, total_price) VALUES (?, ?, ?)', [product_id, quantity, total_price]);
        const saleId = result.insertId;

        // 3. Update Inventory
        await connection.query('UPDATE inventory SET quantity = quantity - ? WHERE product_id = ?', [quantity, product_id]);

        await connection.commit();
        res.status(201).json({ message: 'Sale recorded and inventory updated', id: saleId });
    } catch (err) {
        if (connection) await connection.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
