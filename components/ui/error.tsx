"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * React error boundary that catches rendering errors
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <ErrorFallback
          error={this.state.error}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}

interface ErrorFallbackProps {
  error?: Error | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Generic error fallback UI
 */
export function ErrorFallback({ error, onRetry, className }: ErrorFallbackProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center",
        className
      )}
    >
      <div className="size-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
        <AlertTriangle className="size-8 text-red-600" />
      </div>
      
      <h2 className="text-lg font-semibold text-zinc-900 mb-1">
        Something went wrong
      </h2>
      
      <p className="text-sm text-zinc-500 mb-6 max-w-xs">
        {error?.message || "An unexpected error occurred. Please try again."}
      </p>
      
      <div className="flex items-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white text-sm font-medium rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className="size-4" />
            Try Again
          </button>
        )}
        
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 border border-zinc-200 text-zinc-700 text-sm font-medium rounded-lg hover:bg-zinc-50 transition-colors"
        >
          <Home className="size-4" />
          Go Home
        </Link>
      </div>
    </div>
  );
}

/**
 * Inline error display for smaller failures
 */
export function InlineError({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl bg-red-50 border border-red-100",
        className
      )}
    >
      <AlertTriangle className="size-5 text-red-500 shrink-0" />
      <p className="flex-1 text-sm text-red-800">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 rounded-lg transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Empty state with optional action
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  actionLabel,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: () => void;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center p-8 text-center", className)}>
      {icon && (
        <div className="text-4xl mb-3">{icon}</div>
      )}
      
      <h3 className="font-medium text-zinc-900 mb-1">{title}</h3>
      
      {description && (
        <p className="text-sm text-zinc-500 mb-4 max-w-xs">{description}</p>
      )}
      
      {action && actionLabel && (
        <button
          type="button"
          onClick={action}
          className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/**
 * Offline indicator
 */
export function OfflineIndicator({ className }: { className?: string }) {
  const [isOffline, setIsOffline] = React.useState(false);

  React.useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    // Check initial state
    setIsOffline(!navigator.onLine);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className={cn(
        "fixed top-0 left-0 right-0 z-50 py-2 px-4 bg-amber-500 text-amber-950 text-sm font-medium text-center",
        "animate-in slide-in-from-top duration-300",
        className
      )}
    >
      You&apos;re offline. Some features may be unavailable.
    </div>
  );
}
