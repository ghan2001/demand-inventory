import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { canAdd, canUpdate, canDelete, canExport } from '../lib/auth';

export default function Categories() {
    const [categories, setCategories] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [counts, setCounts] = useState({});
    const router = useRouter();

    const currentPage = pagination?.page || 1;

    useEffect(() => {
        fetchData(currentPage);
    }, [currentPage, searchTerm]);

    // Reset page on new search
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm]);

    const fetchData = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const [catRes, prodRes] = await Promise.all([
                api.get(`/categories?page=${page}&limit=${limit}&search=${searchTerm}`),
                api.get('/products?limit=1000') // Get more for counts
            ]);

            if (catRes.data && catRes.data.data) {
                setCategories(catRes.data.data);
                if (catRes.data.pagination) {
                    setPagination(catRes.data.pagination);
                }
            } else if (Array.isArray(catRes.data)) {
                setCategories(catRes.data);
            }

            // Calculate product counts per category
            const countMap = {};
            const products = prodRes.data.data || (Array.isArray(prodRes.data) ? prodRes.data : []);
            products.forEach(p => {
                if (p.category_id) {
                    countMap[p.category_id] = (countMap[p.category_id] || 0) + 1;
                }
            });
            setCounts(countMap);
        } catch (err) {
            console.error('Error fetching categories:', err);
        } finally {
            setLoading(false);
        }
    };

    const handlePageChange = (newPage) => {
        if (pagination && newPage >= 1 && newPage <= (pagination.totalPages || 1)) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this category? Products linked to it will remain but without a category.')) return;
        try {
            await api.delete(`/categories/${id}`);
            fetchData(currentPage);
        } catch (err) {
            alert('Error deleting category');
        }
    };

    const exportCSV = () => {
        const csv = Papa.unparse(categories.map(({ id, name, description }) => ({
            ID: id, Name: name, Description: description, 'Product Count': counts[id] || 0
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'categories_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'Categorization Repository Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["Name", "Description", "Products"];
        const tableRows = categories.map(cat => [cat.name, cat.description || 'N/A', counts[cat.id] || 0]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('categories_export.pdf');
    };

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Categorization</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Organize your products for better management</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    {canExport('categories') && (
                        <div className="export-container">
                            <button className="btn-export" onClick={exportCSV}>
                                <span>📄</span> CSV
                            </button>
                            <button className="btn-export" onClick={exportPDF}>
                                <span>📕</span> PDF
                            </button>
                        </div>
                    )}
                    {canAdd('categories') && (
                        <button
                            className="btn btn-primary"
                            onClick={() => router.push('/categories/form')}
                        >
                            + Create Category
                        </button>
                    )}
                </div>
            </div>

            <div className="card" style={{ padding: '0' }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Category Repository</h3>
                    <div className="search-wrapper">
                        <input
                            type="text"
                            placeholder="Find category..."
                            className="search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Scanning categories...</div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Category Details</th>
                                        <th>Description</th>
                                        <th className="text-center">Count</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.length > 0 ? (
                                        categories.map(cat => (
                                            <tr key={cat.id}>
                                                <td style={{ fontWeight: '600' }}>
                                                    <div style={{ color: 'var(--primary-color)' }}>{cat.name}</div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CID-{cat.id}</div>
                                                </td>
                                                <td style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                                    {cat.description || <span style={{ fontStyle: 'italic', opacity: 0.5 }}>No summary provided</span>}
                                                </td>
                                                <td className="text-center">
                                                    <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                                                        {counts[cat.id] || 0} Products
                                                    </span>
                                                </td>
                                                <td className="text-center">
                                                    {(canUpdate('categories') || canDelete('categories')) && (
                                                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                                                            {canUpdate('categories') && (
                                                                <button
                                                                    className="btn"
                                                                    style={{ backgroundColor: '#f1f5f9' }}
                                                                    onClick={() => router.push(`/categories/form?id=${cat.id}`)}
                                                                >
                                                                    Edit
                                                                </button>
                                                            )}
                                                            {canDelete('categories') && (
                                                                <button
                                                                    className="btn"
                                                                    style={{ backgroundColor: '#fee2e2', color: '#dc2626' }}
                                                                    onClick={() => handleDelete(cat.id)}
                                                                >
                                                                    Delete
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="4" style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                                                No categories found in registry.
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
                                    Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} entries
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
