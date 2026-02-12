const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'));
        }
    }
});

// Get all products with pagination and search
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        const search = req.query.search || '';
        const categoryId = req.query.categoryId || '';

        let countSql = 'SELECT COUNT(*) as total FROM products p LEFT JOIN categories c ON p.category_id = c.id';
        let dataSql = `
            SELECT p.*, c.name as category_name, COALESCE(i.quantity, 0) as stock
            FROM products p 
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN inventory i ON p.id = i.product_id
        `;
        let whereClause = '';
        const params = [];

        if (search) {
            const searchPattern = `%${search}%`;
            whereClause = ' WHERE (p.name LIKE ? OR p.sku LIKE ? OR c.name LIKE ?)';
            params.push(searchPattern, searchPattern, searchPattern);
        }

        if (categoryId) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' p.category_id = ?';
            params.push(categoryId);
        }

        const [countResult] = await db.query(countSql + whereClause, params);
        const total = countResult[0].total;

        dataSql += whereClause + ' ORDER BY p.id DESC LIMIT ? OFFSET ?';
        const dataParams = [...params, limit, offset];
        const [results] = await db.query(dataSql, dataParams);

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

// Get product by ID
router.get('/:id', async (req, res) => {
    try {
        const [results] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
        if (results.length === 0) return res.status(404).json({ message: 'Product not found' });
        res.json(results[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create product with image upload
router.post('/', requirePermission('products', 'add'), upload.single('image'), async (req, res) => {
    const { name, description, price, sku, category_id } = req.body;
    const image_url = req.file ? `/uploads/${req.file.filename}` : null;

    try {
        const [result] = await db.query(
            'INSERT INTO products (name, description, price, sku, image_url, category_id) VALUES (?, ?, ?, ?, ?, ?)',
            [name, description, price, sku, image_url, category_id || null]
        );

        // Also initialize inventory for this product
        try {
            await db.query('INSERT INTO inventory (product_id, quantity) VALUES (?, 0)', [result.insertId]);
        } catch (invErr) {
            console.error("Error creating inventory for new product:", invErr);
        }

        res.status(201).json({ id: result.insertId, name, sku, image_url });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update product with optional image upload
router.put('/:id', requirePermission('products', 'update'), upload.single('image'), async (req, res) => {
    const { name, description, price, sku, category_id } = req.body;

    try {
        if (req.file) {
            const image_url = `/uploads/${req.file.filename}`;
            await db.query(
                'UPDATE products SET name = ?, description = ?, price = ?, sku = ?, image_url = ?, category_id = ? WHERE id = ?',
                [name, description, price, sku, image_url, category_id || null, req.params.id]
            );
            res.json({ message: 'Product updated', image_url });
        } else {
            await db.query(
                'UPDATE products SET name = ?, description = ?, price = ?, sku = ?, category_id = ? WHERE id = ?',
                [name, description, price, sku, category_id || null, req.params.id]
            );
            res.json({ message: 'Product updated' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Bulk import products
router.post('/bulk', requirePermission('products', 'add'), async (req, res) => {
    const products = req.body;
    if (!Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ message: 'Invalid data format. Expected an array of products.' });
    }

    const errors = [];
    let insertedCount = 0;

    for (const product of products) {
        const { name, description, price, sku } = product;
        try {
            // 1. Insert Product
            const [result] = await db.query(
                'INSERT INTO products (name, description, price, sku) VALUES (?, ?, ?, ?)',
                [name, description, price, sku]
            );

            insertedCount++;

            // 2. Initialize Inventory
            await db.query(
                'INSERT INTO inventory (product_id, quantity) VALUES (?, 0)',
                [result.insertId]
            );
        } catch (err) {
            console.error(`Bulk import error for SKU ${sku}:`, err.message);
            errors.push({ sku: sku || 'unknown', error: err.message });
        }
    }

    if (errors.length > 0) {
        return res.status(207).json({
            message: `Bulk import completed with ${errors.length} errors.`,
            insertedCount: insertedCount,
            errors
        });
    }

    res.status(201).json({
        message: 'All products imported successfully',
        insertedCount: insertedCount
    });
});

// Delete product and related records
router.delete('/:id', requirePermission('products', 'delete'), async (req, res) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Delete from inventory
        await connection.query('DELETE FROM inventory WHERE product_id = ?', [req.params.id]);

        // 2. Delete/Update from sales (depending on requirements, here we delete)
        await connection.query('DELETE FROM sales WHERE product_id = ?', [req.params.id]);

        // 3. Delete the product
        const [result] = await connection.query('DELETE FROM products WHERE id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Product not found' });
        }

        await connection.commit();
        res.json({ message: 'Product and related records deleted successfully' });
    } catch (err) {
        if (connection) await connection.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
