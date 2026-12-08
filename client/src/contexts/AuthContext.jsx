import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getCurrentUser,
  signinUser,
  signupUser,
  signoutUser,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const signin = useCallback(async ({ email, password }) => {
    const authenticatedUser = await signinUser({ email, password });
    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  const signup = useCallback(async ({ name, email, password }) => {
    const createdUser = await signupUser({ name, email, password });
    setUser(createdUser);
    return createdUser;
  }, []);

  const signout = useCallback(async () => {
    try {
      await signoutUser();
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    loading,
    signin,
    signup,
    signout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
