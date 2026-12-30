import React, { Suspense, lazy, useLayoutEffect, useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ToastProvider } from "./context/ToastContext";
import { WishlistProvider } from "./context/WishlistContext";
import { CartProvider } from "./context/CartContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import { AuthProvider } from "./context/AuthContext";

import { AnnouncementBar } from "./components/layout/AnnouncementBar";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { SearchOverlay } from "./components/shop/SearchOverlay";
import { CartDrawer } from "./components/cart/CartDrawer";
import { CheckoutModal } from "./components/cart/CheckoutModal";

// Keep homepage eager for instant first paint; lazy-load all other routes for speed
import { HomePage } from "./pages/HomePage";
const ShopPage = lazy(() => import("./pages/ShopPage").then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() => import("./pages/ProductDetailPage").then((m) => ({ default: m.ProductDetailPage })));
const WishlistPage = lazy(() => import("./pages/WishlistPage").then((m) => ({ default: m.WishlistPage })));
const OrderTrackingPage = lazy(() => import("./pages/OrderTrackingPage").then((m) => ({ default: m.OrderTrackingPage })));
const AdminPortalPage = lazy(() => import("./pages/AdminPortalPage").then((m) => ({ default: m.AdminPortalPage })));
const AccountPage = lazy(() => import("./pages/AccountPage").then((m) => ({ default: m.AccountPage })));
const AuthPage = lazy(() => import("./pages/AuthPage").then((m) => ({ default: m.AuthPage })));
const DropsPage = lazy(() => import("./pages/DropsPage").then((m) => ({ default: m.DropsPage })));
const EditorialPage = lazy(() => import("./pages/EditorialPage").then((m) => ({ default: m.EditorialPage })));
const FAQPage = lazy(() => import("./pages/FAQPage").then((m) => ({ default: m.FAQPage })));
const AboutPage = lazy(() => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import("./pages/ContactPage").then((m) => ({ default: m.ContactPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-200 border-t-black" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

const AUTH_PATHS = ["/signin", "/login", "/signup", "/register"];
const WORKSPACE_PATHS = ["/admin", "/secret-admin"];

function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const path = location.pathname.toLowerCase();
  const isAuthRoute = AUTH_PATHS.includes(path);
  const isWorkspaceRoute = WORKSPACE_PATHS.includes(path);
  const hideChrome = isAuthRoute || isWorkspaceRoute;

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-slate-900 font-sans selection:bg-slate-900 selection:text-white">
      {/* Top Announcement & Currency Bar */}
      {!hideChrome && <AnnouncementBar />}

      {/* Main Minimal Luxury Atelier Navbar */}
      {!hideChrome && <Navbar onOpenSearch={() => setSearchOpen(true)} />}

      {/* Dynamic Page Content */}
      <main className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/drops" element={<DropsPage />} />
            <Route path="/editorial" element={<EditorialPage />} />
            <Route path="/signin" element={<AuthPage initialMode="login" />} />
            <Route path="/login" element={<AuthPage initialMode="login" />} />
            <Route path="/signup" element={<AuthPage initialMode="register" />} />
            <Route path="/register" element={<AuthPage initialMode="register" />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/track" element={<OrderTrackingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FAQPage />} />
            <Route path="/admin" element={<AdminPortalPage />} />
            <Route path="/secret-admin" element={<AdminPortalPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </Suspense>
      </main>

      {/* Modern Luxury Atelier Footer */}
      {!hideChrome && <Footer />}

      {/* Global Modals & Drawers */}
      <SearchOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
      <CartDrawer />
      <CheckoutModal />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ToastProvider>
        <CurrencyProvider>
          <AuthProvider>
            <WishlistProvider>
              <CartProvider>
                <AppShell />
              </CartProvider>
            </WishlistProvider>
          </AuthProvider>
        </CurrencyProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
