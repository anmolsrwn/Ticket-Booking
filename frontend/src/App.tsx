import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { GuestOnly, RequireAdmin, RequireAuth } from './auth/routes';
import { HeroBackdrop } from './components/HeroBackdrop';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { CategoryPage, EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

const navLink = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap text-[15px] font-medium ${isActive ? 'text-white' : 'text-neutral-400 hover:text-white'}`;

function Header() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-10 bg-black/40 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
          <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-md bg-white text-xs font-bold text-black">
            E
          </span>
          Encore
        </Link>
        {user ? (
          <>
            <div className="flex items-center gap-4 text-[15px] sm:order-last">
              <span className="hidden text-neutral-400 sm:inline">
                Signed in as <span className="font-medium text-white">{user.name}</span>
              </span>
              <button type="button" onClick={logout} className="rounded-lg bg-white px-3.5 py-1.5 font-medium text-black hover:bg-white/85">
                Log out
              </button>
            </div>
            <nav aria-label="Main" className="flex w-full gap-6 overflow-x-auto sm:w-auto sm:flex-1">
              <NavLink to="/" end className={navLink}>
                Discover
              </NavLink>
              <NavLink to="/events" end className={navLink}>
                All events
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
          <div className="flex items-center gap-5 text-[15px]">
            <Link to="/login" className="font-medium text-neutral-400 hover:text-white">
              Log in
            </Link>
            <Link to="/register" className="rounded-lg bg-white px-3.5 py-1.5 font-medium text-black hover:bg-white/85">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="relative border-t border-white/10">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-sm sm:grid-cols-[2fr_1fr_1fr] sm:px-8">
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-base font-semibold text-white">
            <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-md bg-white text-xs font-bold text-black">
              E
            </span>
            Encore
          </p>
          <p className="max-w-xs text-neutral-500">Tickets for concerts, sports, theatre and conferences. Book in a minute, cancel free until the event starts.</p>
        </div>
        <nav aria-label="Footer" className="space-y-2">
          <p className="font-medium text-white">Explore</p>
          <Link to="/" className="block text-neutral-500 hover:text-white">
            Discover
          </Link>
          <Link to="/events" className="block text-neutral-500 hover:text-white">
            All events
          </Link>
          <Link to="/bookings" className="block text-neutral-500 hover:text-white">
            Your tickets
          </Link>
        </nav>
        <div className="space-y-2">
          <p className="font-medium text-white">Help</p>
          <p className="text-neutral-500">Cancel a booking any time before the event starts, and the seats go back on sale.</p>
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-10 text-xs text-neutral-600 sm:px-8">© {new Date().getFullYear()} Encore. Event photos from Unsplash.</p>
    </footer>
  );
}

/** Page layout and route table. Rendered inside a router (BrowserRouter in the app, MemoryRouter in tests). */
export function AppRoutes() {
  return (
    <AuthProvider>
      <div className="relative isolate flex min-h-screen flex-col bg-black text-white">
        <HeroBackdrop />
        <Header />
        <main className="relative mx-auto w-full max-w-6xl flex-1 px-5 pt-10 pb-24 sm:px-8 sm:pt-16">
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/" element={<EventsPage key="front" />} />
              <Route path="/events" element={<EventsPage key="all" showAll />} />
              <Route path="/category/:category" element={<CategoryPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/events/:id/checkout/:step?" element={<CheckoutPage />} />
              <Route path="/bookings/:id/confirmation" element={<ConfirmationPage />} />
              <Route path="/bookings" element={<MyBookingsPage />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminEventsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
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
