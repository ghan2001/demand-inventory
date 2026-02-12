import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';


export default function UserForm() {
    const router = useRouter();
    const { id } = router.query;
    const isEditMode = !!id;

    const [formData, setFormData] = useState({
        username: '',
        email: '',
        mobile: '',
        password: '',
        role: 'staff' // Default role
    });

    const [selectedImage, setSelectedImage] = useState(null);

    const [passwordErrors, setPasswordErrors] = useState({
        length: false,
        uppercase: false,
        special: false
    });

    useEffect(() => {
        if (isEditMode) {
            fetchUser();
        }
    }, [id]);

    const fetchUser = async () => {
        try {
            const res = await api.get(`/users/${id}`);
            setFormData({
                username: res.data.username,
                email: res.data.email || '',
                mobile: res.data.mobile || '',
                password: '', // Don't fetch password
                role: res.data.role
            });
        } catch (err) {
            console.error('Failed to fetch user', err);
            alert('Failed to load user details');
        }
    };

    const validatePassword = (password) => {
        const errors = {
            length: password.length < 8,
            uppercase: !/[A-Z]/.test(password),
            special: !/[@#$%&*!]/.test(password)
        };
        setPasswordErrors(errors);
        return !errors.length && !errors.uppercase && !errors.special;
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedImage(file);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));

        if (name === 'password') {
            validatePassword(value);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate password for new users with specific error messages
        if (!isEditMode) {
            const errors = [];

            if (formData.password.length < 8) {
                errors.push('Password length should be at least 8 characters');
            }
            if (!/[A-Z]/.test(formData.password)) {
                errors.push('Password should have at least one uppercase letter');
            }
            if (!/[@#$%&*!]/.test(formData.password)) {
                errors.push('Password should have at least one special character (@ # $ % & * !)');
            }

            if (errors.length > 0) {
                alert(errors.join('\n'));
                return;
            }
        }

        try {
            const data = new FormData();
            data.append('username', formData.username);
            data.append('email', formData.email);
            data.append('mobile', formData.mobile);
            data.append('role', formData.role);
            if (formData.password) {
                data.append('password', formData.password);
            }
            if (selectedImage) {
                data.append('image', selectedImage);
            }

            if (isEditMode) {
                await api.put(`/users/${id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            } else {
                await api.post('/users', data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }
            router.push('/users');
        } catch (err) {
            console.error('Error saving user', err);
            alert(err.response?.data?.error || 'Error saving user');
        }
    };

    return (

        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
            <h1>{isEditMode ? 'Edit User' : 'Add New User'}</h1>
            <div className="card">
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Username</label>
                        <input
                            type="text"
                            name="username"
                            value={formData.username}
                            onChange={handleChange}
                            required
                            style={{ width: '100%', padding: '0.5rem' }}
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Email</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            style={{ width: '100%', padding: '0.5rem' }}
                            placeholder="user@example.com"
                        />
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Mobile Number</label>
                        <input
                            type="text"
                            name="mobile"
                            value={formData.mobile}
                            onChange={handleChange}
                            style={{ width: '100%', padding: '0.5rem' }}
                            placeholder="+1 234 567 890"
                        />
                    </div>

                    {!isEditMode && (
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Password</label>
                            <input
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                required={!isEditMode}
                                style={{ width: '100%', padding: '0.5rem' }}
                            />

                            {formData.password && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                                    <p style={{ marginBottom: '0.25rem', fontWeight: 'bold' }}>Password must have:</p>
                                    <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
                                        <li style={{ color: passwordErrors.length ? '#dc2626' : '#16a34a' }}>
                                            {passwordErrors.length ? '✗' : '✓'} At least 8 characters
                                        </li>
                                        <li style={{ color: passwordErrors.uppercase ? '#dc2626' : '#16a34a' }}>
                                            {passwordErrors.uppercase ? '✗' : '✓'} At least 1 uppercase letter (A–Z)
                                        </li>
                                        <li style={{ color: passwordErrors.special ? '#dc2626' : '#16a34a' }}>
                                            {passwordErrors.special ? '✗' : '✓'} At least 1 special character (@ # $ % & * !)
                                        </li>
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Role</label>
                        <select
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                            style={{ width: '100%', padding: '0.5rem' }}
                        >
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                            <option value="customer">Customer</option>
                            <option value="tenant">Tenant</option>
                        </select>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Profile Image</label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            style={{ width: '100%', padding: '0.5rem' }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                        <button type="submit" className="btn btn-primary">
                            {isEditMode ? 'Update User' : 'Create User'}
                        </button>
                        <button
                            type="button"
                            className="btn"
                            onClick={() => router.push('/users')}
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
