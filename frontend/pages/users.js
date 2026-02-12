import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { isAdmin, canAdd, canDelete, canUpdate, canExport } from '../lib/auth';

export default function Users() {
    const [users, setUsers] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [loading, setLoading] = useState(true);
    const [previewImage, setPreviewImage] = useState(null);
    const router = useRouter();

    const currentPage = pagination?.page || 1;

    useEffect(() => {
        if (!isAdmin()) {
            router.push('/');
            return;
        }
        fetchUsers(currentPage);
    }, [currentPage, searchTerm, startDate, endDate]);

    // Reset page on search or date change
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm, startDate, endDate]);

    const fetchUsers = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const res = await api.get(`/users?page=${page}&limit=${limit}&search=${searchTerm}&startDate=${startDate}&endDate=${endDate}`);

            if (res.data && res.data.data) {
                setUsers(res.data.data);
                if (res.data.pagination) {
                    setPagination(res.data.pagination);
                }
            } else if (Array.isArray(res.data)) {
                setUsers(res.data);
            }
        } catch (err) {
            console.error('Error fetching users:', err);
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
        if (!confirm('Are you sure you want to remove this user? This action cannot be undone.')) return;
        try {
            await api.delete(`/users/${id}`);
            fetchUsers(currentPage);
        } catch (err) {
            alert('Error deleting user');
        }
    };

    const exportCSV = () => {
        const csv = Papa.unparse(users.map(({ id, username, email, mobile, role, created_at }) => ({
            ID: id, Username: username, Email: email || 'N/A', Mobile: mobile || 'N/A', Role: role, Joined: new Date(created_at).toLocaleDateString()
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'users_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'User Directory Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["Username", "Email", "Mobile", "Role", "Joined Date"];
        const tableRows = users.map(user => [
            user.username,
            user.email || 'N/A',
            user.mobile || 'N/A',
            user.role,
            new Date(user.created_at).toLocaleDateString()
        ]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('users_export.pdf');
    };

    const today = new Date().toISOString().split('T')[0];

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>User Management</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Control access and manage team roles</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    {canExport('users') && (
                        <div className="export-container">
                            <button className="btn-export" onClick={exportCSV}>
                                <span>📄</span> CSV
                            </button>
                            <button className="btn-export" onClick={exportPDF}>
                                <span>📕</span> PDF
                            </button>
                        </div>
                    )}
                    {canAdd('users') && (
                        <button
                            className="btn btn-primary"
                            onClick={() => router.push('/users/form')}
                        >
                            + Invite User
                        </button>
                    )}
                </div>
            </div>

            <div className="card" style={{ padding: '0' }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Team Directory</h3>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Joined From:</label>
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
                                placeholder="Find team member..."
                                className="search-input"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Updating directory...</div>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Username</th>
                                        <th>Contact Info</th>
                                        <th>Access Role</th>
                                        <th className="text-center">Member Since</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.length > 0 ? (
                                        users.map(user => (
                                            <tr key={user.id}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                        {user.image_url ? (
                                                            <img
                                                                src={`${api.defaults.baseURL.split('/api')[0]}${user.image_url}`}
                                                                alt={user.username}
                                                                style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', cursor: 'pointer' }}
                                                                onClick={() => setPreviewImage(`${api.defaults.baseURL.split('/api')[0]}${user.image_url}`)}
                                                            />
                                                        ) : (
                                                            <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700 }}>
                                                                {user.username.charAt(0).toUpperCase()}
                                                            </div>
                                                        )}
                                                        <span style={{ fontWeight: 600 }}>{user.username}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div style={{ fontSize: '0.85rem' }}>
                                                        <div style={{ color: 'var(--text-color)', fontWeight: 500 }}>{user.email || 'No email'}</div>
                                                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{user.mobile || 'No mobile'}</div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className={`badge ${user.role === 'admin' ? 'badge-primary' : 'badge-success'}`}>
                                                        {user.role}
                                                    </span>
                                                </td>
                                                <td className="text-center" style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                                    {new Date(user.created_at).toLocaleDateString()}
                                                </td>
                                                <td className="text-center">
                                                    {(canUpdate('users') || canDelete('users')) && (
                                                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                                                            {canUpdate('users') && (
                                                                <button
                                                                    className="btn"
                                                                    style={{ backgroundColor: '#f1f5f9' }}
                                                                    onClick={() => router.push(`/users/form?id=${user.id}`)}
                                                                >
                                                                    Edit
                                                                </button>
                                                            )}
                                                            {canDelete('users') && (
                                                                <button
                                                                    className="btn"
                                                                    style={{ backgroundColor: '#fee2e2', color: '#dc2626' }}
                                                                    onClick={() => handleDelete(user.id)}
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
                                            <td colSpan="6" style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                                                No team members found in directory.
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
                                    Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} users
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

            {/* Image Preview Modal */}
            {previewImage && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000
                    }}
                    onClick={() => setPreviewImage(null)}
                >
                    <div
                        style={{
                            width: '400px',
                            height: '400px',
                            backgroundColor: 'white',
                            borderRadius: '12px',
                            overflow: 'hidden',
                            position: 'relative'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={previewImage}
                            alt="User Profile"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <button
                            style={{
                                position: 'absolute',
                                top: '10px',
                                right: '10px',
                                border: 'none',
                                background: 'white',
                                borderRadius: '50%',
                                width: '30px',
                                height: '30px',
                                cursor: 'pointer',
                                fontSize: '1.2rem',
                                color: 'black',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 2px 10px rgba(0,0,0,0.2)'
                            }}
                            onClick={() => setPreviewImage(null)}
                        >
                            &times;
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
