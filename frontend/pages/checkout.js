import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { getCurrentUser, isCustomer } from '../lib/auth';
import StripePayment from '../components/StripePayment';

export default function Checkout() {
    const [cart, setCart] = useState([]);
    const [customerName, setCustomerName] = useState('');
    const [processing, setProcessing] = useState(false);
    const [step, setStep] = useState(1); // 1: Review, 2: Payment, 3: Processing, 4: Success
    const [paymentMethod, setPaymentMethod] = useState('UPI');
    const [orderResult, setOrderResult] = useState(null);
    const [offers, setOffers] = useState([]);
    const [selectedOffer, setSelectedOffer] = useState(null);
    const router = useRouter();

    useEffect(() => {
        const user = getCurrentUser();
        if (user && user.username) {
            setCustomerName(user.username);
        }

        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
            try {
                const parsed = JSON.parse(savedCart);
                if (parsed.length === 0) router.push('/products');
                setCart(parsed);
                fetchApplicableOffers(user?.id, parsed);
            } catch (e) {
                router.push('/products');
            }
        } else {
            router.push('/products');
        }
    }, []);

    const fetchApplicableOffers = async (userId, items) => {
        try {
            const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
            const res = await api.get(`/offers/applicable?userId=${userId || 0}&totalAmount=${subtotal}`);
            setOffers(res.data);
            // Automatically pick the best offer for now (simplified)
            if (res.data.length > 0) {
                setSelectedOffer(res.data[0]);
            }
        } catch (err) {
            console.error('Error fetching offers', err);
        }
    };

    const subtotal = cart.reduce((acc, item) => acc + (parseFloat(item.price) * item.quantity), 0);
    const discountAmount = selectedOffer ? (
        selectedOffer.discount_type === 'percentage'
            ? (subtotal * parseFloat(selectedOffer.discount_value) / 100)
            : parseFloat(selectedOffer.discount_value)
    ) : 0;
    const totalAmount = Math.max(0, subtotal - discountAmount);

    const handlePlaceOrder = async () => {
        setStep(3); // Start Processing

        // Simulate payment gateway delay (2.5 seconds)
        setTimeout(async () => {
            try {
                const orderData = {
                    customer_name: customerName,
                    payment_method: paymentMethod,
                    offer_id: selectedOffer?.id,
                    items: cart.map(item => ({
                        product_id: item.id,
                        quantity: item.quantity
                    }))
                };

                const res = await api.post('/orders', orderData);
                setOrderResult(res.data);

                // Clear cart after success
                localStorage.removeItem('cart');
                setCart([]);
                setStep(4); // Success!
            } catch (err) {
                setStep(2); // Go back to payment if failed
                const errorData = err.response?.data;
                alert(errorData?.message || errorData?.error || 'Failed to process payment');
            }
        }, 2500);
    };

    const removeItem = (id) => {
        const updated = cart.filter(item => item.id !== id);
        setCart(updated);
        localStorage.setItem('cart', JSON.stringify(updated));
        if (updated.length === 0) router.push('/products');
    };

    if (step === 3) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
                <div className="payment-loader"></div>
                <h2 style={{ marginTop: '2rem' }}>Processing Payment...</h2>
                <p style={{ color: 'var(--text-muted)' }}>Securely connecting to your bank</p>
                <style jsx>{`
                    .payment-loader {
                        width: 80px;
                        height: 80px;
                        border: 5px solid #f3f3f3;
                        border-top: 5px solid var(--primary-color);
                        border-radius: 50%;
                        animation: spin 1s linear infinite;
                    }
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                `}</style>
            </div>
        );
    }

    if (step === 4) {
        return (
            <div style={{ textAlign: 'center', padding: '4rem 0' }}>
                <div style={{ fontSize: '5rem', color: '#10b981', marginBottom: '1rem' }}>✓</div>
                <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Order Placed!</h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '1.2rem', maxWidth: '500px', margin: '0 auto 2.5rem' }}>
                    Thank you for your purchase. Your order <strong>{orderResult?.order_code}</strong> has been confirmed and is being processed.
                </p>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                    <button className="btn btn-primary" onClick={() => router.push('/orders/history')}>View My Orders</button>
                    <button className="btn" style={{ backgroundColor: '#f1f5f9' }} onClick={() => router.push('/products')}>Continue Shopping</button>
                </div>
            </div>
        );
    }

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out' }}>
            <div style={{ marginBottom: '2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 700 }}>Checkout</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {step === 1 ? 'Step 1: Review Items' : 'Step 2: Payment Method'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <div style={{ width: '40px', height: '8px', borderRadius: '4px', backgroundColor: 'var(--primary-color)' }}></div>
                    <div style={{ width: '40px', height: '8px', borderRadius: '4px', backgroundColor: step >= 2 ? 'var(--primary-color)' : '#e2e8f0' }}></div>
                    <div style={{ width: '40px', height: '8px', borderRadius: '4px', backgroundColor: '#e2e8f0' }}></div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem', alignItems: 'start' }}>
                {/* Main Content Area */}
                <div>
                    {step === 1 ? (
                        <div className="card" style={{ padding: 0 }}>
                            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
                                <h3 style={{ margin: 0 }}>Order Summary</h3>
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%' }}>
                                    <thead>
                                        <tr>
                                            <th>Product</th>
                                            <th className="text-center">Quantity</th>
                                            <th className="text-right">Subtotal</th>
                                            <th className="text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cart.map(item => (
                                            <tr key={item.id}>
                                                <td>
                                                    <div style={{ fontWeight: 600 }}>{item.name}</div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>₹{parseFloat(item.price).toFixed(2)} / unit</div>
                                                </td>
                                                <td className="text-center" style={{ fontWeight: 600 }}>{item.quantity}</td>
                                                <td className="text-right" style={{ fontWeight: 700 }}>
                                                    ₹{(item.price * item.quantity).toFixed(2)}
                                                </td>
                                                <td className="text-center">
                                                    <button
                                                        onClick={() => removeItem(item.id)}
                                                        style={{ background: 'none', border: 'none', color: 'var(--danger-color)', cursor: 'pointer', fontSize: '0.8rem' }}
                                                    >
                                                        Remove
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className="card">
                            <h3 style={{ marginTop: 0, marginBottom: '1.5rem' }}>Select Payment Method</h3>
                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {[
                                    { id: 'STRIPE', label: 'Credit / Debit Card (Stripe)', icon: '💳' },
                                    { id: 'UPI', label: 'UPI (GPay, PhonePe, Paytm)', icon: '⚡' },
                                    { id: 'COD', label: 'Cash on Delivery', icon: '💵' }
                                ].map(method => (
                                    <div
                                        key={method.id}
                                        onClick={() => setPaymentMethod(method.id)}
                                        style={{
                                            padding: '1.25rem',
                                            borderRadius: '12px',
                                            border: `2px solid ${paymentMethod === method.id ? 'var(--primary-color)' : '#e2e8f0'}`,
                                            backgroundColor: paymentMethod === method.id ? '#f5f3ff' : 'white',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '1rem',
                                            transition: 'all 0.2s'
                                        }}
                                    >
                                        <div style={{ fontSize: '1.5rem' }}>{method.icon}</div>
                                        <div style={{ flex: 1, fontWeight: 600 }}>{method.label}</div>
                                        <div style={{
                                            width: '20px',
                                            height: '20px',
                                            borderRadius: '50%',
                                            border: '2px solid var(--primary-color)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}>
                                            {paymentMethod === method.id && <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: 'var(--primary-color)' }}></div>}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {paymentMethod === 'STRIPE' && (
                                <div style={{ marginTop: '1.5rem' }}>
                                    <StripePayment
                                        items={cart.map(item => ({ product_id: item.id, quantity: item.quantity }))}
                                        totalAmount={totalAmount}
                                        onPaymentSuccess={handlePlaceOrder}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Sidebar: Order Total & Actions */}
                <div style={{ position: 'sticky', top: '2rem' }}>
                    <div className="card">
                        <h3 style={{ marginTop: 0, marginBottom: '1.5rem' }}>Order Details</h3>
                        <div style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600, fontSize: '0.9rem' }}>Customer</label>
                            <input
                                type="text"
                                className="search-input"
                                style={{ width: '100%' }}
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                readOnly={isCustomer()}
                                required
                            />
                        </div>

                        <div style={{ padding: '1.25rem', backgroundColor: '#f8fafc', borderRadius: '12px', marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                                <span style={{ fontWeight: 600 }}>₹{subtotal.toFixed(2)}</span>
                            </div>
                            {selectedOffer && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', color: '#10b981' }}>
                                    <span style={{}}>{selectedOffer.name}</span>
                                    <span style={{ fontWeight: 600 }}>-₹{discountAmount.toFixed(2)}</span>
                                </div>
                            )}
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>Shipping</span>
                                <span style={{ fontWeight: 600, color: '#10b981' }}>FREE</span>
                            </div>
                            <div style={{ borderTop: '1px dotted var(--border-color)', marginTop: '0.75rem', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>Payable Amount</span>
                                <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary-color)' }}>
                                    ₹{totalAmount.toFixed(2)}
                                </span>
                            </div>
                        </div>

                        {step === 1 ? (
                            <button className="btn btn-primary" style={{ width: '100%', padding: '0.8rem' }} onClick={() => setStep(2)}>
                                Proceed to Payment
                            </button>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {paymentMethod !== 'STRIPE' && (
                                    <button className="btn btn-primary" style={{ width: '100%', padding: '0.8rem' }} onClick={handlePlaceOrder}>
                                        Pay ₹{totalAmount.toFixed(2)} via {paymentMethod}
                                    </button>
                                )}
                                <button className="btn" style={{ width: '100%', backgroundColor: '#f1f5f9' }} onClick={() => setStep(1)}>
                                    Back to Summary
                                </button>
                            </div>
                        )}

                        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '1rem' }}>
                            🛡️ Secure 256-bit SSL Encrypted Payment
                        </p>
                    </div>
                </div>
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
