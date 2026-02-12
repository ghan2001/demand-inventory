const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function setup() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    console.log('database connected successfully now you do any thing.');

    try {
        // Create categories table
        await connection.query(`
            CREATE TABLE IF NOT EXISTS categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                description TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('Categories table created or already exists.');

        // Add category_id to products table if it doesn't exist
        const [columns] = await connection.query('SHOW COLUMNS FROM products');
        const hasCategoryId = columns.some(col => col.Field === 'category_id');

        if (!hasCategoryId) {
            await connection.query('ALTER TABLE products ADD COLUMN category_id INT');
            await connection.query('ALTER TABLE products ADD FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL');
            console.log('category_id column added to products table.');
        } else {
            console.log('category_id column already exists in products table.');
        }

        // Add some default categories
        const [existing] = await connection.query('SELECT COUNT(*) as count FROM categories');
        if (existing[0].count === 0) {
            await connection.query("INSERT INTO categories (name, description) VALUES ('Electronics', 'Electronic gadgets and devices')");
            await connection.query("INSERT INTO categories (name, description) VALUES ('Accessories', 'Product accessories')");
            console.log('Default categories added.');
        }

    } catch (err) {
        console.error('Error during setup:', err);
    } finally {
        await connection.end();
    }
}

setup();
