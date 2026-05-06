import { Routes, Route } from 'react-router-dom';
import { AdminAuthProvider } from './contexts/AdminAuthContext';
import { AdminProtectedRoute } from './AdminProtectedRoute';
import { AdminLayout } from './AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmployeeListPage } from './pages/employees/EmployeeListPage';
import { EmployeeDetailPage } from './pages/employees/EmployeeDetailPage';
import { ConfigPage } from './pages/config/ConfigPage';
import { UsageDashboardPage } from './pages/usage/UsageDashboardPage';
import { ExpenseListPage } from './pages/expenses/ExpenseListPage';
import { ExpenseDetailPage } from './pages/expenses/ExpenseDetailPage';
import { GlossaryPage } from './pages/glossary/GlossaryPage';
import { CorrectionsPage } from './pages/corrections/CorrectionsPage';
import { SecurityPage } from './pages/security/SecurityPage';
import { SystemPage } from './pages/system/SystemPage';
import { IntegrationsPage } from './pages/integrations/IntegrationsPage';

export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<AdminProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="employees" element={<EmployeeListPage />} />
            <Route path="employees/:id" element={<EmployeeDetailPage />} />
            <Route path="config" element={<ConfigPage />} />
            <Route path="usage" element={<UsageDashboardPage />} />
            <Route path="expenses" element={<ExpenseListPage />} />
            <Route path="expenses/:id" element={<ExpenseDetailPage />} />
            <Route path="glossary" element={<GlossaryPage />} />
            <Route path="corrections" element={<CorrectionsPage />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="system" element={<SystemPage />} />
            <Route path="integrations" element={<IntegrationsPage />} />
          </Route>
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}
