import { Component, type ReactNode } from 'react';

import { logError } from '$lib/log.utils';

type ErrorBoundaryPropsType = {
  children: ReactNode;
  renderFailure: (retry: () => void) => ReactNode;
};

type ErrorBoundaryStateType = {
  hasFailed: boolean;
};

class ErrorBoundary extends Component<ErrorBoundaryPropsType, ErrorBoundaryStateType> {
  static getDerivedStateFromError(): ErrorBoundaryStateType {
    return {
      hasFailed: true,
    };
  }

  override state: ErrorBoundaryStateType = {
    hasFailed: false,
  };

  override componentDidCatch(e: unknown): void {
    logError('Showing the interface', e);
  }

  private readonly retry = (): void => {
    this.setState({
      hasFailed: false,
    });
  };

  override render(): ReactNode {
    return this.state.hasFailed ? this.props.renderFailure(this.retry) : this.props.children;
  }
}

export default ErrorBoundary;
