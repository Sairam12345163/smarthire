import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');

        if (storedUser && token) {
            const parsed = JSON.parse(storedUser);
            setUser(parsed);
            // Sync latest profile fields (e.g. profile_photo) from backend
            api.get('/api/profile/me')
                .then((res) => {
                    if (res.data) {
                        const merged = { ...parsed, ...res.data };
                        localStorage.setItem('user', JSON.stringify(merged));
                        setUser(merged);
                    }
                })
                .catch(() => {
                    // Keep stored user if offline or request fails
                });
        }
        setLoading(false);
    }, []);

    const login = (data) => {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        setUser(data.user);
    };

    const updateUser = useCallback((updates) => {
        setUser((prev) => {
            if (!prev) return prev;
            const merged = { ...prev, ...updates };
            localStorage.setItem('user', JSON.stringify(merged));
            return merged;
        });
    }, []);

    const logout = () => {
        localStorage.clear();
        setUser(null);
    };

    const value = {
        user,
        login,
        updateUser,
        logout,
        loading
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
