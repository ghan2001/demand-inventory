const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');
const { broadcastOfferAlert } = require('../utils/notifier');

// Get all offers
router.get('/', requirePermission('offers', 'view'), async (req, res) => {
    try {
        const [results] = await db.query('SELECT * FROM offers ORDER BY created_at DESC');
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get applicable offers for a specific user and cart
router.get('/applicable', async (req, res) => {
    const { userId, totalAmount, pids } = req.query; // pids is comma separated product IDs
    try {
        let query = `
            SELECT o.* 
            FROM offers o
            WHERE (o.start_date IS NULL OR o.start_date <= CURDATE())
            AND (o.end_date IS NULL OR o.end_date >= CURDATE())
            AND o.min_amount <= ?
        `;
        const params = [totalAmount || 0];

        // Global or specific to this user
        query += ` AND (o.is_global = 1 OR o.id IN (SELECT offer_id FROM offer_customers WHERE user_id = ?))`;
        params.push(userId || 0);

        const [results] = await db.query(query, params);

        // Further filter by product if pids provided
        let filtered = results;
        if (pids) {
            const productIds = pids.split(',').map(id => parseInt(id));
            // An offer applies if it's global OR if it's linked to at least one product in the list
            // OR if it's NOT linked to any product (meaning category level or general - but for now we only have product level)

            // Re-refining: If an offer has entries in offer_products, it ONLY applies to those products.
            // This logic is complex for "total amount" discounts. 
            // Let's simplify: Global applies to everything. 
            // Product Specific applies if the product is in the cart.
        }

        res.json(filtered);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get offer details
router.get('/:id', requirePermission('offers', 'view'), async (req, res) => {
    try {
        const [offers] = await db.query('SELECT * FROM offers WHERE id = ?', [req.params.id]);
        if (offers.length === 0) return res.status(404).json({ message: 'Offer not found' });

        const offer = offers[0];

        // Fetch relations
        const [customers] = await db.query('SELECT user_id FROM offer_customers WHERE offer_id = ?', [offer.id]);
        const [products] = await db.query('SELECT product_id FROM offer_products WHERE offer_id = ?', [offer.id]);

        offer.customerIds = customers.map(c => c.user_id);
        offer.productIds = products.map(p => p.product_id);

        res.json(offer);
    } catch (err) {
        console.error('Error fetching offer details:', err);
        res.status(500).json({ error: err.message });
    }
});

// Helper for validation
const validateOffer = (body) => {
    const { name, discount_value, min_amount, start_date, end_date } = body;
    if (!name || !discount_value || !min_amount || !start_date || !end_date) {
        return "Missing required fields: name, discount_value, min_amount, start_date, end_date";
    }
    return null;
};

// Create offer
router.post('/', requirePermission('offers', 'add'), async (req, res) => {
    const error = validateOffer(req.body);
    if (error) return res.status(400).json({ error });

    const { name, description, discount_type, discount_value, min_amount, start_date, end_date, is_global, customerIds, productIds } = req.body;

    try {
        const [result] = await db.query(
            'INSERT INTO offers (name, description, discount_type, discount_value, min_amount, start_date, end_date, is_global) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [name, description, discount_type, discount_value, min_amount, start_date, end_date, is_global ? 1 : 0]
        );
        const offerId = result.insertId;

        if (!is_global && customerIds && customerIds.length > 0) {
            const customerParams = customerIds.map(uid => [offerId, uid]);
            await db.query('INSERT INTO offer_customers (offer_id, user_id) VALUES ?', [customerParams]);
        }

        if (productIds && productIds.length > 0) {
            const productParams = productIds.map(pid => [offerId, pid]);
            await db.query('INSERT INTO offer_products (offer_id, product_id) VALUES ?', [productParams]);
        }

        // Send Notification (Non-blocking)
        broadcastOfferAlert({
            name, description, discount_type, discount_value, end_date, min_amount, start_date
        }, 'added').catch(err => console.error('Background alert failed', err));

        res.status(201).json({ id: offerId, message: 'Offer created successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update offer
router.put('/:id', requirePermission('offers', 'edit'), async (req, res) => {
    const error = validateOffer(req.body);
    if (error) return res.status(400).json({ error });

    const { name, description, discount_type, discount_value, min_amount, start_date, end_date, is_global, customerIds, productIds } = req.body;
    const offerId = req.params.id;

    try {
        await db.query(
            'UPDATE offers SET name=?, description=?, discount_type=?, discount_value=?, min_amount=?, start_date=?, end_date=?, is_global=? WHERE id=?',
            [name, description, discount_type, discount_value, min_amount, start_date, end_date, is_global ? 1 : 0, offerId]
        );

        // Update relations: Delete old and insert new
        await db.query('DELETE FROM offer_customers WHERE offer_id = ?', [offerId]);
        await db.query('DELETE FROM offer_products WHERE offer_id = ?', [offerId]);

        if (!is_global && customerIds && customerIds.length > 0) {
            const customerParams = customerIds.map(uid => [offerId, uid]);
            await db.query('INSERT INTO offer_customers (offer_id, user_id) VALUES ?', [customerParams]);
        }

        if (productIds && productIds.length > 0) {
            const productParams = productIds.map(pid => [offerId, pid]);
            await db.query('INSERT INTO offer_products (offer_id, product_id) VALUES ?', [productParams]);
        }

        // Send Notification (Non-blocking)
        console.log("Triggering broadcast for updated offer...");
        broadcastOfferAlert({
            name, description, discount_type, discount_value, end_date, min_amount, start_date
        }, 'updated').catch(err => console.error('Background alert failed', err));

        res.json({ message: 'Offer updated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete offer
router.delete('/:id', requirePermission('offers', 'delete'), async (req, res) => {
    try {
        await db.query('DELETE FROM offers WHERE id = ?', [req.params.id]);
        res.json({ message: 'Offer deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
