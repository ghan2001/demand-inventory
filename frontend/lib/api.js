import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5000/api', // Backend URL
});

// Add interceptor to include user role in headers
api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                if (user && user.role) {
                    config.headers['x-user-role'] = user.role;
                }
                if (user && user.username) {
                    config.headers['x-user-name'] = user.username;
                }
            } catch (e) {
                console.error("Failed to parse user for API header", e);
            }
        }
    }
    return config;
});

export default api;
