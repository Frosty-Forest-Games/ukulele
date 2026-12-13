import { Component, type ReactNode } from 'react';

/** If a page crashes, show a friendly message instead of a blank screen. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <h1>Something went wrong</h1>
        <div className="card">
          <p>This page hit a problem. Your songs and settings are safe.</p>
          <p>
            <button className="button" onClick={() => location.reload()}>
              Reload the app
            </button>
          </p>
          <p className="muted small">Details: {this.state.error.message}</p>
        </div>
      </div>
    );
  }
}
