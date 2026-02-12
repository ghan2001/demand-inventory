import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { hasPermission } from '../lib/auth';

const DemandChart = dynamic(() => import('../components/DemandChart'), {
  ssr: false,
  loading: () => <div className="card" style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Chart...</div>
});

const OrderChart = dynamic(() => import('../components/OrderChart'), {
  ssr: false,
  loading: () => <div className="card" style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Chart...</div>
});

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalStock: 0,
    lowStockCount: 0,
    totalSales: 0,
    totalOrders: 0
  });
  const [alerts, setAlerts] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [orderStats, setOrderStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const currentUser = JSON.parse(localStorage.getItem('user'));
    setUser(currentUser);

    if (!hasPermission('dashboard', 'view')) {
      router.push('/products');
      return;
    }

    const fetchData = async () => {
      try {
        const [productsRes, alertsRes, predictionRes, ordersRes, statsRes] = await Promise.all([
          api.get('/products?limit=1000'),
          api.get('/inventory/alerts'),
          api.get('/prediction'),
          api.get('/orders?limit=10'),
          api.get('/stats/orders-by-period')
        ]);

        const productData = productsRes.data.data || [];
        const orderData = ordersRes.data.data || [];

        const totalStock = productData.reduce((acc, p) => acc + (p.stock || 0), 0);
        const totalRevenue = orderData.reduce((acc, o) => acc + parseFloat(o.total_amount || 0), 0);

        setStats({
          totalProducts: productsRes.data.pagination?.total || productData.length,
          totalStock: totalStock,
          lowStockCount: alertsRes.data.length,
          totalSales: totalRevenue,
          totalOrders: ordersRes.data.pagination?.total || orderData.length
        });

        setRecentOrders(orderData.slice(0, 5));
        setOrderStats(statsRes.data || []);
        setAlerts(alertsRes.data.slice(0, 5));
        setPredictions(predictionRes.data);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading premium dashboard...</div>;

  return (
    <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{ margin: 0, fontSize: '2.25rem', fontWeight: 700 }}>Welcome Back</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', marginTop: '0.25rem' }}>
          Here's a summary of your inventory and demand predictions.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Revenue</span>
          <span className="stat-value" style={{ color: 'var(--success-color)' }}>
            ₹{stats.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>↑ 12% from last month</div>
        </div>
        <div className="stat-card" style={{ '--primary-color': 'var(--secondary-color)' }}>
          <span className="stat-label">Inventory Items</span>
          <span className="stat-value">{stats.totalProducts}</span>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Across {stats.totalCategories} categories</div>
        </div>
        <div className="stat-card" style={{ '--primary-color': 'var(--warning-color)' }}>
          <span className="stat-label">Low Stock Alerts</span>
          <span className="stat-value" style={{ color: stats.lowStockCount > 0 ? 'var(--danger-color)' : 'inherit' }}>
            {stats.lowStockCount}
          </span>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Requires immediate attention</div>
        </div>
        <div className="stat-card" style={{ '--primary-color': 'var(--accent-color)' }}>
          <span className="stat-label">Total Orders</span>
          <span className="stat-value">{stats.totalOrders}</span>
          <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>↑ 8% this week</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Recent Orders Column */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Recent Activity</h2>
            <button className="btn" style={{ fontSize: '0.8rem', backgroundColor: '#f1f5f9' }} onClick={() => router.push('/orders/history')}>
              View All
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ margin: 0, border: 'none' }}>
              <thead>
                <tr>
                  <th style={{ backgroundColor: 'transparent' }}>Order</th>
                  <th style={{ backgroundColor: 'transparent' }}>Customer</th>
                  <th style={{ backgroundColor: 'transparent' }} className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length > 0 ? (
                  recentOrders.map(order => (
                    <tr key={order.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{order.order_code}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {new Date(order.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.9rem' }}>{order.customer_name}</td>
                      <td className="text-right" style={{ fontWeight: 700, color: 'var(--primary-color)' }}>
                        ₹{parseFloat(order.total_amount).toFixed(2)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan="3" style={{ textAlign: 'center', padding: '2rem' }}>No orders found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Chart Column */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
              {user?.role === 'customer' ? 'My Ordering History' : 'Inventory Demand Prediction'}
            </h2>
          </div>
          <div style={{ height: '300px' }}>
            {user?.role === 'customer' ? (
              <OrderChart data={orderStats} title="Orders per Month" />
            ) : (
              <DemandChart data={predictions} />
            )}
          </div>
        </div>

        {/* Alerts Sidebar */}
        <div className="card" style={{ padding: '1.5rem' }}>
          <h2 style={{ margin: '0 0 1.25rem 0', fontSize: '1.25rem' }}>Critical Alerts</h2>
          {alerts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>
              All systems healthy ✨
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {alerts.map(item => (
                <div key={item.id} style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.75rem', borderRadius: 'var(--border-radius-md)', backgroundColor: '#fff1f2', border: '1px solid #fecaca' }}>
                  <div style={{ minWidth: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700 }}>
                    !
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#991b1b' }}>{item.product_name}</div>
                    <div style={{ fontSize: '0.8rem', color: '#b91c1c' }}>{item.quantity} units left</div>
                  </div>
                </div>
              ))}
              <button className="btn" style={{ width: '100%', marginTop: '0.5rem', backgroundColor: '#f1f5f9' }} onClick={() => router.push('/inventory')}>
                View All Alerts
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ background: 'linear-gradient(135deg, var(--primary-color), var(--primary-dark))', color: 'white', border: 'none', marginTop: '2rem' }}>
        <h3 style={{ margin: 0 }}>Pro Tip 💡</h3>
        <p style={{ fontSize: '0.9rem', opacity: 0.9, marginTop: '0.5rem', lineHeight: 1.5 }}>
          Use the bulk import feature in the Products module to quickly populate your inventory from CSV files.
        </p>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
