import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { isAdmin, getCurrentUser } from '../lib/auth';

export default function Roles() {
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [rolePermissions, setRolePermissions] = useState({});
    const router = useRouter();

    useEffect(() => {
        const check = async () => {
            if (!isAdmin()) {
                router.push('/');
                return;
            }
            await fetchData();
        };
        check();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [rolesRes, permsRes] = await Promise.all([
                api.get('/roles'),
                api.get('/permissions')
            ]);

            const rolesData = rolesRes.data || [];
            const permsData = permsRes.data || {};

            setRoles(rolesData);
            setPermissions(permsData);

            // Build role permissions lookup
            const lookup = {};
            rolesData.forEach(role => {
                lookup[role.id] = new Set(
                    (role.permissions || []).map(p => `${p.resource}:${p.action}`)
                );
            });
            setRolePermissions(lookup);
        } catch (err) {
            console.error('Error fetching data:', err);
        } finally {
            setLoading(false);
        }
    };

    const togglePermission = (roleId, resource, action) => {
        setRolePermissions(prev => {
            const updated = { ...prev };
            const key = `${resource}:${action}`;

            if (!updated[roleId]) {
                updated[roleId] = new Set();
            } else {
                updated[roleId] = new Set(updated[roleId]);
            }

            if (updated[roleId].has(key)) {
                updated[roleId].delete(key);
            } else {
                updated[roleId].add(key);
            }

            return updated;
        });
    };

    const hasPermission = (roleId, resource, action) => {
        return rolePermissions[roleId]?.has(`${resource}:${action}`) || false;
    };

    const saveRolePermissions = async (roleId) => {
        setSaving(true);
        try {
            const permissionIds = [];
            // Map over the permissions object to find IDs for enabled actions
            Object.entries(permissions).forEach(([resource, actions]) => {
                actions.forEach(perm => {
                    if (hasPermission(roleId, resource, perm.action)) {
                        permissionIds.push(perm.id);
                    }
                });
            });

            await api.put(`/roles/${roleId}/permissions`, { permissionIds });

            // Sync with local session if we just updated our own role
            const currentUser = getCurrentUser();
            const updatedRole = roles.find(r => r.id === roleId);
            if (currentUser && updatedRole && currentUser.role.toLowerCase() === updatedRole.name.toLowerCase()) {
                const newPerms = [];
                Object.entries(permissions).forEach(([resource, actions]) => {
                    actions.forEach(perm => {
                        if (hasPermission(roleId, resource, perm.action)) {
                            newPerms.push(`${resource}:${perm.action}`);
                        }
                    });
                });
                const updatedUser = { ...currentUser, permissions: newPerms };
                localStorage.setItem('user', JSON.stringify(updatedUser));
            }

            alert('Permissions updated successfully!');
            fetchData();
        } catch (err) {
            console.error('Error saving permissions:', err);
            alert('Failed to save permissions');
        } finally {
            setSaving(false);
        }
    };

    const resources = Object.keys(permissions);
    const allActions = ['view', 'add', 'update', 'delete', 'export', 'add cart', 'delete cart', 'allow checkout'];

    if (loading) {
        return <div style={{ padding: '4rem', textAlign: 'center' }}>
            <div className="loader" style={{ marginBottom: '1rem' }}>⌛</div>
            <p style={{ color: 'var(--text-muted)' }}>Loading Permission Matrix...</p>
        </div>;
    }

    return (
        <div style={{ animation: 'fadeIn 0.5s ease-out', maxWidth: '1400px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem' }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
                        Access Management
                    </h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', fontSize: '1.2rem' }}>
                        Configure granular permissions for every module in your ecosystem
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <button className="btn" onClick={fetchData} style={{ backgroundColor: '#fff', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '0.75rem 1.5rem', fontWeight: 600 }}>
                        🔄 Refresh Matrix
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(600px, 1fr))', gap: '2.5rem' }}>
                {roles.length === 0 ? (
                    <div className="card" style={{ padding: '5rem', textAlign: 'center', gridColumn: '1 / -1' }}>
                        <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }}>🔐</div>
                        <h2>No Roles Defined</h2>
                        <p>Your permission system is currently empty.</p>
                    </div>
                ) : (
                    roles.map(role => (
                        <div key={role.id} className="card" style={{
                            padding: '0',
                            overflow: 'hidden',
                            border: '1px solid var(--border-color)',
                            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.05), 0 8px 10px -6px rgb(0 0 0 / 0.05)',
                            background: '#fff',
                            borderRadius: '24px'
                        }}>
                            <div style={{
                                padding: '2rem',
                                background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
                                borderBottom: '1px solid var(--border-color)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                        <div style={{
                                            width: '48px',
                                            height: '48px',
                                            borderRadius: '16px',
                                            backgroundColor: role.name === 'admin' ? '#fee2e2' : '#dcfce7',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: '1.5rem'
                                        }}>
                                            {role.name === 'admin' ? '🛡️' : '👤'}
                                        </div>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, textTransform: 'capitalize' }}>
                                                {role.name} Role
                                            </h2>
                                            <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                                                {role.description}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    className="btn btn-primary"
                                    onClick={() => saveRolePermissions(role.id)}
                                    disabled={saving}
                                    style={{
                                        padding: '0.875rem 1.75rem',
                                        borderRadius: '14px',
                                        fontWeight: 700,
                                        fontSize: '0.95rem',
                                        background: 'var(--primary-color)',
                                        boxShadow: '0 10px 15px -3px rgba(var(--primary-rgb), 0.3)'
                                    }}
                                >
                                    {saving ? 'Processing...' : '💾 Update Permissions'}
                                </button>
                            </div>

                            <div style={{ padding: '0' }}>
                                <div style={{ overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0' }}>
                                        <thead>
                                            <tr>
                                                <th style={{ padding: '1.5rem', textAlign: 'left', fontWeight: 700, color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid #f1f5f9', background: '#fcfdfe' }}>
                                                    Module
                                                </th>
                                                {allActions.map(action => (
                                                    <th key={action} style={{ padding: '1.5rem 0.5rem', textAlign: 'center', fontWeight: 700, color: '#64748b', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid #f1f5f9', background: '#fcfdfe', minWidth: '100px' }}>
                                                        {action}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {resources.map((resource, idx) => (
                                                <tr key={resource} style={{ transition: 'background 0.2s' }}>
                                                    <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, textTransform: 'capitalize', color: 'var(--text-main)', fontSize: '0.95rem', borderBottom: '1px solid #f8fafc' }}>
                                                        {resource}
                                                    </td>
                                                    {allActions.map(action => {
                                                        const perm = permissions[resource]?.find(p => p.action === action);
                                                        return (
                                                            <td key={action} style={{ padding: '1rem 0', textAlign: 'center', borderBottom: '1px solid #f8fafc' }}>
                                                                {perm ? (
                                                                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                                                                        <label className="permission-switch">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={hasPermission(role.id, resource, action)}
                                                                                onChange={() => togglePermission(role.id, resource, action)}
                                                                            />
                                                                            <span className="slider round"></span>
                                                                        </label>
                                                                    </div>
                                                                ) : (
                                                                    <span style={{ fontSize: '0.75rem', color: '#e2e8f0' }}>N/A</span>
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <style jsx>{`
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                .permission-switch {
                    position: relative;
                    display: inline-block;
                    width: 44px;
                    height: 24px;
                }

                .permission-switch input {
                    opacity: 0;
                    width: 0;
                    height: 0;
                }

                .slider {
                    position: absolute;
                    cursor: pointer;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background-color: #f1f5f9;
                    transition: .4s;
                    border: 1px solid #e2e8f0;
                }

                .slider:before {
                    position: absolute;
                    content: "";
                    height: 18px;
                    width: 18px;
                    left: 2px;
                    bottom: 2px;
                    background-color: white;
                    transition: .4s;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                }

                input:checked + .slider {
                    background-color: var(--primary-color);
                    border-color: var(--primary-color);
                }

                input:focus + .slider {
                    box-shadow: 0 0 1px var(--primary-color);
                }

                input:checked + .slider:before {
                    transform: translateX(20px);
                }

                .slider.round {
                    border-radius: 34px;
                }

                .slider.round:before {
                    border-radius: 50%;
                }
            `}</style>
        </div>
    );
}
