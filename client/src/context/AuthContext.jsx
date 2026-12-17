import { useCallback, useEffect, useState } from "react";
import {
  authAPI,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from "../services/api";
import { AuthContext } from "./authContextInstance";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // Re-verify stored JWT against GET /api/auth/me on initial app load
  useEffect(() => {
    let active = true;
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!storedToken) {
      return undefined;
    }

    authAPI
      .getMe()
      .then((res) => {
        if (!active) return;
        const verifiedUser = res.data.user;
        setUser(verifiedUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(verifiedUser));
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  // Listen for 401 responses emitted by the Axios interceptor
  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("fixflow:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("fixflow:unauthorized", handleUnauthorized);
    };
  }, [clearSession]);

  const persistSession = (nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (credentials) => {
    const res = await authAPI.login(credentials);
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authAPI.register(payload);
    if (!res.data.requiresVerification && res.data.token && res.data.user) {
      persistSession(res.data.token, res.data.user);
    }
    return res.data;
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
