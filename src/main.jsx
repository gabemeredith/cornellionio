import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import AuthTab from './ui/AuthTab.jsx';
import { AUTH_TAB_PARAM } from './auth/auth.js';
import ErrorBoundary from './ui/ErrorBoundary.jsx';
import { installErrorReporting } from './data/errors.js';
import './style.css';

installErrorReporting();

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    {new URLSearchParams(window.location.search).has(AUTH_TAB_PARAM) ? <AuthTab /> : <App />}
    <Analytics />
  </ErrorBoundary>,
);
