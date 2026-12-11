
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import {
  getShopProducts,
  type ShopProduct,
} from "../services/shopService";
import shoppingHeroImage from "../assets/shopping-hero.jpg";

const categories = [
  { label: "All Products", value: "all" },
  { label: "Ayurvedic", value: "Ayurvedic" },
  { label: "Wellness", value: "Wellness" },
  { label: "Healthcare", value: "Healthcare" },
];

function formatPrice(price: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(price);
}

function formatCategory(category?: string | null) {
  if (!category) return "General Product";
  return category.replaceAll("_", " ");
}

export default function Shop() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getShopProducts();
      setProducts(result);
    } catch (err) {
      console.error("Shop loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const availableCategories = useMemo(() => {
    const unique = Array.from(
      new Set(
        products
          .map((product) => product.category?.trim())
          .filter((category): category is string => Boolean(category))
      )
    );

    return [
      categories[0],
      ...unique.map((category) => ({
        label: formatCategory(category),
        value: category,
      })),
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    const result = products.filter((product) => {
      const matchesCategory =
        activeCategory === "all" ||
        product.category === activeCategory;

      const searchableText = [
        product.name,
        product.description,
        product.category,
        product.ingredients,
        product.dosage,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !term || searchableText.includes(term);

      const matchesStock =
        !inStockOnly || (product.stock_quantity ?? 0) > 0;

      return matchesCategory && matchesSearch && matchesStock;
    });

    if (sort === "price-low") {
      result.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === "price-high") {
      result.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sort === "rating") {
      result.sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0)
      );
    } else {
      result.sort((a, b) => {
        const dateA = a.created_at
          ? new Date(a.created_at).getTime()
          : 0;
        const dateB = b.created_at
          ? new Date(b.created_at).getTime()
          : 0;
        return dateB - dateA;
      });
    }

    return result;
  }, [products, activeCategory, search, sort, inStockOnly]);

  const inStockCount = products.filter(
    (product) => (product.stock_quantity ?? 0) > 0
  ).length;

  const outOfStockCount = products.length - inStockCount;

  const categoryCount = new Set(
    products.map((product) => product.category).filter(Boolean)
  ).size;

  const scrollToShopSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <>
      <Navbar />

      <style>{`
        .shop-page {
        --shop-ink: #17352a;
        --shop-muted: #748278;
        --shop-line: #e6ece6;
        --shop-green: var(--alakart-primary-green);
          min-height: 100vh;
        background:
          radial-gradient(ellipse at 92% 9%, rgba(221, 235, 219, .36), transparent 25rem),
          #f7f9f6;
        color: var(--shop-ink);
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .shop-container {
        width: min(1180px, calc(100% - 40px));
          margin: 0 auto;
        padding: 28px 0 48px;
        }

        .shop-hero {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          display: flex;
          width: min(1256px, calc(100vw - 64px));
          min-height: 400px;
          align-items: center;
          margin: 0 0 30px 50%;
          padding: 22px;
          transform: translateX(-50%);
          border: 1px solid #e1eadb;
          border-radius: 24px;
          background-color: #123b27;
          box-shadow: 0 16px 38px rgba(34, 78, 47, .12);
          animation: shop-fade-in .55s ease-out both;
        }

        .shop-hero::before,
        .shop-hero::after {
          position: absolute;
          z-index: -1;
          inset: 0;
          content: "";
          pointer-events: none;
        }

        @media (max-width: 1000px) {
          .shop-hero {
            min-height: 380px;
          }
        }

        .shop-hero::before {
          background-image: url(${shoppingHeroImage});
          background-position: center 48%;
          background-size: cover;
        }

        .shop-hero::after {
          background: linear-gradient(
            90deg,
            rgba(9, 43, 26, .94) 0%,
            rgba(10, 48, 29, .84) 38%,
            rgba(12, 49, 30, .48) 65%,
            rgba(10, 39, 24, .2) 100%
          );
        }

        .shop-hero-copy {
          position: relative;
          z-index: 1;
          display: flex;
          max-width: 700px;
          flex-direction: column;
          justify-content: center;
          padding: 30px 18px 30px 32px;
        }

        .shop-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: rgba(255, 255, 255, .86);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.8px;
        }

        .shop-eyebrow::before {
          width: 25px;
          height: 1px;
          background: rgba(255, 255, 255, .72);
          content: "";
        }

        .shop-hero h1 {
          max-width: 700px;
          margin: 15px 0 12px;
          color: #fff;
          font-size: clamp(38px, 4.2vw, 53px);
          font-weight: 760;
          letter-spacing: -2px;
          line-height: 1.04;
        }

        .shop-hero p {
          max-width: 620px;
          margin: 0;
          color: rgba(255, 255, 255, .9);
          font-size: 15px;
          line-height: 1.7;
        }

        .shop-hero-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 23px;
        }

        .shop-hero-link {
          display: inline-flex;
          min-height: 46px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 0 18px;
          border: 1px solid transparent;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
          transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
        }

        .shop-hero-primary {
          background: #fff;
          box-shadow: 0 8px 18px rgba(0, 0, 0, .16);
          color: #173b29;
        }

        .shop-hero-primary:hover {
          transform: translateY(-2px);
          background: #edf5ed;
          box-shadow: 0 11px 22px rgba(0, 0, 0, .2);
        }

        .shop-hero-secondary {
          border-color: rgba(255, 255, 255, .72);
          background: rgba(255, 255, 255, .1);
          color: #fff;
        }

        .shop-hero-secondary:hover {
          transform: translateY(-2px);
          background: rgba(255, 255, 255, .2);
        }

        .shop-hero-link:focus-visible {
          outline: 3px solid #fff;
          outline-offset: 3px;
        }

        #shop-products,
        #shop-categories {
          scroll-margin-top: 94px;
        }

        #shop-products {
          position: relative;
          left: 50%;
          width: min(1256px, calc(100vw - 64px));
          transform: translateX(-50%);
          padding: 26px;
          border: 1px solid #e4ebe5;
          border-radius: 24px;
          background: linear-gradient(180deg, #fff 0%, #fbfdfb 100%);
          box-shadow: 0 12px 30px rgba(23, 53, 42, .055);
        }

        .shop-stats {
          position: relative;
          left: 50%;
          width: min(1256px, calc(100vw - 64px));
          transform: translateX(-50%);
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin: 18px 0 34px;
        }

        .shop-stat {
          background: rgba(255,255,255,.86);
          border: 1px solid var(--shop-line);
          border-radius: 16px;
          padding: 16px 18px;
          display: flex;
          align-items: center;
          gap: 11px;
          box-shadow: 0 4px 14px rgba(25, 55, 36, .04);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
          animation: shop-rise .5s ease-out both;
        }

        .shop-stat:nth-child(1) { background: #f0f8f2; border-color: #dcebe0; }
        .shop-stat:nth-child(2) { background: #f1f6fd; border-color: #dce7f5; }
        .shop-stat:nth-child(3) { background: #fff4f1; border-color: #f2e1dc; }
        .shop-stat:nth-child(4) { background: #f5f2fb; border-color: #e6e0f1; }
        .shop-stat:nth-child(2) { animation-delay: .06s; }
        .shop-stat:nth-child(3) { animation-delay: .12s; }
        .shop-stat:nth-child(4) { animation-delay: .18s; }
        .shop-stat:hover {
          transform: translateY(-2px);
          border-color: #d3e6d8;
          box-shadow: 0 9px 22px rgba(25, 64, 39, .07);
        }

        .shop-stat-icon {
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: #eef5ed;
          color: var(--alakart-primary-green);
          font-size: 20px;
          flex-shrink: 0;
        }

        .shop-stat:nth-child(1) .shop-stat-icon { background: #dff0e4; color: #197044; }
        .shop-stat:nth-child(2) .shop-stat-icon { background: #dfebfb; color: #386dad; }
        .shop-stat:nth-child(3) .shop-stat-icon { background: #fbe4dd; color: #bd4d37; }
        .shop-stat:nth-child(4) .shop-stat-icon { background: #e9e1f6; color: #6a4ca6; }

        .shop-stat strong {
          display: block;
        font-size: 21px;
          line-height: 1.2;
        letter-spacing: -.5px;
        }

        .shop-stat span {
          display: block;
        color: var(--shop-muted);
        font-size: 11px;
        margin-top: 4px;
        }

        .shop-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 20px;
          padding-bottom: 18px;
          border-bottom: 1px solid #edf1ed;
        }

        .shop-section-kicker {
          display: inline-flex;
          align-items: center;
          margin-bottom: 9px;
          padding: 5px 9px;
          border: 1px solid #dcebe0;
          border-radius: 999px;
          background: #f0f7f1;
          color: #52775b;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }

        .shop-section-heading h2 {
          margin: 0;
          color: #173a2b;
          font-size: clamp(25px, 2.5vw, 32px);
          font-weight: 750;
          letter-spacing: -.8px;
        }

        .shop-section-heading p {
          margin: 7px 0 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .shop-search-wrap {
          position: relative;
          width: min(380px, 40vw);
        }

        .shop-search {
          width: 100%;
          min-height: 48px;
          border: 1px solid #dfe7df;
          border-radius: 13px;
          padding: 12px 15px 12px 42px;
          outline: none;
          background: #fff;
          font-size: 13px;
          box-sizing: border-box;
          color: var(--shop-ink);
          box-shadow: 0 4px 12px rgba(23, 53, 42, .035);
          transition: border-color .2s ease, box-shadow .2s ease;
        }

        .shop-search-icon {
          position: absolute;
          top: 50%;
          left: 14px;
          transform: translateY(-50%);
          color: #718477;
          font-size: 16px;
          pointer-events: none;
        }

        .shop-search:focus,
        .shop-select:focus {
          border-color: var(--alakart-primary-green);
        box-shadow: 0 0 0 3px rgba(28, 90, 50, .09);
        outline: none;
        }

        .shop-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          min-height: 80px;
          padding: 11px 12px;
          border: 1px solid #e3eae3;
          border-radius: 18px;
          background: linear-gradient(180deg, #fbfcfb 0%, #f6f9f6 100%);
          box-shadow: 0 4px 14px rgba(23, 53, 42, .035), inset 0 1px 0 rgba(255,255,255,.95);
          margin-bottom: 14px;
        }

        .shop-categories {
          display: flex;
          flex: 1 1 auto;
          align-items: center;
          gap: 8px;
          min-width: 0;
          overflow-x: auto;
          scrollbar-width: none;
          overscroll-behavior-x: contain;
        }

        .shop-categories::-webkit-scrollbar {
          display: none;
        }

        .shop-category {
          flex-shrink: 0;
          min-height: 52px;
          border: 1px solid transparent;
          border-radius: 13px;
          background: transparent;
          color: #596a5e;
          padding: 8px 14px;
          font-size: 14px;
          font-weight: 720;
          cursor: pointer;
          transition: background .18s ease, color .18s ease, border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }

        .shop-category:hover {
          background: #edf4ee;
          color: var(--shop-green);
          transform: translateY(-1px);
        }

        .shop-category.active {
          border-color: var(--shop-green);
          background: var(--shop-green);
          color: #fff;
          box-shadow: 0 5px 12px rgba(19, 91, 52, .18);
        }

        .shop-category:focus-visible,
        .shop-select:focus-visible {
          outline: 3px solid rgba(28, 90, 50, .24);
          outline-offset: 2px;
        }

        .shop-select {
          flex-shrink: 0;
          width: 210px;
          min-height: 52px;
          border: 1px solid #d9e3da;
          border-radius: 14px;
          background: #fff;
          padding: 10px 34px 10px 16px;
          outline: none;
          color: #46564a;
          font-size: 14px;
          font-weight: 700;
          max-width: 100%;
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(23, 53, 42, .025);
        }

        .shop-filter-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin: 0 2px 16px;
        }

        .shop-stock-filter {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        color: #657369;
        font-size: 12px;
        cursor: pointer;
        user-select: none;
        }

        .shop-stock-filter input {
        width: 16px;
        height: 16px;
        accent-color: var(--shop-green);
        cursor: pointer;
        }

        .shop-results {
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: #718078;
          font-size: 12px;
          margin-bottom: 14px;
        }

        .shop-results strong {
          color: var(--shop-green);
          font-weight: 800;
        }

        .shop-results-note {
          color: #849087;
        }

        .shop-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        align-items: stretch;
        gap: 14px;
        }

        .shop-card {
          display: flex;
          flex-direction: column;
          min-width: 0;
          overflow: hidden;
          border: 1px solid #e3eae4;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 5px 16px rgba(23, 53, 42, .05);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
          animation: shop-rise .45s ease-out both;
        }

        .shop-card:nth-child(2) { animation-delay: .04s; }
        .shop-card:nth-child(3) { animation-delay: .08s; }
        .shop-card:nth-child(4) { animation-delay: .12s; }

        .shop-card:hover {
          transform: translateY(-3px);
          border-color: #cddfce;
          box-shadow: 0 14px 28px rgba(23, 53, 42, .1);
        }

        .shop-product-image {
          position: relative;
          aspect-ratio: 1 / .78;
          background:
            radial-gradient(ellipse at 50% 70%, #fff 0%, transparent 58%),
            linear-gradient(145deg, #f3f7f2, #eaf2eb);
          display: grid;
          place-items: center;
          overflow: hidden;
        }

        .shop-product-image img {
        width: 100%;
        height: 100%;
        padding: 14px;
        object-fit: contain;
        transition: transform .35s ease;
        }

        .shop-card:hover .shop-product-image img {
        transform: scale(1.03);
        }

        .shop-image-placeholder {
        text-align: center;
        padding: 14px;
        color: #578063;
        font-size: 45px;
        }

        .shop-stock-badge {
        position: absolute;
        top: 10px;
        left: 10px;
        border: 1px solid rgba(214, 231, 211, .9);
        border-radius: 999px;
        padding: 6px 9px;
        background: rgba(255,255,255,.96);
        color: #27623b;
        font-size: 9px;
        font-weight: 750;
        box-shadow: 0 3px 10px rgba(20, 52, 33, .08);
        }

        .shop-stock-badge.out {
          border-color: #f0d7d2;
          background: rgba(255, 247, 245, .97);
          color: #a34132;
        }

        .shop-card-content {
        display: flex;
        flex: 1;
        flex-direction: column;
        padding: 15px 15px 14px;
        }

        .shop-product-category {
          display: inline-flex;
          align-self: flex-start;
          padding: 4px 7px;
          border-radius: 6px;
          background: #eff5ef;
          color: #5d7c63;
          text-transform: uppercase;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: 1px;
        }

        .shop-card h3 {
          color: #203d2f;
          font-size: 16px;
          font-weight: 750;
          line-height: 1.35;
          letter-spacing: -.25px;
          margin: 9px 0 7px;
          overflow-wrap: anywhere;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        min-height: 42px;
        }

        .shop-description {
          color: #6f7d73;
          font-size: 12px;
          line-height: 1.6;
        min-height: 54px;
        margin: 0 0 10px;
          overflow-wrap: anywhere;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        overflow: hidden;
        }

        .shop-price-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        gap: 8px;
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid #f0f2ef;
        }

        .shop-price {
          font-size: 17px;
          font-weight: 800;
          letter-spacing: -.4px;
          color: var(--alakart-primary-green);
        }

        .shop-rating {
        color: #9a6a18;
        font-size: 11px;
        font-weight: 700;
          white-space: nowrap;
        }

        .shop-details {
        margin-top: 10px;
        border-top: 1px solid #edf0ec;
        padding-top: 9px;
        }

        .shop-details summary {
          color: var(--alakart-primary-green);
        font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .shop-details p {
          color: #647267;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .shop-product-button {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 38px;
          margin-top: 12px;
          border: 1px solid var(--alakart-primary-green);
          border-radius: 10px;
          padding: 10px 12px;
          background: var(--alakart-primary-green);
          color: white;
          font-size: 12px;
          font-weight: 750;
          cursor: pointer;
          transition: background .2s ease, transform .2s ease, box-shadow .2s ease;
        }

        .shop-card .shop-product-button {
          opacity: 0;
          pointer-events: none;
          transition: opacity .18s ease, background .2s ease, transform .2s ease, box-shadow .2s ease;
        }

        .shop-card:hover .shop-product-button,
        .shop-card:focus-within .shop-product-button {
          opacity: 1;
          pointer-events: auto;
        }

        @media (hover: none) {
          .shop-card .shop-product-button {
            opacity: 1;
            pointer-events: auto;
          }
        }

        .shop-product-button:hover {
          background: var(--alakart-primary-green-hover);
          transform: translateY(-1px);
          box-shadow: 0 7px 16px rgba(12, 66, 32, .16);
        }

        .shop-product-button span {
          font-size: 15px;
          line-height: 1;
        }

        .shop-product-button:disabled {
          background: #e7ebe7;
          color: #7b857d;
          border-color: #e7ebe7;
          cursor: not-allowed;
        }

        .shop-hero-link:focus-visible,
        .shop-category:focus-visible,
        .shop-product-button:focus-visible,
        .shop-retry:focus-visible {
          outline: 3px solid rgba(28, 90, 50, .28);
          outline-offset: 2px;
        }

        .shop-empty {
          grid-column: 1 / -1;
          padding: 44px 20px;
          border: 1px solid var(--shop-line);
          border-radius: 16px;
          text-align: center;
          background: rgba(255,255,255,.86);
          box-shadow: 0 8px 20px rgba(25, 64, 39, .04);
        }

        .shop-empty-icon {
          width: 52px;
          height: 52px;
          margin: 0 auto 14px;
          display: grid;
          place-items: center;
          border-radius: 16px;
          background: #eef5ed;
          color: #46724e;
          font-size: 27px;
        }

        .shop-empty h3 {
          margin: 0;
          color: var(--shop-ink);
          font-size: 20px;
          font-weight: 700;
        }

        .shop-empty p {
          color: var(--shop-muted);
          line-height: 1.6;
          font-size: 13px;
          margin: 8px auto 0;
          max-width: 440px;
        }

        .shop-retry {
          border: 1px solid var(--alakart-primary-green);
          border-radius: 10px;
          background: var(--alakart-primary-green);
          color: white;
          padding: 10px 15px;
          margin-top: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: background .2s ease;
        }

        .shop-retry:hover {
          background: var(--alakart-primary-green-hover);
        }

        .shop-skeleton-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .shop-skeleton-card {
          overflow: hidden;
          border: 1px solid var(--shop-line);
          border-radius: 16px;
          background: white;
        }

        .shop-skeleton-image {
          aspect-ratio: 1 / .78;
        }

        .shop-skeleton-line {
          height: 12px;
          margin: 14px 15px;
          border-radius: 99px;
        }

        .shop-skeleton-line.short {
          width: 35%;
          margin-top: 16px;
        }

        .shop-skeleton-line.medium {
          width: 68%;
          height: 17px;
          margin-top: 16px;
        }

        .shop-skeleton-line.long {
          width: calc(100% - 36px);
        }

        .shop-skeleton-line.button {
          height: 40px;
          margin-bottom: 18px;
          border-radius: 10px;
        }

        .shop-skeleton-image,
        .shop-skeleton-line {
          background: linear-gradient(100deg, #edf2eb 20%, #f7f9f6 38%, #edf2eb 58%);
          background-size: 200% 100%;
          animation: shop-shimmer 1.35s ease-in-out infinite;
        }

        @keyframes shop-shimmer {
          to { background-position-x: -200%; }
        }

        @keyframes shop-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes shop-rise {
          from { opacity: 0; translate: 0 10px; }
          to { opacity: 1; translate: 0 0; }
        }



        .shop-privacy-note {
          background: #f2f5ef;
          border: 1px solid #e4eae1;
          color: #718073;
          padding: 14px 16px;
          border-radius: 12px;
          font-size: 12px;
          line-height: 1.6;
          margin-top: 24px;
        }

        .shop-privacy-note strong {
          color: #435b48;
        }

        @media (max-width: 950px) {
          #shop-products {
            width: calc(100vw - 48px);
          }

          .shop-stats {
            width: calc(100vw - 48px);
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .shop-grid,
          .shop-skeleton-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }

          .shop-hero {
            width: calc(100vw - 48px);
          }

          .shop-hero-copy { padding: 24px 12px 24px 21px; }
          .shop-stats { margin-bottom: 28px; }
        }

        @media (max-width: 600px) {
          .shop-container {
            width: calc(100% - 28px);
            padding: 18px 0 36px;
          }

          #shop-products {
            width: calc(100vw - 32px);
            padding: 18px 14px;
            border-radius: 18px;
          }

          .shop-hero {
            width: calc(100vw - 32px);
            min-height: auto;
            margin-bottom: 22px;
            padding: 14px;
            border-radius: 20px;
          }

          .shop-hero::before {
            background-position: 64% center;
          }

          .shop-hero::after {
            background: linear-gradient(
              90deg,
              rgba(9, 43, 26, .96) 0%,
              rgba(10, 48, 29, .88) 65%,
              rgba(12, 49, 30, .58) 100%
            );
          }

          .shop-hero-copy {
            max-width: 560px;
            padding: 18px 10px 20px;
          }

          .shop-hero h1 {
            margin-top: 12px;
            font-size: clamp(34px, 9.5vw, 45px);
            letter-spacing: -1.2px;
          }

          .shop-hero p {
            font-size: 13px;
          }

          .shop-hero-actions {
            gap: 9px;
            margin-top: 18px;
          }

          .shop-hero-link {
            min-height: 42px;
            padding: 0 13px;
            font-size: 11px;
          }

          .shop-stats {
            width: calc(100vw - 32px);
            gap: 8px;
            margin: 14px 0 24px;
          }

          .shop-stat {
            padding: 12px 10px;
            gap: 7px;
            border-radius: 13px;
          }

          .shop-stat-icon {
            width: 32px;
            height: 32px;
            border-radius: 11px;
            font-size: 15px;
          }

          .shop-stat strong {
            font-size: 18px;
          }

          .shop-stat span {
            font-size: 10px;
          }

          .shop-section-heading {
            flex-direction: column;
            align-items: stretch;
            gap: 14px;
            margin-bottom: 16px;
          }

          .shop-section-heading h2 {
            font-size: 23px;
          }

          .shop-search-wrap {
            width: 100%;
          }

          .shop-search {
            width: 100%;
          }

          .shop-toolbar {
            align-items: stretch;
            flex-direction: column;
            gap: 10px;
            padding: 9px;
            border-radius: 13px;
          }

          .shop-categories {
            width: 100%;
            padding-bottom: 2px;
          }

          .shop-category {
            padding: 9px 11px;
          }

          .shop-select {
            width: 100%;
          }

          .shop-filter-row {
            align-items: flex-start;
            margin-bottom: 13px;
          }

          .shop-grid,
          .shop-skeleton-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .shop-card-content {
            padding: 12px 11px 11px;
          }

          .shop-card h3 {
            font-size: 15px;
            min-height: 39px;
          }

          .shop-description {
            font-size: 11px;
            min-height: 48px;
          }

          .shop-price {
            font-size: 14px;
          }

          .shop-rating {
            font-size: 10px;
          }

          .shop-product-image {
            aspect-ratio: 1 / .84;
          }

          .shop-product-image img {
            padding: 9px;
          }

          .shop-stock-badge {
            top: 8px;
            left: 8px;
            padding: 6px 8px;
            font-size: 9px;
          }

          .shop-product-button {
            min-height: 36px;
            margin-top: 10px;
            padding: 9px 6px;
            font-size: 10px;
          }

        }

        @media (max-width: 370px) {
          .shop-grid,
          .shop-skeleton-grid {
            grid-template-columns: 1fr;
          }

          .shop-product-image {
            aspect-ratio: 1 / .72;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .shop-page *,
          .shop-page *::before,
          .shop-page *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: .01ms !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>

      <main className="shop-page">
        <div className="shop-container">
          <section className="shop-hero" aria-labelledby="shop-hero-title">
            <div className="shop-hero-copy">
              <div className="shop-eyebrow">
                YOUR HEALTH, YOUR CHOICE
              </div>
              <h1 id="shop-hero-title">Shop Your Health Essentials</h1>
              <p>
                Discover trusted healthcare, Ayurvedic and wellness products
                selected to support your everyday health. Explore quality
                products and get your health essentials delivered to your
                doorstep.
              </p>
              <div className="shop-hero-actions">
                <a
                  className="shop-hero-link shop-hero-primary"
                  href="#shop-products"
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToShopSection("shop-products");
                  }}
                >
                  Explore Products <span aria-hidden="true">→</span>
                </a>
                <a
                  className="shop-hero-link shop-hero-secondary"
                  href="#shop-categories"
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToShopSection("shop-categories");
                  }}
                >
                  Browse Categories
                </a>
              </div>
            </div>
          </section>

          <section className="shop-stats">
            <div className="shop-stat">
              <div className="shop-stat-icon">▤</div>
              <div>
                <strong>{loading ? "—" : products.length}</strong>
                <span>Active products</span>
              </div>
            </div>

            <div className="shop-stat">
              <div className="shop-stat-icon">✓</div>
              <div>
                <strong>{loading ? "—" : inStockCount}</strong>
                <span>In stock</span>
              </div>
            </div>

            <div className="shop-stat">
              <div className="shop-stat-icon">×</div>
              <div>
                <strong>{loading ? "—" : outOfStockCount}</strong>
                <span>Out of stock</span>
              </div>
            </div>

            <div className="shop-stat">
              <div className="shop-stat-icon">◇</div>
              <div>
                <strong>{loading ? "—" : categoryCount}</strong>
                <span>Categories</span>
              </div>
            </div>
          </section>

          <section id="shop-products">
            <div className="shop-section-heading">
              <div>
                <div className="shop-section-kicker">The collection</div>
                <h2>Explore Products</h2>
                <p>
                  Find the right fit for your everyday wellness routine.
                </p>
              </div>

              <div className="shop-search-wrap">
                <span className="shop-search-icon" aria-hidden="true">⌕</span>
                <input
                  className="shop-search"
                  type="search"
                  placeholder="Search products, ingredients..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search products"
                />
              </div>
            </div>

            <div className="shop-toolbar">
              <div className="shop-categories" id="shop-categories">
                {availableCategories.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`shop-category ${
                      activeCategory === item.value ? "active" : ""
                    }`}
                    aria-pressed={activeCategory === item.value}
                    onClick={() => setActiveCategory(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                className="shop-select"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sort products"
              >
                <option value="newest">Recently added</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Highest rated</option>
              </select>
            </div>

            <div className="shop-filter-row">
              <label className="shop-stock-filter">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(event) => setInStockOnly(event.target.checked)}
                />
                Show in-stock products only
              </label>
            </div>

            {loading ? (
              <div className="shop-skeleton-grid" aria-label="Loading products" aria-busy="true">
                {Array.from({ length: 4 }, (_, index) => (
                  <div className="shop-skeleton-card" key={index}>
                    <div className="shop-skeleton-image" />
                    <div className="shop-skeleton-line short" />
                    <div className="shop-skeleton-line medium" />
                    <div className="shop-skeleton-line long" />
                    <div className="shop-skeleton-line button" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="shop-empty">
                <div className="shop-empty-icon" aria-hidden="true">!</div>
                <h3>Unable to load products</h3>
                <p>{error}</p>
                <button className="shop-retry" onClick={loadProducts}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="shop-results">
                  <span><strong>{filteredProducts.length}</strong> product(s) found</span>
                  <span className="shop-results-note">Showing the latest catalogue</span>
                </div>

                <div className="shop-grid">
                  {filteredProducts.map((product) => {
                    const available =
                      (product.stock_quantity ?? 0) > 0;

                    return (
                      <article className="shop-card" key={product.id}>
                        <div className="shop-product-image">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              loading="lazy"
                              decoding="async"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <div className="shop-image-placeholder">
                              🌿
                              <div style={{ fontSize: 12 }}>
                                Image unavailable
                              </div>
                            </div>
                          )}

                          <span
                            className={`shop-stock-badge ${
                              available ? "" : "out"
                            }`}
                          >
                            {available ? "In Stock" : "Out of Stock"}
                          </span>
                        </div>

                        <div className="shop-card-content">
                          <div className="shop-product-category">
                            {formatCategory(product.category)}
                          </div>

                          <h3>{product.name}</h3>

                          <p className="shop-description">
                            {product.description ||
                              "Product description not available."}
                          </p>

                          <div className="shop-price-row">
                            <span className="shop-price">
                              {formatPrice(Number(product.price))}
                            </span>

                            {product.rating != null && (
                              <span className="shop-rating">
                                ★ {Number(product.rating).toFixed(1)}
                                {product.reviews_count != null &&
                                  ` (${product.reviews_count})`}
                              </span>
                            )}
                          </div>

                          <button
                            className="shop-product-button"
                            onClick={() =>
                              navigate(`/shop/product/${encodeURIComponent(product.id)}`, {
                                state: { product },
                              })
                            }
                          >
                            View product details <span aria-hidden="true">→</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}

                  {filteredProducts.length === 0 && (
                    <div className="shop-empty">
                      <div className="shop-empty-icon" aria-hidden="true">⌕</div>
                      <h3>No products found</h3>
                      <p>
                        We couldn’t find a match. Try adjusting your search or filters.
                      </p>
                      <button
                        className="shop-retry"
                        onClick={() => {
                          setSearch("");
                          setActiveCategory("all");
                          setSort("newest");
                          setInStockOnly(false);
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          <div className="shop-privacy-note">
            <strong>Product information:</strong> Details and prices
            are displayed from the existing product catalogue.
            Purchase and checkout are not connected in this read-only
            version.
          </div>
        </div>
      </main>

    </>
  );
}