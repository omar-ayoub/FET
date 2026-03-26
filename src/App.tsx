import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BaseLayout } from './components/BaseLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { LoginPage, HomePage, ExpensesPage, RecordPage, SettingsPage } from './pages';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<BaseLayout />}>
            <Route element={<ProtectedRoute />}>
              <Route index element={<HomePage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="record" element={<RecordPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
