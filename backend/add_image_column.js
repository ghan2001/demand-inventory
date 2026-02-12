const db = require('./db');

console.log('Adding image_url column to products table...');

db.query('ALTER TABLE products ADD COLUMN image_url VARCHAR(500) AFTER sku', (err, result) => {
    if (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('Column image_url already exists');
        } else {
            console.error('Error adding column:', err);
        }
    } else {
        console.log('Column image_url added successfully');
    }
    process.exit(0);
});
