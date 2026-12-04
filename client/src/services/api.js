import axios from 'axios';

const normalizeBaseUrl = (url) => {
    const raw = (url || 'http://localhost:5000').trim();
    return raw.replace(/\/+$/, '').replace(/\/api$/i, '');
};

export const API_BASE_URL = normalizeBaseUrl(process.env.REACT_APP_API_URL);

const api = axios.create({
    baseURL: (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/$/, ''),
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        console.log('Token being sent:', token);
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            localStorage.clear();
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;