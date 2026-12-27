import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Application error boundary caught:', error, info?.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-bg p-6">
          <div className="hb-clay max-w-md rounded-[1.75rem] p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-ink">
              Something went sideways
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              An unexpected display issue occurred. No payment or subscription data was altered.
              Try returning home to continue.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button onClick={() => window.location.reload()} variant="outline">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reload
              </Button>
              <Button onClick={this.handleReload}>Go Home</Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
