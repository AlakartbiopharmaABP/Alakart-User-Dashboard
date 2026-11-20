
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
          min-height: 100vh;
          background: #f6f8f5;
          color: #24352a;
          font-family: Inter, Arial, sans-serif;
        }

        .shop-container {
          width: min(1240px, calc(100% - 40px));
          margin: 0 auto;
          padding: 34px 0 60px;
        }

        .shop-hero {
          position: relative;
          overflow: hidden;
          padding: 34px;
          border-radius: 24px;
          background: linear-gradient(120deg, var(--alakart-primary-green-hover), var(--alakart-primary-green));
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
        }

        .shop-eyebrow {
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #b9e5c6;
        }

        .shop-hero h1 {
          margin: 12px 0;
          font-size: clamp(28px, 4vw, 42px);
          letter-spacing: -1.4px;
        }

        .shop-hero p {
          max-width: 580px;
          margin: 0;
          color: #e0f0e5;
          line-height: 1.7;
          font-size: 15px;
        }

        .shop-hero-icon {
          flex-shrink: 0;
          width: 112px;
          height: 112px;
          border-radius: 30px;
          background: rgba(255,255,255,.13);
          display: grid;
          place-items: center;
          font-size: 54px;
          border: 1px solid rgba(255,255,255,.2);
        }

        .shop-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin: 24px 0 32px;
        }

        .shop-stat {
          background: white;
          border: 1px solid #e6ece5;
          border-radius: 17px;
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .shop-stat-icon {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          border-radius: 14px;
          background: #eaf5ed;
          color: var(--alakart-primary-green);
          font-size: 23px;
          flex-shrink: 0;
        }

        .shop-stat strong {
          display: block;
          font-size: 25px;
          line-height: 1.2;
        }

        .shop-stat span {
          display: block;
          color: #718075;
          font-size: 12px;
          margin-top: 5px;
        }

        .shop-section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 18px;
        }

        .shop-section-heading h2 {
          margin: 0;
          font-size: 23px;
          letter-spacing: -.5px;
        }

        .shop-section-heading p {
          margin: 6px 0 0;
          color: #77837a;
          font-size: 14px;
        }

        .shop-search {
          width: min(340px, 100%);
          border: 1px solid #dfe7df;
          border-radius: 12px;
          padding: 13px 15px;
          outline: none;
          background: white;
          font-size: 14px;
          box-sizing: border-box;
        }

        .shop-search:focus,
        .shop-select:focus {
          border-color: var(--alakart-primary-green);
          box-shadow: 0 0 0 3px rgba(57,132,90,.1);
        }

        .shop-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 18px;
        }

        .shop-categories {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .shop-category {
          border: 1px solid #e1e8e0;
          background: white;
          color: #526256;
          border-radius: 12px;
          padding: 11px 15px;
          font-size: 13px;
          font-weight: 650;
          cursor: pointer;
        }

        .shop-category.active {
          background: var(--alakart-primary-green);
          border-color: var(--alakart-primary-green);
          color: white;
        }

        .shop-select {
          border: 1px solid #dfe7df;
          border-radius: 10px;
          background: white;
          padding: 11px;
          outline: none;
          font-size: 13px;
          max-width: 100%;
        }

        .shop-stock-filter {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 20px;
          color: #526256;
          font-size: 13px;
        }

        .shop-results {
          display: flex;
          justify-content: space-between;
          color: #748075;
          font-size: 13px;
          margin-bottom: 14px;
        }

        .shop-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
        }

        .shop-card {
          background: white;
          border: 1px solid #e5ebe4;
          border-radius: 18px;
          overflow: hidden;
          min-width: 0;
          transition: transform .18s, box-shadow .18s;
        }

        .shop-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 28px rgba(25,64,39,.08);
        }

        .shop-product-image {
          position: relative;
          aspect-ratio: 1 / 0.9;
          background: #edf3e9;
          display: grid;
          place-items: center;
          overflow: hidden;
        }

        .shop-product-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .shop-image-placeholder {
          text-align: center;
          padding: 20px;
          color: #578063;
          font-size: 45px;
        }

        .shop-stock-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          border-radius: 7px;
          padding: 6px 9px;
          background: white;
          color: var(--alakart-primary-green);
          font-size: 11px;
          font-weight: 750;
        }

        .shop-stock-badge.out {
          background: #38443c;
          color: white;
        }

        .shop-card-content {
          padding: 19px;
        }

        .shop-product-category {
          color: var(--alakart-primary-green);
          text-transform: uppercase;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: .7px;
        }

        .shop-card h3 {
          font-size: 17px;
          line-height: 1.4;
          margin: 8px 0;
          overflow-wrap: anywhere;
        }

        .shop-description {
          color: #718075;
          font-size: 13px;
          line-height: 1.6;
          min-height: 42px;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .shop-price-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-top: 15px;
        }

        .shop-price {
          font-size: 20px;
          font-weight: 800;
          color: var(--alakart-primary-green);
        }

        .shop-rating {
          color: #a36b0a;
          font-size: 12px;
          white-space: nowrap;
        }

        .shop-details {
          margin-top: 14px;
          border-top: 1px solid #edf0ec;
          padding-top: 12px;
        }

        .shop-details summary {
          color: var(--alakart-primary-green);
          font-size: 13px;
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
          margin-top: 17px;
          border: 1px solid var(--alakart-primary-green);
          border-radius: 10px;
          padding: 12px;
          background: var(--alakart-primary-green);
          color: white;
          font-weight: 750;
          cursor: pointer;
        }

        .shop-product-button:hover {
          background: var(--alakart-primary-green-hover);
        }

        .shop-product-button:disabled {
          background: #e7ebe7;
          color: #7b857d;
          border-color: #e7ebe7;
          cursor: not-allowed;
        }

        .shop-empty {
          grid-column: 1 / -1;
          padding: 50px 20px;
          border: 1px dashed #d4dfd4;
          border-radius: 18px;
          text-align: center;
          background: white;
        }

        .shop-empty-icon {
          font-size: 42px;
          margin-bottom: 12px;
        }

        .shop-empty p {
          color: #748075;
          line-height: 1.6;
          font-size: 14px;
        }

        .shop-retry {
          border: 0;
          border-radius: 9px;
          background: var(--alakart-primary-green);
          color: white;
          padding: 11px 18px;
          font-weight: 700;
          cursor: pointer;
        }

        .shop-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(12,30,19,.6);
        }

        .shop-modal {
          width: min(540px, 100%);
          max-height: 85vh;
          overflow: auto;
          border-radius: 20px;
          padding: 24px;
          background: white;
        }

        .shop-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .shop-modal-header h2 {
          margin: 0;
          font-size: 22px;
        }

        .shop-modal-close {
          border: 0;
          background: #edf3ed;
          border-radius: 10px;
          padding: 9px 12px;
          cursor: pointer;
        }

        .shop-modal-image {
          width: 100%;
          max-height: 240px;
          object-fit: contain;
          margin: 20px auto;
          border-radius: 12px;
          background: #f3f6f0;
        }

        .shop-privacy-note {
          background: #fff9e9;
          border: 1px solid #f0e3b8;
          color: #79652d;
          padding: 14px 16px;
          border-radius: 12px;
          font-size: 13px;
          line-height: 1.6;
          margin-top: 24px;
        }

        @media (max-width: 950px) {
          .shop-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .shop-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .shop-container {
            width: calc(100% - 28px);
            padding-top: 20px;
          }

          .shop-hero {
            padding: 25px 20px;
          }

          .shop-hero-icon {
            display: none;
          }

          .shop-stats {
            gap: 10px;
            margin: 16px 0 28px;
          }

          .shop-stat {
            padding: 14px 11px;
            gap: 9px;
          }

          .shop-stat-icon {
            width: 36px;
            height: 36px;
            font-size: 18px;
          }

          .shop-stat strong {
            font-size: 21px;
          }

          .shop-stat span {
            font-size: 11px;
          }

          .shop-section-heading {
            align-items: stretch;
            flex-direction: column;
          }

          .shop-search {
            width: 100%;
          }

          .shop-toolbar {
            align-items: stretch;
            flex-direction: column;
          }

          .shop-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .shop-card-content {
            padding: 12px;
          }

          .shop-card h3 {
            font-size: 15px;
          }

          .shop-price {
            font-size: 17px;
          }

          .shop-product-image {
            aspect-ratio: 1 / 1;
          }

          .shop-category {
            padding: 10px 12px;
          }
        }

        @media (max-width: 370px) {
          .shop-grid {
            grid-template-columns: 1fr;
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
              <h1>Natural Wellness Shop</h1>
              <p>
                Explore Ayurvedic and wellness products.
                View product information, ingredients, prices
                and availability from our catalogue.
              </p>
            </div>
            <div className="shop-hero-icon" aria-hidden="true">
              🌿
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

          <section>
            <div className="shop-section-heading">
              <div>
                <h2>Explore Products</h2>
                <p>
                  Find products using search and categories.
                </p>
              </div>

              <input
                className="shop-search"
                type="search"
                placeholder="Search products, ingredients..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search products"
              />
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
                    {item.icon} &nbsp;{item.label}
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

            <label className="shop-stock-filter">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(event) => setInStockOnly(event.target.checked)}
              />
              Show in-stock products only
            </label>

            {loading ? (
              <div className="shop-empty">
                <div className="shop-empty-icon">⏳</div>
                <h3>Loading products</h3>
                <p>Fetching product information from Supabase...</p>
              </div>
            ) : error ? (
              <div className="shop-empty">
                <div className="shop-empty-icon">⚠️</div>
                <h3>Unable to load products</h3>
                <p>{error}</p>
                <button className="shop-retry" onClick={loadProducts}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="shop-results">
                  <span>{filteredProducts.length} product(s) found</span>
                  <span>Catalogue</span>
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
                            View Details
                          </button>
                        </div>
                      </article>
                    );
                  })}

                  {filteredProducts.length === 0 && (
                    <div className="shop-empty">
                      <div className="shop-empty-icon">🔎</div>
                      <h3>No products found</h3>
                      <p>
                        Try another search or clear the filters.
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