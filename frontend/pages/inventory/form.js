import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';


export default function InventoryForm() {
    const router = useRouter();
    const { id } = router.query;
    const [formData, setFormData] = useState({
        quantity: '',
        product_name: '',
        sku: ''
    });

    useEffect(() => {
        if (id) {
            fetchInventoryItem();
        }
    }, [id]);

    const fetchInventoryItem = async () => {
        try {
            const res = await api.get(`/inventory/${id}`);
            setFormData({
                quantity: res.data.quantity,
                product_name: res.data.product_name,
                sku: res.data.sku
            });
        } catch (err) {
            console.error('Failed to fetch inventory item', err);
            alert('Failed to load inventory details');
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/inventory/${id}`, { quantity: formData.quantity });
            router.push('/inventory');
        } catch (err) {
            console.error('Error updating inventory', err);
            alert('Error updating inventory');
        }
    };

    if (!id) return <div>Loading...</div>;

    return (
        
            <div style={{ maxWidth: '600px', margin: '0 auto' }}>
                <h1>Update Stock</h1>
                <div className="card">
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Product</label>
                            <input
                                type="text"
                                value={formData.product_name}
                                disabled
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: '#f3f4f6' }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem' }}>SKU</label>
                            <input
                                type="text"
                                value={formData.sku}
                                disabled
                                style={{ width: '100%', padding: '0.5rem', backgroundColor: '#f3f4f6' }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Quantity</label>
                            <input
                                type="number"
                                name="quantity"
                                value={formData.quantity}
                                onChange={handleChange}
                                required
                                style={{ width: '100%', padding: '0.5rem' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                            <button type="submit" className="btn btn-primary">
                                Update Stock
                            </button>
                            <button
                                type="button"
                                className="btn"
                                onClick={() => router.push('/inventory')}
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
