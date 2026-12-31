import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { getUserProfile } from "../services/homeService";
import {
  createBulkOrder,
  getUserBulkOrders,
  type BulkOrderRecord,
} from "../services/bulkOrderService";
import type { ShopProduct } from "../services/shopService";
import type { UserProfile } from "../types/home";

type BulkOrderRequestProps = {
  product: ShopProduct;
  onClose: () => void;
};

type BulkOrderForm = {
  phone: string;
  state: string;
  quantity: string;
  expectedDate: string;
  deliveryAddress: string;
};

function getTodayDate() {
  const today = new Date();
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60_000
  );
  return localDate.toISOString().slice(0, 10);
}

function getProfileAddress(profile: UserProfile) {
  return [profile.city, profile.district, profile.state]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");
}

export default function BulkOrderRequest({
  product,
  onClose,
}: BulkOrderRequestProps) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<BulkOrderRecord[]>([]);
  const [form, setForm] = useState<BulkOrderForm>({
    phone: "",
    state: "",
    quantity: "",
    expectedDate: "",
    deliveryAddress: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isOrderingAgain, setIsOrderingAgain] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const submittingRef = useRef(false);
  const today = getTodayDate();

  useEffect(() => {
    let active = true;

    async function loadRequestContext() {
      if (!user?.id) {
        setError("Sign in to request a bulk order.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [profileResult, orderResult] = await Promise.all([
          getUserProfile(user.id),
          getUserBulkOrders(user.id, product.id),
        ]);
        if (!active) return;

        setProfile(profileResult);
        setOrders(orderResult);
        setForm((current) => ({
          ...current,
          phone: profileResult?.phone ?? "",
          state: profileResult?.state ?? "",
          deliveryAddress: profileResult
            ? getProfileAddress(profileResult)
            : "",
        }));
      } catch (loadError) {
        if (!active) return;
        console.error("Bulk order form setup failed:", loadError);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load your bulk order information."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadRequestContext();
    return () => {
      active = false;
    };
  }, [product.id, user?.id]);

  const pendingOrder = orders.find((order) => !order.acknowledged);
  const acknowledgedOrder =
    !pendingOrder && !isOrderingAgain && orders.length > 0;

  function updateField<K extends keyof BulkOrderForm>(
    key: K,
    value: BulkOrderForm[K]
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!user?.id || !profile) {
      setError("Your signed-in profile could not be loaded.");
      return;
    }
    if (
      !form.phone.trim() ||
      !form.state.trim() ||
      !form.quantity.trim() ||
      !form.expectedDate ||
      !form.deliveryAddress.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }
    if (form.expectedDate < today) {
      setError("Expected By Date cannot be earlier than today.");
      return;
    }
    if (pendingOrder) {
      setError("Your existing request is pending acknowledgement.");
      return;
    }
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      await createBulkOrder({
        user_id: user.id,
        full_name: profile.full_name,
        alakart_id: profile.alakart_id,
        phone: form.phone.trim(),
        state: form.state.trim(),
        product_id: product.id,
        product_name: product.name,
        quantity: form.quantity,
        expected_date: form.expectedDate,
        delivery_address: form.deliveryAddress.trim(),
        acknowledged: false,
      });

      setOrders((current) => [
        { acknowledged: false, quantity: form.quantity },
        ...current,
      ]);
      setIsOrderingAgain(false);
      setSuccess("Your bulk order request was submitted successfully.");

      try {
        const refreshedOrders = await getUserBulkOrders(user.id, product.id);
        setOrders(refreshedOrders);
      } catch (refreshError) {
        console.error("Bulk order status refresh failed:", refreshError);
      }
    } catch (submitError) {
      console.error("Bulk order submission failed:", submitError);
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit your bulk order request."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      className="bulk-order-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        className="bulk-order-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-order-title"
      >
        <header className="bulk-order-header">
          <div>
            <span className="bulk-order-kicker">PRODUCT ENQUIRY</span>
            <h2 id="bulk-order-title">Request Bulk Order</h2>
            <p>{product.name}</p>
          </div>
          <button
            className="bulk-order-close"
            type="button"
            aria-label="Close bulk order request"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </header>

        <div className="bulk-order-body">
          {loading ? (
            <p className="bulk-order-status" role="status">
              Loading your profile and request status...
            </p>
          ) : error && !profile ? (
            <div className="bulk-order-alert error" role="alert">{error}</div>
          ) : pendingOrder && !isOrderingAgain ? (
            <div className="bulk-order-status-card">
              {success && <div className="bulk-order-alert success" role="status">{success}</div>}
              <span className="bulk-order-status-pill">Request pending</span>
              <h3>Your bulk order request is awaiting acknowledgement.</h3>
              <p>Requested quantity: <strong>{pendingOrder.quantity}</strong></p>
              <button
                className="bulk-order-secondary"
                type="button"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          ) : acknowledgedOrder ? (
            <div className="bulk-order-status-card">
              <span className="bulk-order-status-pill acknowledged">
                Request acknowledged
              </span>
              <h3>
                Your details received, we will call you shortly. Thank you!
              </h3>
              <div className="bulk-order-actions">
                <button
                  className="bulk-order-primary"
                  type="button"
                  onClick={() => {
                    setIsOrderingAgain(true);
                    setSuccess("");
                    setError("");
                  }}
                >
                  Order Again
                </button>
                <button
                  className="bulk-order-secondary"
                  type="button"
                  onClick={onClose}
                >
                  Close
                </button>
              </div>
            </div>
          ) : profile ? (
            <form className="bulk-order-form" onSubmit={handleSubmit}>
              <div className="bulk-order-fields">
                <label>
                  Full Name
                  <input value={profile.full_name ?? ""} readOnly />
                </label>
                <label>
                  Alakart ID
                  <input value={profile.alakart_id ?? ""} readOnly />
                </label>
                <label>
                  Phone Number <span aria-hidden="true">*</span>
                  <input
                    type="tel"
                    autoComplete="tel"
                    required
                    value={form.phone}
                    onChange={(event) => updateField("phone", event.target.value)}
                  />
                </label>
                <label>
                  State <span aria-hidden="true">*</span>
                  <input
                    required
                    value={form.state}
                    onChange={(event) => updateField("state", event.target.value)}
                  />
                </label>
                <label className="bulk-order-wide">
                  Product
                  <input value={product.name} readOnly />
                </label>
                <label className="bulk-order-wide">
                  Product Variant
                  <input value="Variant options unavailable in current product data" readOnly />
                </label>
                <label>
                  Expected Quantity <span aria-hidden="true">*</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={form.quantity}
                    onChange={(event) => updateField("quantity", event.target.value)}
                  />
                </label>
                <label>
                  Expected By Date <span aria-hidden="true">*</span>
                  <input
                    type="date"
                    required
                    min={today}
                    value={form.expectedDate}
                    onChange={(event) =>
                      updateField("expectedDate", event.target.value)
                    }
                  />
                </label>
                <label className="bulk-order-wide">
                  Delivery Address <span aria-hidden="true">*</span>
                  <textarea
                    required
                    rows={3}
                    autoComplete="street-address"
                    value={form.deliveryAddress}
                    onChange={(event) =>
                      updateField("deliveryAddress", event.target.value)
                    }
                  />
                </label>
              </div>

              {error && <div className="bulk-order-alert error" role="alert">{error}</div>}
              {success && <div className="bulk-order-alert success" role="status">{success}</div>}

              <div className="bulk-order-actions">
                <button
                  className="bulk-order-primary"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
                <button
                  className="bulk-order-secondary"
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Close
                </button>
              </div>
            </form>
          ) : (
            <div className="bulk-order-alert error" role="alert">
              Your profile information is unavailable. Please try again later.
            </div>
          )}
        </div>
      </section>

      <style>{`
        .bulk-order-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1200;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(15, 34, 22, .58);
          backdrop-filter: blur(5px);
        }
        .bulk-order-dialog {
          width: min(660px, 100%);
          max-height: min(90vh, 850px);
          overflow: auto;
          border: 1px solid rgba(255,255,255,.82);
          border-radius: 22px;
          background: #fff;
          box-shadow: 0 28px 80px rgba(8, 29, 16, .3);
          color: #17352a;
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .bulk-order-header {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 24px 26px 20px;
          border-bottom: 1px solid #eaf0eb;
          background: linear-gradient(120deg, #f3f8f3, #fff);
        }
        .bulk-order-kicker {
          color: #66836d;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }
        .bulk-order-header h2 {
          margin: 7px 0 4px;
          color: #173a2b;
          font-size: 24px;
          letter-spacing: -.5px;
        }
        .bulk-order-header p {
          margin: 0;
          color: #728078;
          font-size: 13px;
        }
        .bulk-order-close {
          width: 36px;
          height: 36px;
          flex: 0 0 36px;
          border: 1px solid #e0e9e1;
          border-radius: 50%;
          background: #fff;
          color: #415b49;
          font-size: 24px;
          line-height: 1;
          cursor: pointer;
        }
        .bulk-order-close:disabled { cursor: not-allowed; opacity: .6; }
        .bulk-order-body { padding: 24px 26px 26px; }
        .bulk-order-fields {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }
        .bulk-order-fields label {
          display: grid;
          align-content: start;
          gap: 7px;
          color: #43584a;
          font-size: 12px;
          font-weight: 700;
        }
        .bulk-order-fields label > span { color: #a34132; }
        .bulk-order-wide { grid-column: 1 / -1; }
        .bulk-order-fields input,
        .bulk-order-fields textarea {
          width: 100%;
          min-height: 42px;
          border: 1px solid #dfe8df;
          border-radius: 10px;
          padding: 10px 12px;
          background: #fff;
          color: #243d2e;
          font: inherit;
          font-size: 13px;
          outline: none;
          resize: vertical;
          box-sizing: border-box;
        }
        .bulk-order-fields input:read-only {
          background: #f5f8f5;
          color: #65756a;
        }
        .bulk-order-fields input:focus,
        .bulk-order-fields textarea:focus {
          border-color: #3e8054;
          box-shadow: 0 0 0 3px rgba(28, 90, 50, .1);
        }
        .bulk-order-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 20px;
        }
        .bulk-order-primary,
        .bulk-order-secondary {
          min-height: 42px;
          padding: 0 17px;
          border: 1px solid transparent;
          border-radius: 999px;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          cursor: pointer;
        }
        .bulk-order-primary {
          background: #0c4220;
          color: #fff;
        }
        .bulk-order-primary:hover { background: #1c5a32; }
        .bulk-order-primary:disabled { cursor: wait; opacity: .68; }
        .bulk-order-secondary {
          border-color: #dce7de;
          background: #fff;
          color: #42604c;
        }
        .bulk-order-secondary:hover { background: #f3f8f4; }
        .bulk-order-alert {
          margin-top: 16px;
          padding: 11px 13px;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.5;
        }
        .bulk-order-alert.error { background: #fff4f1; color: #9c3d30; }
        .bulk-order-alert.success { background: #eff8f1; color: #24603c; }
        .bulk-order-status {
          color: #65756a;
          font-size: 14px;
        }
        .bulk-order-status-card {
          padding: 24px;
          border: 1px solid #e1ebe3;
          border-radius: 16px;
          background: linear-gradient(145deg, #f8fbf8, #fff);
        }
        .bulk-order-status-pill {
          display: inline-flex;
          padding: 6px 10px;
          border-radius: 999px;
          background: #fff4e5;
          color: #87601f;
          font-size: 11px;
          font-weight: 800;
        }
        .bulk-order-status-pill.acknowledged {
          background: #eaf5ed;
          color: #28603c;
        }
        .bulk-order-status-card h3 {
          margin: 16px 0 10px;
          color: #203d2f;
          font-size: 19px;
          line-height: 1.45;
        }
        .bulk-order-status-card p {
          margin: 0;
          color: #627268;
          font-size: 13px;
        }
        .bulk-order-status-card .bulk-order-actions { margin-top: 22px; }
        .bulk-order-close:focus-visible,
        .bulk-order-primary:focus-visible,
        .bulk-order-secondary:focus-visible {
          outline: 3px solid rgba(28, 90, 50, .28);
          outline-offset: 3px;
        }
        @media (max-width: 560px) {
          .bulk-order-backdrop { padding: 10px; }
          .bulk-order-dialog { max-height: 94vh; border-radius: 18px; }
          .bulk-order-header { padding: 20px 18px 16px; }
          .bulk-order-header h2 { font-size: 21px; }
          .bulk-order-body { padding: 18px; }
          .bulk-order-fields { grid-template-columns: 1fr; gap: 13px; }
          .bulk-order-wide { grid-column: auto; }
        }
      `}</style>
    </div>
  );
}
