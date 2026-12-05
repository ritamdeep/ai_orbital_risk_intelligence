import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  pageName?: string;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[ASTRAVIGIL ErrorBoundary] Error in ${this.props.pageName || 'page'}:`, error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 my-12">
          <div className="w-full max-w-xl ml-0 py-6 pl-5 border-l border-[var(--risk-urgent)] text-left space-y-4">
            <AlertTriangle className="w-6 h-6 text-[var(--risk-urgent)]" strokeWidth={1.5} />
            <h3 className="type-card-title">Telemetry rendering interrupted</h3>
            <p className="text-[14px] text-[var(--text-2)] max-w-md leading-relaxed">
              An unexpected error occurred while rendering {this.props.pageName || 'this section'}. Scientific telemetry safely falls back to standard procedures.
            </p>
            {this.state.error?.message && (
              <div className="py-2 text-[13px] font-data text-[var(--risk-urgent)] break-words">
                {this.state.error.message}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-action-line inline-flex items-center space-x-2 text-[14px]"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Retry telemetry</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
