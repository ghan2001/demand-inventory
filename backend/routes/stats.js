const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Get order stats grouped by Month and Year
router.get('/orders-by-period', requirePermission('dashboard', 'view'), async (req, res) => {
    try {
        const customerName = req.query.customer_name;
        const userRole = req.headers['x-user-role']?.toLowerCase();
        const userName = req.headers['x-user-name'];

        let query = `
            SELECT 
                DATE_FORMAT(created_at, '%Y-%m') as period,
                COUNT(*) as order_count,
                SUM(total_amount) as total_amount
            FROM orders
        `;
        let params = [];

        // If it's a customer, enforce filtering by their own name
        if (userRole === 'customer' && userName) {
            query += ' WHERE customer_name = ?';
            params.push(userName);
        } else if (customerName) {
            // Admin can filter by any customer name
            query += ' WHERE customer_name = ?';
            params.push(customerName);
        }

        query += ' GROUP BY period ORDER BY period ASC';

        const [results] = await db.query(query, params);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
