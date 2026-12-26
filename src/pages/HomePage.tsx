import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  Package,
  Shirt,
  Sparkles,
  Watch,
  Zap,
} from "lucide-react";
import { fetchCategories, fetchProducts, Product, Category } from "../lib/api";
import { ProductCard } from "../components/shop/ProductCard";
import { QuickViewModal } from "../components/shop/QuickViewModal";
import { useCurrency } from "../context/CurrencyContext";
import "../styles/home.css";

interface HeroSlide {
  id: string;
  badge: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  ctaLabel: string;
  ctaTo: string;
  priceCents?: number;
  compareAtCents?: number;
  discountPercent?: number;
}

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: "editorial-drop",
    badge: "New Season",
    eyebrow: "CYYBRID Editorial",
    title: "Curated Essentials & Exclusive Drops",
    subtitle: "Footwear, horology, heavyweight apparel, audio tech, and leather goods — delivered fast across Ghana.",
    image: "/images/retail-shop-hero.jpg",
    ctaLabel: "Shop Now",
    ctaTo: "/shop",
  },
];

export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { formatPrice } = useCurrency();

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [cats, products] = await Promise.all([fetchCategories(), fetchProducts()]);
        if (!active) return;
        setCategories(cats.filter((category) => category.slug !== "all"));
        setFeaturedProducts(products.filter((product) => product.isFeatured).slice(0, 5));
        setTrendingProducts(products.filter((product) => product.isTrending).slice(0, 8));
      } catch (error) {
        console.error("Failed to load home data", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const adPool = featuredProducts.length > 0 ? featuredProducts : trendingProducts.slice(0, 4);
    if (adPool.length === 0) return FALLBACK_SLIDES;

    return adPool.slice(0, 5).map((product) => {
      const discountPercent =
        product.compareAtCents && product.compareAtCents > product.priceCents
          ? Math.round(((product.compareAtCents - product.priceCents) / product.compareAtCents) * 100)
          : 0;

      return {
        id: `prod-${product.id}`,
        badge: discountPercent > 0 ? `On Sale -${discountPercent}%` : product.badge || "Featured Drop",
        eyebrow: `${product.brand} · ${product.category.replace(/-/g, " ")}`,
        title: product.name,
        subtitle: product.description || product.colorway,
        image: product.images[0] || "/images/retail-shop-hero.jpg",
        ctaLabel: "Shop Now",
        ctaTo: `/product/${product.slug}`,
        priceCents: product.priceCents,
        compareAtCents: product.compareAtCents,
        discountPercent,
      };
    });
  }, [featuredProducts, trendingProducts]);

  useEffect(() => {
    setActiveSlide(0);
  }, [heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, isPaused]);

  const goPrev = () => setActiveSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  const goNext = () => setActiveSlide((prev) => (prev + 1) % heroSlides.length);

  const getCategoryIcon = (slug: string) => {
    switch (slug) {
      case "tops":
        return <Shirt className="h-5 w-5" />;
      case "sneakers":
        return <Footprints className="h-5 w-5" />;
      case "perfumes":
        return <Flame className="h-5 w-5" />;
      case "watches":
        return <Watch className="h-5 w-5" />;
      case "tech":
        return <Zap className="h-5 w-5" />;
      case "bags":
        return <Package className="h-5 w-5" />;
      default:
        return <Sparkles className="h-5 w-5" />;
    }
  };

  const current = heroSlides[activeSlide] || FALLBACK_SLIDES[0];

  return (
    <div className="home-page space-y-14 bg-white pb-16 sm:space-y-20">
      {/* ─── Full-Width Product Advertisement Slider ─────────────────── */}
      <section
        aria-label="Featured product showcase"
        className="home-hero relative isolate overflow-hidden bg-black text-white"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="relative mx-auto min-h-[440px] max-w-7xl px-4 sm:min-h-[500px] sm:px-6 lg:min-h-[540px] lg:px-8">
          {/* Background Product Visuals */}
          <div className="grid min-h-[440px] grid-cols-1 items-center gap-8 py-10 sm:min-h-[500px] lg:min-h-[540px] lg:grid-cols-12 lg:gap-12 lg:py-12">
            {/* Left Ad Copy */}
            <div className="relative z-10 order-2 space-y-5 lg:order-1 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-block rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ${
                    current.discountPercent && current.discountPercent > 0
                      ? "bg-[#b91c1c] text-white"
                      : "bg-[#e5c675] text-black"
                  }`}
                >
                  {current.badge}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
                  {current.eyebrow}
                </span>
              </div>

              <h1 className="max-w-xl font-heading text-3xl font-black leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl lg:text-[3.5rem]">
                {current.title}
              </h1>

              <p className="line-clamp-2 max-w-lg text-sm leading-relaxed text-neutral-300 sm:text-base">
                {current.subtitle}
              </p>

              {typeof current.priceCents === "number" && (
                <div className="flex items-baseline gap-3 pt-1">
                  <span className="font-heading text-2xl font-black text-white sm:text-3xl">
                    {formatPrice(current.priceCents)}
                  </span>
                  {current.compareAtCents && current.compareAtCents > current.priceCents && (
                    <span className="text-sm text-neutral-500 line-through sm:text-base">
                      {formatPrice(current.compareAtCents)}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to={current.ctaTo} className="hero-button-primary group">
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link to="/shop" className="hero-button-secondary">
                  <span>Browse All</span>
                </Link>
              </div>
            </div>

            {/* Right Product Advertisement Photo */}
            <div className="relative order-1 lg:order-2 lg:col-span-6">
              <Link
                to={current.ctaTo}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 sm:aspect-[16/10] lg:aspect-[5/4]"
                aria-label={`View ${current.title}`}
              >
                {heroSlides.map((slide, idx) => (
                  <img
                    key={slide.id}
                    src={slide.image}
                    alt={slide.title}
                    className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-700 ease-out ${
                      idx === activeSlide
                        ? "scale-100 opacity-100 group-hover:scale-[1.03]"
                        : "pointer-events-none scale-105 opacity-0"
                    }`}
                  />
                ))}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              </Link>
            </div>
          </div>

          {/* Slider Navigation Controls */}
          {heroSlides.length > 1 && (
            <div className="flex items-center justify-between border-t border-neutral-800/80 py-4">
              <div className="flex items-center gap-2">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      idx === activeSlide ? "w-10 bg-[#e5c675]" : "w-4 bg-neutral-700 hover:bg-neutral-500"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] tracking-widest text-neutral-400">
                  {String(activeSlide + 1).padStart(2, "0")} / {String(heroSlides.length).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous slide"
                    className="grid h-9 w-9 place-items-center rounded-md border border-neutral-700 text-white transition-colors hover:border-white hover:bg-white hover:text-black"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next slide"
                    className="grid h-9 w-9 place-items-center rounded-md border border-neutral-700 text-white transition-colors hover:border-white hover:bg-white hover:text-black"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── Clean Horizontal Category Strip ─────────────────────────── */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Shop by department
              </p>
              <h2 className="mt-1 font-heading text-xl font-black tracking-tight text-black sm:text-2xl">
                Categories
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-black transition hover:text-[#b91c1c]"
            >
              <span>Browse All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((category) => (
              <Link
                key={category.slug}
                to={`/shop?category=${category.slug}`}
                className="group flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3.5 transition-colors hover:border-black hover:bg-black hover:text-white"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-neutral-100 text-black transition-colors group-hover:bg-neutral-900 group-hover:text-[#e5c675]">
                  {getCategoryIcon(category.slug)}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-heading text-xs font-bold tracking-tight sm:text-sm">
                    {category.name}
                  </h3>
                  <span className="block text-[10px] text-neutral-500 transition-colors group-hover:text-neutral-400">
                    {category.itemCount} items
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ─── Featured Drops Grid ─────────────────────────────────────── */}
      {featuredProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-7 flex items-end justify-between gap-3 border-b border-neutral-200 pb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#c8a24a]">
                Handpicked
              </p>
              <h2 className="mt-1 font-heading text-2xl font-black tracking-tight text-black sm:text-3xl">
                Featured Drops
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-black transition hover:text-[#b91c1c]"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {featuredProducts.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} onQuickView={setQuickViewProduct} />
            ))}
          </div>
        </section>
      )}

      {/* ─── Minimal Editorial Advertisement Band ────────────────────── */}
      <section className="home-editorial-band mx-4 overflow-hidden rounded-xl sm:mx-6 lg:mx-auto lg:max-w-7xl">
        <div className="flex flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-12 sm:py-12">
          <div className="max-w-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#e5c675]">
              Express Dispatch · Ghana
            </p>
            <h2 className="mt-2 font-heading text-2xl font-black tracking-tight text-white sm:text-3xl">
              Authentic pieces, delivered to your door.
            </h2>
            <p className="mt-2 text-xs leading-6 text-neutral-400 sm:text-sm">
              Track every order live from packaging to courier handoff, with transparent pricing in local currency.
            </p>
          </div>
          <Link
            to="/shop"
            className="hero-button-primary shrink-0"
          >
            <span>Shop Collection</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ─── Trending / Popular Products Grid ────────────────────────── */}
      {trendingProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-7 flex items-end justify-between gap-3 border-b border-neutral-200 pb-4">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#b91c1c]">
                <Flame className="h-3.5 w-3.5" />
                <span>Trending Now</span>
              </p>
              <h2 className="mt-1 font-heading text-2xl font-black tracking-tight text-black sm:text-3xl">
                Popular Pieces
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-black transition hover:text-[#b91c1c]"
            >
              <span>Browse All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} onQuickView={setQuickViewProduct} />
            ))}
          </div>
        </section>
      )}

      {loading && (
        <div
          className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 sm:gap-6 sm:px-6 lg:grid-cols-4 lg:px-8"
          aria-label="Loading catalogue"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="aspect-square animate-pulse rounded-xl bg-neutral-100" />
          ))}
        </div>
      )}

      {quickViewProduct && (
        <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
      )}
    </div>
  );
}
