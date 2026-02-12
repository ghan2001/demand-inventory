import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
    Elements,
    CardElement,
    useStripe,
    useElements,
} from '@stripe/react-stripe-js';
import api from '../lib/api';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

const CheckoutForm = ({ items, onPaymentSuccess, totalAmount }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [clientSecret, setClientSecret] = useState('');

    useEffect(() => {
        // Create PaymentIntent as soon as the component loads
        const createIntent = async () => {
            try {
                const res = await api.post('/payments/create-payment-intent', { items });
                setClientSecret(res.data.clientSecret);
            } catch (err) {
                setError(err.response?.data?.error || 'Failed to initialize payment');
            }
        };
        createIntent();
    }, [items]);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!stripe || !elements) return;

        setProcessing(true);

        const payload = await stripe.confirmCardPayment(clientSecret, {
            payment_method: {
                card: elements.getElement(CardElement),
            },
        });

        if (payload.error) {
            setError(`Payment failed: ${payload.error.message}`);
            setProcessing(false);
        } else {
            setError(null);
            setProcessing(false);
            onPaymentSuccess();
        }
    };

    return (
        <form onSubmit={handleSubmit} style={{ width: '100%' }}>
            <div style={{
                padding: '1rem',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                backgroundColor: 'white',
                marginBottom: '1rem'
            }}>
                <CardElement
                    options={{
                        style: {
                            base: {
                                fontSize: '16px',
                                color: '#424770',
                                '::placeholder': { color: '#aab7c4' },
                            },
                            invalid: { color: '#9e2146' },
                        },
                    }}
                />
            </div>
            {error && <div style={{ color: 'red', fontSize: '0.8rem', marginBottom: '1rem' }}>{error}</div>}

            <button
                disabled={processing || !stripe || !clientSecret}
                style={{
                    width: '100%',
                    padding: '0.8rem',
                    backgroundColor: 'var(--primary-color)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    cursor: processing ? 'not-allowed' : 'pointer',
                    opacity: processing ? 0.7 : 1
                }}
            >
                {processing ? 'Processing...' : `Pay ₹${totalAmount.toFixed(2)}`}
            </button>
        </form>
    );
};

const StripePayment = ({ items, onPaymentSuccess, totalAmount }) => {
    return (
        <Elements stripe={stripePromise}>
            <CheckoutForm items={items} onPaymentSuccess={onPaymentSuccess} totalAmount={totalAmount} />
        </Elements>
    );
};

export default StripePayment;
