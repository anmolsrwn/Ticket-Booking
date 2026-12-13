import { screen } from '@testing-library/react';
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
