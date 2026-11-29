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
    return {
      hasError: true,
      message: error?.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-sm">
            <h2 className="text-lg font-bold text-[#122338]">일시적인 오류가 발생했습니다</h2>
            <p className="mt-2 text-sm text-slate-600 break-words">
              데이터를 불러오는 중 문제가 발생했습니다. 새로고침 후 다시 시도해 주세요.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#122338] text-white text-sm font-medium hover:bg-[#1D3557] transition-colors"
            >
              다시 불러오기
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
