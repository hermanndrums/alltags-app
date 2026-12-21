import { render, screen } from '@testing-library/react';
import App from '../../src/ui/App';

test('zeigt den App-Namen', () => {
  render(<App />);
  expect(screen.getByText('Mein Alltag')).toBeInTheDocument();
});
