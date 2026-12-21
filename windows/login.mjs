const button = document.getElementById('googleSignIn');
const status = document.getElementById('onlineError');
const back = document.getElementById('onlineBack');
let active = false;

export function desktopFetch(input, options = {}) {
  const timeout = AbortSignal.timeout(20000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  return fetch(input, { ...options, signal, cache: 'no-store' });
}

back.addEventListener('click', () => {
  sessionStorage.removeItem('apexOnlineSignIn');
  if (!active) return;
  active = false;
  window.apexLogin.cancel();
});

export async function signInDesktop(client) {
  active = true;
  try {
    if (!navigator.onLine) throw Error('You are offline. Reconnect to sign in or go back for Solo.');
    status.textContent = 'Finish signing in with Google in your browser. Back cancels sign-in.';
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google', options: { skipBrowserRedirect: true }
    });
    if (error || !data.url) throw Error('Could not start Google sign-in.');
    if (!active) return;
    const params = new URL(data.url).searchParams;
    if (params.get('code_challenge_method')?.toLowerCase() !== 's256')
      throw Error('Secure sign-in is unavailable.');
    const result = await window.apexLogin.google(params.get('code_challenge'));
    if (!active) return;
    if (!result.code) throw Error(result.error || 'Sign-in cancelled.');
    status.textContent = 'Completing sign-in…';
    back.disabled = true;
    const response = await client.auth.exchangeCodeForSession(result.code);
    if (response.error || !response.data.session)
      throw Error('Could not verify sign-in. Check your connection and try again.');
    status.textContent = '';
  } finally {
    active = false;
    sessionStorage.removeItem('apexOnlineSignIn');
    button.disabled = false;
    back.disabled = false;
  }
}
