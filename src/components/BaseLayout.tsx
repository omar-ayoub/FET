import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';

export function BaseLayout() {
  return (
    <div className="flex flex-col min-h-screen-safe bg-surface-secondary ps-safe-left pe-safe-right">
      <Header />
      <main className="flex-1 overflow-y-auto pb-20 bg-surface-elevated">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
