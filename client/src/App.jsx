import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import AppShell from './components/AppShell';
import Toast from './components/Toast';
import Login from './pages/Login';
import Register from './pages/Register';
import JobListings from './pages/JobListings';
import JobDetail from './pages/JobDetail';
import RecruiterDashboard from './pages/RecruiterDashboard';
import CandidateProfile from './pages/CandidateProfile';
import SavedJobs from './pages/SavedJobs';
import ResumeBuilder from './pages/ResumeBuilder';
import InterviewSimulator from './pages/InterviewSimulator';
import ProfilePage from './pages/ProfilePage';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
    return (
        <AuthProvider>
            <NotificationProvider>
                <ThemeProvider>
                    <BrowserRouter>
                        <div className="App">
                            <Toast />
                            <AppShell>
                                <Routes>
                                    <Route path="/" element={<Navigate to="/jobs" replace />} />
                                    <Route path="/login" element={<Login />} />
                                    <Route path="/register" element={<Register />} />
                                    <Route path="/jobs" element={<JobListings />} />
                                    <Route path="/jobs/:id" element={<JobDetail />} />

                                    <Route
                                        path="/saved-jobs"
                                        element={
                                            <ProtectedRoute allowedRole="candidate">
                                                <SavedJobs />
                                            </ProtectedRoute>
                                        }
                                    />

                                    <Route
                                        path="/resume-builder"
                                        element={
                                            <ProtectedRoute allowedRole="candidate">
                                                <ResumeBuilder />
                                            </ProtectedRoute>
                                        }
                                    />

                                    <Route
                                        path="/interview-simulator"
                                        element={
                                            <ProtectedRoute allowedRole="candidate">
                                                <InterviewSimulator />
                                            </ProtectedRoute>
                                        }
                                    />

                                    <Route
                                        path="/dashboard/recruiter"
                                        element={
                                            <ProtectedRoute allowedRole="recruiter">
                                                <RecruiterDashboard />
                                            </ProtectedRoute>
                                        }
                                    />

                                    <Route
                                        path="/dashboard/candidate"
                                        element={
                                            <ProtectedRoute allowedRole="candidate">
                                                <CandidateProfile />
                                            </ProtectedRoute>
                                        }
                                    />

                                    <Route
                                        path="/profile"
                                        element={
                                            <ProtectedRoute>
                                                <ProfilePage />
                                            </ProtectedRoute>
                                        }
                                    />
                                </Routes>
                            </AppShell>
                        </div>
                    </BrowserRouter>
                </ThemeProvider>
            </NotificationProvider>
        </AuthProvider>
    );
}

export default App;
