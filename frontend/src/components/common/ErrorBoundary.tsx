import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, Home, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Proof2Pay UI error boundary caught:', error, info)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoHome = () => {
    window.location.assign('/')
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-16 text-forest-950">
          <div className="w-full max-w-md rounded-[28px] border border-forest-900/10 bg-white p-8 text-center shadow-[0_24px_60px_-30px_rgba(12,26,19,0.22)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-clay/10 text-clay">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-semibold text-forest-950">
              Something unexpected happened
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-forest-700/80">
              We hit a temporary screen error. Reload the page or head back home to continue safely.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button type="button" onClick={this.handleReload}>
                <RotateCw className="h-4 w-4" />
                Reload Page
              </Button>
              <Button type="button" variant="outline" onClick={this.handleGoHome}>
                <Home className="h-4 w-4" />
                Go to Home
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
