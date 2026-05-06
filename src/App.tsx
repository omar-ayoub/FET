import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BaseLayout } from './components/BaseLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ClientConfigProvider, useClientConfig } from './contexts/ClientConfigContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LoginPage, HomePage, ExpensesPage, RecordPage, SettingsPage, ForgotPasswordPage, SetupPasswordPage, ResetPasswordPage } from './pages';
import { ReviewPage } from './pages/ReviewPage';
import { startAutoPurge } from './db/purge';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function AutoPurgeEffect() {
  const { auto_purge_days } = useClientConfig();
  useEffect(() => {
    if (typeof indexedDB !== 'undefined') {
      const stopPurge = startAutoPurge(auto_purge_days);
      return () => stopPurge();
    }
  }, [auto_purge_days]);
  return null;
}

function App() {
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <ClientConfigProvider>
      <AutoPurgeEffect />
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/setup-password" element={<SetupPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<BaseLayout />}>
              <Route element={<ProtectedRoute />}>
                <Route index element={<HomePage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="record" element={<RecordPage />} />
                <Route path="review" element={<ReviewPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>
            {/* Admin dashboard — lazy-loaded, separate auth */}
            <Route
              path="/admin/*"
              element={
                <Suspense fallback={
                  <div className="flex items-center justify-center h-screen bg-surface-secondary">
                    <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                }>
                  <AdminApp />
                </Suspense>
              }
            />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
      </ClientConfigProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
