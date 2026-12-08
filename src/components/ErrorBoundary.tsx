import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <section
            role="alert"
            className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-8"
          >
            <h1 className="text-xl font-semibold text-slate-900 mb-2">
              Unable to load workspace data
            </h1>
            <p className="text-sm text-slate-600 mb-4 leading-relaxed">
              The application encountered an unexpected error while communicating with Firestore.
              Please verify your network connection and permissions, then reload.
            </p>
            <pre className="text-xs font-mono bg-slate-50 border border-slate-200 rounded p-3 text-slate-700 overflow-x-auto mb-6">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Reload Application
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
