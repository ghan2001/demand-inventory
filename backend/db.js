const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const db = mysql.createPool({
    host: process.env.DB_HOST || '192.168.43.215',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'inventory_demand_db_gp',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test Connection
(async () => {
    try {
        const connection = await db.getConnection();
        console.log('Connected to MySQL database (Promise-based)');
        connection.release();
    } catch (err) {
        console.error('Error connecting to MySQL:', err);
    }
})();

module.exports = db;
