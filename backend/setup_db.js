const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
});

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

connection.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        process.exit(1);
    }
    console.log('Connected to MySQL');

    // Create DB if not exists
    connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'inventory_demand'}`, (err) => {
        if (err) {
            console.error('Error creating database:', err);
            process.exit(1);
        }
        console.log('Database created or already exists');

        connection.changeUser({ database: process.env.DB_NAME || 'inventory_demand' }, (err) => {
            if (err) {
                console.error('Error switching database:', err);
                process.exit(1);
            }

            connection.query(schema, (err) => {
                if (err) {
                    console.error('Error executing schema:', err);
                    process.exit(1);
                }
                console.log('Schema executed successfully');
                connection.end();
            });
        });
    });
});
