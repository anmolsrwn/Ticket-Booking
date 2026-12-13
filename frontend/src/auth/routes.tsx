import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

/** Only lets logged in users through; others go to /login. */
export function RequireAuth() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/** Login and register pages: once logged in, everyone lands on the front page. */
export function GuestOnly() {
  const { user } = useAuth();
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Admin screens: regular users get an explanation instead. */
export function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <section className="space-y-2">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="text-neutral-400">You need an admin account to manage events.</p>
      </section>
    );
  }
  return <Outlet />;
}
