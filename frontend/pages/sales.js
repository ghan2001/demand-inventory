import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { canAdd, canExport } from '../lib/auth';

export default function Sales() {
    const [sales, setSales] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    const currentPage = pagination?.page || 1;

    useEffect(() => {
        fetchSales(currentPage);
    }, [currentPage, searchTerm, startDate, endDate]);

    // Reset page on search or date change
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm, startDate, endDate]);

    const fetchSales = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const res = await api.get(`/sales?page=${page}&limit=${limit}&search=${searchTerm}&startDate=${startDate}&endDate=${endDate}`);

            if (res.data && res.data.data) {
                setSales(res.data.data);
                if (res.data.pagination) {
                    setPagination(res.data.pagination);
                }
            } else if (Array.isArray(res.data)) {
                setSales(res.data);
            }
        } catch (err) {
            console.error('Error fetching sales:', err);
        } finally {
            setLoading(false);
        }
    };

    const handlePageChange = (newPage) => {
        if (pagination && newPage >= 1 && newPage <= (pagination.totalPages || 1)) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    const exportCSV = () => {
        const csv = Papa.unparse(sales.map(({ id, product_name, sku, quantity, total_price, sale_date }) => ({
            ID: id, Product: product_name, SKU: sku, Quantity: quantity, Total: total_price, Date: new Date(sale_date).toLocaleDateString()
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'sales_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'Sales Intelligence Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["Product", "Quantity", "Total", "Date"];
        const tableRows = sales.map(s => [s.product_name, s.quantity, `Rs.${s.total_price}`, new Date(s.sale_date).toLocaleDateString()]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('sales_export.pdf');
    };

    const today = new Date().toISOString().split('T')[0];

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Sales Intelligence</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Track transactions and business performance</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    {canExport('sales') && (
                        <div className="export-container">
                            <button className="btn-export" onClick={exportCSV}>
                                <span>📄</span> CSV
                            </button>
                            <button className="btn-export" onClick={exportPDF}>
                                <span>📕</span> PDF
                            </button>
                        </div>
                    )}
                    {canAdd('sales') && (
                        <button
                            className="btn btn-primary"
                            onClick={() => router.push('/sales/form')}
                        >
                            + New Sale
                        </button>
                    )}
                </div>
            </div>

            <div className="card" style={{ padding: '0' }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Transaction Ledger</h3>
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
                                placeholder="Search sales history..."
                                className="search-input"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Compiling ledger...</div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Transaction Details</th>
                                        <th>Product / SKU</th>
                                        <th className="text-center">Qty</th>
                                        <th className="text-right">Sale Value</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sales.length > 0 ? (
                                        sales.map(s => (
                                            <tr key={s.id}>
                                                <td>
                                                    <div style={{ fontWeight: 600 }}>TX-#{s.id}</div>
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                        {new Date(s.sale_date).toLocaleDateString()} {new Date(s.sale_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div style={{ fontWeight: 500 }}>{s.product_name}</div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--primary-color)' }}>{s.sku}</div>
                                                </td>
                                                <td className="text-center">
                                                    <span style={{ fontWeight: 600 }}>{s.quantity}</span>
                                                </td>
                                                <td className="text-right" style={{ fontWeight: 700, color: 'var(--success-color)' }}>
                                                    ₹{parseFloat(s.total_price || 0).toFixed(2)}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="4" style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                                                No sales recorded yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Controls */}
                        {pagination && pagination.totalPages > 1 && (
                            <div className="pagination-container">
                                <div className="pagination-status">
                                    Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} sales
                                </div>
                                <div className="pagination-controls">
                                    <button
                                        className="pagination-btn"
                                        disabled={pagination.page <= 1}
                                        onClick={() => handlePageChange(pagination.page - 1)}
                                    >
                                        &larr;
                                    </button>
                                    {[...Array(pagination.totalPages || 0)].map((_, i) => (
                                        <button
                                            key={i + 1}
                                            className={`pagination-btn ${pagination.page === i + 1 ? 'active' : ''}`}
                                            onClick={() => handlePageChange(i + 1)}
                                        >
                                            {i + 1}
                                        </button>
                                    ))}
                                    <button
                                        className="pagination-btn"
                                        disabled={pagination.page >= pagination.totalPages}
                                        onClick={() => handlePageChange(pagination.page + 1)}
                                    >
                                        &rarr;
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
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
