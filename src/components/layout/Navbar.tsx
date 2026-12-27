import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Heart,
  Search,
  Menu,
  X,
  User,
  ChevronRight,
  LogOut,
  Package,
} from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useWishlist } from "../../context/WishlistContext";
import { useCurrency } from "../../context/CurrencyContext";
import { useAuth } from "../../context/AuthContext";

const NAV_LINKS = [
  { label: "Shop All", path: "/shop" },
  { label: "Footwear", path: "/shop?category=sneakers" },
  { label: "Watches", path: "/shop?category=watches" },
  { label: "Apparel", path: "/shop?category=tops" },
  { label: "Tech", path: "/shop?category=tech" },
  { label: "Bags", path: "/shop?category=bags" },
  { label: "Drops", path: "/drops", live: true },
];

interface NavbarProps {
  onOpenSearch: () => void;
}

export function Navbar({ onOpenSearch }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { openCart, totalItemsCount, subtotalCents } = useCart();
  const { totalWishlistCount } = useWishlist();
  const { formatPrice } = useCurrency();
  const { user, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  // Keyboard shortcut Ctrl+Shift+A for admin/seller sign-in
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        navigate("/signin", { state: { from: "/admin" } });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  const isActive = (path: string) => {
    if (path === "/shop" && location.pathname === "/shop" && !location.search) return true;
    return location.pathname + location.search === path;
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled
            ? "border-neutral-200 bg-white/95 shadow-[0_6px_28px_rgba(0,0,0,0.06)] backdrop-blur-xl"
            : "border-neutral-200/75 bg-white"
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Left: Mobile menu button + Brand Wordmark */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="-ml-2 grid h-10 w-10 place-items-center rounded-full text-neutral-900 transition-colors hover:bg-neutral-100 lg:hidden"
                aria-label="Open menu"
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link to="/" className="group flex items-center">
                <span className="font-heading text-xl font-black uppercase tracking-[0.08em] text-black transition-opacity group-hover:opacity-75 sm:text-2xl">
                  CYYBRID<span className="text-[#c8a24a]">.</span>
                </span>
              </Link>
            </div>

            {/* Center: Clean Editorial Desktop Navigation */}
            <nav
              className="hidden items-center justify-center gap-1 lg:flex"
              aria-label="Primary navigation"
            >
              {NAV_LINKS.map((link) => {
                const active = isActive(link.path);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors whitespace-nowrap ${
                      active ? "text-black" : "text-neutral-500 hover:text-black"
                    }`}
                  >
                    <span>{link.label}</span>
                    {link.live && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#c8a24a]" />
                    )}
                    <span
                      className={`absolute inset-x-3.5 bottom-0 h-[1.5px] bg-black transition-transform duration-200 origin-left ${
                        active ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* Right: Refined Utility Cluster */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenSearch}
                className="grid h-10 w-10 place-items-center rounded-full text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-black"
                title="Search catalog (Press /)"
                aria-label="Search"
              >
                <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </button>

              <Link
                to="/wishlist"
                className="relative grid h-10 w-10 place-items-center rounded-full text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-black"
                title="Wishlist"
                aria-label="Wishlist"
              >
                <Heart className="h-[18px] w-[18px]" strokeWidth={1.8} />
                {totalWishlistCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-black px-1 font-mono text-[9px] font-bold text-white">
                    {totalWishlistCount}
                  </span>
                )}
              </Link>

              {user ? (
                <Link
                  to={user.role === "admin" || user.role === "seller" ? "/admin" : "/account"}
                  className="hidden h-9 items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 text-xs font-bold text-neutral-900 transition-colors hover:border-black hover:bg-white sm:inline-flex"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-black text-[10px] font-black text-[#e5c675]">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[90px] truncate">{user.name.split(" ")[0]}</span>
                </Link>
              ) : (
                <Link
                  to="/signin"
                  className="hidden h-9 items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-800 transition-colors hover:border-black hover:text-black sm:inline-flex"
                >
                  <User className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Sign In</span>
                </Link>
              )}

              <button
                type="button"
                onClick={openCart}
                className="ml-1 inline-flex h-9 items-center gap-2 rounded-full bg-black px-3.5 text-xs font-bold text-white transition-all hover:bg-neutral-800 active:scale-95"
                aria-label="Shopping Bag"
              >
                <ShoppingBag className="h-4 w-4 text-[#e5c675]" strokeWidth={2} />
                <span className="font-mono">{totalItemsCount}</span>
                {totalItemsCount > 0 && (
                  <span className="hidden border-l border-white/20 pl-2 font-mono text-[11px] text-neutral-200 md:inline">
                    {formatPrice(subtotalCents)}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Full-Height Slide-In Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile menu">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[84vw] max-w-xs flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex h-16 items-center justify-between border-b border-neutral-100 px-5">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="font-heading text-xl font-black uppercase tracking-[0.08em] text-black"
              >
                CYYBRID<span className="text-[#c8a24a]">.</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-black"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Category Links */}
            <nav className="flex-1 overflow-y-auto px-5 py-4" aria-label="Mobile navigation">
              <div className="pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Shop Departments
              </div>
              <div className="divide-y divide-neutral-100">
                {NAV_LINKS.map((link) => {
                  const active = isActive(link.path);
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between py-3.5 text-sm font-bold tracking-tight transition-colors ${
                        active ? "text-black" : "text-neutral-700 hover:text-black"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {link.label}
                        {link.live && (
                          <span className="rounded-sm bg-black px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#e5c675]">
                            Live
                          </span>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 text-neutral-300" />
                    </Link>
                  );
                })}
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2">
                <Link
                  to="/track"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 text-xs font-bold text-neutral-800 hover:border-black"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Track Order</span>
                </Link>
                <Link
                  to="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 text-xs font-bold text-neutral-800 hover:border-black"
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>Saved{totalWishlistCount > 0 ? ` (${totalWishlistCount})` : ""}</span>
                </Link>
              </div>
            </nav>

            {/* Drawer Footer Account Block */}
            <div className="border-t border-neutral-100 bg-neutral-50/70 p-4">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={user.role === "admin" || user.role === "seller" ? "/admin" : "/account"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-w-0 flex-1 items-center gap-2.5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black text-xs font-black text-[#e5c675]">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-black">{user.name}</div>
                      <div className="truncate text-[10px] font-medium capitalize text-neutral-500">
                        {user.role === "customer" ? "Buyer Account" : `${user.role} Workspace`}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-rose-600 hover:bg-rose-50"
                    aria-label="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/signin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-black py-3 text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-neutral-800"
                >
                  <User className="h-4 w-4 text-[#e5c675]" />
                  <span>Sign In / Register</span>
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
