import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('App shell', () => {
  it('shows the brand in the header on every page', () => {
    renderAt('/');
    expect(screen.getByRole('banner')).toHaveTextContent(/ticket booking/i);
  });

  it('shows the upcoming events page at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
  });

  it('shows a not found page for unknown paths', () => {
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();
  });
});
