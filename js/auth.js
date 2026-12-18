// Sign-in with Google through Supabase. Every page needs a signed-in user.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  : null;

let user = null;
export const currentUser = () => user;

// The signed-in user, or null. Finishes a Google redirect first if the URL carries one.
export async function getUser() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) console.error(error);
  user = data?.session?.user ?? null;
  return user;
}

export async function signInWithGoogle() {
  const back = location.origin + location.pathname + location.search;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: back, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

export async function signOut() {
  await supabase?.auth.signOut();
  user = null;
  location.href = './';
}

// Leave the page if the session ends in another tab.
supabase?.auth.onAuthStateChange((event, session) => {
  const next = session?.user ?? null;
  if (event === 'SIGNED_OUT' || (user && next && next.id !== user.id)) location.href = './';
  user = next ?? user;
});

export function displayName(u = user) {
  const m = u?.user_metadata || {};
  return m.full_name || m.name || u?.email || '';
}

export function avatarURL(u = user) {
  const m = u?.user_metadata || {};
  return m.avatar_url || m.picture || '';
}
