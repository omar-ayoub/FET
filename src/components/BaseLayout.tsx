import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';

export function BaseLayout() {
  return (
    <div className="flex flex-col min-h-screen-safe bg-gray-50 ps-safe-left pe-safe-right">
      <Header />
      <main className="flex-1 overflow-y-auto p-4 pb-20">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
