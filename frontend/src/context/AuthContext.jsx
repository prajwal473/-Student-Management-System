import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  registerUnauthorizedHandler,
  setStoredAuth,
} from '../api/axios';
import { loginUser, registerUser } from '../api/authApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const unregister = registerUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return unregister;
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    const safeUser = nextUser
      ? {
          _id: nextUser._id || nextUser.id || '',
          name: nextUser.name || '',
          email: nextUser.email || '',
        }
      : null;

    setStoredAuth(nextToken, safeUser);
    setToken(nextToken);
    setUser(safeUser);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      persistSession(data.token, data.user);
      return data;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerUser(payload);
      persistSession(data.token, data.user);
      return data;
    },
    [persistSession]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
