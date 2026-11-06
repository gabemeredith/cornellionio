import { Component } from 'react';
import { reportError } from '../data/errors.js';

// Catches crashes inside the app, reports them, and shows a calm fixed-size panel.
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    reportError(error?.message ?? String(error), error?.stack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel-wrap">
        <section className="panel crash">
          <h2>Something broke.</h2>
          <p className="sub">Reload to keep climbing.</p>
          <button onClick={() => location.reload()}>Reload</button>
        </section>
      </div>
    );
  }
}
