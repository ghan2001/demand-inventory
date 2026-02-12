const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');
const { checkAndNotifyLowStock } = require('../utils/notifier');

// Get all orders with pagination
router.get('/', requirePermission('orders', 'view'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        const userRole = req.headers['x-user-role']?.toLowerCase();
        const userName = req.headers['x-user-name'];

        const search = req.query.search || '';
        const startDate = req.query.startDate;
        const endDate = req.query.endDate;
        let whereClause = '';
        let queryParams = [];

        if (userRole === 'customer' && userName) {
            whereClause = ' WHERE customer_name = ?';
            queryParams = [userName];
        }

        if (search) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' (order_code LIKE ? OR customer_name LIKE ?)';
            queryParams.push(`%${search}%`, `%${search}%`);
        }

        if (startDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' created_at >= ?';
            queryParams.push(`${startDate} 00:00:00`);
        }

        if (endDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' created_at <= ?';
            queryParams.push(`${endDate} 23:59:59`);
        }

        const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders' + whereClause, queryParams);
        const total = countResult[0].total;

        const [results] = await db.query(
            `SELECT * FROM orders ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [...queryParams, limit, offset]
        );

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

// Get order details
router.get('/:id', requirePermission('orders', 'view'), async (req, res) => {
    try {
        const userRole = req.headers['x-user-role']?.toLowerCase();
        const userName = req.headers['x-user-name'];

        const [orderResults] = await db.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
        if (orderResults.length === 0) return res.status(404).json({ message: 'Order not found' });

        const order = orderResults[0];

        // Security check: Customers can only view their own orders
        if (userRole === 'customer' && userName && order.customer_name !== userName) {
            return res.status(403).json({ error: 'Forbidden: You can only view your own orders' });
        }

        const [itemResults] = await db.query(
            `SELECT oi.*, p.name as product_name, p.sku 
             FROM order_items oi 
             JOIN products p ON oi.product_id = p.id 
             WHERE oi.order_id = ?`,
            [req.params.id]
        );

        res.json({
            ...orderResults[0],
            items: itemResults
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create a new order
router.post('/', requirePermission('orders', 'add'), async (req, res) => {
    const { customer_name, items, payment_method } = req.body;

    if (!customer_name || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Missing customer name or order items' });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        let totalAmount = 0;

        const stockErrors = [];
        // 1. Validate stock and calculate total
        for (const item of items) {
            const [productResults] = await connection.query(
                'SELECT p.id, p.name, p.price, i.quantity as stock FROM products p JOIN inventory i ON p.id = i.product_id WHERE p.id = ?',
                [item.product_id]
            );

            if (productResults.length === 0) {
                stockErrors.push(`Product with ID ${item.product_id} not found`);
                continue;
            }

            const product = productResults[0];
            if (product.stock < item.quantity) {
                stockErrors.push(`Insufficient stock for product ${product.name}. Available: ${product.stock}`);
            }

            totalAmount += product.price * item.quantity;
            item.price_at_time = product.price;
        }

        // Apply Offer Discount if present
        if (req.body.offer_id) {
            const [offerResults] = await connection.query(
                'SELECT * FROM offers WHERE id = ?',
                [req.body.offer_id]
            );

            if (offerResults.length > 0) {
                const offer = offerResults[0];
                // Basic validation (simplified)
                const now = new Date();
                const startDate = offer.start_date ? new Date(offer.start_date) : null;
                const endDate = offer.end_date ? new Date(offer.end_date) : null;

                let isValid = true;
                if (startDate && startDate > now) isValid = false;
                if (endDate && endDate < now) isValid = false;
                if (offer.min_amount && totalAmount < offer.min_amount) isValid = false;

                if (isValid) {
                    let discount = 0;
                    if (offer.discount_type === 'percentage') {
                        discount = totalAmount * (parseFloat(offer.discount_value) / 100);
                    } else {
                        discount = parseFloat(offer.discount_value);
                    }
                    totalAmount = Math.max(0, totalAmount - discount);
                }
            }
        }

        if (stockErrors.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                error: 'Stock Validation Failed',
                details: stockErrors
            });
        }

        // 2. Generate Order Code (ECOM/YYYYMMDD/000001)
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}${mm}${dd}`;

        // Get count of orders for today to determine sequence
        const [todayOrders] = await connection.query(
            'SELECT COUNT(*) as count FROM orders WHERE DATE(created_at) = CURDATE()'
        );
        const sequence = String(todayOrders[0].count + 1).padStart(6, '0');
        const orderCode = `ECOM/${dateStr}/${sequence}`;

        // 3. Insert into orders table
        const paymentStatus = payment_method === 'COD' ? 'pending' : 'paid';
        const [orderResult] = await connection.query(
            'INSERT INTO orders (order_code, customer_name, total_amount, status, payment_method, payment_status) VALUES (?, ?, ?, "completed", ?, ?)',
            [orderCode, customer_name, totalAmount, payment_method || 'UPI', paymentStatus]
        );
        const orderId = orderResult.insertId;

        // 3. Insert order items and update inventory
        for (const item of items) {
            await connection.query(
                'INSERT INTO order_items (order_id, product_id, quantity, price_at_time) VALUES (?, ?, ?, ?)',
                [orderId, item.product_id, item.quantity, item.price_at_time]
            );

            await connection.query(
                'UPDATE inventory SET quantity = quantity - ? WHERE product_id = ?',
                [item.quantity, item.product_id]
            );

            await connection.query(
                'INSERT INTO sales (product_id, quantity, total_price) VALUES (?, ?, ?)',
                [item.product_id, item.quantity, item.price_at_time * item.quantity]
            );

            // Fetch current stock and product name for alert
            const [stockResult] = await connection.query(
                'SELECT i.quantity, p.name FROM inventory i JOIN products p ON i.product_id = p.id WHERE i.product_id = ?',
                [item.product_id]
            );
            if (stockResult.length > 0) {
                checkAndNotifyLowStock(stockResult[0].quantity, { name: stockResult[0].name });
            }
        }

        await connection.commit();
        res.status(201).json({ id: orderId, order_code: orderCode, total_amount: totalAmount });
    } catch (err) {
        if (connection) await connection.rollback();
        res.status(400).json({ message: err.message });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
