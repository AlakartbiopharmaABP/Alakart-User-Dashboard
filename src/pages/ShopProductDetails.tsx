import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ExternalLink, MapPin, ShoppingBag, ShoppingCart } from "lucide-react";
import BulkOrderRequest from "../components/BulkOrderRequest";
import Navbar from "../components/Navbar";
import {
  getShopProducts,
  type ShopProduct,
} from "../services/shopService";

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

export default function ShopProductDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const { productId } = useParams();
  const routeProduct = (
    location.state as { product?: ShopProduct } | null
  )?.product;
  const initialProduct =
    productId && routeProduct?.id === productId ? routeProduct : null;
  const [product, setProduct] = useState<ShopProduct | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState("");
  const [bulkOrderOpen, setBulkOrderOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (initialProduct) {
      setProduct(initialProduct);
      setError("");
      setLoading(false);
      return;
    }

    if (!productId) {
      setProduct(null);
      setError("");
      setLoading(false);
      return;
    }

    let isCurrent = true;
    setLoading(true);
    setError("");

    getShopProducts()
      .then((products) => {
        if (!isCurrent) return;
        setProduct(products.find((item) => item.id === productId) ?? null);
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        console.error("Shop product detail loading error:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load product details."
        );
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [initialProduct, productId, retryCount]);

  return (
    <>
      <Navbar />
      <style>{`
        .shop-detail-page {
          min-height: 100vh;
          background:
            radial-gradient(ellipse at 92% 8%, rgba(221, 235, 219, .38), transparent 25rem),
            #f7f9f6;
          color: #17352a;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .shop-detail-container {
          width: min(1256px, calc(100vw - 64px));
          margin: 0 auto;
          padding: 32px 0 56px;
        }
        .shop-detail-back {
          display: inline-flex;
          min-height: 42px;
          align-items: center;
          gap: 9px;
          margin-bottom: 20px;
          padding: 0 15px;
          border: 1px solid #dfe8df;
          border-radius: 999px;
          background: #fff;
          color: #315940;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background .18s ease, border-color .18s ease, transform .18s ease;
        }
        .shop-detail-back:hover {
          transform: translateY(-1px);
          border-color: #c8ddcd;
          background: #f3f8f4;
        }
        .shop-detail-card {
          display: grid;
          grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
          overflow: hidden;
          border: 1px solid #e2eae3;
          border-radius: 24px;
          background: #fff;
          box-shadow: 0 16px 38px rgba(23, 53, 42, .08);
        }
        .shop-detail-media {
          position: relative;
          display: grid;
          min-height: 520px;
          place-items: center;
          padding: 38px;
          background:
            radial-gradient(ellipse at 50% 70%, #fff 0%, transparent 58%),
            linear-gradient(145deg, #f3f7f2, #eaf2eb);
        }
        .shop-detail-media img {
          width: 100%;
          max-height: 500px;
          object-fit: contain;
        }
        .shop-detail-placeholder {
          color: #5d8a67;
          font-size: 72px;
        }
        .shop-detail-stock {
          position: absolute;
          top: 20px;
          left: 20px;
          padding: 8px 12px;
          border: 1px solid #d5e7d8;
          border-radius: 999px;
          background: rgba(255,255,255,.96);
          color: #27623b;
          font-size: 12px;
          font-weight: 750;
        }
        .shop-detail-stock.out {
          border-color: #f0d7d2;
          background: #fff7f5;
          color: #a34132;
        }
        .shop-detail-content {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: clamp(28px, 5vw, 58px);
        }
        .shop-detail-category {
          align-self: flex-start;
          padding: 6px 10px;
          border-radius: 999px;
          background: #edf5ee;
          color: #52775b;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }
        .shop-detail-content h1 {
          margin: 16px 0 8px;
          color: #183a2b;
          font-size: clamp(30px, 4vw, 42px);
          font-weight: 760;
          letter-spacing: -1.3px;
          line-height: 1.12;
          overflow-wrap: anywhere;
        }
        .shop-detail-rating {
          margin: 0 0 18px;
          color: #9a6a18;
          font-size: 13px;
          font-weight: 700;
        }
        .shop-detail-price {
          margin: 0;
          color: #146039;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: -.7px;
        }
        .shop-detail-description {
          margin: 18px 0 24px;
          color: #68786d;
          font-size: 14px;
          line-height: 1.75;
          overflow-wrap: anywhere;
        }
        .shop-detail-bulk-order {
          display: inline-flex;
          min-height: 46px;
          align-items: center;
          justify-content: center;
          align-self: flex-start;
          margin: 0 0 22px;
          padding: 0 19px;
          border: 1px solid #0c4220;
          border-radius: 999px;
          background: #0c4220;
          color: #fff;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          cursor: pointer;
          transition: background .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .shop-detail-bulk-order:hover {
          transform: translateY(-1px);
          background: #1c5a32;
          box-shadow: 0 8px 18px rgba(12, 66, 32, .16);
        }
        .shop-detail-info {
          display: grid;
          gap: 14px;
          padding: 20px 0;
          border-top: 1px solid #edf1ed;
          border-bottom: 1px solid #edf1ed;
        }
        .shop-detail-info div {
          display: grid;
          grid-template-columns: minmax(110px, .34fr) 1fr;
          gap: 12px;
          color: #46594d;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }
        .shop-detail-info strong {
          color: #263f31;
        }
        .shop-detail-marketplaces {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 22px;
        }
        .shop-detail-marketplaces a {
          display: inline-flex;
          min-height: 40px;
          align-items: center;
          gap: 7px;
          padding: 0 13px;
          border: 1px solid #dce8de;
          border-radius: 10px;
          background: #f6faf6;
          color: #24603c;
          font-size: 12px;
          font-weight: 750;
          text-decoration: none;
        }
        .shop-detail-marketplaces a:hover {
          border-color: #bcd6c3;
          background: #edf5ee;
        }
        .shop-detail-state {
          padding: 50px 24px;
          border: 1px solid #e2eae3;
          border-radius: 20px;
          background: #fff;
          color: #52665a;
          text-align: center;
          box-shadow: 0 12px 30px rgba(23, 53, 42, .055);
        }
        .shop-detail-state h1 {
          margin: 0 0 10px;
          color: #173a2b;
          font-size: 24px;
        }
        .shop-detail-state p {
          margin: 0;
          font-size: 14px;
          line-height: 1.6;
        }
        .shop-detail-retry {
          margin-top: 16px;
          padding: 10px 16px;
          border: 0;
          border-radius: 10px;
          background: #0c4220;
          color: #fff;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .shop-detail-back:focus-visible,
        .shop-detail-bulk-order:focus-visible,
        .shop-detail-retry:focus-visible,
        .shop-detail-marketplaces a:focus-visible {
          outline: 3px solid rgba(28, 90, 50, .28);
          outline-offset: 3px;
        }
        @media (max-width: 760px) {
          .shop-detail-container {
            width: calc(100vw - 40px);
            padding: 22px 0 40px;
          }
          .shop-detail-card {
            grid-template-columns: minmax(0, 1fr);
          }
          .shop-detail-media {
            min-height: 320px;
            padding: 28px;
          }
          .shop-detail-media img {
            max-height: 320px;
          }
          .shop-detail-content {
            padding: 28px;
          }
        }
        @media (max-width: 480px) {
          .shop-detail-container {
            width: calc(100vw - 28px);
          }
          .shop-detail-media {
            min-height: 260px;
            padding: 22px;
          }
          .shop-detail-content {
            padding: 22px;
          }
          .shop-detail-info div {
            grid-template-columns: 1fr;
            gap: 2px;
          }
        }
      `}</style>

      <main className="shop-detail-page">
        <div className="shop-detail-container">
          <button
            className="shop-detail-back"
            type="button"
            onClick={() => navigate("/shop")}
          >
            <span aria-hidden="true">←</span> Back to Shop
          </button>

          {loading ? (
            <div className="shop-detail-state" role="status" aria-live="polite">
              Loading product details...
            </div>
          ) : error ? (
            <div className="shop-detail-state" role="alert">
              <h1>Unable to load product</h1>
              <p>{error}</p>
              <button
                className="shop-detail-retry"
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          ) : !product ? (
            <div className="shop-detail-state">
              <h1>Product not found</h1>
              <p>This product may no longer be available in the catalogue.</p>
            </div>
          ) : (
            <article className="shop-detail-card">
              <div className="shop-detail-media">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="shop-detail-placeholder" aria-hidden="true">
                    🌿
                  </div>
                )}
                <span
                  className={`shop-detail-stock ${
                    (product.stock_quantity ?? 0) > 0 ? "" : "out"
                  }`}
                >
                  {(product.stock_quantity ?? 0) > 0 ? "In Stock" : "Out of Stock"}
                </span>
              </div>

              <div className="shop-detail-content">
                <span className="shop-detail-category">
                  {formatCategory(product.category)}
                </span>
                <h1>{product.name}</h1>
                {product.rating != null && (
                  <p className="shop-detail-rating">
                    ★ {Number(product.rating).toFixed(1)}
                    {product.reviews_count != null &&
                      ` (${product.reviews_count} reviews)`}
                  </p>
                )}
                <p className="shop-detail-price">
                  {formatPrice(Number(product.price))}
                </p>
                <p className="shop-detail-description">
                  {product.description || "No description available."}
                </p>

                <button
                  className="shop-detail-bulk-order"
                  type="button"
                  onClick={() => setBulkOrderOpen(true)}
                >
                  Request Bulk Order
                </button>

                <div className="shop-detail-info">
                  {product.ingredients && (
                    <div>
                      <strong>Ingredients</strong>
                      <span>{product.ingredients}</span>
                    </div>
                  )}
                  {product.dosage && (
                    <div>
                      <strong>Dosage</strong>
                      <span>{product.dosage}</span>
                    </div>
                  )}
                  {product.usage_instructions && (
                    <div>
                      <strong>Usage instructions</strong>
                      <span>{product.usage_instructions}</span>
                    </div>
                  )}
                  {product.available_in?.length ? (
                    <div>
                      <strong>Available in</strong>
                      <span>{product.available_in.join(", ")}</span>
                    </div>
                  ) : null}
                </div>

                {product.marketplace_links && (
                  <div className="shop-detail-marketplaces">
                    {Object.entries(product.marketplace_links).map(
                      ([name, url]) => {
                        if (
                          typeof url !== "string" ||
                          !/^https?:\/\//i.test(url)
                        ) {
                          return null;
                        }

                        const normalizedName = name.toLowerCase();
                        const MarketplaceIcon = /location|map|store/.test(
                          normalizedName
                        )
                          ? MapPin
                          : normalizedName.includes("amazon")
                            ? ShoppingCart
                            : normalizedName.includes("flipkart")
                              ? ShoppingBag
                              : ExternalLink;

                        return (
                          <a
                            key={name}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MarketplaceIcon size={15} aria-hidden="true" />
                            <span>View on {name}</span>
                            <ExternalLink size={13} aria-hidden="true" />
                          </a>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
      </main>
      {bulkOrderOpen && product && (
        <BulkOrderRequest
          product={product}
          onClose={() => setBulkOrderOpen(false)}
        />
      )}
    </>
  );
}
