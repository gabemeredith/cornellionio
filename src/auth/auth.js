// Cornell sign-in. Main path: "Continue with Cornell Google" in a NEW TAB, so the game in this
// tab is never interrupted. Students' netid@cornell.edu Google accounts are behind Cornell's own
// login, and the database rejects any non-Cornell email, so a personal Gmail can't get in.
// Fallback path: a short code emailed to netid@cornell.edu (needs an email sender configured).
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// PKCE: the sign-in tab finishes the login using a secret this tab created, stored in shared
// localStorage, and Supabase syncs the new session to every open tab of the game.
export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

export const AUTH_TAB_PARAM = 'auth-tab';
const PENDING_KEY = 'cornellion:pending-game';

/**
 * Open Google sign-in in a new tab. Must be called directly from a click/tap, because browsers
 * only allow new tabs that come straight from a user action. Resolves when the other tab
 * reports back (signed in, or an error message).
 */
export function signInWithGoogleTab() {
  if (!supabase) return Promise.reject(new Error('Sign-in is not set up yet'));
  // Open the tab synchronously (popup blockers), then point it at Google once the URL is ready.
  const wide = window.matchMedia('(min-width: 700px) and (pointer: fine)').matches;
  const tab = window.open('', 'cornellion-signin', wide ? 'popup,width=480,height=640' : '');
  const redirectTo = `${window.location.origin}/?${AUTH_TAB_PARAM}=1`;
  return supabase.auth
    .signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { hd: 'cornell.edu', prompt: 'select_account' } },
    })
    .then(({ data, error }) => {
      if (error) throw new Error(friendly(error.message));
      if (!tab) {
        // Blocked: fall back to signing in on this page. The finished game was already stashed.
        window.location.assign(data.url);
        return new Promise(() => {});
      }
      tab.location.href = data.url;
      // Finish on whichever signal arrives first. Some browsers cut the tab's link back to us
      // after the Google redirect, so we never rely on just one channel.
      return new Promise((resolve, reject) => {
        let done = false, closedSince = 0;
        const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cornellion-auth') : null;
        const cleanup = () => {
          done = true;
          window.removeEventListener('message', onMsg);
          bc?.close();
          clearInterval(poll);
          unsub();
        };
        const finish = async (error) => {
          if (done) return;
          if (error) {
            cleanup();
            return reject(new Error(error));
          }
          const u = await currentUser();
          if (u && !done) {
            cleanup();
            resolve(u);
          }
        };
        const onMsg = (e) => e.origin === window.location.origin && e.data?.type === 'cornellion-auth' && finish(e.data.error);
        window.addEventListener('message', onMsg);
        if (bc) bc.onmessage = (e) => e.data?.type === 'cornellion-auth' && finish(e.data.error);
        const unsub = onAuthChange((u) => u && finish());
        const poll = setInterval(async () => {
          await finish();
          if (done) return;
          if (tab.closed) {
            closedSince ||= Date.now();
            if (Date.now() - closedSince > 2500) finish('The sign-in tab was closed. Try again');
          }
        }, 1000);
      });
    });
}

// The sign-in tab: finish login, tell the game tab, close.
export async function finishAuthTab() {
  const q = new URLSearchParams(window.location.search + window.location.hash.replace('#', '&'));
  const err = q.get('error_description') || q.get('error');
  let message = err ? friendly(err) : null;
  if (!message) {
    // supabase-js exchanges the ?code= automatically on load; wait for the session.
    for (let i = 0; i < 40 && !(await currentUser()); i++) await new Promise((r) => setTimeout(r, 150));
    if (!(await currentUser())) message = 'Sign-in did not finish. Close this tab and try again';
  }
  const note = { type: 'cornellion-auth', error: message };
  try {
    window.opener?.postMessage(note, window.location.origin);
  } catch {}
  try {
    const bc = new BroadcastChannel('cornellion-auth');
    bc.postMessage(note);
    bc.close();
  } catch {}
  return message;
}

// If a browser blocks the new tab and we sign in on this page instead, keep the finished game.
export function stashPendingGame(data) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(data));
  } catch {}
}
export function takePendingGame() {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    localStorage.removeItem(PENDING_KEY);
    return v;
  } catch {
    return null;
  }
}
export const isGuestMode = !supabase;

// "abc123" or "abc123@cornell.edu" -> "abc123@cornell.edu"; anything else -> null.
export function toCornellEmail(input) {
  const s = String(input).trim().toLowerCase();
  const email = s.includes('@') ? s : `${s}@cornell.edu`;
  return /^[a-z0-9._-]+@cornell\.edu$/.test(email) ? email : null;
}

export const netidOf = (email) => email?.split('@')[0] ?? '';

export async function sendCode(netidOrEmail) {
  const email = toCornellEmail(netidOrEmail);
  if (!email) throw new Error('Use your Cornell NetID, like abc123');
  if (!supabase) throw new Error('Sign-in is not set up yet');
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
  });
  if (error) throw new Error(friendly(error.message));
  return email;
}

export async function verifyCode(email, code) {
  const token = String(code).replace(/\D/g, '');
  if (token.length < 6 || token.length > 8) throw new Error('Type the code from your email');
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(friendly(error.message));
  return data.user;
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export function onAuthChange(cb) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null));
  return () => data.subscription.unsubscribe();
}

export async function signOut() {
  await supabase?.auth.signOut();
}

function friendly(msg) {
  if (/cornell/i.test(msg) || /Database error saving new user/i.test(msg)) return 'Use your @cornell.edu Google account (personal Gmail won’t work)';
  if (/provider is not enabled|Unsupported provider/i.test(msg)) return 'Google sign-in is not switched on yet';
  if (/expired|invalid/i.test(msg)) return 'That code is wrong or expired. Try again';
  if (/email rate limit|over_email_send/i.test(msg)) return 'Sign-in emails are maxed out right now. Play as a guest and try again later';
  if (/rate|too many/i.test(msg)) return 'Too many tries. Wait a minute and try again';
  return msg;
}
