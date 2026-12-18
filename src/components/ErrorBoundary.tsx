import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#1C1B19] flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-[#E5DFD5] bg-white p-8">
            <p className="text-xs tracking-[0.14em] uppercase text-[#756F67] mb-2">오류 안내</p>
            <h1 className="text-2xl font-semibold mb-3">페이지를 표시할 수 없습니다</h1>
            <p className="text-sm text-[#57524C] leading-relaxed mb-6">
              요청을 처리하는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="px-5 py-2.5 bg-[#1C1B19] text-white text-sm font-medium hover:bg-[#33312E] transition-colors cursor-pointer"
            >
              홈으로 돌아가기
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
