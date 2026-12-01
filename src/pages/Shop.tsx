
import { useCallback, useEffect, useMemo, useState } from "react";
import Navbar from "../components/Navbar";
import {
  getShopProducts,
  type ShopProduct,
} from "../services/shopService";

const categories = [
  { label: "All Products", value: "all", icon: "▤" },
  { label: "Ayurvedic", value: "Ayurvedic", icon: "🌿" },
  { label: "Wellness", value: "Wellness", icon: "✚" },
  { label: "Healthcare", value: "Healthcare", icon: "♡" },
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
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedProduct, setSelectedProduct] =
    useState<ShopProduct | null>(null);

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
        icon: "🌱",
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
          overflow: hidden;
        min-height: 210px;
        padding: clamp(24px, 3.2vw, 38px);
        border: 1px solid #e1eadb;
        border-radius: 24px;
        background:
          radial-gradient(ellipse at 88% 50%, rgba(165, 202, 125, .32), transparent 26rem),
          linear-gradient(110deg, #f8fbef 0%, #eef6e2 54%, #e1efcf 100%);
          color: #173d26;
          display: flex;
          justify-content: space-between;
          align-items: center;
        gap: 24px;
        box-shadow: 0 12px 30px rgba(28, 73, 40, .08);
        animation: shop-fade-in .55s ease-out both;
        }

        .shop-hero > div:first-child {
          position: relative;
          z-index: 1;
          max-width: 660px;
        }

        .shop-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        font-size: 11px;
          font-weight: 800;
        letter-spacing: 1.8px;
          text-transform: uppercase;
        color: #38764a;
        }

        .shop-eyebrow::before {
        content: "";
        width: 24px;
        height: 1px;
        background: #83aa83;
        }

        .shop-hero h1 {
        max-width: 650px;
        margin: 12px 0 9px;
        font-size: clamp(30px, 4.2vw, 48px);
        font-weight: 750;
        line-height: 1.1;
        letter-spacing: -1.2px;
        color: #18552f;
        }

        .shop-hero p {
        max-width: 540px;
          margin: 0;
        color: #4a6651;
        line-height: 1.65;
        font-size: 14px;
        }

        .shop-hero-link {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        margin-top: 19px;
        padding: 10px 16px;
        border: 1px solid #c9dbc5;
        border-radius: 999px;
        color: #25643a;
        background: rgba(255,255,255,.78);
        font-size: 12px;
        font-weight: 700;
        text-decoration: none;
        transition: background .2s ease, transform .2s ease;
        }

        .shop-hero-link:hover {
        transform: translateY(-2px);
        background: #fff;
        box-shadow: 0 6px 15px rgba(35, 83, 45, .12);
        }

        .shop-hero-visual {
        position: relative;
        z-index: 1;
          flex-shrink: 0;
        width: clamp(220px, 30vw, 350px);
        aspect-ratio: 1.8 / 1;
        border: 0;
        border-radius: 0;
        background: none;
          display: grid;
          place-items: center;
        box-shadow: none;
        }

        .shop-hero-art {
          width: 100%;
          height: 100%;
          overflow: visible;
          filter: drop-shadow(0 8px 12px rgba(45, 80, 36, .12));
          animation: shop-float 5s ease-in-out .2s infinite;
        }

        .shop-art-sprig {
          transform-box: fill-box;
          transform-origin: 50% 100%;
          animation: shop-sprig-sway 4s ease-in-out infinite alternate;
        }

        .shop-stats {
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
        margin-bottom: 18px;
        }

        .shop-section-kicker {
        color: #76917b;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 1.8px;
        text-transform: uppercase;
        margin-bottom: 6px;
        }

        .shop-section-heading h2 {
          margin: 0;
        font-size: clamp(22px, 2.4vw, 28px);
        font-weight: 700;
        letter-spacing: -.45px;
        }

        .shop-section-heading p {
        margin: 6px 0 0;
        color: var(--shop-muted);
          font-size: 13px;
        }

        .shop-search-wrap {
          position: relative;
          width: min(350px, 38vw);
        }

        .shop-search {
        width: 100%;
        border: 1px solid #dfe6dc;
        border-radius: 11px;
        padding: 12px 15px 12px 42px;
          outline: none;
        background: rgba(255,255,255,.88);
          font-size: 13px;
          box-sizing: border-box;
        color: var(--shop-ink);
        transition: border-color .2s ease, box-shadow .2s ease;
        }

        .shop-search-icon {
        position: absolute;
        top: 50%;
        left: 14px;
        transform: translateY(-50%);
        color: #7a8a7b;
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
        gap: 12px;
        padding: 12px;
        border: 1px solid var(--shop-line);
        border-radius: 15px;
        background: rgba(255,255,255,.8);
        box-shadow: 0 4px 14px rgba(20, 52, 33, .035);
        margin-bottom: 12px;
        }

        .shop-categories {
          display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        overflow-x: auto;
        scrollbar-width: thin;
        }

        .shop-category {
        flex-shrink: 0;
        border: 1px solid transparent;
        background: transparent;
        color: #66756a;
        padding: 9px 12px;
        border-radius: 9px;
        font-size: 12px;
        font-weight: 700;
          cursor: pointer;
        transition: background .18s ease, color .18s ease, border-color .18s ease;
        }

        .shop-category:hover {
        background: #f1f5ef;
        color: var(--shop-green);
        }

        .shop-category.active {
        background: #eaf2e9;
        border-color: #dce9da;
        color: var(--shop-green);
        }

        .shop-category-icon {
        margin-right: 6px;
        font-size: 14px;
        vertical-align: -1px;
        }

        .shop-select {
        flex-shrink: 0;
        border: 1px solid #e0e7df;
        border-radius: 11px;
        background: #fff;
        padding: 10px 30px 10px 12px;
        outline: none;
        color: #48584b;
        font-size: 12px;
        font-weight: 650;
        max-width: 100%;
        cursor: pointer;
        }

        .shop-filter-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin: 0 2px 15px;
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
        color: var(--shop-muted);
        font-size: 12px;
        margin-bottom: 13px;
        }

        .shop-results strong {
        color: #46594a;
        font-weight: 750;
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
        border: 1px solid #e7ece5;
        border-radius: 16px;
        background: #fff;
        box-shadow: 0 4px 14px rgba(23, 53, 42, .04);
        transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
        animation: shop-rise .45s ease-out both;
        }

        .shop-card:nth-child(2) { animation-delay: .04s; }
        .shop-card:nth-child(3) { animation-delay: .08s; }
        .shop-card:nth-child(4) { animation-delay: .12s; }

        .shop-card:hover {
        transform: translateY(-2px);
        border-color: #d8e4d7;
        box-shadow: 0 10px 24px rgba(23, 53, 42, .08);
        }

        .shop-product-image {
        position: relative;
        aspect-ratio: 1 / .78;
        background:
          radial-gradient(ellipse at 50% 70%, #fff 0%, transparent 58%),
          linear-gradient(145deg, #f1f5ed, #eaf1e6);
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
        background: rgba(255,255,255,.92);
        color: #27623b;
        font-size: 9px;
        font-weight: 750;
        box-shadow: 0 3px 10px rgba(20, 52, 33, .05);
        }

        .shop-stock-badge.out {
        border-color: rgba(255,255,255,.14);
        background: rgba(45, 54, 47, .86);
          color: white;
        }

        .shop-card-content {
        display: flex;
        flex: 1;
        flex-direction: column;
        padding: 15px 15px 14px;
        }

        .shop-product-category {
        color: #69836e;
          text-transform: uppercase;
        font-size: 9px;
          font-weight: 750;
        letter-spacing: 1.1px;
        }

        .shop-card h3 {
        font-size: 16px;
        font-weight: 700;
        line-height: 1.3;
        letter-spacing: -.2px;
        margin: 7px 0 6px;
          overflow-wrap: anywhere;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        min-height: 42px;
        }

        .shop-description {
        color: #758178;
          font-size: 12px;
        line-height: 1.5;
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
        font-size: 16px;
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
        .shop-retry:focus-visible,
        .shop-modal-close:focus-visible {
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

        @keyframes shop-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-7px); }
        }

        @keyframes shop-sprig-sway {
          from { transform: rotate(-2deg); }
          to { transform: rotate(2deg); }
        }

        .shop-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(12,30,19,.62);
          backdrop-filter: blur(5px);
        }

        .shop-modal {
          width: min(520px, 100%);
          max-height: 85vh;
          overflow: auto;
          border: 1px solid rgba(255,255,255,.75);
          border-radius: 20px;
          padding: 24px;
          background: #fff;
          box-shadow: 0 26px 80px rgba(8, 29, 16, .28);
        }

        .shop-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .shop-modal-header h2 {
          margin: 0;
          color: #607466;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }

        .shop-modal-close {
          border: 0;
          width: 36px;
          height: 36px;
          background: #f0f4ef;
          color: #44584a;
          border-radius: 50%;
          font-size: 16px;
          cursor: pointer;
          transition: background .2s ease;
        }

        .shop-modal-close:hover {
          background: #e4ece2;
        }

        .shop-modal > h3 {
          margin: 10px 0;
          color: var(--shop-ink);
          font-size: 22px;
          font-weight: 700;
        }

        .shop-modal > p {
          color: #657268;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .shop-modal > p strong {
          color: #34483a;
        }

        .shop-modal-image {
          width: 100%;
          max-height: 220px;
          object-fit: contain;
          margin: 16px auto;
          border-radius: 14px;
          background: #f3f6f0;
          padding: 10px;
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
          .shop-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .shop-grid,
          .shop-skeleton-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
          }

          .shop-hero { min-height: 200px; gap: 18px; }
          .shop-hero-visual { width: clamp(170px, 26vw, 250px); }
          .shop-stats { margin-bottom: 28px; }
        }

        @media (max-width: 600px) {
          .shop-container {
            width: calc(100% - 28px);
            padding: 18px 0 36px;
          }

          .shop-hero {
            min-height: 0;
            padding: 22px 18px;
            border-radius: 20px;
            gap: 14px;
          }

          .shop-hero-visual {
            width: clamp(108px, 28vw, 160px);
          }

          .shop-hero h1 {
            font-size: clamp(28px, 8vw, 40px);
          }

          .shop-hero p {
            font-size: 13px;
          }

          .shop-hero-link {
            margin-top: 16px;
            padding: 10px 14px;
            font-size: 12px;
          }

          .shop-stats {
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

          .shop-modal {
            padding: 18px;
          }
        }

        @media (max-width: 370px) {
          .shop-grid,
          .shop-skeleton-grid {
            grid-template-columns: 1fr;
          }

          .shop-hero-visual {
            width: 96px;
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
          <section className="shop-hero">
            <div>
              <div className="shop-eyebrow">
                Alakart BioPharma
              </div>
              <h1>Wellness, thoughtfully chosen.</h1>
              <p>
                Discover everyday wellness essentials and explore
                trusted product details, ingredients, and availability.
              </p>
              <a className="shop-hero-link" href="#shop-products">
                Explore the collection <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="shop-hero-visual" aria-hidden="true">
              <svg className="shop-hero-art" viewBox="0 0 360 200" focusable="false">
                <defs>
                  <linearGradient id="shop-oil-glass" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#f8e6a3" />
                    <stop offset=".48" stopColor="#e9b848" />
                    <stop offset="1" stopColor="#c98a32" />
                  </linearGradient>
                  <linearGradient id="shop-mortar-stone" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#bd8c58" />
                    <stop offset="1" stopColor="#805736" />
                  </linearGradient>
                </defs>
                <ellipse cx="198" cy="184" rx="150" ry="9" fill="#466638" opacity=".14" />
                <g className="shop-art-sprig">
                  <path d="M66 183c13-41 37-77 82-120" fill="none" stroke="#6e9c52" strokeLinecap="round" strokeWidth="5" />
                  <path d="M83 154c-27-1-45-14-43-30 20-5 39 5 49 25" fill="#78ad55" />
                  <path d="M105 128c-23-9-33-27-24-40 20 3 33 18 34 37" fill="#9ac86a" />
                  <path d="M121 105c-3-24 8-42 23-45 11 17 5 37-16 52" fill="#b5d979" />
                  <path d="M134 86c7-21 25-32 39-25-2 19-17 32-37 34" fill="#80b55e" />
                  <path d="M69 176c-22-9-30-25-21-38 19 5 29 18 30 36" fill="#5d9c52" />
                </g>
                <g aria-hidden="true">
                  <path d="M152 159c7-13 16-18 25-20" fill="none" stroke="#719e55" strokeLinecap="round" strokeWidth="3" />
                  <circle cx="174" cy="136" r="8" fill="#f1c95d" />
                  <ellipse cx="174" cy="123" rx="6" ry="11" fill="#fffdf3" />
                  <ellipse cx="186" cy="132" rx="6" ry="11" fill="#fffdf3" transform="rotate(58 186 132)" />
                  <ellipse cx="181" cy="146" rx="6" ry="11" fill="#fffdf3" transform="rotate(125 181 146)" />
                  <ellipse cx="167" cy="146" rx="6" ry="11" fill="#fffdf3" transform="rotate(-125 167 146)" />
                  <ellipse cx="162" cy="132" rx="6" ry="11" fill="#fffdf3" transform="rotate(-58 162 132)" />
                  <circle cx="174" cy="136" r="4" fill="#e8b944" />
                </g>
                <g>
                  <path d="M218 84h39v12c0 8 10 13 10 23v48c0 10-7 17-17 17h-35c-10 0-17-7-17-17v-48c0-10 10-15 10-23V84Z" fill="url(#shop-oil-glass)" stroke="#c99d4e" strokeWidth="2" />
                  <rect x="221" y="63" width="33" height="25" rx="5" fill="#986743" />
                  <path d="M225 68h25M225 75h25" stroke="#b98a5b" strokeLinecap="round" strokeWidth="2" />
                  <rect x="204" y="119" width="58" height="39" rx="7" fill="#f8f6e8" />
                  <path d="M219 147c4-8 11-13 20-15" fill="none" stroke="#66965a" strokeLinecap="round" strokeWidth="3" />
                  <path d="M225 138c-7-1-10-6-8-10 6 0 10 3 11 8" fill="#7eae60" />
                  <path d="M238 134c0-6 3-10 7-11 3 4 1 9-4 12" fill="#9fc66c" />
                  <path d="M210 96v13" stroke="#fff6d8" strokeLinecap="round" strokeWidth="3" opacity=".8" />
                </g>
                <g>
                  <path d="m294 123 37-52" fill="none" stroke="#8b613d" strokeLinecap="round" strokeWidth="13" />
                  <path d="M274 139c19 11 57 11 77 0l-8 35c-15 13-46 14-62 0l-7-35Z" fill="url(#shop-mortar-stone)" stroke="#845a37" strokeWidth="2" />
                  <ellipse cx="312" cy="139" rx="39" ry="11" fill="#c49b6a" stroke="#8e6440" strokeWidth="2" />
                  <ellipse cx="312" cy="140" rx="29" ry="6" fill="#705136" opacity=".74" />
                </g>
              </svg>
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
              <div className="shop-categories">
                {availableCategories.map((item) => (
                  <button
                    key={item.value}
                    className={`shop-category ${
                      activeCategory === item.value ? "active" : ""
                    }`}
                    onClick={() => setActiveCategory(item.value)}
                  >
                    <span className="shop-category-icon" aria-hidden="true">{item.icon}</span>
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
                            onClick={() => setSelectedProduct(product)}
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

      {selectedProduct && (
        <div
          className="shop-modal-backdrop"
          onClick={() => setSelectedProduct(null)}
        >
          <section
            className="shop-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="shop-modal-header">
              <h2 id="shop-modal-title">Product Details</h2>
              <button
                className="shop-modal-close"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close product details"
              >
                ✕
              </button>
            </div>

            {selectedProduct.image_url && (
              <img
                className="shop-modal-image"
                src={selectedProduct.image_url}
                alt={selectedProduct.name}
              />
            )}

            <h3>{selectedProduct.name}</h3>
            <p>{selectedProduct.description || "No description available."}</p>

            <p>
              <strong>Price:</strong>{" "}
              {formatPrice(Number(selectedProduct.price))}
            </p>
            <p>
              <strong>Category:</strong>{" "}
              {formatCategory(selectedProduct.category)}
            </p>
            <p>
              <strong>Availability:</strong>{" "}
              {(selectedProduct.stock_quantity ?? 0) > 0
                ? "In Stock"
                : "Out of Stock"}
            </p>

            {selectedProduct.ingredients && (
              <p>
                <strong>Ingredients:</strong>{" "}
                {selectedProduct.ingredients}
              </p>
            )}

            {selectedProduct.dosage && (
              <p>
                <strong>Dosage:</strong> {selectedProduct.dosage}
              </p>
            )}

            {selectedProduct.usage_instructions && (
              <p>
                <strong>Usage instructions:</strong>{" "}
                {selectedProduct.usage_instructions}
              </p>
            )}

            {selectedProduct.available_in?.length ? (
              <p>
                <strong>Available in:</strong>{" "}
                {selectedProduct.available_in.join(", ")}
              </p>
            ) : null}

            {selectedProduct.marketplace_links &&
              Object.entries(selectedProduct.marketplace_links).map(
                ([name, url]) =>
                  typeof url === "string" &&
                  /^https?:\/\//i.test(url) ? (
                    <p key={name}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "var(--alakart-primary-green)", fontWeight: 700 }}
                      >
                        View on {name} ↗
                      </a>
                    </p>
                  ) : null
              )}

            <button
              className="shop-product-button"
              onClick={() => setSelectedProduct(null)}
            >
              Close
            </button>
          </section>
        </div>
      )}
    </>
  );
}