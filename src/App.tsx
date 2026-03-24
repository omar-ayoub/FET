import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BaseLayout } from './components/BaseLayout';
import { HomePage, ExpensesPage, RecordPage, SettingsPage } from './pages';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<BaseLayout />}>
          <Route index element={<HomePage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="record" element={<RecordPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
