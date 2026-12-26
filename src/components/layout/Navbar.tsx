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
  { label: "Drops", path: "/drops", badge: "Live" },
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
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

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
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "border-neutral-800 bg-black/95 shadow-[0_8px_30px_rgba(0,0,0,0.4)] backdrop-blur-xl"
          : "border-neutral-900 bg-black"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4 sm:h-[72px]">
          {/* Left: Mobile trigger + Wordmark */}
          <div className="flex items-center gap-3 lg:gap-8">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="-ml-2 grid h-10 w-10 place-items-center rounded-md text-neutral-300 transition-colors hover:bg-neutral-900 hover:text-white lg:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" className="group flex shrink-0 items-center">
              <span className="font-heading text-xl font-black uppercase tracking-[0.06em] text-white transition-opacity group-hover:opacity-85 sm:text-2xl">
                CYYBRID<span className="text-[#c8a24a]">.</span>
              </span>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.path);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`relative flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                      active ? "text-white" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    <span>{link.label}</span>
                    {link.badge && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#c8a24a] animate-pulse" />
                    )}
                    {active && (
                      <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#e5c675]" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Clean Minimal Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="grid h-10 w-10 place-items-center rounded-md text-neutral-300 transition-colors hover:bg-neutral-900 hover:text-white"
              title="Search products (Press /)"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <Link
              to="/wishlist"
              className="relative grid h-10 w-10 place-items-center rounded-md text-neutral-300 transition-colors hover:bg-neutral-900 hover:text-white"
              title="Saved items"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
              {totalWishlistCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e5c675] px-1 font-mono text-[9px] font-bold text-black">
                  {totalWishlistCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                to="/account"
                className="hidden h-9 items-center gap-2 rounded-md border border-neutral-800 bg-neutral-900/90 px-3 text-xs font-semibold text-white transition-colors hover:border-[#c8a24a] sm:inline-flex"
              >
                <User className="h-3.5 w-3.5 text-[#e5c675]" />
                <span>{user.name.split(" ")[0]}</span>
              </Link>
            ) : (
              <Link
                to="/signin"
                className="hidden h-9 items-center gap-1.5 rounded-md border border-neutral-800 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-200 transition-colors hover:border-neutral-600 hover:text-white sm:inline-flex"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}

            <button
              type="button"
              onClick={openCart}
              className="ml-1 inline-flex h-9 items-center gap-2 rounded-md bg-white px-3 text-xs font-extrabold text-black transition-colors hover:bg-[#e5c675] active:scale-95 sm:px-3.5"
              aria-label="Shopping Bag"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="font-mono">{totalItemsCount}</span>
              {totalItemsCount > 0 && (
                <span className="hidden border-l border-black/20 pl-2 font-mono text-[11px] md:inline">
                  {formatPrice(subtotalCents)}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Modern Obsidian Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-neutral-800 bg-black/98 px-4 pb-6 pt-4 backdrop-blur-xl lg:hidden">
          <nav className="divide-y divide-neutral-900" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between py-3.5 text-xs font-bold uppercase tracking-[0.14em] transition-colors ${
                    active ? "text-[#e5c675]" : "text-neutral-200 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {link.label}
                    {link.badge && (
                      <span className="rounded-sm bg-[#c8a24a] px-1.5 py-0.5 text-[9px] font-extrabold text-black">
                        {link.badge}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 text-neutral-600" />
                </Link>
              );
            })}
          </nav>

          {/* Secondary Utility Links */}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-neutral-800 pt-4">
            <Link
              to="/track"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-md border border-neutral-800 bg-neutral-950 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-300 transition-colors hover:border-neutral-600 hover:text-white"
            >
              <Package className="h-3.5 w-3.5" />
              <span>Track Order</span>
            </Link>
            <Link
              to="/wishlist"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-md border border-neutral-800 bg-neutral-950 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-300 transition-colors hover:border-neutral-600 hover:text-white"
            >
              <Heart className="h-3.5 w-3.5" />
              <span>Wishlist{totalWishlistCount > 0 ? ` (${totalWishlistCount})` : ""}</span>
            </Link>
          </div>

          {/* Account / Sign In Block */}
          <div className="mt-3">
            {user ? (
              <div className="flex items-center justify-between rounded-md border border-neutral-800 bg-neutral-950 px-3.5 py-3">
                <Link
                  to="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-800 text-[#e5c675]">
                    <User className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">{user.name}</div>
                    <div className="truncate text-[10px] text-neutral-400">
                      {user.email || user.phone}
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-rose-400 hover:bg-neutral-900"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/signin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-white py-3 text-xs font-extrabold uppercase tracking-[0.12em] text-black transition-colors hover:bg-[#e5c675]"
              >
                <User className="h-4 w-4" />
                <span>Sign In / Register</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
