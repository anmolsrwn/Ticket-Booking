import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { GuestOnly, RequireAuth } from './auth/routes';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-xl font-bold tracking-tight text-indigo-600">
          Encore
        </Link>
        {user ? (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-600">
              Signed in as <span className="font-medium text-slate-900">{user.name}</span>
            </span>
            <button type="button" onClick={logout} className="rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-50">
              Log out
            </button>
          </div>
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
      </nav>
    </header>
  );
}

/** Page layout and route table. Rendered inside a router (BrowserRouter in the app, MemoryRouter in tests). */
export function AppRoutes() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Header />
        <main className="mx-auto max-w-5xl px-4 py-8">
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/" element={<EventsPage />} />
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
