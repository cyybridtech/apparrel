import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Lock, MessageCircle, Phone, Store } from "lucide-react";
import { useToast } from "../../context/ToastContext";

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const { success } = useToast();

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
    success("VIP Privileges Activated", "You are now registered for private drop countdowns and capsule previews.");
    setEmail("");
  };

  return (
    <footer className="mt-24 border-t border-neutral-800 bg-black text-neutral-300">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand column */}
          <div className="space-y-5 lg:col-span-2">
            <Link to="/" className="inline-block">
              <span className="font-heading text-2xl font-black uppercase tracking-tight text-white">
                CYYBRID<span className="text-[#c8a24a]">.</span>
              </span>
              <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-neutral-400">
                Luxury Apparel &amp; Marketplace
              </span>
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
              Curated footwear, horology, apparel, audio tech, and leather goods — delivered fast across Ghana with concierge support.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {(import.meta as any).env?.VITE_WHATSAPP_NUMBER ? (
                <a
                  href={`https://wa.me/${String((import.meta as any).env.VITE_WHATSAPP_NUMBER).replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-md border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:border-[#c8a24a] hover:text-[#e5c675]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                  <span>WhatsApp Concierge</span>
                </a>
              ) : (
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-md border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:border-[#c8a24a] hover:text-[#e5c675]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Concierge Desk</span>
                </Link>
              )}
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-md border border-neutral-800 px-3.5 py-2 text-xs font-semibold text-neutral-300 transition-colors hover:border-white hover:text-white"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>Contact Us</span>
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 rounded-md bg-white px-3.5 py-2 text-xs font-bold text-black transition-colors hover:bg-[#e5c675]"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Seller Hub</span>
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            <h5 className="font-heading text-xs font-bold uppercase tracking-[0.18em] text-white">
              Quick Links
            </h5>
            <ul className="space-y-2.5 text-xs text-neutral-400">
              <li>
                <Link to="/shop" className="transition-colors hover:text-white">
                  Shop All Drops
                </Link>
              </li>
              <li>
                <Link to="/account" className="transition-colors hover:text-white">
                  My Account
                </Link>
              </li>
              <li>
                <Link to="/track" className="transition-colors hover:text-white">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/drops" className="transition-colors hover:text-white">
                  Release Calendar
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition-colors hover:text-white">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter column */}
          <div className="space-y-3">
            <h5 className="font-heading text-xs font-bold uppercase tracking-[0.18em] text-white">
              Private Drops
            </h5>
            <p className="text-xs leading-relaxed text-neutral-400">
              Be the first to know when limited capsules and restocks arrive.
            </p>
            {subscribed ? (
              <div className="flex items-center gap-2 rounded-md border border-[#c8a24a]/40 bg-neutral-900 p-3 text-xs font-semibold text-[#e5c675]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>You&apos;re on the list.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#c8a24a] focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-black transition-colors hover:bg-[#e5c675]"
                >
                  <span>Subscribe</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-neutral-800 pt-8 text-xs text-neutral-500 sm:flex-row">
          <p>© 2026 Cyybrid Technology. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/faq" className="transition-colors hover:text-white">
              Privacy &amp; Terms
            </Link>
            <span>•</span>
            <Link to="/contact" className="transition-colors hover:text-white">
              Support
            </Link>
            <span>•</span>
            <Link
              to="/signin"
              state={{ from: "/admin" }}
              className="flex items-center gap-1 text-neutral-500 transition-colors hover:text-white"
              title="Sign In"
            >
              <Lock className="h-3 w-3" />
              <span>Console</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
