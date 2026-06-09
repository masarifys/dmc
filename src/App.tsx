import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/components/AuthContext';
import Splash from '@/components/Splash';
import Login from '@/components/Auth/Login';
import PatientDashboard from '@/components/Patient/Dashboard';
import DoctorDashboard from '@/components/Doctor/Dashboard';
import AdminDashboard from '@/components/Admin/Dashboard';
import NotificationCenter from '@/components/Notifications/NotificationCenter';
import { Sun, Moon } from 'lucide-react';

function AppContent() {
  const { user, loading, initialized, theme, toggleTheme } = useAuth();
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  if (loading || !initialized) {
    return (
      <div className="min-h-screen bg-[#0059B2] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin" />
          <p className="text-white font-bold opacity-60">Memuat Sesi...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <button
          id="theme-toggle-anon"
          onClick={toggleTheme}
          className="fixed bottom-6 right-6 z-[95] w-12 h-12 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 shadow-xl flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer hover:scale-110 active:scale-95 transition-all outline-none"
          title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-600" />}
        </button>
        <Login />
      </>
    );
  }

  return (
    <>
      <NotificationCenter />
      <button
        id="theme-toggle"
        onClick={toggleTheme}
        className="fixed bottom-24 right-5 sm:bottom-6 sm:right-6 z-[95] w-12 h-12 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer hover:scale-110 active:scale-95 transition-all outline-none"
        title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
      >
        {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-600" />}
      </button>
      <Routes>
        <Route path="/" element={
          user.role === 'admin' ? <AdminDashboard /> : 
          user.role === 'doctor' ? <DoctorDashboard /> : 
          <PatientDashboard />
        } />
        {/* Additional sub-routes for specific features can be added here */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}
