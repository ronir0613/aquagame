import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Fish Out runtime error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#e5e1d7] text-[#192422] p-6 text-center">
          <h1 className="font-display text-3xl mb-2">Fish Out</h1>
          <p className="text-sm text-[#4a5956] max-w-sm mb-5">
            Something went wrong while rendering the aquarium. Your saved progress is safe on this device.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-[#1d615c] text-[#f7f5f0] text-sm font-medium cursor-pointer"
          >
            Reload aquarium
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
