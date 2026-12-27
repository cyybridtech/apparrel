import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "./ToastContext";
import { authLogin, authRegister, fetchCurrentUser, User, WelcomeNotifications } from "../lib/api";

export interface UserAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  region: string;
  digitalAddress?: string;
  isDefault: boolean;
}

export interface UserProfile extends User {
  addresses?: UserAddress[];
  tier?: "Member" | "Silver" | "Gold" | "Platinum";
  rewardPoints?: number;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSeller: boolean;
  isCustomer: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: (mode?: "login" | "register") => void;
  closeAuthModal: () => void;
  authModalMode: "login" | "register";
  login: (email: string, pass: string) => Promise<boolean>;
  register: (data: {
    firstName?: string;
    otherName?: string;
    name: string;
    email?: string;
    phone: string;
    password: string;
    address?: string;
    city?: string;
    region?: string;
  }) => Promise<boolean>;
  lastWelcomeNotice: WelcomeNotifications | null;
  clearWelcomeNotice: () => void;
  lastAuthError: string | null;
  clearAuthError: () => void;
  logout: () => void;
  updateProfile: (data: Partial<UserProfile>) => void;
  addAddress: (address: Omit<UserAddress, "id">) => void;
  removeAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  addRewardPoints: (points: number) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = "cyybrid_user_session_v3";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");
  const [lastWelcomeNotice, setLastWelcomeNotice] = useState<WelcomeNotifications | null>(null);
  const [lastAuthError, setLastAuthError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { success, info, error } = useToast();

  const clearWelcomeNotice = () => setLastWelcomeNotice(null);
  const clearAuthError = () => setLastAuthError(null);

  useEffect(() => {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  }, [user]);

  // Verify session on mount
  useEffect(() => {
    const token = localStorage.getItem("cyybrid_session_token");
    if (token) {
      fetchCurrentUser()
        .then((fetched) => {
          if (fetched) {
            setUser((prev) => ({ ...(prev || {}), ...fetched }));
          } else {
            setUser(null);
          }
        })
        .catch(() => {});
    }
  }, []);

  const openAuthModal = (mode: "login" | "register" = "login") => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(false);
    navigate(mode === "register" ? "/signup" : "/signin");
  };

  const closeAuthModal = () => setIsAuthModalOpen(false);

  const login = async (identifier: string, pass: string): Promise<boolean> => {
    setLastAuthError(null);
    const cleanId = identifier.trim();
    if (!cleanId || cleanId.length < 2) {
      const msg = "Please enter your email or username.";
      setLastAuthError(msg);
      error("Credentials Required", msg);
      return false;
    }
    if (!pass) {
      const msg = "Please enter your password.";
      setLastAuthError(msg);
      error("Password Required", msg);
      return false;
    }

    try {
      const res = await authLogin(cleanId, pass);
      if (res.success && res.user) {
        setUser(res.user);
        success("Signed In", `Welcome back, ${res.user.name}.`);
        closeAuthModal();
        return true;
      }
      const msg = "Invalid credentials. Please try again.";
      setLastAuthError(msg);
      return false;
    } catch (err: any) {
      const msg = err.message || "Invalid credentials. Please try again.";
      setLastAuthError(msg);
      error("Login Failed", msg);
      return false;
    }
  };

  const register = async (data: {
    firstName?: string;
    otherName?: string;
    name: string;
    email?: string;
    phone: string;
    password: string;
    address?: string;
    city?: string;
    region?: string;
  }): Promise<boolean> => {
    setLastAuthError(null);
    const fullName = (data.firstName || data.otherName ? `${data.firstName || ""} ${data.otherName || ""}` : data.name).trim();
    const cleanEmail = (data.email || "").trim();
    const cleanPhone = (data.phone || "").trim();

    if (fullName.length < 2) {
      const msg = "Please enter your first name.";
      setLastAuthError(msg);
      error("Missing Name", msg);
      return false;
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      const msg = "Please provide a valid phone number for SMS notifications.";
      setLastAuthError(msg);
      error("Invalid Phone", msg);
      return false;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = "Please enter a valid email address or leave it blank.";
      setLastAuthError(msg);
      error("Invalid Email", msg);
      return false;
    }
    if (!data.password || data.password.length < 12) {
      const msg = "Password must be at least 12 characters.";
      setLastAuthError(msg);
      error("Weak Password", msg);
      return false;
    }

    try {
      const res = await authRegister({
        ...data,
        name: fullName,
        email: cleanEmail || undefined,
        phone: cleanPhone,
      });
      if (res.success && res.user) {
        setUser(res.user);
        setLastWelcomeNotice(res.notifications || null);
        success("Account Created", `Welcome to CYYBRID, ${res.user.name}!`);
        closeAuthModal();
        return true;
      }
      const msg = "Failed to create account. Please try again.";
      setLastAuthError(msg);
      return false;
    } catch (err: any) {
      const msg = err.message || "Failed to create account.";
      setLastAuthError(msg);
      error("Registration Error", msg);
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem("cyybrid_session_token");
    localStorage.removeItem("cyybrid_role");
    localStorage.removeItem("cyybrid_seller_id");
    localStorage.removeItem("cyybrid_user");
    setUser(null);
    info("Signed Out", "You have been securely signed out.");
  };

  const updateProfile = (data: Partial<UserProfile>) => {
    if (!user) return;
    setUser({ ...user, ...data });
    success("Profile Updated", "Your account settings have been saved.");
  };

  const addAddress = (address: Omit<UserAddress, "id">) => {
    if (!user) return;
    const addresses = user.addresses || [];
    const isDefault = address.isDefault || addresses.length === 0;
    const nextAddress: UserAddress = {
      ...address,
      id: globalThis.crypto?.randomUUID?.() || `address-${Date.now()}`,
      isDefault,
    };
    setUser({
      ...user,
      addresses: [
        ...addresses.map((item) => ({ ...item, isDefault: isDefault ? false : item.isDefault })),
        nextAddress,
      ],
    });
  };

  const removeAddress = (id: string) => {
    if (!user) return;
    const addresses = (user.addresses || []).filter((address) => address.id !== id);
    if (!addresses.some((address) => address.isDefault) && addresses.length > 0) {
      addresses[0] = { ...addresses[0], isDefault: true };
    }
    setUser({ ...user, addresses });
  };

  const setDefaultAddress = (id: string) => {
    if (!user) return;
    setUser({
      ...user,
      addresses: (user.addresses || []).map((address) => ({ ...address, isDefault: address.id === id })),
    });
  };

  const addRewardPoints = (points: number) => {
    if (!user || !Number.isFinite(points) || points <= 0) return;
    setUser({ ...user, rewardPoints: (user.rewardPoints || 0) + Math.floor(points) });
  };

  const role = user?.role || "customer";

  return (
    <AuthContext.Provider
      value={{
        user: user ? { ...user, tier: user.tier || "Member", rewardPoints: user.rewardPoints || 0 } : null,
        isAuthenticated: Boolean(user),
        isAdmin: role === "admin",
        isSeller: role === "seller",
        isCustomer: role === "customer",
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        authModalMode,
        login,
        register,
        logout,
        updateProfile,
        addAddress,
        removeAddress,
        setDefaultAddress,
        addRewardPoints,
        lastWelcomeNotice,
        clearWelcomeNotice,
        lastAuthError,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
