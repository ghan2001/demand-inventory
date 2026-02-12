import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { canUpdate, canExport } from '../lib/auth';

export default function Inventory() {
    const [inventory, setInventory] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    const currentPage = pagination?.page || 1;

    useEffect(() => {
        fetchInventory(currentPage);
    }, [currentPage, searchTerm]);

    // Reset page on search
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm]);

    const fetchInventory = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const res = await api.get(`/inventory?page=${page}&limit=${limit}&search=${searchTerm}`);

            if (res.data && res.data.data) {
                setInventory(res.data.data);
                if (res.data.pagination) {
                    setPagination(res.data.pagination);
                }
            } else if (Array.isArray(res.data)) {
                setInventory(res.data);
            }
        } catch (err) {
            console.error('Error fetching inventory:', err);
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
        const csv = Papa.unparse(inventory.map(({ id, product_name, sku, quantity }) => ({
            ID: id, Product: product_name, SKU: sku, Quantity: quantity
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'inventory_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'Stock Management Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["Product", "SKU", "Quantity"];
        const tableRows = inventory.map(item => [item.product_name, item.sku, item.quantity]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('inventory_export.pdf');
    };

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Stock Management</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Monitor and adjust your live inventory levels</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    {canExport('inventory') && (
                        <div className="export-container">
                            <button className="btn-export" onClick={exportCSV}>
                                <span>📄</span> CSV
                            </button>
                            <button className="btn-export" onClick={exportPDF}>
                                <span>📕</span> PDF
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="card" style={{ padding: '0' }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Active Tracking</h3>
                    <div className="search-wrapper">
                        <input
                            type="text"
                            placeholder="Track item by name or SKU..."
                            className="search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Syncing stock data...</div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Product Details</th>
                                        <th>SKU Identifier</th>
                                        <th className="text-center">Current Quantity</th>
                                        <th className="text-center">Health Status</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {inventory.length > 0 ? (
                                        inventory.map(item => (
                                            <tr key={item.id}>
                                                <td style={{ fontWeight: '600' }}>{item.product_name}</td>
                                                <td><code style={{ fontSize: '0.85rem' }}>{item.sku}</code></td>
                                                <td className="text-center">
                                                    <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>{item.quantity}</span>
                                                </td>
                                                <td className="text-center">
                                                    {item.quantity <= 10 ? (
                                                        <span className="badge badge-danger">Critical</span>
                                                    ) : item.quantity <= 25 ? (
                                                        <span className="badge badge-warning">Low</span>
                                                    ) : (
                                                        <span className="badge badge-success">Healthy</span>
                                                    )}
                                                </td>
                                                <td className="text-center">
                                                    {canUpdate('inventory') && (
                                                        <button
                                                            className="btn btn-primary"
                                                            style={{ fontSize: '0.8125rem' }}
                                                            onClick={() => router.push(`/inventory/form?id=${item.id}`)}
                                                        >
                                                            Update Level
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="5" style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                                                No inventory records found.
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
                                    Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} records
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
