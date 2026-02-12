import React, { useEffect, useState } from 'react';
import api from '../../lib/api';
import { useRouter } from 'next/router';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { canExport } from '../../lib/auth';

export default function OrderHistory() {
    const [orders, setOrders] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const router = useRouter();

    const currentPage = pagination?.page || 1;

    useEffect(() => {
        fetchOrders(currentPage);
    }, [currentPage, searchTerm, startDate, endDate]);

    // Reset page on search or date change
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm, startDate, endDate]);

    const fetchOrders = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const res = await api.get(`/orders?page=${page}&limit=${limit}&search=${searchTerm}&startDate=${startDate}&endDate=${endDate}`);
            if (res.data && res.data.data) {
                setOrders(res.data.data);
                if (res.data.pagination) {
                    setPagination(res.data.pagination);
                }
            }
        } catch (err) {
            console.error('Error fetching orders:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchOrderDetails = async (id) => {
        try {
            const res = await api.get(`/orders/${id}`);
            setSelectedOrder(res.data);
        } catch (err) {
            alert('Failed to fetch order details');
        }
    };

    const handlePageChange = (newPage) => {
        if (pagination && newPage >= 1 && newPage <= (pagination.totalPages || 1)) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    const exportCSV = () => {
        const csv = Papa.unparse(orders.map(({ order_code, customer_name, total_amount, created_at, status }) => ({
            'Order ID': order_code, Customer: customer_name, Total: total_amount, Date: new Date(created_at).toLocaleDateString(), Status: status
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'orders_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'Sales History Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["Order Code", "Customer", "Date", "Total", "Status"];
        const tableRows = orders.map(order => [
            order.order_code,
            order.customer_name,
            new Date(order.created_at).toLocaleDateString(),
            `Rs.${parseFloat(order.total_amount).toFixed(2)}`,
            order.status
        ]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('orders_export.pdf');
    };

    const today = new Date().toISOString().split('T')[0];

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Sales History</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Track and manage all processed orders</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    {canExport('orders') && (
                        <div className="export-container">
                            <button className="btn-export" onClick={exportCSV}>
                                <span>📄</span> CSV
                            </button>
                            <button className="btn-export" onClick={exportPDF}>
                                <span>📕</span> PDF
                            </button>
                        </div>
                    )}
                    <button className="btn btn-primary" onClick={() => router.push('/products')}>
                        + New Purchase
                    </button>
                </div>
            </div>

            <div className="card" style={{ padding: 0 }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Processed Orders</h3>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>From:</label>
                            <input
                                type="date"
                                className="search-input"
                                style={{ width: 'auto', padding: '0.4rem 0.6rem' }}
                                value={startDate}
                                max={today}
                                onChange={(e) => {
                                    if (e.target.value > today) return;
                                    setStartDate(e.target.value);
                                }}
                            />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>To:</label>
                            <input
                                type="date"
                                className="search-input"
                                style={{ width: 'auto', padding: '0.4rem 0.6rem' }}
                                value={endDate}
                                max={today}
                                onChange={(e) => {
                                    if (e.target.value > today) return;
                                    setEndDate(e.target.value);
                                }}
                            />
                        </div>
                        <div className="search-wrapper">
                            <input
                                type="text"
                                placeholder="Find orders..."
                                className="search-input"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Retrieving history...</div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Order ID</th>
                                        <th>Customer</th>
                                        <th>Date</th>
                                        <th className="text-right">Total</th>
                                        <th className="text-center">Status</th>
                                        <th className="text-center">Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.length > 0 ? (
                                        orders.map(order => (
                                            <tr key={order.id}>
                                                <td style={{ fontWeight: 600 }}>{order.order_code || `#ORD-${order.id}`}</td>
                                                <td>{order.customer_name}</td>
                                                <td style={{ fontSize: '0.875rem' }}>{new Date(order.created_at).toLocaleDateString()}</td>
                                                <td className="text-right" style={{ fontWeight: 700 }}>₹{parseFloat(order.total_amount).toFixed(2)}</td>
                                                <td className="text-center">
                                                    <span className="badge badge-success" style={{ textTransform: 'capitalize' }}>{order.status}</span>
                                                </td>
                                                <td className="text-center">
                                                    <button
                                                        className="btn"
                                                        style={{ backgroundColor: '#f1f5f9', fontSize: '0.8rem' }}
                                                        onClick={() => fetchOrderDetails(order.id)}
                                                    >
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr><td colSpan="6" style={{ textAlign: 'center', padding: '3rem' }}>No orders found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {pagination && pagination.totalPages > 1 && (
                            <div className="pagination-container">
                                <div className="pagination-status">
                                    Page {pagination.page} of {pagination.totalPages}
                                </div>
                                <div className="pagination-controls">
                                    <button
                                        className="pagination-btn"
                                        disabled={pagination.page <= 1}
                                        onClick={() => handlePageChange(pagination.page - 1)}
                                    > &larr; </button>
                                    <button
                                        className="pagination-btn"
                                        disabled={pagination.page >= pagination.totalPages}
                                        onClick={() => handlePageChange(pagination.page + 1)}
                                    > &rarr; </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Order Details Modal */}
            {selectedOrder && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
                    <div className="card" style={{ width: '90%', maxWidth: '600px', maxHeight: '80vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                            <h2 style={{ margin: 0 }}>Order {selectedOrder.order_code || `#ORD-${selectedOrder.id}`}</h2>
                            <button onClick={() => setSelectedOrder(null)} style={{ border: 'none', background: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Customer:</span>
                                <span style={{ fontWeight: 600 }}>{selectedOrder.customer_name}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Date:</span>
                                <span>{new Date(selectedOrder.created_at).toLocaleString()}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                                <span className="badge badge-success">{selectedOrder.status}</span>
                            </div>
                        </div>

                        <h4 style={{ marginBottom: '1rem' }}>Order Items</h4>
                        <div style={{ backgroundColor: '#f8fafc', borderRadius: '8px', padding: '1rem' }}>
                            {selectedOrder.items.map((item, idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', borderBottom: idx === selectedOrder.items.length - 1 ? 'none' : '1px solid #e2e8f0', paddingBottom: idx === selectedOrder.items.length - 1 ? 0 : '0.75rem' }}>
                                    <div>
                                        <div style={{ fontWeight: 600 }}>{item.product_name}</div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.quantity} x ₹{parseFloat(item.price_at_time).toFixed(2)}</div>
                                    </div>
                                    <div style={{ fontWeight: 700 }}>
                                        ₹{(item.quantity * item.price_at_time).toFixed(2)}
                                    </div>
                                </div>
                            ))}
                            <div style={{ borderTop: '2px solid var(--border-color)', marginTop: '1rem', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ fontWeight: 700 }}>Grand Total</span>
                                <span style={{ fontWeight: 800, color: 'var(--primary-color)', fontSize: '1.2rem' }}>
                                    ₹{parseFloat(selectedOrder.total_amount).toFixed(2)}
                                </span>
                            </div>
                        </div>

                        <button
                            className="btn btn-primary"
                            style={{ width: '100%', marginTop: '2rem' }}
                            onClick={() => setSelectedOrder(null)}
                        >
                            Close Details
                        </button>
                    </div>
                </div>
            )}

            <style jsx>{`
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
}
