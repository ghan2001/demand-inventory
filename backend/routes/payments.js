const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { requirePermission } = require('../middleware/auth');
const db = require('../db');

// Create a PaymentIntent
router.post('/create-payment-intent', requirePermission('orders', 'add'), async (req, res) => {
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'No items provided' });
    }

    try {
        // Calculate total amount on server to prevent tampering
        let totalAmount = 0;
        for (const item of items) {
            const [productResults] = await db.query(
                'SELECT price FROM products WHERE id = ?',
                [item.product_id]
            );
            if (productResults.length > 0) {
                totalAmount += Math.round(productResults[0].price * 100 * item.quantity); // Stripe works in cents
            }
        }

        if (totalAmount === 0) {
            return res.status(400).json({ error: 'Invalid order amount' });
        }

        const paymentIntent = await stripe.paymentIntents.create({
            amount: totalAmount,
            currency: 'inr',
            automatic_payment_methods: {
                enabled: true,
            },
        });

        res.json({
            clientSecret: paymentIntent.client_secret,
            amount: totalAmount / 100
        });
    } catch (err) {
        console.error('Stripe Error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
