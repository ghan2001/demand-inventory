const db = require('./db');

async function fixPermissions() {
    try {
        console.log('--- Permission Diagnostic ---');

        // 1. Check if 'customer' role exists
        const [roles] = await db.query("SELECT id FROM roles WHERE name = 'customer'");
        if (roles.length === 0) {
            console.log("Error: 'customer' role not found in database.");
            process.exit(1);
        }
        const customerRoleId = roles[0].id;
        console.log(`Found 'customer' role with ID: ${customerRoleId}`);

        // 2. Check if 'categories:view' permission exists
        const [perms] = await db.query("SELECT id FROM permissions WHERE resource = 'categories' AND action = 'view'");
        if (perms.length === 0) {
            console.log("Error: 'categories:view' permission not found in database.");
            process.exit(1);
        }
        const viewCategoryId = perms[0].id;
        console.log(`Found 'categories:view' permission with ID: ${viewCategoryId}`);

        // 3. Check if link exists
        const [links] = await db.query("SELECT * FROM role_permissions WHERE role_id = ? AND permission_id = ?", [customerRoleId, viewCategoryId]);
        if (links.length === 0) {
            console.log("Permission MISSING. Granting 'categories:view' to 'customer'...");
            await db.query("INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)", [customerRoleId, viewCategoryId]);
            console.log("Permission granted successfully!");
        } else {
            console.log("Permission ALREADY GRANTED. Issue might be elsewhere (frontend sync/cache).");
        }

        console.log('--- Diagnostic Complete ---');
        process.exit(0);
    } catch (err) {
        console.error('Diagnostic failed:', err);
        process.exit(1);
    }
}

fixPermissions();
