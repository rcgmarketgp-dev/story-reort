import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'خطای غیرمنتظره‌ای رخ داد.' };
  }

  componentDidCatch(error: Error): void {
    console.error('StoryFlow ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0D14] text-[#F5F7FF] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#141824] border border-white/10 p-6 space-y-4 text-center">
            <h1 className="text-lg font-bold text-[#F5F7FF]">بروز خطا در نمایش صفحه</h1>
            <p className="text-xs text-[#9299AD] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-sm font-semibold text-white"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
