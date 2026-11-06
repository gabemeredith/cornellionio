import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import ErrorBoundary from './ui/ErrorBoundary.jsx';
import { installErrorReporting } from './data/errors.js';
import './style.css';

installErrorReporting();

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
    <Analytics />
  </ErrorBoundary>,
);
