import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

interface User {
  username: string;
  role: 'admin' | 'operator' | 'viewer';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isOperator: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (username: string, email: string, password: string) => Promise<void>;
  forgotPassword: (username: string, email: string, newPassword: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const cachedToken = localStorage.getItem('token');
    const cachedRole = localStorage.getItem('user_role') as User['role'] | null;
    const cachedUsername = localStorage.getItem('username');

    if (cachedToken && cachedRole && cachedUsername) {
      setToken(cachedToken);
      setUser({ username: cachedUsername, role: cachedRole });
    }
    setLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.post('/api/auth/login', { username, password });
    const { access_token, role, username: resUser } = res.data;

    localStorage.setItem('token', access_token);
    localStorage.setItem('user_role', role);
    localStorage.setItem('username', resUser);

    setToken(access_token);
    setUser({ username: resUser, role });
  };

  const signup = async (username: string, email: string, password: string) => {
    await api.post('/api/auth/signup', { username, email, password });
  };

  const forgotPassword = async (username: string, email: string, newPassword: string) => {
    await api.post('/api/auth/forgot-password', { username, email, new_password: newPassword });
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('username');
    setToken(null);
    setUser(null);
  };

  const isAuthenticated = !!token;
  const isAdmin = user?.role === 'admin';
  const isOperator = user?.role === 'operator' || user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated,
        isAdmin,
        isOperator,
        login,
        signup,
        forgotPassword,
        logout,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
