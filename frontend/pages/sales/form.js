import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';

export default function SaleForm() {
    const router = useRouter();
    const [products, setProducts] = useState([]);
    const [availableQty, setAvailableQty] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [formData, setFormData] = useState({
        product_id: '',
        quantity: 1
    });

    useEffect(() => {
        fetchProducts();
    }, []);

    useEffect(() => {
        if (formData.product_id) {
            fetchAvailability(formData.product_id);
        }
    }, [formData.product_id]);

    const fetchProducts = async () => {
        try {
            const res = await api.get('/products');
            setProducts(res.data);
            if (res.data.length > 0) {
                setFormData(prev => ({ ...prev, product_id: res.data[0].id }));
            }
        } catch (err) {
            console.error('Failed to fetch products', err);
        }
    };

    const fetchAvailability = async (productId) => {
        try {
            const res = await api.get('/inventory');
            const item = res.data.find(inv => inv.product_id == productId);
            setAvailableQty(item ? item.quantity : 0);
        } catch (err) {
            console.error('Failed to fetch inventory', err);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (availableQty !== null && formData.quantity > availableQty) {
            setError(`You cannot sell more than available quantity (${availableQty})`);
            setLoading(false);
            return;
        }

        try {
            const product = products.find(p => p.id == formData.product_id);
            if (!product) return;

            const totalPrice = product.price * formData.quantity;

            await api.post('/sales', {
                product_id: formData.product_id,
                quantity: parseInt(formData.quantity),
                total_price: totalPrice
            });

            router.push('/sales');
        } catch (err) {
            console.error('Error recording sale', err);
            setError(err.response?.data?.error || 'Error recording sale');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h1>Record New Sale</h1>
            <div className="card">
                {error && (
                    <div style={{
                        background: '#fee2e2',
                        border: '1px solid #ef4444',
                        color: '#b91c1c',
                        padding: '0.75rem',
                        borderRadius: '0.5rem',
                        marginBottom: '1rem'
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Product</label>
                        <select
                            name="product_id"
                            value={formData.product_id}
                            onChange={handleChange}
                            style={{ width: '100%', padding: '0.5rem' }}
                        >
                            {products.map(p => (
                                <option key={p.id} value={p.id}>{p.name} (₹{p.price})</option>
                            ))}
                        </select>
                        {availableQty !== null && (
                            <p style={{ marginTop: '0.25rem', fontSize: '0.875rem', color: availableQty < 10 ? '#ef4444' : '#6b7280' }}>
                                Available Stock: <strong>{availableQty}</strong>
                            </p>
                        )}
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Quantity</label>
                        <input
                            type="number"
                            name="quantity"
                            value={formData.quantity}
                            onChange={handleChange}
                            required
                            min="1"
                            style={{ width: '100%', padding: '0.5rem' }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                        <button type="submit" className="btn btn-primary" disabled={loading}>
                            {loading ? 'Processing...' : 'Record Sale'}
                        </button>
                        <button
                            type="button"
                            className="btn"
                            onClick={() => router.push('/sales')}
                            style={{ backgroundColor: '#ccc' }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
