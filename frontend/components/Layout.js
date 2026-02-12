import Link from 'next/link';
import { useRouter } from 'next/router';
import { getCurrentUser, logout, isAdmin, isStaff, isTenant, isCustomer, hasPermission } from '../lib/auth';

const Layout = ({ children }) => {
    const router = useRouter();
    const user = getCurrentUser();

    const allNavItems = [
        { label: 'Dashboard', href: '/', icon: '📊', roles: ['admin', 'staff'] },
        { label: 'Categorization', href: '/categories', icon: '📁', roles: ['admin', 'staff'] },
        { label: 'Browse Products', href: '/products', icon: '📦', roles: ['admin', 'staff', 'customer'] },
        { label: 'My Orders', href: '/orders/history', icon: '🧾', roles: ['admin', 'staff', 'customer'] },
        { label: 'Sales Intelligence', href: '/sales', icon: '💰', roles: ['admin', 'staff'] },
        { label: 'Stock Manager', href: '/inventory', icon: '⚖️', roles: ['admin', 'staff'] },
        { label: 'Team Accounts', href: '/users', icon: '👥', roles: ['admin'] },
    ];

    const navItems = allNavItems.filter(item =>
        !item.roles || (user && item.roles.includes(user.role))
    );

    const handleLogout = () => {
        logout();
        router.push('/login');
    };

    return (
        <div className="dashboard-container">
            <div className="sidebar">
                <div className="sidebar-header">
                    <span style={{ fontSize: '1.75rem' }}>✨</span>
                    <span>InvDemand</span>
                </div>

                <nav style={{ flex: 1 }}>
                    {/* Dashboard: Restricted by dashboard:view */}
                    {hasPermission('dashboard', 'view') && (
                        <Link href="/" className={`nav-link ${router.pathname === '/' ? 'active' : ''}`}>
                            <span className="nav-icon">📊</span> Dashboard
                        </Link>
                    )}

                    {/* Products: Restricted by products:view */}
                    {hasPermission('products', 'view') && (
                        <Link href="/products" className={`nav-link ${router.pathname === '/products' ? 'active' : ''}`}>
                            <span className="nav-icon">📦</span> Products
                        </Link>
                    )}

                    {/* Categories: Restricted by categories:view */}
                    {hasPermission('categories', 'view') && (
                        <Link href="/categories" className={`nav-link ${router.pathname === '/categories' ? 'active' : ''}`}>
                            <span className="nav-icon">🏷️</span> Categories
                        </Link>
                    )}

                    {/* Inventory: Restricted by inventory:view */}
                    {hasPermission('inventory', 'view') && (
                        <Link href="/inventory" className={`nav-link ${router.pathname === '/inventory' ? 'active' : ''}`}>
                            <span className="nav-icon">📉</span> Inventory
                        </Link>
                    )}

                    {/* Sales: Restricted by sales:view */}
                    {hasPermission('sales', 'view') && (
                        <Link href="/sales" className={`nav-link ${router.pathname === '/sales' ? 'active' : ''}`}>
                            <span className="nav-icon">💰</span> Sales
                        </Link>
                    )}

                    {/* Orders: My Orders for Customers, Manage Orders for Admin/Staff */}
                    {hasPermission('orders', 'view') && (
                        <Link href="/orders/history" className={`nav-link ${router.pathname === '/orders/history' ? 'active' : ''}`}>
                            <span className="nav-icon">📋</span> {isCustomer() ? 'My Orders' : 'Manage Orders'}
                        </Link>
                    )}

                    {/* Admin only: User Management & RBAC */}
                    {isAdmin() && (
                        <>
                            <div style={{ padding: '0.75rem 1.25rem', marginTop: '1rem', fontSize: '0.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                                Administration
                            </div>
                            <Link href="/users" className={`nav-link ${router.pathname === '/users' ? 'active' : ''}`}>
                                <span className="nav-icon">👥</span> Users
                            </Link>
                            <Link href="/roles" className={`nav-link ${router.pathname === '/roles' ? 'active' : ''}`}>
                                <span className="nav-icon">🔐</span> Roles
                            </Link>
                            <Link href="/offers" className={`nav-link ${router.pathname === '/offers' ? 'active' : ''}`}>
                                <span className="nav-icon">🎁</span> Offers
                            </Link>
                        </>
                    )}
                </nav>

                {user && (
                    <div style={{
                        marginTop: 'auto',
                        padding: '1.25rem',
                        background: '#f8fafc',
                        borderRadius: 'var(--border-radius-lg)',
                        border: '1px solid var(--border-color)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                            {user.image_url ? (
                                <img
                                    src={`http://localhost:5000${user.image_url}`}
                                    alt={user.username}
                                    style={{
                                        width: '40px',
                                        height: '40px',
                                        borderRadius: '12px',
                                        objectFit: 'cover',
                                        border: '1px solid var(--border-color)'
                                    }}
                                />
                            ) : (
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '12px',
                                    background: 'linear-gradient(135deg, var(--primary-color), var(--primary-light))',
                                    color: 'white',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 700,
                                    fontSize: '1.1rem'
                                }}>
                                    {user.username.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <div style={{ overflow: 'hidden' }}>
                                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                                    {user.username}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                                    {user.role}
                                </div>
                            </div>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="btn"
                            style={{
                                width: '100%',
                                background: '#fee2e2',
                                color: '#dc2626',
                                fontSize: '0.8rem'
                            }}
                        >
                            🚪 Sign Out
                        </button>
                    </div>
                )}
            </div>
            <main className="main-content">
                {children}
            </main>
        </div>
    );
};

export default Layout;
