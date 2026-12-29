import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  User,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { GHANA_REGIONS as ALL_GHANA_REGIONS, getCitiesForRegion } from "../lib/ghanaLocations";

interface AuthPageProps {
  initialMode?: "login" | "register";
}

const EDITORIAL_SLIDES = [
  {
    id: "sneakers",
    store: "Kicks & Soles Hub",
    title: "Court Heritage 85 Retro High",
    subtitle: "Full-grain Italian tumbled leather curated for Accra's drop culture.",
    image: "https://images.unsplash.com/photo-1552346154-21d32810aba3?q=80&w=1400&auto=format&fit=crop",
    tag: "FOOTWEAR • FOUNDING STORE",
  },
  {
    id: "watches",
    store: "Chrono & Heritage",
    title: "Automatic Skeleton Chronograph",
    subtitle: "Precision horology verified for authenticity with express courier handoff.",
    image: "https://images.unsplash.com/photo-1523170335258-f5ed11844a49?q=80&w=1400&auto=format&fit=crop",
    tag: "HOROLOGY • FOUNDING STORE",
  },
  {
    id: "apparel",
    store: "Cyybrid Atelier",
    title: "Heavyweight SS26 Essentials",
    subtitle: "Architectural silhouettes cut from 290 GSM organic French terry.",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1400&auto=format&fit=crop",
    tag: "APPAREL • FOUNDING STORE",
  },
];

const GHANA_REGIONS = ALL_GHANA_REGIONS;

