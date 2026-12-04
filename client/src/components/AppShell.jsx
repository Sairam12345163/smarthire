import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import Navbar from './Navbar';

const AppShell = ({ children }) => {
    const { user } = useAuth();
    const location = useLocation();
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

    // Dedicated full-screen layout for Auth pages
    if (isAuthPage && !user) {
        return (
            <div className="auth-shell">
                {children}
            </div>
        );
    }

    // Public / non-logged-in layout
    if (!user) {
        return (
            <div className="public-shell">
                <Navbar />
                <div className="public-content" style={{ paddingTop: 'var(--topbar-height)' }}>
                    {children}
                </div>
            </div>
        );
    }

    // Authenticated workspace with role-aware Sidebar & TopBar
    return (
        <div className="app-shell">
            <Sidebar 
                collapsed={collapsed} 
                setCollapsed={setCollapsed} 
                mobileOpen={mobileOpen}
                setMobileOpen={setMobileOpen}
            />
            <div className={`app-main ${collapsed ? 'sidebar-collapsed' : ''}`}>
                <TopBar setMobileOpen={setMobileOpen} />
                <main className="app-content">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default AppShell;
