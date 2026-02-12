-- Roles, Permissions, and Role-Permissions Tables

-- Create roles table
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create permissions table
CREATE TABLE IF NOT EXISTS permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    description TEXT,
    UNIQUE KEY unique_permission (resource, action)
);

-- Create role_permissions junction table
CREATE TABLE IF NOT EXISTS role_permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    UNIQUE KEY unique_role_permission (role_id, permission_id)
);

-- Insert default roles
INSERT INTO roles (name, description) VALUES
('admin', 'Full system access with all permissions'),
('staff', 'Standard employee with most permissions except delete'),
('Tenant', 'Tenant user with add and update permissions'),
('customer', 'Customer with read-only access')
ON DUPLICATE KEY UPDATE description=VALUES(description);

-- Insert permissions for different resources and actions
INSERT INTO permissions (resource, action, description) VALUES
-- Products permissions
('products', 'create', 'Create new products'),
('products', 'read', 'View products'),
('products', 'update', 'Edit existing products'),
('products', 'delete', 'Delete products'),
('products', 'export', 'Export products data'),

-- Categories permissions
('categories', 'create', 'Create new categories'),
('categories', 'read', 'View categories'),
('categories', 'update', 'Edit existing categories'),
('categories', 'delete', 'Delete categories'),
('categories', 'export', 'Export categories data'),

-- Inventory permissions
('inventory', 'create', 'Create inventory records'),
('inventory', 'read', 'View inventory'),
('inventory', 'update', 'Update inventory levels'),
('inventory', 'delete', 'Delete inventory records'),
('inventory', 'export', 'Export inventory data'),

-- Sales permissions
('sales', 'create', 'Record new sales'),
('sales', 'read', 'View sales records'),
('sales', 'update', 'Edit sales records'),
('sales', 'delete', 'Delete sales records'),
('sales', 'export', 'Export sales data'),

-- Users permissions
('users', 'create', 'Create new users'),
('users', 'read', 'View users'),
('users', 'update', 'Edit user details'),
('users', 'delete', 'Delete users'),
('users', 'export', 'Export user data'),

-- Orders permissions
('orders', 'create', 'Create new orders'),
('orders', 'read', 'View orders'),
('orders', 'update', 'Update orders'),
('orders', 'delete', 'Delete orders'),
('orders', 'export', 'Export orders data')
ON DUPLICATE KEY UPDATE description=VALUES(description);

-- Assign permissions to roles
-- Admin gets all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'admin'
ON DUPLICATE KEY UPDATE role_id=role_id;

-- Staff gets all except delete
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'staff' AND p.action != 'delete'
ON DUPLICATE KEY UPDATE role_id=role_id;

-- Tenant gets create, read, update, and export (but not delete)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Tenant' AND p.action IN ('create', 'read', 'update', 'export')
ON DUPLICATE KEY UPDATE role_id=role_id;

-- Customer gets only read and create orders
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'customer' AND (p.action = 'read' OR (p.resource = 'orders' AND p.action = 'create'))
ON DUPLICATE KEY UPDATE role_id=role_id;
