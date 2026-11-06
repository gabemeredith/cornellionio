import { supabase } from '../auth/auth.js';

// A random id for this browser tab. It is not tied to a person. If storage is blocked
// we fall back to an id that lives only in memory.
let memoryId = null;
export function getSessionId(storage) {
  const make = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  try {
    const s = storage ?? globalThis.sessionStorage;
    let id = s.getItem('cornellion_sid');
    if (!id) {
      id = make();
      s.setItem('cornellion_sid', id);
    }
    return id;
  } catch {
    memoryId ??= make();
    return memoryId;
  }
}

// Record a funnel step: 'visit' | 'start' | 'finish' | 'share' | 'signin'.
// Does nothing in guest mode and never throws.
export function track(kind, score) {
  try {
    if (!supabase) return;
    Promise.resolve(
      supabase.rpc('log_event', { p_kind: kind, p_session: getSessionId(), p_score: score ?? null }),
    ).catch(() => {});
  } catch {}
}
