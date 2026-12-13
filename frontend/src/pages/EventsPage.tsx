import { useEffect } from 'react';
import { useAuth } from '../auth/AuthContext';

/** Lists upcoming events. */
export function EventsPage() {
  const { request } = useAuth();

  useEffect(() => {
    request('/api/events').catch(() => {});
  }, [request]);

  return <h1 className="text-2xl font-bold">Upcoming events</h1>;
}
