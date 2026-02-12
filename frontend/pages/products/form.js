import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';

export default function ProductForm() {
    const router = useRouter();
    const { id } = router.query;
    const isEditMode = !!id;

    const [formData, setFormData] = useState({
        name: '',
        sku: '',
        price: '',
        description: '',
        category_id: ''
    });

    const [categories, setCategories] = useState([]);

    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [existingImage, setExistingImage] = useState(null);

    useEffect(() => {
        fetchCategories();
        if (isEditMode) {
            fetchProduct();
        }
    }, [id]);

    const fetchCategories = async () => {
        try {
            // Fetch more categories to ensure they show up in dropdown
            const res = await api.get('/categories?limit=100');
            if (res.data && res.data.data) {
                setCategories(res.data.data);
            } else if (Array.isArray(res.data)) {
                setCategories(res.data);
            }
        } catch (err) {
            console.error('Error fetching categories:', err);
        }
    };

    const fetchProduct = async () => {
        try {
            const res = await api.get(`/products/${id}`);
            // Ensure no null values
            setFormData({
                name: res.data.name || '',
                sku: res.data.sku || '',
                price: res.data.price || '',
                description: res.data.description || '',
                category_id: res.data.category_id || ''
            });
            if (res.data.image_url) {
                setExistingImage(`http://localhost:5000${res.data.image_url}`);
            }
        } catch (err) {
            console.error('Failed to fetch product', err);
            alert('Failed to load product details');
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImageFile(file);
            // Create preview
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Create FormData for multipart/form-data
            const formDataToSend = new FormData();
            formDataToSend.append('name', formData.name);
            formDataToSend.append('sku', formData.sku);
            formDataToSend.append('price', formData.price);
            formDataToSend.append('description', formData.description);
            formDataToSend.append('category_id', formData.category_id);

            if (imageFile) {
                formDataToSend.append('image', imageFile);
            }

            if (isEditMode) {
                await api.put(`/products/${id}`, formDataToSend, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });
            } else {
                await api.post('/products', formDataToSend, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });
            }
            router.push('/products');
        } catch (err) {
            console.error('Error saving product', err);
            alert('Error saving product');
        }
    };

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>
                    {isEditMode ? 'Edit Product' : 'Add New Product'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    {isEditMode ? 'Modify existing product details' : 'List a new item in the marketplace'}
                </p>
            </div>

            <div className="card">
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Product Name</label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                className="search-input"
                                style={{ width: '100%' }}
                                placeholder="Enter product name..."
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>SKU Identifier</label>
                            <input
                                type="text"
                                name="sku"
                                value={formData.sku}
                                onChange={handleChange}
                                required
                                disabled={isEditMode}
                                className="search-input"
                                style={{ width: '100%', backgroundColor: isEditMode ? '#f8fafc' : 'white' }}
                                placeholder="e.g. PROD-001"
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Category</label>
                            <select
                                name="category_id"
                                value={formData.category_id}
                                onChange={handleChange}
                                className="search-input"
                                style={{ width: '100%' }}
                            >
                                <option value="">Select Category</option>
                                {Array.isArray(categories) && categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Price (₹)</label>
                            <input
                                type="number"
                                name="price"
                                value={formData.price}
                                onChange={handleChange}
                                required
                                step="0.01"
                                className="search-input"
                                style={{ width: '100%' }}
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Description</label>
                        <textarea
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            rows="4"
                            className="search-input"
                            style={{ width: '100%', resize: 'vertical' }}
                            placeholder="Write a brief description of the product..."
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Product Image</label>
                        <div style={{
                            border: '2px dashed var(--border-color)',
                            borderRadius: '12px',
                            padding: '1.5rem',
                            textAlign: 'center',
                            backgroundColor: '#f8fafc'
                        }}>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                                style={{ display: 'none' }}
                                id="image-upload"
                            />
                            <label htmlFor="image-upload" className="btn" style={{ backgroundColor: 'white', border: '1px solid var(--border-color)', marginBottom: '1rem', cursor: 'pointer' }}>
                                📁 Choose File
                            </label>
                            {(imagePreview || existingImage) && (
                                <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    <img
                                        src={imagePreview || existingImage}
                                        alt="Product preview"
                                        style={{
                                            maxWidth: '150px',
                                            maxHeight: '150px',
                                            objectFit: 'contain',
                                            borderRadius: '8px',
                                            boxShadow: 'var(--shadow-md)'
                                        }}
                                    />
                                    <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                        {imagePreview ? 'New Preview' : 'Current Image'}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                        <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }}>
                            {isEditMode ? 'Update Product' : 'Create Product'}
                        </button>
                        <button
                            type="button"
                            className="btn"
                            onClick={() => router.push('/products')}
                            style={{ backgroundColor: '#f1f5f9', padding: '0.75rem 2rem' }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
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
