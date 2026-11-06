import { supabase } from '../auth/auth.js';

const MAX_REPORTS = 10; // per page load
const seen = new Set();
let sent = 0;

// Send one error report to Supabase. Skips repeats and stops after 10. Never throws.
export function reportError(message, stack) {
  try {
    if (!supabase) return;
    const msg = String(message || '').slice(0, 500);
    if (!msg || seen.has(msg) || sent >= MAX_REPORTS) return;
    seen.add(msg);
    sent += 1;
    Promise.resolve(
      supabase.rpc('log_client_error', {
        p_message: msg,
        p_stack: stack ? String(stack).slice(0, 4000) : null,
        p_url: String(location.href).slice(0, 300),
        p_ua: String(navigator.userAgent).slice(0, 300),
      }),
    ).catch(() => {});
  } catch {}
}

// Listen for errors nobody caught. Does nothing in guest mode.
export function installErrorReporting() {
  try {
    if (!supabase) return;
    window.addEventListener('error', (e) => reportError(e.message, e.error?.stack));
    window.addEventListener('unhandledrejection', (e) => {
      const r = e.reason;
      reportError(r?.message ?? String(r), r?.stack);
    });
  } catch {}
}
