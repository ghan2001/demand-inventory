// Authentication helper functions

export const login = (userData) => {
    if (typeof window !== 'undefined') {
        localStorage.setItem('user', JSON.stringify(userData));
    }
};

export const logout = () => {
    if (typeof window !== 'undefined') {
        localStorage.removeItem('user');
    }
};

export const getCurrentUser = () => {
    if (typeof window !== 'undefined') {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                return JSON.parse(userStr);
            } catch (e) {
                return null;
            }
        }
    }
    return null;
};

export const isAuthenticated = () => {
    return getCurrentUser() !== null;
};

export const isAdmin = () => {
    const user = getCurrentUser();
    return user && user.role?.toLowerCase() === 'admin';
};

export const isStaff = () => {
    const user = getCurrentUser();
    return user && user.role?.toLowerCase() === 'staff';
};

export const isTenant = () => {
    const user = getCurrentUser();
    return user && user.role?.toLowerCase() === 'tenant';
};

export const isCustomer = () => {
    const user = getCurrentUser();
    return user && user.role?.toLowerCase() === 'customer';
};

/**
 * Check if the current user has a specific permission
 * @param {string} resource - Module name (e.g., 'products', 'orders')
 * @param {string} action - Operation (e.g., 'view', 'add', 'add cart')
 */
export const hasPermission = (resource, action) => {
    const user = getCurrentUser();
    if (!user || !user.permissions) return false;

    // Admins usually have all permissions, but we'll check explicitly to follow the dynamic rule
    return user.permissions.includes(`${resource}:${action}`);
};

// Consolidated UI permission helpers
export const canView = (resource) => hasPermission(resource, 'view');
export const canAdd = (resource) => hasPermission(resource, 'add');
export const canUpdate = (resource) => hasPermission(resource, 'update');
export const canDelete = (resource) => hasPermission(resource, 'delete');
export const canExport = (resource) => hasPermission(resource, 'export');

// Order-specific helpers
export const canAddToCart = () => hasPermission('orders', 'add cart');
export const canDeleteFromCart = () => hasPermission('orders', 'delete cart');
export const canCheckout = () => hasPermission('orders', 'allow checkout');
