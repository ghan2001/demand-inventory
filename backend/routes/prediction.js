const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Simple demand prediction based on sales history
router.get('/', requirePermission('dashboard', 'view'), async (req, res) => {
    try {
        const salesQuery = `
            SELECT product_id, SUM(quantity) as total_sold, COUNT(DISTINCT DATE(sale_date)) as days_active
            FROM sales
            GROUP BY product_id
        `;
        const [salesData] = await db.query(salesQuery);

        const [products] = await db.query('SELECT id, name FROM products');

        const predictions = products.map(product => {
            const saleStats = salesData.find(s => s.product_id === product.id);
            let dailyAvg = 0;
            if (saleStats && saleStats.days_active > 0) {
                dailyAvg = saleStats.total_sold / Math.max(saleStats.days_active, 1);
            }

            return {
                product_id: product.id,
                product_name: product.name,
                daily_average_sales: parseFloat(dailyAvg.toFixed(2)),
                predicted_demand_next_7_days: Math.ceil(dailyAvg * 7)
            };
        });

        res.json(predictions);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
