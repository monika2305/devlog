/*
 * Where the JWT lives, depending on "Remember me":
 *   - unticked: sessionStorage, cleared when the browser session ends, so the
 *     next visit asks you to log in again (a refresh in the same tab is fine);
 *   - ticked:   localStorage, kept until you log out.
 */
const SESSION_KEY = 'devlog_token';
const REMEMBER_KEY = 'devlog_remember_token';
const LEGACY_KEY = 'devlog_token'; // older versions kept the token in localStorage under this name

// Remove a token left in localStorage by an older version of the app.
try {
  localStorage.removeItem(LEGACY_KEY);
} catch {
  /* storage unavailable (e.g. private mode): nothing to clean up */
}

export const tokenStore = {
  get() {
    try {
      return sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(REMEMBER_KEY);
    } catch {
      return null;
    }
  },
  set(token, remember) {
    this.clear();
    try {
      if (remember) localStorage.setItem(REMEMBER_KEY, token);
      else sessionStorage.setItem(SESSION_KEY, token);
    } catch {
      /* storage unavailable: the user stays logged in until the page reloads */
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_KEY);
    } catch {
      /* ignore */
    }
  },
};
