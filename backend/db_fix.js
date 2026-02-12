const db = require('./db');

const fixSchema = async () => {
    try {
        console.log('Checking and creating tables...');

        // Offers Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS offers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                discount_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
                discount_value DECIMAL(10, 2) NOT NULL,
                min_amount DECIMAL(10, 2) DEFAULT 0,
                start_date DATETIME,
                end_date DATETIME,
                is_global BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('Confirmed `offers` table.');

        // Offer Customers Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS offer_customers (
                offer_id INT NOT NULL,
                user_id INT NOT NULL,
                PRIMARY KEY (offer_id, user_id),
                FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('Confirmed `offer_customers` table.');

        // Offer Products Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS offer_products (
                offer_id INT NOT NULL,
                product_id INT NOT NULL,
                PRIMARY KEY (offer_id, product_id),
                FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )
        `);
        console.log('Confirmed `offer_products` table.');

        console.log('Database fix complete.');
        process.exit(0);
    } catch (err) {
        console.error('Schema fix failed:', err);
        process.exit(1);
    }
};

fixSchema();
