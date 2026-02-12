const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db');
const { requirePermission } = require('../middleware/auth');

// Configure multer for profile image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'user-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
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

// Get all users with pagination
router.get('/', requirePermission('users', 'view'), async (req, res) => {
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
            whereClause = ' WHERE username LIKE ? OR email LIKE ?';
            params.push(`%${search}%`, `%${search}%`);
        }

        if (startDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' created_at >= ?';
            params.push(`${startDate} 00:00:00`);
        }

        if (endDate) {
            whereClause += whereClause ? ' AND' : ' WHERE';
            whereClause += ' created_at <= ?';
            params.push(`${endDate} 23:59:59`);
        }

        const [countResult] = await db.query('SELECT COUNT(*) as total FROM users' + whereClause, params);
        const total = countResult[0].total;

        const [results] = await db.query(
            'SELECT id, username, email, mobile, role, image_url, created_at FROM users' + whereClause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
            [...params, limit, offset]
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

// Get user by ID
router.get('/:id', requirePermission('users', 'view'), async (req, res) => {
    try {
        const [results] = await db.query('SELECT id, username, email, mobile, role, image_url, created_at FROM users WHERE id = ?', [req.params.id]);
        if (results.length === 0) return res.status(404).json({ message: 'User not found' });
        res.json(results[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create user
router.post('/', requirePermission('users', 'add'), upload.single('image'), async (req, res) => {
    const { username, email, mobile, password, role } = req.body;
    const image_url = req.file ? `/uploads/${req.file.filename}` : null;

    // Validate password
    if (!password || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }
    if (!/[A-Z]/.test(password)) {
        return res.status(400).json({ error: 'Password must contain at least 1 uppercase letter' });
    }
    if (!/[@#$%&*!]/.test(password)) {
        return res.status(400).json({ error: 'Password must contain at least 1 special character (@ # $ % & * !)' });
    }

    try {
        const [result] = await db.query('INSERT INTO users (username, email, mobile, password, role, image_url) VALUES (?, ?, ?, ?, ?, ?)', [username, email, mobile, password, role, image_url]);
        res.status(201).json({ id: result.insertId, username, email, mobile, role, image_url });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update user
router.put('/:id', requirePermission('users', 'update'), upload.single('image'), async (req, res) => {
    const { username, email, mobile, role } = req.body;
    try {
        if (req.file) {
            const image_url = `/uploads/${req.file.filename}`;
            await db.query('UPDATE users SET username = ?, email = ?, mobile = ?, role = ?, image_url = ? WHERE id = ?', [username, email, mobile, role, image_url, req.params.id]);
            res.json({ message: 'User updated', image_url });
        } else {
            await db.query('UPDATE users SET username = ?, email = ?, mobile = ?, role = ? WHERE id = ?', [username, email, mobile, role, req.params.id]);
            res.json({ message: 'User updated' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete user
router.delete('/:id', requirePermission('users', 'delete'), async (req, res) => {
    try {
        await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
        res.json({ message: 'User deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
