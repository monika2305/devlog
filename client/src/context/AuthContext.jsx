import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { tokenStore } from '../api/token';

const AuthContext = createContext(null);

/**
 * Holds the logged-in user. On first load, if a token is saved (see
 * api/token.js and "Remember me"), it asks the API who that token belongs to.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(({ user: me }) => setUser(me))
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  const saveSession = useCallback(({ token, user: u }, remember) => {
    tokenStore.set(token, remember);
    setUser(u);
  }, []);

  const login = useCallback(
    async ({ remember = false, ...credentials }) => saveSession(await authApi.login(credentials), remember),
    [saveSession]
  );
  // A new account is not remembered: the next visit asks for the password.
  const register = useCallback(async (details) => saveSession(await authApi.register(details), false), [saveSession]);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, checking, login, register, logout }), [user, checking, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
