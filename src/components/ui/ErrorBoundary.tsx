import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'

type Props = {
  children: ReactNode
}

type State = {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-surface p-6">
          <div className="w-full max-w-md rounded-card border border-border bg-surface-elevated p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-error-soft text-error">
              <AlertCircle size={20} />
            </div>
            <h1 className="text-base font-semibold text-foreground-strong">
              Something went wrong
            </h1>
            <p className="mt-1 text-xs text-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-control bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-dark"
            >
              <RefreshCw size={14} />
              Reload page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
