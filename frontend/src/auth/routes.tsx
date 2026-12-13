import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/** Only lets logged in users through; others go to /login and come back afterwards. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Login and register pages: a logged in user has no use for them. */
export function GuestOnly() {
  const { user } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (user) return <Navigate to={from} replace />;
  return <Outlet />;
}

/** Admin screens: regular users get an explanation instead. */
export function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <section className="space-y-2">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="text-slate-600">You need an admin account to manage events.</p>
      </section>
    );
  }
  return <Outlet />;
}
