import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';

export default function CategoryForm() {
    const router = useRouter();
    const { id } = router.query;
    const [formData, setFormData] = useState({
        name: '',
        description: ''
    });
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(false);

    useEffect(() => {
        if (id) {
            fetchCategory(id);
        }
    }, [id]);

    const fetchCategory = async (catId) => {
        setFetching(true);
        try {
            const res = await api.get(`/categories/${catId}`);
            setFormData({
                name: res.data.name,
                description: res.data.description || ''
            });
        } catch (err) {
            console.error('Error fetching category:', err);
            alert('Could not load category details');
        } finally {
            setFetching(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (id) {
                await api.put(`/categories/${id}`, formData);
            } else {
                await api.post('/categories', formData);
            }
            router.push('/categories');
        } catch (err) {
            console.error('Error saving category:', err);
            alert(err.response?.data?.error || 'Error saving category');
        } finally {
            setLoading(false);
        }
    };

    if (fetching) return <p>Loading...</p>;

    return (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h1>{id ? 'Edit Category' : 'Add New Category'}</h1>
            <div className="card">
                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: '1.5rem' }}>
                        <label className="block text-sm font-medium text-gray-700" style={{ display: 'block', marginBottom: '0.5rem' }}>
                            Category Name
                        </label>
                        <input
                            type="text"
                            required
                            className="search-input"
                            style={{ width: '100%' }}
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Electronics"
                        />
                    </div>

                    <div style={{ marginBottom: '1.5rem' }}>
                        <label className="block text-sm font-medium text-gray-700" style={{ display: 'block', marginBottom: '0.5rem' }}>
                            Description
                        </label>
                        <textarea
                            className="search-input"
                            style={{ width: '100%', height: '100px', paddingTop: '10px' }}
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Brief description of products in this category"
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                        <button
                            type="button"
                            className="btn"
                            style={{ backgroundColor: '#f3f4f6', color: '#374151' }}
                            onClick={() => router.push('/categories')}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading}
                        >
                            {loading ? 'Saving...' : id ? 'Update Category' : 'Create Category'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
