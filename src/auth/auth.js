// Cornell sign-in: we email a short code (and a one-tap link) to your @cornell.edu address.
// Supabase sends 6 to 8 digits depending on project settings, so accept either.
// Codes work better than links on phones, where a link often opens a different browser.
// The database also rejects any non-Cornell email, so this check can't be skipped.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;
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
  if (/cornell/i.test(msg) || /Database error saving new user/i.test(msg)) return 'Only @cornell.edu emails can play';
  if (/expired|invalid/i.test(msg)) return 'That code is wrong or expired. Try again';
  if (/rate|too many/i.test(msg)) return 'Too many tries. Wait a minute and try again';
  return msg;
}
