import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setAccessToken, setOnAuthFailure } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data?.data?.user || null);
    } catch {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    setOnAuthFailure(clearSession);
    let mounted = true;
    (async () => {
      try {
        const refreshRes = await api.post('/auth/refresh');
        const token = refreshRes.data?.data?.accessToken;
        if (token && mounted) {
          setAccessToken(token);
          const meRes = await api.get('/auth/me');
          if (mounted) {
            setUser(meRes.data?.data?.user || null);
          }
        }
      } catch {
        if (mounted) clearSession();
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [clearSession]);

  const login = async (email, password, selectedRole) => {
    const res = await api.post('/auth/login', { email, password, selectedRole });
    const { accessToken, user: loggedInUser } = res.data.data;
    if (selectedRole && loggedInUser.role !== selectedRole) {
      clearSession();
      throw new Error(
        `Role mismatch: authenticated account is ${loggedInUser.role}, not ${selectedRole}.`
      );
    }
    setAccessToken(accessToken);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { accessToken, user: registeredUser } = res.data.data;
    setAccessToken(accessToken);
    setUser(registeredUser);
    return registeredUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
