import React, { useEffect, useState } from 'react';
import api from '../lib/api';
import { isAdmin } from '../lib/auth';

export default function Offers() {
    const [offers, setOffers] = useState([]);
    const [users, setUsers] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);

    // Form state
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        discount_type: 'percentage',
        discount_value: '',
        min_amount: '0',
        start_date: '',
        end_date: '',
        is_global: true,
        customerIds: [],
        productIds: []
    });

    useEffect(() => {
        fetchOffers();
        fetchUsers();
        fetchProducts();
    }, []);

    const fetchOffers = async () => {
        try {
            const res = await api.get('/offers');
            setOffers(res.data);
        } catch (err) {
            console.error('Error fetching offers', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        const res = await api.get('/users?limit=100');
        setUsers(res.data.data || []);
    };

    const fetchProducts = async () => {
        const res = await api.get('/products?limit=100');
        setProducts(res.data.data || []);
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/offers/${editingId}`, formData);
            } else {
                await api.post('/offers', formData);
            }
            setShowModal(false);
            setEditingId(null);
            fetchOffers();
            resetForm();
        } catch (err) {
            console.error(err);
            alert(err.response?.data?.error || 'Error saving offer');
        }
    };

    const handleEdit = async (offer) => {
        try {
            setEditingId(offer.id);
            // Fetch full details including relations
            const res = await api.get(`/offers/${offer.id}`);
            const fullOffer = res.data;

            setFormData({
                name: fullOffer.name,
                description: fullOffer.description,
                discount_type: fullOffer.discount_type,
                discount_value: fullOffer.discount_value,
                min_amount: fullOffer.min_amount,
                start_date: fullOffer.start_date ? fullOffer.start_date.split('T')[0] : '',
                end_date: fullOffer.end_date ? fullOffer.end_date.split('T')[0] : '',
                is_global: !!fullOffer.is_global,
                customerIds: fullOffer.customerIds || [],
                productIds: fullOffer.productIds || []
            });
            setShowModal(true);
        } catch (err) {
            console.error(err);
            alert('Failed to load offer details');
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            description: '',
            discount_type: 'percentage',
            discount_value: '',
            min_amount: '0',
            start_date: '',
            end_date: '',
            is_global: true,
            customerIds: [],
            productIds: []
        });
        setEditingId(null);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure?')) return;
        try {
            await api.delete(`/offers/${id}`);
            fetchOffers();
        } catch (err) {
            alert('Error deleting offer');
        }
    };

    if (!isAdmin()) {
        return <div style={{ padding: '2rem', textAlign: 'center' }}>Access Denied</div>;
    }

    return (
        <>
            <div style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                    <h1>Offer Management</h1>
                    <button className="btn btn-primary" onClick={() => { resetForm(); setShowModal(true); }}>+ Create New Offer</button>
                </div>

                <div className="card">
                    {loading ? (
                        <p>Loading offers...</p>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>Offer Name</th>
                                    <th>Discount</th>
                                    <th>Validity</th>
                                    <th>Target</th>
                                    <th>Min. Amount</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {offers.map(offer => (
                                    <tr key={offer.id}>
                                        <td>
                                            <strong>{offer.name}</strong>
                                            <div style={{ fontSize: '0.8rem', color: '#666' }}>{offer.description}</div>
                                        </td>
                                        <td>{offer.discount_type === 'percentage' ? `${offer.discount_value}%` : `₹${offer.discount_value}`}</td>
                                        <td style={{ fontSize: '0.85rem' }}>
                                            {offer.start_date ? new Date(offer.start_date).toLocaleDateString() : 'Always'} - {offer.end_date ? new Date(offer.end_date).toLocaleDateString() : 'Forever'}
                                        </td>
                                        <td>
                                            <span className={`badge ${offer.is_global ? 'badge-primary' : 'badge-success'}`}>
                                                {offer.is_global ? '🌍 Global' : '🎯 Targeted'}
                                            </span>
                                        </td>
                                        <td>₹{offer.min_amount}</td>
                                        <td>
                                            <button className="btn" style={{ marginRight: '0.5rem', backgroundColor: '#e0f2fe', color: '#0369a1' }} onClick={() => handleEdit(offer)}>Edit</button>
                                            <button className="btn" style={{ backgroundColor: '#fee2e2', color: '#dc2626' }} onClick={() => handleDelete(offer.id)}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {showModal && (
                    <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                        <div className="modal-content" style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '12px', width: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
                            <h2>{editingId ? 'Edit Offer' : 'Create New Offer'}</h2>
                            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label>Offer Name</label>
                                    <input type="text" className="search-input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
                                </div>
                                <div>
                                    <label>Description</label>
                                    <textarea className="search-input" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                                </div>
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <div style={{ flex: 1 }}>
                                        <label>Discount Type</label>
                                        <select className="search-input" value={formData.discount_type} onChange={e => setFormData({ ...formData, discount_type: e.target.value })}>
                                            <option value="percentage">Percentage (%)</option>
                                            <option value="fixed">Fixed Price (₹)</option>
                                        </select>
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <label>Value</label>
                                        <input type="number" className="search-input" value={formData.discount_value} onChange={e => setFormData({ ...formData, discount_value: e.target.value })} required />
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <div style={{ flex: 1 }}>
                                        <label>Min. Order Amount (₹)</label>
                                        <input type="number" className="search-input" value={formData.min_amount} onChange={e => setFormData({ ...formData, min_amount: e.target.value })} />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <label>Target Group</label>
                                        <select className="search-input" value={formData.is_global} onChange={e => setFormData({ ...formData, is_global: e.target.value === 'true' })}>
                                            <option value="true">Global (All Users)</option>
                                            <option value="false">Specific Customers</option>
                                        </select>
                                    </div>
                                </div>

                                {!formData.is_global && (
                                    <div>
                                        <label>Select Customers</label>
                                        <div style={{ maxHeight: '100px', overflowY: 'auto', border: '1px solid #ddd', padding: '0.5rem' }}>
                                            {users.map(u => (
                                                <div key={u.id}>
                                                    <input type="checkbox" checked={formData.customerIds.includes(u.id)} onChange={e => {
                                                        const updated = e.target.checked ? [...formData.customerIds, u.id] : formData.customerIds.filter(id => id !== u.id);
                                                        setFormData({ ...formData, customerIds: updated });
                                                    }} /> {u.username} ({u.role})
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label>Select Specific Products (Optional)</label>
                                    <div style={{ maxHeight: '100px', overflowY: 'auto', border: '1px solid #ddd', padding: '0.5rem' }}>
                                        {products.map(p => (
                                            <div key={p.id}>
                                                <input type="checkbox" checked={formData.productIds.includes(p.id)} onChange={e => {
                                                    const updated = e.target.checked ? [...formData.productIds, p.id] : formData.productIds.filter(id => id !== p.id);
                                                    setFormData({ ...formData, productIds: updated });
                                                }} /> {p.name}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <div style={{ flex: 1 }}>
                                        <label>Start Date</label>
                                        <input type="date" className="search-input" value={formData.start_date} onChange={e => setFormData({ ...formData, start_date: e.target.value })} />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <label>End Date</label>
                                        <input type="date" className="search-input" value={formData.end_date} onChange={e => setFormData({ ...formData, end_date: e.target.value })} />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                                    <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                                        {editingId ? 'Update Offer' : 'Create Offer'}
                                    </button>
                                    <button type="button" className="btn" style={{ flex: 1, backgroundColor: '#ccc' }} onClick={() => setShowModal(false)}>Cancel</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
