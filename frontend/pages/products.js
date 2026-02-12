import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getCurrentUser, canAdd, canUpdate, canDelete, canExport } from '../lib/auth';

export default function Products() {
    const [products, setProducts] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [selectedImage, setSelectedImage] = useState(null);
    const [cart, setCart] = useState([]);
    const [itemQuantities, setItemQuantities] = useState({});
    const [previewImage, setPreviewImage] = useState(null);
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [offers, setOffers] = useState([]);

    // Import states
    const [showModal, setShowModal] = useState(false);
    const [importPreview, setImportPreview] = useState([]);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState(null);

    const router = useRouter();
    const user = getCurrentUser();
    const isCustomer = user?.role === 'customer';
    const currentPage = pagination?.page || 1;

    useEffect(() => {
        fetchProducts(currentPage);
        fetchOffers();
    }, [currentPage, searchTerm, selectedCategory]);

    useEffect(() => {
        fetchCategories();
    }, []);

    // Reset page to 1 whenever search term changes
    useEffect(() => {
        setPagination(prev => ({ ...prev, page: 1 }));
    }, [searchTerm, selectedCategory]);

    // Independent effect for cart loading
    useEffect(() => {
        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
            try {
                setCart(JSON.parse(savedCart));
            } catch (e) {
                console.error("Failed to load cart", e);
            }
        }
    }, []);

    const fetchProducts = async (page = 1) => {
        setLoading(true);
        try {
            const limit = pagination?.limit || 10;
            const res = await api.get(`/products?page=${page}&limit=${limit}&search=${searchTerm}&categoryId=${selectedCategory}`);

            // Initial render delay to show aesthetics
            if (page === 1 && !searchTerm && !selectedCategory) await new Promise(r => setTimeout(r, 400));

            if (res.data && res.data.data) {
                setProducts(res.data.data);
                if (res.data.pagination) {
                    setPagination(res.data.pagination);
                }

                // Initialize default quantities of 1 for visible products
                const initialQuants = {};
                res.data.data.forEach(p => {
                    initialQuants[p.id] = 1;
                });
                setItemQuantities(prev => ({ ...initialQuants, ...prev }));
            }
        } catch (err) {
            console.error('Error fetching products:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get('/categories?limit=100'); // Get all categories
            if (res.data && res.data.data) {
                setCategories(res.data.data);
            }
        } catch (err) {
            console.error('Error fetching categories:', err);
        }
    };

    const fetchOffers = async () => {
        try {
            // Fetch global offers or user-specific ones if logged in
            const res = await api.get(`/offers/applicable?userId=${user?.id || 0}`);
            setOffers(res.data);
        } catch (err) {
            console.error('Error fetching offers:', err);
        }
    };

    // Save cart to local storage whenever it changes
    useEffect(() => {
        localStorage.setItem('cart', JSON.stringify(cart));
    }, [cart]);

    const handlePageChange = (newPage) => {
        if (pagination && newPage >= 1 && newPage <= (pagination.totalPages || 1)) {
            setPagination(prev => ({ ...prev, page: newPage }));
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this product?')) return;
        try {
            await api.delete(`/products/${id}`);
            fetchProducts(currentPage);
        } catch (err) {
            alert('Error deleting product');
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                    const validData = results.data.filter(p => p.name && p.price && p.sku);
                    setImportPreview(validData);
                    setShowModal(true);
                    setImportResult(null);
                }
            });
        }
    };

    const handleConfirmImport = async () => {
        setImporting(true);
        try {
            const res = await api.post('/products/bulk', importPreview);
            setImportResult(res.data);
            fetchProducts(1);
        } catch (err) {
            alert('Error during bulk import');
        } finally {
            setImporting(false);
        }
    };

    const exportCSV = () => {
        const csv = Papa.unparse(products.map(({ id, name, sku, price, category_name }) => ({
            ID: id, Name: name, SKU: sku, Price: price, Category: category_name
        })));
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'products_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportPDF = () => {
        const doc = new jsPDF();
        const title = 'Product Inventory Report';
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(18);
        doc.text(title, pageWidth / 2, 15, { align: 'center' });

        const tableColumn = ["SKU", "Name", "Category", "Price"];
        const tableRows = products.map(p => [p.sku, p.name, p.category_name || 'N/A', `Rs.${p.price}`]);
        autoTable(doc, { head: [tableColumn], body: tableRows, startY: 25 });
        doc.save('products_export.pdf');
    };

    const addToCart = (product) => {
        const qty = itemQuantities[product.id] || 1;
        const currentInCart = cart.find(item => item.id === product.id)?.quantity || 0;
        const totalRequested = currentInCart + qty;

        if (totalRequested > product.stock) {
            alert(`Sorry, only ${product.stock} units available in stock. You already have ${currentInCart} in your cart.`);
            return;
        }

        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
                return prev.map(item =>
                    item.id === product.id ? { ...item, quantity: item.quantity + qty } : item
                );
            }
            return [...prev, { ...product, quantity: qty }];
        });
        alert(`Added ${qty} ${product.name} to cart!`);
    };

    const updateItemQuantity = (id, delta) => {
        setItemQuantities(prev => ({
            ...prev,
            [id]: Math.max(1, (prev[id] || 1) + delta)
        }));
    };

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Marketplace</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Browse products and manage your cart</p>
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    {cart.length > 0 && (
                        <button
                            className="btn btn-primary"
                            style={{ backgroundColor: 'var(--success-color)', border: 'none', position: 'relative', padding: '0.625rem 1.5rem' }}
                            onClick={() => router.push('/checkout')}
                        >
                            🛒 Checkout
                            <span style={{
                                position: 'absolute',
                                top: '-8px',
                                right: '-8px',
                                backgroundColor: 'var(--danger-color)',
                                color: 'white',
                                borderRadius: '50%',
                                width: '22px',
                                height: '22px',
                                fontSize: '0.7rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '2px solid white',
                                fontWeight: 700
                            }}>
                                {cart.reduce((acc, item) => acc + item.quantity, 0)}
                            </span>
                        </button>
                    )}
                    <div className="export-container">
                        {canExport('products') && (
                            <>
                                <button className="btn-export" onClick={exportCSV}>📄 CSV</button>
                                <button className="btn-export" onClick={exportPDF}>📕 PDF</button>
                            </>
                        )}
                    </div>
                    {canAdd('products') && <button className="btn btn-primary" onClick={() => router.push('/products/form')}>+ New Item</button>}
                </div>
            </div>

            <div className="card" style={{ padding: '0' }}>
                <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '1rem' }}>
                    <h3 style={{ margin: 0 }}>Product Catalog</h3>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                            className="search-input"
                            style={{ width: 'auto', padding: '0.4rem 0.6rem', cursor: 'pointer' }}
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                        >
                            <option value="">All Categories</option>
                            {categories.map(cat => (
                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                        </select>
                        <div className="search-wrapper">
                            <input
                                type="text"
                                placeholder="Find products..."
                                className="search-input"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Refreshing catalog...</div>
                ) : isCustomer ? (
                    /* Card View for Customers */
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                        gap: '1.5rem',
                        padding: '1.5rem'
                    }}>
                        {products.length > 0 ? (
                            products.map(p => (
                                <div key={p.id} className="card product-card" style={{
                                    padding: '1rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '1rem',
                                    transition: 'transform 0.2s, box-shadow 0.2s',
                                    cursor: 'default',
                                    border: '1px solid var(--border-color)',
                                    overflow: 'hidden'
                                }}>
                                    <div style={{
                                        height: '200px',
                                        borderRadius: '12px',
                                        backgroundColor: '#f1f5f9',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '3rem',
                                        position: 'relative'
                                    }}>
                                        {p.image_url ? (
                                            <img
                                                src={`http://localhost:5000${p.image_url}`}
                                                alt={p.name}
                                                style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
                                                onClick={() => setPreviewImage(`http://localhost:5000${p.image_url}`)}
                                            />
                                        ) : '📦'}
                                        <div style={{
                                            position: 'absolute',
                                            top: '10px',
                                            right: '10px',
                                            background: 'rgba(255, 255, 255, 0.9)',
                                            padding: '4px 10px',
                                            borderRadius: '20px',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            boxShadow: 'var(--shadow-sm)'
                                        }}>
                                            {p.category_name || 'N/A'}
                                        </div>
                                    </div>

                                    <div style={{ flex: 1 }}>
                                        <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '1.1rem' }}>{p.name}</h4>
                                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem', display: '-webkit-box', WebkitLineClamp: '2', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                            {p.description || 'Premium high-quality product for your daily needs.'}
                                        </p>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            {(() => {
                                                const productOffer = offers.find(o => o.is_global);
                                                if (productOffer) {
                                                    const discount = productOffer.discount_type === 'percentage'
                                                        ? (p.price * productOffer.discount_value / 100)
                                                        : productOffer.discount_value;
                                                    const finalPrice = Math.max(0, p.price - discount);
                                                    return (
                                                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                                                            <span style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary-color)' }}>
                                                                ₹{finalPrice.toFixed(2)}
                                                            </span>
                                                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                                                                ₹{parseFloat(p.price || 0).toFixed(2)}
                                                            </span>
                                                        </div>
                                                    )
                                                }
                                                return (
                                                    <span style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary-color)' }}>
                                                        ₹{parseFloat(p.price || 0).toFixed(2)}
                                                    </span>
                                                )
                                            })()}
                                            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '6px', overflow: 'hidden', padding: '2px' }}>
                                                <button
                                                    onClick={() => updateItemQuantity(p.id, -1)}
                                                    style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', fontWeight: 'bold' }}
                                                >-</button>
                                                <span style={{ minWidth: '30px', textAlign: 'center', fontSize: '0.9rem', fontWeight: 600 }}>{itemQuantities[p.id] || 1}</span>
                                                <button
                                                    onClick={() => updateItemQuantity(p.id, 1)}
                                                    style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', fontWeight: 'bold' }}
                                                >+</button>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        className="btn btn-primary"
                                        style={{
                                            width: '100%',
                                            padding: '0.75rem',
                                            fontWeight: 600,
                                            backgroundColor: p.stock <= 0 ? '#94a3b8' : 'var(--primary-color)',
                                            cursor: p.stock <= 0 ? 'not-allowed' : 'pointer'
                                        }}
                                        onClick={() => addToCart(p)}
                                        disabled={p.stock <= 0}
                                    >
                                        {p.stock <= 0 ? '🚫 Out of Stock' : '➕ Add to Cart'}
                                    </button>
                                    <div style={{ textAlign: 'center', fontSize: '0.75rem', color: p.stock <= 5 ? 'var(--danger-color)' : 'var(--text-muted)', fontWeight: p.stock <= 5 ? 700 : 400 }}>
                                        {p.stock > 0 ? `${p.stock} units in stock` : 'Restocking soon'}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No products available.</div>
                        )}
                    </div>
                ) : (
                    /* Table View for Admins/Staff */
                    <>
                        <div style={{ overflowX: 'auto' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Product Details</th>
                                        <th>Price</th>
                                        <th className="text-center">Purchase</th>
                                        <th className="text-center">Manage</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.length > 0 ? (
                                        products.map(p => (
                                            <tr key={p.id}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                                        {p.image_url ? (
                                                            <img
                                                                src={`http://localhost:5000${p.image_url}`}
                                                                alt={p.name}
                                                                style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '10px', cursor: 'pointer' }}
                                                                onClick={() => setPreviewImage(`http://localhost:5000${p.image_url}`)}
                                                            />
                                                        ) : (
                                                            <div style={{ width: '50px', height: '50px', borderRadius: '10px', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>📦</div>
                                                        )}
                                                        <div>
                                                            <div style={{ fontWeight: 600 }}>{p.name}</div>
                                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.sku}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td style={{ fontWeight: 700 }}>₹{parseFloat(p.price || 0).toFixed(2)}</td>
                                                <td className="text-center">
                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: '6px', overflow: 'hidden', padding: '2px' }}>
                                                            <button
                                                                onClick={() => updateItemQuantity(p.id, -1)}
                                                                style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', fontWeight: 'bold' }}
                                                            >-</button>
                                                            <span style={{ minWidth: '30px', textAlign: 'center', fontSize: '0.9rem', fontWeight: 600 }}>{itemQuantities[p.id] || 1}</span>
                                                            <button
                                                                onClick={() => updateItemQuantity(p.id, 1)}
                                                                style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', fontWeight: 'bold' }}
                                                            >+</button>
                                                        </div>
                                                        <button
                                                            className="btn btn-primary"
                                                            style={{
                                                                padding: '0.5rem 0.75rem',
                                                                fontSize: '0.8rem',
                                                                backgroundColor: p.stock <= 0 ? '#94a3b8' : 'var(--primary-color)',
                                                                cursor: p.stock <= 0 ? 'not-allowed' : 'pointer'
                                                            }}
                                                            onClick={() => addToCart(p)}
                                                            disabled={p.stock <= 0}
                                                        >
                                                            {p.stock <= 0 ? 'Out' : 'Add'}
                                                        </button>
                                                    </div>
                                                    <div style={{ fontSize: '0.7rem', marginTop: '0.25rem', color: p.stock <= 5 ? 'var(--danger-color)' : 'var(--text-muted)' }}>
                                                        Stock: {p.stock}
                                                    </div>
                                                </td>
                                                <td className="text-center">
                                                    {(canUpdate('products') || canDelete('products')) && (
                                                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                                                            {canUpdate('products') && <button className="btn" style={{ backgroundColor: '#f1f5f9' }} onClick={() => router.push(`/products/form?id=${p.id}`)}>Edit</button>}
                                                            {canDelete('products') && <button className="btn" style={{ backgroundColor: '#fee2e2', color: '#dc2626' }} onClick={() => handleDelete(p.id)}>Delete</button>}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr><td colSpan="4" style={{ textAlign: 'center', padding: '3rem' }}>No items found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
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
                                    >
                                        &larr;
                                    </button>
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
                .product-card:hover {
                    transform: translateY(-5px);
                    box-shadow: var(--shadow-xl);
                }
            `}</style>

            {/* Product Image Preview Modal */}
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
                            alt="Product Preview"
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
        </div>
    );
}