function toUsername(firstName: string, otherName: string): string {
  return `${firstName} ${otherName}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s._-]/g, "")
    .replace(/[\s_]+/g, ".")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 64);
}

function evaluatePassword(pw: string) {
  const checks = {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label =
    pw.length === 0
      ? ""
      : score <= 1
      ? "Weak"
      : score === 2
      ? "Fair"
      : score === 3
      ? "Strong"
      : "Excellent";
  const color =
    score <= 1
      ? "bg-rose-500"
      : score === 2
      ? "bg-amber-500"
      : score === 3
      ? "bg-emerald-500"
      : "bg-slate-950";
  return { checks, score, label, color };
}

export function AuthPage({ initialMode = "login" }: AuthPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    isAuthenticated,
    login,
    register,
    lastWelcomeNotice,
    clearWelcomeNotice,
    lastAuthError,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  const [slideIdx, setSlideIdx] = useState(0);
  const [justRegistered, setJustRegistered] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register state
  const [firstName, setFirstName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRegPw, setShowRegPw] = useState(false);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Accra");
  const [region, setRegion] = useState("Greater Accra");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const previewUsername = useMemo(() => toUsername(firstName, otherName), [firstName, otherName]);

  // Sync mode when route changes between /signin and /signup
  useEffect(() => {
    setMode(initialMode);
    setRegisterStep(1);
    setFormError(null);
  }, [initialMode]);

  // After Sign In → sellers with mustSetPassword go straight to first-time activation (/admin);
  // everyone else lands on the main storefront page (/).
  useEffect(() => {
    if (isAuthenticated && user && !justRegistered) {
      if (user.mustSetPassword) {
        navigate("/admin", { replace: true });
        return;
      }
      const from = (location.state as { from?: string } | null)?.from;
      const isPrivileged = user.role === "admin" || user.role === "seller";
      if (from && from !== "/signin" && from !== "/login" && (from !== "/admin" || isPrivileged)) {
        navigate(from, { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, location.state, justRegistered]);

  // Subtle editorial slide rotation
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % EDITORIAL_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const strength = useMemo(() => evaluatePassword(regPassword), [regPassword]);
  const passwordsMatch = confirmPassword.length > 0 && regPassword === confirmPassword;
  const activeSlide = EDITORIAL_SLIDES[slideIdx];

  const switchMode = (next: "login" | "register") => {
    setFormError(null);
    clearAuthError();
    setRegisterStep(1);
    setMode(next);
    navigate(next === "login" ? "/signin" : "/signup", { replace: true });
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();

    if (!identifier.trim()) {
      setFormError("Please enter your username or email address.");
      return;
    }
    if (!loginPassword) {
      setFormError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const ok = await login(identifier.trim(), loginPassword);
      if (!ok) {
        setFormError(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (firstName.trim().length < 2) {
      setFormError("Please enter your first name.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      setFormError("Please enter a valid phone number for SMS verification.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address or leave it blank.");
      return;
    }
    if (regPassword.length < 12) {
      setFormError("Create a password with at least 12 characters.");
      return;
    }
    if (regPassword !== confirmPassword) {
      setFormError("Your passwords do not match.");
      return;
    }

    setRegisterStep(2);
  };

  const handleRegisterSubmit = async (e: React.FormEvent, skipAddress = false) => {
    e.preventDefault();
    setFormError(null);
    clearAuthError();
    setSubmitting(true);

    const fullName = `${firstName.trim()} ${otherName.trim()}`.trim();
    try {
      const ok = await register({
        firstName: firstName.trim(),
        otherName: otherName.trim() || undefined,
        name: fullName,
        email: email.trim() || undefined,
        phone: phone.trim(),
        password: regPassword,
        address: skipAddress ? undefined : address.trim() || undefined,
        city: skipAddress ? undefined : city.trim() || "Accra",
        region: skipAddress ? undefined : region,
      });
      if (ok) {
        setJustRegistered(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinishWelcome = () => {
    clearWelcomeNotice();
    setJustRegistered(false);
    navigate("/account", { replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#fafafa] flex items-stretch">
      {/* ─── Left Editorial Showcase Panel ─────────────────────────── */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative bg-[#0b0b0e] text-white overflow-hidden flex-col justify-between p-12 xl:p-16">
        {/* Background Slides */}
        {EDITORIAL_SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === slideIdx ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover object-center scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0e] via-[#0b0b0e]/55 to-[#0b0b0e]/45" />
          </div>
        ))}

        {/* Top Branding */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <span className="font-heading font-black tracking-tight text-2xl uppercase text-white">
              CYYBRID<span className="text-neutral-400">.</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-widest uppercase bg-white/10 backdrop-blur-md text-neutral-200 px-2.5 py-1 rounded-full border border-white/15">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              5 Founding Stores
            </span>
          </Link>

          <Link
            to="/shop"
            className="text-xs font-medium text-neutral-300 hover:text-white transition-colors flex items-center gap-1.5"
          >
            <span>Browse Drops</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Center / Bottom Editorial Copy */}
        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
              {activeSlide.tag}
            </span>
            <h2 className="text-3xl xl:text-4xl font-black font-heading leading-tight tracking-tight text-white">
              {activeSlide.title}
            </h2>
            <p className="text-sm text-neutral-300 leading-relaxed">
              {activeSlide.subtitle}
            </p>
            <p className="text-xs font-medium text-neutral-400 flex items-center gap-1.5 pt-1">
              <Store className="w-3.5 h-3.5 text-neutral-300" />
              <span>Curated by {activeSlide.store}</span>
            </p>
          </div>

          {/* Slide Indicators */}
          <div className="flex items-center gap-2">
            {EDITORIAL_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Show ${s.store} highlight`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === slideIdx ? "w-10 bg-white" : "w-3 bg-white/30 hover:bg-white/50"
                }`}
              />
            ))}
          </div>

          {/* Marketplace Pillars */}
          <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-4 text-[11px] text-neutral-300">
            <div className="space-y-1">
              <Truck className="w-4 h-4 text-emerald-400" />
              <div className="font-bold text-white">&lt; 90m Dispatch</div>
              <div className="text-neutral-400 leading-snug">Live Accra courier tracking</div>
            </div>
            <div className="space-y-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <div className="font-bold text-white">Verified Drops</div>
              <div className="text-neutral-400 leading-snug">Paystack split checkout</div>
            </div>
            <div className="space-y-1">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <div className="font-bold text-white">Member Rewards</div>
              <div className="text-neutral-400 leading-snug">Points & saved addresses</div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Right Authentication Form Panel ───────────────────────── */}
      <div className="flex-1 flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:px-16 xl:px-20">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-950 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to marketplace</span>
          </Link>

          <Link to="/" className="lg:hidden font-heading font-black text-lg tracking-tight text-slate-950 uppercase">
            CYYBRID<span className="text-slate-400">.</span>
          </Link>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-md mx-auto my-10 space-y-7">
          {justRegistered && user ? (
            <div className="space-y-6 animate-fadeIn">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h1 className="text-3xl font-black font-heading tracking-tight text-slate-950">
                  Welcome, {firstName || user.name.split(" ")[0]}
                </h1>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Your account is ready. Use either your username or email to sign in anytime.
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                  <span className="font-semibold text-slate-500">Your Username</span>
                  <span className="font-mono font-bold text-slate-950">
                    @{user.username || previewUsername}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="font-semibold text-slate-500">SMS Notification</span>
                  <span className="text-right font-medium text-emerald-700">
                    Queued for {user.phone}
                    {lastWelcomeNotice?.welcomeCode ? (
                      <span className="block font-mono text-[11px] text-slate-500">
                        Welcome code ready for SMS gateway
                      </span>
                    ) : null}
                  </span>
                </div>
                {user.email && (
                  <div className="flex items-start justify-between gap-3 border-t border-slate-200/80 pt-2.5">
                    <span className="font-semibold text-slate-500">Email Notification</span>
                    <span className="text-right font-medium text-emerald-700">
                      Queued for {user.email}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleFinishWelcome}
                className="w-full btn-primary text-sm py-3.5 rounded-xl font-bold shadow-lg shadow-slate-950/10"
              >
                <span>Continue to My Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
          {/* Heading */}
          <div className="space-y-2">
            <h1 className="text-3xl font-black font-heading tracking-tight text-slate-950">
              {mode === "login"
                ? "Welcome back"
                : registerStep === 1
                ? "Create your account"
                : "Delivery defaults"}
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              {mode === "login"
                ? "Sign in with your email address or username to continue."
                : registerStep === 1
                ? "Your phone number is required for SMS welcome alerts. Email is optional."
                : "Optional — add a default delivery address now for 1-click checkout later."}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all ${
                mode === "login"
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all ${
                mode === "register"
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Error Banner */}
          {(formError || lastAuthError) && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError || lastAuthError}</span>
            </div>
          )}

          {/* ─── Sign In Form ─────────────────────────────────────── */}
          {mode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="signin-identifier" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Email or Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signin-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or username"
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signin-password" className="block text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <span className="text-[11px] font-medium text-slate-400">
                    Case sensitive
                  </span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signin-password"
                    type={showLoginPw ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((s) => !s)}
                    aria-label={showLoginPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-primary text-sm py-3.5 rounded-xl font-bold shadow-lg shadow-slate-950/10 disabled:opacity-60 mt-2"
              >
                <span>{submitting ? "Signing in..." : "Sign In"}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          ) : registerStep === 1 ? (
            /* ─── Sign Up Step 1: Identity & Security ─────────────── */
            <form onSubmit={handleNextStep} className="space-y-4">
              {/* Step Indicator */}
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1.5 text-slate-950">
                  <span className="w-5 h-5 rounded-full bg-slate-950 text-white flex items-center justify-center text-[10px]">
                    1
                  </span>
                  Account Details
                </span>
                <span className="h-px flex-1 bg-slate-200" />
                <span className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-[10px]">
                    2
                  </span>
                  Delivery
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="signup-first-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="signup-first-name"
                      type="text"
                      autoComplete="given-name"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="e.g. Kwame"
                      className="w-full pl-10 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-other-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Other Name(s)
                  </label>
                  <input
                    id="signup-other-name"
                    type="text"
                    autoComplete="family-name"
                    value={otherName}
                    onChange={(e) => setOtherName(e.target.value)}
                    placeholder="e.g. Mensah"
                    className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                </div>
              </div>

              {previewUsername && (
                <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                  <span className="text-slate-500 font-medium">Sign-in username</span>
                  <span className="font-mono font-bold text-slate-900">@{previewUsername}</span>
                </div>
              )}

              <div>
                <label htmlFor="signup-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="w-full pl-10 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Required — your welcome message and verification code will be sent by SMS.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signup-email" className="block text-xs font-bold text-slate-700">
                    Email Address
                  </label>
                  <span className="text-[11px] font-medium text-slate-400">Optional</span>
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  If provided, your welcome message and code will also be sent to this email.
                </p>
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Create Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-password"
                    type={showRegPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="At least 12 characters"
                    className="w-full pl-10 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPw((s) => !s)}
                    aria-label={showRegPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Live Password Strength Meter */}
                {regPassword.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((bar) => (
                        <div
                          key={bar}
                          className={`h-1 rounded-full transition-colors ${
                            bar <= strength.score ? strength.color : "bg-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Strength: <strong className="text-slate-800">{strength.label}</strong></span>
                      <span className="flex items-center gap-2">
                        <span className={strength.checks.length ? "text-emerald-600 font-semibold" : ""}>8+ chars</span>
                        <span className={strength.checks.number ? "text-emerald-600 font-semibold" : ""}>Number</span>
                        <span className={strength.checks.upper ? "text-emerald-600 font-semibold" : ""}>Upper</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="signup-confirm" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-confirm"
                    type={showRegPw ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={`w-full pl-10 pr-10 py-3 bg-slate-50 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all ${
                      confirmPassword.length > 0
                        ? passwordsMatch
                          ? "border-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                          : "border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                        : "border-slate-200 focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10"
                    }`}
                  />
                  {passwordsMatch && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full btn-primary text-sm py-3.5 rounded-xl font-bold shadow-lg shadow-slate-950/10 mt-2"
              >
                <span>Continue to Delivery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            /* ─── Sign Up Step 2: Optional Delivery Defaults ──────── */
            <form onSubmit={(e) => handleRegisterSubmit(e, false)} className="space-y-4">
              {/* Step Indicator */}
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <button
                  type="button"
                  onClick={() => setRegisterStep(1)}
                  className="flex items-center gap-1.5 text-emerald-600 hover:underline"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                  Account Details
                </button>
                <span className="h-px flex-1 bg-emerald-300" />
                <span className="flex items-center gap-1.5 text-slate-950">
                  <span className="w-5 h-5 rounded-full bg-slate-950 text-white flex items-center justify-center text-[10px]">
                    2
                  </span>
                  Delivery
                </span>
              </div>

              <div>
                <label htmlFor="signup-address" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Street Address & Landmark
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-address"
                    type="text"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 14 Independence Avenue, Airport Residential"
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="signup-region" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Region
                  </label>
                  <select
                    id="signup-region"
                    value={region}
                    onChange={(e) => {
                      const nextRegion = e.target.value;
                      const cities = getCitiesForRegion(nextRegion);
                      setRegion(nextRegion);
                      setCity(cities[0] || "");
                    }}
                    className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  >
                    {GHANA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="signup-city" className="block text-xs font-bold text-slate-700 mb-1.5">
                    City / Town
                  </label>
                  <select
                    id="signup-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-slate-950 focus:ring-2 focus:ring-slate-950/10 transition-all"
                  >
                    {getCitiesForRegion(region).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary text-sm py-3.5 rounded-xl font-bold shadow-lg shadow-slate-950/10 disabled:opacity-60"
                >
                  <span>{submitting ? "Creating account..." : "Create My Account"}</span>
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => handleRegisterSubmit(e, true)}
                  className="w-full btn-secondary text-xs py-2.5 rounded-xl font-semibold disabled:opacity-60"
                >
                  Skip address for now & finish
                </button>
              </div>
            </form>
          )}
            </>
          )}
        </div>

        {/* Bottom Legal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-100 pt-5">
          <span>Protected by Cyybrid Marketplace Security</span>
          <div className="flex items-center gap-3">
            <Link to="/faq" className="hover:text-slate-700 transition-colors">
              Terms &amp; Privacy
            </Link>
            <span>•</span>
            <Link to="/contact" className="hover:text-slate-700 transition-colors">
              Concierge Help
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
