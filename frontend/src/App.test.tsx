import { render, screen } from '@testing-library/react';
import App from './App';
import { renderApp } from './test/renderApp';

describe('App shell', () => {
  it('shows the Encore brand in the header on every page', () => {
    renderApp('/login');
    expect(screen.getByRole('banner')).toHaveTextContent(/encore/i);
  });

  it('shows a not found page for unknown paths', () => {
    renderApp('/nowhere');
    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();
  });
});

describe('App', () => {
  it('mounts the routes in a browser router, sending signed-out visitors to log in', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
  });
});
