import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('campuspulse-token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    const fetchUser = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        setUser(response.data.user);
      } catch (error) {
        const isAbortError =
          error?.name === 'CanceledError' ||
          error?.code === 'ERR_CANCELED' ||
          error?.message === 'canceled';

        if (isAbortError) {
          return;
        }

        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('campuspulse-token');
          setToken(null);
        }
        setUser(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchUser();
    return () => controller.abort();
  }, [token]);

  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const nextToken = response.data.token;
    localStorage.setItem('campuspulse-token', nextToken);
    setToken(nextToken);
    setUser(response.data.user);
    return response.data;
  };

  const register = async (payload) => {
    const response = await api.post('/auth/register', payload);
    if (payload.role === 'faculty' && response.data.user?.facultyStatus === 'pending') {
      return response.data;
    }
    const nextToken = response.data.token;
    localStorage.setItem('campuspulse-token', nextToken);
    setToken(nextToken);
    setUser(response.data.user);
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem('campuspulse-token');
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
