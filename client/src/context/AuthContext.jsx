import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { clearUserOfflineCache } from "../utils/offlineCache";

const AuthContext = createContext(null);

const USER_STORAGE_KEY = "pta_user";
const TOKEN_STORAGE_KEY = "pta_token";

const readStoredUser = () => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !rawUser) return null;
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  // Restore saved user immediately on page refresh or offline launch
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(() => {
    const hasToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    const hasCachedUser = Boolean(readStoredUser());
    // Only show loading spinner if we have a token but no cached user yet
    return hasToken && !hasCachedUser;
  });

  const refreshUser = async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    // If offline, stay logged in using the cached user profile
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest("/auth/me");
      if (data?.user) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
        setUser(data.user);
      }
    } catch (error) {
      // ONLY log out if the server explicitly returns 401 (invalid/expired token or deleted account).
      // Never log out on pull-to-refresh aborts, offline errors, or Render wake-up timeouts!
      if (error?.status === 401) {
        const cached = readStoredUser();
        clearUserOfflineCache(cached?._id);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();

    // Silently sync fresh profile data whenever internet reconnects
    const handleOnline = () => {
      refreshUser();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  const login = async (email, password) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    const currentId = user?._id || readStoredUser()?._id;
    clearUserOfflineCache(currentId);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  };

  const updateUserState = (updatedUser) => {
    if (updatedUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
    }
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, refreshUser, updateUserState }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
};