import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BaseLayout } from './components/BaseLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LoginPage, HomePage, ExpensesPage, RecordPage, SettingsPage } from './pages';
import { ReviewPage } from './pages/ReviewPage';
import { startAutoPurge } from './db/purge';

function App() {
  useEffect(() => {
    if (typeof indexedDB !== 'undefined') {
      const stopPurge = startAutoPurge();
      return () => stopPurge();
    }
  }, []);

  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<BaseLayout />}>
              <Route element={<ProtectedRoute />}>
                <Route index element={<HomePage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="record" element={<RecordPage />} />
                <Route path="review" element={<ReviewPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
