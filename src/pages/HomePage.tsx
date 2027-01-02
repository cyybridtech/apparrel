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
import { fetchCategories, fetchProducts, fetchHeroSlides, Product, Category, HeroSlideItem } from "../lib/api";
import { ProductCard } from "../components/shop/ProductCard";
import { QuickViewModal } from "../components/shop/QuickViewModal";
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

const HOME_CACHE_KEY = "cyybrid_home_cache_v1";

function readHomeCache(): { categories: Category[]; products: Product[]; slides?: HeroSlideItem[] } | null {
  try {
    const raw = sessionStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.categories) && Array.isArray(parsed?.products)) {
      return parsed;
    }
  } catch {}
  return null;
}

export function HomePage() {
  const cached = useMemo(() => readHomeCache(), []);
  const [categories, setCategories] = useState<Category[]>(() =>
    cached ? cached.categories.filter((c) => c.slug !== "all") : []
  );
  const [managedSlides, setManagedSlides] = useState<HeroSlideItem[]>(() =>
    Array.isArray(cached?.slides) ? cached!.slides! : []
  );
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>(() => {
    if (!cached) return [];
    const featured = cached.products.filter((p) => p.isFeatured);
    return (featured.length > 0 ? featured : cached.products).slice(0, 5);
  });
  const [trendingProducts, setTrendingProducts] = useState<Product[]>(() => {
    if (!cached) return [];
    const trending = cached.products.filter((p) => p.isTrending);
    return (trending.length > 0 ? trending : cached.products).slice(0, 8);
  });
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !cached);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [cats, products, customSlides] = await Promise.all([
          fetchCategories(),
          fetchProducts(),
          fetchHeroSlides(),
        ]);
        if (!active) return;
        const visibleCats = cats.filter((category) => category.slug !== "all");
        setCategories(visibleCats);
        setManagedSlides(customSlides);
        const featured = products.filter((product) => product.isFeatured);
        const trending = products.filter((product) => product.isTrending);
        setFeaturedProducts((featured.length > 0 ? featured : products).slice(0, 5));
        setTrendingProducts((trending.length > 0 ? trending : products).slice(0, 8));
        try {
          sessionStorage.setItem(HOME_CACHE_KEY, JSON.stringify({ categories: cats, products, slides: customSlides }));
        } catch {}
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
    if (managedSlides.length > 0) {
      return managedSlides.map((s) => ({
        id: `managed-${s.id}`,
        badge: s.slideType === "product" ? "Featured" : "Promo",
        eyebrow: "CYYBRID",
        title: s.title,
        subtitle: "",
        image: s.imageUrl,
        ctaLabel: "Shop Now",
        ctaTo: s.linkUrl || "/shop",
      }));
    }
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
  }, [managedSlides, featuredProducts, trendingProducts]);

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

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    setDragStartX(e.touches[0].clientX);
    setDragOffsetPx(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragStartX === null) return;
    setDragOffsetPx(e.touches[0].clientX - dragStartX);
  };

  const handleTouchEnd = () => {
    if (dragStartX === null) return;
    if (Math.abs(dragOffsetPx) > 45 && heroSlides.length > 1) {
      if (dragOffsetPx < 0) goNext();
      else goPrev();
    }
    setDragStartX(null);
    setDragOffsetPx(0);
    setIsPaused(false);
  };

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

  return (
    <div className="home-page space-y-12 bg-white pb-16 sm:space-y-16">
      {/* ─── Clean Swipeable Product Advertisement Slider ───────────── */}
      <section
        aria-label="Featured products slider"
        className="home-hero relative overflow-hidden bg-black"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
          {loading ? (
            <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-neutral-900 sm:aspect-[21/9] sm:max-h-[460px]" />
          ) : (
          <div className="group relative overflow-hidden rounded-xl bg-neutral-950">
            {/* Smooth Sliding Track */}
            <div
              className={`flex ${dragStartX === null ? "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" : ""}`}
              style={{
                transform: `translateX(calc(-${activeSlide * 100}% + ${dragOffsetPx}px))`,
              }}
            >
              {heroSlides.map((slide, idx) => (
                <Link
                  key={slide.id}
                  to={slide.ctaTo}
                  draggable={false}
                  className="relative block aspect-[16/10] w-full shrink-0 select-none overflow-hidden sm:aspect-[21/9] sm:max-h-[460px]"
                  aria-label={slide.title}
                >
                  <img
                    src={slide.image}
                    alt={slide.title}
                    draggable={false}
                    loading={idx === 0 ? "eager" : "lazy"}
                    decoding="async"
                    fetchPriority={idx === 0 ? "high" : "low"}
                    className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                  {/* Subtle bottom gradient + product name only */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pb-8 pt-12 sm:px-7 sm:pb-7 sm:pt-16">
                    <h2 className="line-clamp-1 font-heading text-base font-bold tracking-tight text-white drop-shadow-sm sm:text-xl lg:text-2xl">
                      {slide.title}
                    </h2>
                  </div>
                </Link>
              ))}
            </div>

            {/* Subtle Desktop Arrows */}
            {heroSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous slide"
                  className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-md transition-all hover:bg-black/80 group-hover:opacity-100 sm:grid"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next slide"
                  className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-md transition-all hover:bg-black/80 group-hover:opacity-100 sm:grid"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Minimal Bottom Dots */}
            {heroSlides.length > 1 && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-4">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}: ${slide.title}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === activeSlide
                        ? "w-6 bg-white"
                        : "w-1.5 bg-white/45 hover:bg-white/75"
                    }`}
                  />
                ))}
              </div>
            )}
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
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
