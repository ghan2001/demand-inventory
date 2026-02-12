const express = require('express');
const router = express.Router();
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Get all categories with pagination
router.get('/', requirePermission('categories', 'view'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const search = req.query.search || '';
        const params = [];
        let whereClause = '';

        if (search) {
            whereClause = ' WHERE name LIKE ? OR description LIKE ?';
            params.push(`%${search}%`, `%${search}%`);
        }

        const [countResult] = await db.query('SELECT COUNT(*) as total FROM categories' + whereClause, params);
        const total = countResult[0].total;

        const [rows] = await db.query(
            'SELECT * FROM categories' + whereClause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
            [...params, limit, offset]
        );

        res.json({
            data: rows,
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

// Get single category
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM categories WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ error: 'Category not found' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create category
router.post('/', requirePermission('categories', 'add'), async (req, res) => {
    const { name, description } = req.body;
    console.log('Attempting to create category:', { name, description });
    try {
        const [result] = await db.query(
            'INSERT INTO categories (name, description) VALUES (?, ?)',
            [name, description]
        );
        console.log('Category created successfully:', result.insertId);
        res.status(201).json({ id: result.insertId, name, description });
    } catch (err) {
        console.error('Error in POST /api/categories:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Category name already exists' });
        }
        res.status(500).json({ error: err.message });
    }
});

// Update category
router.put('/:id', requirePermission('categories', 'update'), async (req, res) => {
    const { name, description } = req.body;
    console.log('Attempting to update category:', { id: req.params.id, name, description });
    try {
        await db.query(
            'UPDATE categories SET name = ?, description = ? WHERE id = ?',
            [name, description, req.params.id]
        );
        console.log('Category updated successfully');
        res.json({ message: 'Category updated successfully' });
    } catch (err) {
        console.error('Error in PUT /api/categories/:id:', err);
        res.status(500).json({ error: err.message });
    }
});

// Delete category
router.delete('/:id', requirePermission('categories', 'delete'), async (req, res) => {
    try {
        await db.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
        res.json({ message: 'Category deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
