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
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 my-12">
          <div className="glass-fade w-full max-w-xl ml-0 py-6 pl-5 border-l-2 border-l-rose-400/80 text-left space-y-4">
            <AlertTriangle className="w-7 h-7 text-rose-300" strokeWidth={1.5} />
            <h3 className="type-card-title text-white">
              Telemetry Rendering Interrupted
            </h3>
            <p className="text-sm text-[#b4c6dc] max-w-md leading-relaxed">
              An unexpected error occurred while rendering the {this.props.pageName || 'view'}. Scientific telemetry safely falls back to standard procedures.
            </p>
            {this.state.error?.message && (
              <div className="py-2 text-xs font-data text-rose-300 break-words">
                {this.state.error.message}
              </div>
            )}
            <button
              onClick={this.handleRetry}
              className="btn-action-line inline-flex items-center space-x-2 text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Telemetry</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
