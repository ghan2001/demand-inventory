const db = require('./db');

// Check if admin user exists, if not create it
db.query("SELECT * FROM users WHERE username = 'admin'", (err, results) => {
    if (err) {
        console.error('Error checking for admin user:', err);
        process.exit(1);
    }

    if (results.length === 0) {
        console.log('Admin user not found. Creating admin user...');
        db.query(
            "INSERT INTO users (username, password, role) VALUES ('admin', 'admin123', 'admin')",
            (err, result) => {
                if (err) {
                    console.error('Error creating admin user:', err);
                    process.exit(1);
                }
                console.log('Admin user created successfully!');
                console.log('Username: admin');
                console.log('Password: admin123');
                process.exit(0);
            }
        );
    } else {
        console.log('Admin user found:');
        console.log('ID:', results[0].id);
        console.log('Username:', results[0].username);
        console.log('Password:', results[0].password);
        console.log('Role:', results[0].role);
        process.exit(0);
    }
});
