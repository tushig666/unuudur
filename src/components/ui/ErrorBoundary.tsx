import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('UI ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111111] border border-[#242424] rounded-xl p-6 text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-[#EF4444] mx-auto" />
            <h1 className="text-lg font-bold">Хуудас ачаалахад алдаа гарлаа</h1>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">
              Системийн төлөвийг сэргээхийн тулд хуудсыг дахин ачаална уу.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Дахин ачаалах
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
