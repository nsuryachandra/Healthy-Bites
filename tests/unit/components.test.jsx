import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeProvider } from '@/components/shared/ThemeProvider';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Badge } from '@/components/ui/Badge';

describe('Core UI components', () => {
  it('renders Healthy Bites brand identity wordmark', () => {
    render(<BrandLogo showSubline />);
    expect(screen.getByText('HEALTHY BITES')).toBeInTheDocument();
    expect(screen.getByText('by AiRus Solutions')).toBeInTheDocument();
  });

  it('defaults to light theme and toggles cleanly to dark mode', async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    expect(document.documentElement.dataset.theme).toBe('light');
    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('hb-theme')).toBe('dark');
  });

  it('renders accessible status badge with text label', () => {
    render(<Badge label="Pending verification" tone="info" icon="Hourglass" />);
    expect(screen.getByText('Pending verification')).toBeInTheDocument();
  });
});
