import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { GuestOnly, RequireAdmin, RequireAuth } from './auth/routes';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

const navLink = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-indigo-600'}`;

function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" className="text-xl font-bold tracking-tight text-indigo-600">
          Encore
        </Link>
        {user ? (
          <>
            <div className="flex items-center gap-3 text-sm sm:order-last">
              <span className="hidden text-slate-600 sm:inline">
                Signed in as <span className="font-medium text-slate-900">{user.name}</span>
              </span>
              <button type="button" onClick={logout} className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50">
                Log out
              </button>
            </div>
            <nav aria-label="Main" className="-mx-3 flex w-full gap-1 overflow-x-auto sm:mx-0 sm:w-auto sm:flex-1">
              <NavLink to="/" end className={navLink}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLink}>
                My bookings
              </NavLink>
              {user.role === 'admin' && (
                <NavLink to="/admin" className={navLink}>
                  Admin
                </NavLink>
              )}
            </nav>
          </>
        ) : (
          <div className="flex items-center gap-4 text-sm">
            <Link to="/login" className="text-slate-700 hover:text-indigo-600">
              Log in
            </Link>
            <Link to="/register" className="rounded-md bg-indigo-600 px-3 py-1 text-white hover:bg-indigo-700">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

/** Page layout and route table. Rendered inside a router (BrowserRouter in the app, MemoryRouter in tests). */
export function AppRoutes() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Header />
        <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/" element={<EventsPage />} />
              <Route path="/bookings" element={<MyBookingsPage />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminEventsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
