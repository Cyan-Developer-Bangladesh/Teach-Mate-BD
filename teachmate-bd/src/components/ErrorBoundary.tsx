import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  moduleName: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ModuleErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[TeachMate BD · ${this.props.moduleName}]`, error, info);
  }

  handleReset = () => {
    if (
      this.state.message.includes('Failed to fetch dynamically imported module') ||
      this.state.message.includes('Loading chunk')
    ) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-8 max-w-xl rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {this.props.moduleName} encountered an issue
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                The rest of TeachMate BD is unaffected. You can retry this module safely.
              </p>
              <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600 break-words dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={this.handleReset}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-800"
              >
                <RotateCcw className="h-4 w-4" />
                Reload Module
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
