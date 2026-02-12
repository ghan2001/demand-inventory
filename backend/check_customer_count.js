const db = require('./db');

(async () => {
    try {
        const [users] = await db.query('SELECT role, COUNT(*) as count FROM users GROUP BY role');
        console.table(users);

        const [customers] = await db.query('SELECT id, username, email, role FROM users WHERE role = "customer"');
        console.log('\nCustomers:');
        console.table(customers);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
