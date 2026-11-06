// Cornell login. v0 approach: email magic link restricted to @cornell.edu.
// Receiving the link proves the player owns that NetID inbox, with no IT paperwork.
// Upgrade path: real CUWebLogin (Shibboleth/SAML) via Cornell IT, see docs/ARCHITECTURE.md.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;
export const isGuestMode = !supabase;

const NETID_EMAIL = /^[a-z]{2,3}[0-9]{1,5}@cornell\.edu$/i;

export function toCornellEmail(input) {
  const s = input.trim().toLowerCase();
  const email = s.includes('@') ? s : `${s}@cornell.edu`;
  return NETID_EMAIL.test(email) ? email : null;
}

export async function sendLoginLink(netidOrEmail) {
  const email = toCornellEmail(netidOrEmail);
  if (!email) throw new Error('Use your Cornell NetID, like abc123');
  if (!supabase) throw new Error('Login is not configured (guest mode)');
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
  return email;
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function signOut() {
  await supabase?.auth.signOut();
}
