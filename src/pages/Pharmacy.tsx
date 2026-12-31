import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  FileText,
  MapPin,
  Minus,
  Pill,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import pharmacyHeroImage from "../assets/shopping-hero.jpg";
import {
  createPharmacyOrder,
  createPharmacyPrescription,
  findNearbyPharmacies,
  getCustomerPharmacyOrders,
  getCustomerPharmacyPrescriptions,
  getPharmacyAssetUrl,
  getPharmacyProducts,
  submitOrderPayment,
  submitPrescriptionPayment,
  uploadPharmacyPrivateFile,
  type CustomerPharmacyOrder,
  type CustomerPharmacyPrescription,
  type NearbyPharmacy,
  type PharmacyPaymentMethod,
  type PharmacyProduct,
} from "../services/pharmacyCustomerService";

type CartEntry = { product: PharmacyProduct; quantity: number };
type PersistedPharmacy = Pick<NearbyPharmacy, "id" | "pharmacyName" | "address" | "city" | "state" | "pincode">;
type PersistedCart = { pharmacy: PersistedPharmacy | null; entries: CartEntry[]; error: string };
type PaymentSubmit = (
  method: PharmacyPaymentMethod,
  screenshot: File,
  reference: string,
) => Promise<void>;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PAYMENT_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PRESCRIPTION_FILE_TYPES = [...PAYMENT_FILE_TYPES, "application/pdf"];
const PHARMACY_CART_STORAGE_PREFIX = "alakart-pharmacy-cart-v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown) {
  return value === null || typeof value === "string";
}

function isPharmacyProduct(value: unknown): value is PharmacyProduct {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.pharmacyId === "string"
    && typeof value.name === "string"
    && isNullableString(value.description)
    && typeof value.price === "number"
    && typeof value.showPrice === "boolean"
    && isNullableString(value.category)
    && isNullableString(value.imageUrl)
    && typeof value.isActive === "boolean"
    && typeof value.stockQuantity === "number";
}

function isCartEntry(value: unknown): value is CartEntry {
  return isRecord(value)
    && isPharmacyProduct(value.product)
    && typeof value.quantity === "number"
    && Number.isInteger(value.quantity)
    && value.quantity > 0;
}

function isPersistedPharmacy(value: unknown): value is PersistedPharmacy {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.pharmacyName === "string"
    && typeof value.address === "string"
    && isNullableString(value.city)
    && isNullableString(value.state)
    && isNullableString(value.pincode);
}

function toPersistedPharmacy(pharmacy: NearbyPharmacy): PersistedPharmacy {
  return {
    id: pharmacy.id,
    pharmacyName: pharmacy.pharmacyName,
    address: pharmacy.address,
    city: pharmacy.city,
    state: pharmacy.state,
    pincode: pharmacy.pincode,
  };
}

function readPersistedCart(userId: string): PersistedCart {
  try {
    const saved = window.localStorage.getItem(`${PHARMACY_CART_STORAGE_PREFIX}:${userId}`);
    if (!saved) return { pharmacy: null, entries: [], error: "" };

    const parsed: unknown = JSON.parse(saved);
    if (
      !isRecord(parsed)
      || (parsed.pharmacy !== null && !isPersistedPharmacy(parsed.pharmacy))
      || !Array.isArray(parsed.entries)
      || !parsed.entries.every(isCartEntry)
    ) {
      throw new Error("Saved cart data has an invalid format.");
    }

    return {
      pharmacy: parsed.pharmacy,
      entries: parsed.entries,
      error: "",
    };
  } catch (error) {
    console.error("Pharmacy cart restoration failed:", error);
    return { pharmacy: null, entries: [], error: "Your saved cart could not be restored from this browser." };
  }
}

function paymentMethods(pharmacy: NearbyPharmacy): PharmacyPaymentMethod[] {
  const available: PharmacyPaymentMethod[] = [];
  if (pharmacy.upiId) available.push("upi");
  if (pharmacy.upiQrUrl) available.push("qr");
  if (pharmacy.bankAccountName && pharmacy.bankAccountNumber && pharmacy.bankIfsc) {
    available.push("bank");
  }
  return available;
}

function currency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString("en-IN");
}

function validateFile(file: File, types: string[], label: string) {
  if (!types.includes(file.type)) {
    return `${label} must be a JPG, PNG, WebP image${types.includes("application/pdf") ? " or PDF" : ""}.`;
  }
  if (file.size > MAX_FILE_BYTES) return `${label} must be 10 MB or smaller.`;
  return "";
}

function PaymentDetails({
  pharmacy,
  method,
}: {
  pharmacy: NearbyPharmacy;
  method: PharmacyPaymentMethod;
}) {
  if (method === "upi") {
    return <p className="pharmacy-payment-details">UPI ID: <strong>{pharmacy.upiId}</strong></p>;
  }
  if (method === "qr") {
    return (
      <div className="pharmacy-payment-details">
        Scan the pharmacy&apos;s UPI QR code.
        {pharmacy.upiQrUrl && (
          <img
            className="pharmacy-qr"
            src={getPharmacyAssetUrl(pharmacy.upiQrUrl)}
            alt={`${pharmacy.pharmacyName} UPI QR code`}
          />
        )}
      </div>
    );
  }
  return (
    <dl className="pharmacy-payment-details pharmacy-bank">
      {pharmacy.bankName && <><dt>Bank</dt><dd>{pharmacy.bankName}</dd></>}
      <dt>Account name</dt><dd>{pharmacy.bankAccountName}</dd>
      <dt>Account number</dt><dd>{pharmacy.bankAccountNumber}</dd>
      <dt>IFSC</dt><dd>{pharmacy.bankIfsc}</dd>
    </dl>
  );
}

function PaymentForm({
  pharmacy,
  amount,
  buttonLabel,
  busy,
  onSubmit,
}: {
  pharmacy: NearbyPharmacy;
  amount: number;
  buttonLabel: string;
  busy: boolean;
  onSubmit: PaymentSubmit;
}) {
  const methods = useMemo(() => paymentMethods(pharmacy), [pharmacy]);
  const [method, setMethod] = useState<PharmacyPaymentMethod>("upi");
  const [file, setFile] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const selectedMethod = methods.includes(method) ? method : methods[0];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setDone(false);
    if (!selectedMethod) {
      setError("This pharmacy has not provided a supported payment method.");
      return;
    }
    if (!file) {
      setError("Upload your payment screenshot before submitting.");
      return;
    }
    const invalidFile = validateFile(file, PAYMENT_FILE_TYPES, "Payment screenshot");
    if (invalidFile) {
      setError(invalidFile);
      return;
    }
    try {
      await onSubmit(selectedMethod, file, reference.trim());
      setFile(null);
      setReference("");
      setDone(true);
    } catch (submitError) {
      console.error("Pharmacy payment submission failed:", submitError);
      setError(submitError instanceof Error ? submitError.message : "Unable to submit payment.");
    }
  }

  return (
    <form className="pharmacy-payment-form" onSubmit={(event) => void submit(event)}>
      <h3>Payment · {currency(amount)}</h3>
      {methods.length === 0 ? (
        <p className="pharmacy-muted">This pharmacy has not provided complete UPI, QR or bank details.</p>
      ) : (
        <>
          <fieldset className="pharmacy-methods">
            <legend>Pay using</legend>
            {methods.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`payment-${pharmacy.id}`}
                  checked={selectedMethod === value}
                  onChange={() => setMethod(value)}
                />
                {value === "upi" ? "UPI" : value === "qr" ? "QR code" : "Bank transfer"}
              </label>
            ))}
          </fieldset>
          {selectedMethod && <PaymentDetails pharmacy={pharmacy} method={selectedMethod} />}
          <label className="pharmacy-field">
            Payment screenshot *
            <input
              key={file ? "selected" : "empty"}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError("");
                setDone(false);
              }}
            />
            <small>JPG, PNG or WebP · maximum 10 MB</small>
            {file && (
              <span className="pharmacy-file-name">
                <FileText size={15} aria-hidden="true" />
                {file.name}
              </span>
            )}
          </label>
          <label className="pharmacy-field">
            Payment reference <span className="pharmacy-optional">(optional)</span>
            <input value={reference} maxLength={120} onChange={(event) => setReference(event.target.value)} />
          </label>
          {error && <p className="pharmacy-error" role="alert">{error}</p>}
          {done && <p className="pharmacy-success" role="status"><Check size={16} /> Payment screenshot submitted.</p>}
          {busy && <p className="pharmacy-upload-status" role="status">Uploading screenshot and submitting payment details…</p>}
          <button className="pharmacy-primary" type="submit" disabled={busy || !selectedMethod}>
            {busy ? "Submitting…" : buttonLabel}
          </button>
        </>
      )}
    </form>
  );
}

export default function Pharmacy() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pharmacyId, view } = useParams();
  const routePharmacy = (location.state as { pharmacy?: NearbyPharmacy } | null)?.pharmacy ?? null;
  const isCatalogPage = Boolean(pharmacyId);
  const isCartPage = view === "cart";
  const isPrescriptionPage = view === "prescription";
  const { user } = useAuth();
  const [savedCart] = useState(() => readPersistedCart(user?.id ?? "guest"));
  const [tab, setTab] = useState<"browse" | "activity">("browse");
  const [radius, setRadius] = useState(25);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locationError, setLocationError] = useState("");
  const [nearbyError, setNearbyError] = useState("");
  const [findingLocation, setFindingLocation] = useState(false);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [pharmacies, setPharmacies] = useState<NearbyPharmacy[]>([]);
  const [selected, setSelected] = useState<NearbyPharmacy | null>(() => routePharmacy);
  const [products, setProducts] = useState<PharmacyProduct[]>([]);
  const [productsError, setProductsError] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(
    () => Boolean(pharmacyId && (routePharmacy?.id === pharmacyId || savedCart.pharmacy?.id === pharmacyId)),
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [cart, setCart] = useState<CartEntry[]>(() => savedCart.entries);
  const [cartPharmacySummary, setCartPharmacySummary] = useState<PersistedPharmacy | null>(() => (
    routePharmacy ? toPersistedPharmacy(routePharmacy) : savedCart.pharmacy
  ));
  const [cartPharmacyId, setCartPharmacyId] = useState<string | null>(() => savedCart.pharmacy?.id ?? null);
  const [cartPersistenceError, setCartPersistenceError] = useState(savedCart.error);
  const [checkoutError, setCheckoutError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [address, setAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [prescriptionName, setPrescriptionName] = useState("");
  const [prescriptionPhone, setPrescriptionPhone] = useState("");
  const [prescriptionAddress, setPrescriptionAddress] = useState("");
  const [prescriptionNotes, setPrescriptionNotes] = useState("");
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionError, setPrescriptionError] = useState("");
  const [orderBusy, setOrderBusy] = useState(false);
  const [prescriptionBusy, setPrescriptionBusy] = useState(false);
  const [paymentBusyId, setPaymentBusyId] = useState("");
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [orders, setOrders] = useState<CustomerPharmacyOrder[]>([]);
  const [prescriptions, setPrescriptions] = useState<CustomerPharmacyPrescription[]>([]);

  const refreshActivity = useCallback(async () => {
    if (!user?.id) return;
    setLoadingActivity(true);
    setActivityError("");
    try {
      const [nextOrders, nextPrescriptions] = await Promise.all([
        getCustomerPharmacyOrders(user.id),
        getCustomerPharmacyPrescriptions(user.id),
      ]);
      setOrders(nextOrders);
      setPrescriptions(nextPrescriptions);
    } catch (error) {
      console.error("Pharmacy activity loading failed:", error);
      setActivityError(error instanceof Error ? error.message : "Unable to load Pharmacy activity.");
    } finally {
      setLoadingActivity(false);
    }
  }, [user]);

  const categories = useMemo(
    () => [
      "All categories",
      ...Array.from(
        new Set(products.map((product) => product.category?.trim()).filter((value): value is string => Boolean(value))),
      ).sort((first, second) => first.localeCompare(second, undefined, { sensitivity: "base" })),
    ],
    [products],
  );
  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === "All categories" || product.category === category;
      const text = [product.name, product.description, product.category].filter(Boolean).join(" ").toLocaleLowerCase();
      return matchesCategory && (!term || text.includes(term));
    });
  }, [products, search, category]);
  const cartTotal = useMemo(
    () => cart.reduce((total, entry) => total + entry.product.price * entry.quantity, 0),
    [cart],
  );
  const cartTotalQuantity = cart.reduce((total, entry) => total + entry.quantity, 0);
  const canShowCatalog = Boolean(
    pharmacyId && (selected?.id === pharmacyId || cartPharmacySummary?.id === pharmacyId),
  );

  function persistCart(nextCart: CartEntry[], pharmacy: PersistedPharmacy | null, pharmacyIdToSave: string | null) {
    const storageKey = `${PHARMACY_CART_STORAGE_PREFIX}:${user?.id ?? "guest"}`;
    try {
      if (nextCart.length === 0) {
        window.localStorage.removeItem(storageKey);
      } else if (pharmacy && pharmacy.id === pharmacyIdToSave) {
        window.localStorage.setItem(storageKey, JSON.stringify({ pharmacy, entries: nextCart }));
      }
      setCartPersistenceError("");
    } catch (error) {
      console.error("Pharmacy cart could not be synchronized with browser storage:", error);
      setCartPersistenceError(nextCart.length === 0
        ? "Your empty cart could not be synchronized with browser storage."
        : "Cart changes could not be saved in this browser.");
    }
  }

  useEffect(() => {
    if (!pharmacyId || isCartPage || isPrescriptionPage || !canShowCatalog) return;
    let cancelled = false;
    setLoadingProducts(true);
    setProductsError("");
    void getPharmacyProducts(pharmacyId)
      .then((nextProducts) => {
        if (!cancelled) setProducts(nextProducts);
      })
      .catch((error: unknown) => {
        console.error("Pharmacy catalog loading failed:", error);
        if (!cancelled) {
          setProductsError(error instanceof Error ? error.message : "Unable to load this pharmacy's products.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canShowCatalog, isCartPage, isPrescriptionPage, pharmacyId]);

  async function searchNearby(lat: number, lng: number) {
    setLoadingNearby(true);
    setNearbyError("");
    setLocationError("");
    setActionMessage("");
    try {
      const result = await findNearbyPharmacies(lat, lng, radius);
      setPharmacies(result);
      setSelected(null);
      setProducts([]);
      setSearch("");
      setCategory("All categories");
    } catch (error) {
      console.error("Nearby pharmacy search failed:", error);
      setNearbyError(error instanceof Error ? error.message : "Unable to load nearby pharmacies.");
      setPharmacies([]);
    } finally {
      setLoadingNearby(false);
    }
  }

  function useBrowserLocation() {
    setLocationError("");
    setNearbyError("");
    setActionMessage("");
    if (!navigator.geolocation) {
      setLocationError("This browser does not support location. Enter coordinates below to search manually.");
      return;
    }
    setFindingLocation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude.toFixed(6));
        setLongitude(coords.longitude.toFixed(6));
        setFindingLocation(false);
        void searchNearby(coords.latitude, coords.longitude);
      },
      (error) => {
        setFindingLocation(false);
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? "Location access was denied. Enter your coordinates below to search manually."
            : error.code === error.TIMEOUT
              ? "The location request timed out. Try again or enter coordinates manually."
              : "Your current location is unavailable. Enter coordinates below to search manually.",
        );
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 },
    );
  }

  async function submitManualLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setLocationError("Enter a valid latitude and longitude.");
      return;
    }
    await searchNearby(lat, lng);
  }

  function choosePharmacy(pharmacy: NearbyPharmacy) {
    if (
      cart.length &&
      cartPharmacyId !== pharmacy.id &&
      !window.confirm("Your cart belongs to another pharmacy. Clear it and switch pharmacies?")
    ) {
      return;
    }
    if (cartPharmacyId !== pharmacy.id) {
      setCart([]);
      setCartPharmacyId(pharmacy.id);
      persistCart([], null, null);
    }
    setCartPharmacySummary(toPersistedPharmacy(pharmacy));
    setSelected(pharmacy);
    setProducts([]);
    setProductsError("");
    setSearch("");
    setCategory("All categories");
    setCheckoutError("");
    setActionMessage("");
    setLoadingProducts(true);
    navigate(`/pharmacy/${encodeURIComponent(pharmacy.id)}`, { state: { pharmacy } });
  }

  function openPrescription(pharmacy: NearbyPharmacy) {
    setSelected(pharmacy);
    navigate(`/pharmacy/${encodeURIComponent(pharmacy.id)}/prescription`, { state: { pharmacy } });
  }

  function returnToCatalog() {
    const activePharmacy = selected;
    if (!pharmacyId) {
      navigate("/pharmacy");
      return;
    }
    navigate(
      `/pharmacy/${encodeURIComponent(pharmacyId)}`,
      activePharmacy ? { state: { pharmacy: activePharmacy } } : undefined,
    );
  }

  function addToCart(product: PharmacyProduct) {
    setCheckoutError("");
    const activePharmacyId = selected?.id ?? cartPharmacySummary?.id;
    if (!activePharmacyId || product.pharmacyId !== activePharmacyId) {
      setCheckoutError("Select a pharmacy before adding products.");
      return;
    }
    if (!product.isActive || !product.showPrice || product.stockQuantity < 1) {
      setCheckoutError("This product is not currently available to order.");
      return;
    }
    const existing = cart.find((entry) => entry.product.id === product.id);
    if (existing && existing.quantity >= product.stockQuantity) {
      setCheckoutError(`Only ${product.stockQuantity} unit(s) are in stock.`);
      return;
    }
    setCartPharmacyId(activePharmacyId);
    if (selected) setCartPharmacySummary(toPersistedPharmacy(selected));
    const currentEntry = cart.find((entry) => entry.product.id === product.id);
    const nextCart = currentEntry
      ? cart.map((entry) => entry.product.id === product.id
        ? { ...entry, product, quantity: entry.quantity + 1 }
        : entry)
      : [...cart, { product, quantity: 1 }];
    setCart(nextCart);
    const pharmacySummary = selected ? toPersistedPharmacy(selected) : cartPharmacySummary;
    persistCart(nextCart, pharmacySummary, activePharmacyId);
  }

  function setCartQuantity(productId: string, requested: number) {
    setCheckoutError("");
    const existing = cart.find((entry) => entry.product.id === productId);
    if (existing && requested > existing.product.stockQuantity) {
      setCheckoutError(
        `Only ${existing.product.stockQuantity} unit(s) of ${existing.product.name} are in stock.`,
      );
    }
    const nextCart = cart.flatMap((entry) => {
      if (entry.product.id !== productId) return [entry];
      if (requested < 1) return [];
      const quantity = Math.min(requested, entry.product.stockQuantity);
      return [{ ...entry, quantity }];
    });
    setCart(nextCart);
    const pharmacySummary = selected ? toPersistedPharmacy(selected) : cartPharmacySummary;
    persistCart(nextCart, pharmacySummary, cartPharmacyId);
  }

  function openCart() {
    const activePharmacyId = selected?.id ?? cartPharmacyId;
    if (!activePharmacyId) return;
    navigate(
      `/pharmacy/${encodeURIComponent(activePharmacyId)}/cart`,
      selected ? { state: { pharmacy: selected } } : undefined,
    );
  }

  function openCatalog() {
    const activePharmacyId = selected?.id ?? cartPharmacyId;
    if (!activePharmacyId) {
      navigate("/pharmacy");
      return;
    }
    navigate(
      `/pharmacy/${encodeURIComponent(activePharmacyId)}`,
      selected ? { state: { pharmacy: selected } } : undefined,
    );
  }

  function scrollToCheckout() {
    document.getElementById("pharmacy-checkout-section")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function submitPrescription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrescriptionError("");
    setActionMessage("");
    if (!user?.id || !pharmacyId) {
      setPrescriptionError("Sign in again and select a pharmacy before uploading a prescription.");
      return;
    }
    if (!prescriptionFile) {
      setPrescriptionError("Choose a prescription image or PDF.");
      return;
    }
    const fileError = validateFile(prescriptionFile, PRESCRIPTION_FILE_TYPES, "Prescription");
    if (fileError) {
      setPrescriptionError(fileError);
      return;
    }
    if (!prescriptionName.trim() || !prescriptionPhone.trim() || !prescriptionAddress.trim()) {
      setPrescriptionError("Enter the patient name, phone and delivery address.");
      return;
    }

    setPrescriptionBusy(true);
    try {
      const path = await uploadPharmacyPrivateFile(user.id, "prescriptions", prescriptionFile);
      await createPharmacyPrescription({
        pharmacy_id: pharmacyId,
        user_id: user.id,
        patient_name: prescriptionName.trim(),
        patient_phone: prescriptionPhone.trim(),
        delivery_address: prescriptionAddress.trim(),
        prescription_url: path,
        patient_notes: prescriptionNotes.trim() || null,
        status: "pending_review",
        availability_status: null,
        pharmacy_note: null,
        medicine_items: [],
        total_amount: null,
        payment_method: null,
        payment_screenshot_url: null,
        payment_reference: null,
      });
      setPrescriptionName("");
      setPrescriptionPhone("");
      setPrescriptionAddress("");
      setPrescriptionNotes("");
      setPrescriptionFile(null);
      setActionMessage("Your prescription request was submitted.");
    } catch (error) {
      console.error("Prescription request submission failed:", error);
      setPrescriptionError(error instanceof Error ? error.message : "Unable to submit your prescription.");
    } finally {
      setPrescriptionBusy(false);
    }
  }

  async function submitOrder(
    method: PharmacyPaymentMethod,
    screenshot: File,
    reference: string,
  ) {
    if (!user?.id || !selected || cart.length === 0) {
      throw new Error("Select a pharmacy and add products before checking out.");
    }
    if (!patientName.trim() || !patientPhone.trim() || !address.trim()) {
      throw new Error("Enter the patient name, phone and delivery address.");
    }

    setOrderBusy(true);
    try {
      const latest = await getPharmacyProducts(selected.id);
      const latestById = new Map(latest.map((product) => [product.id, product]));
      const currentCart: CartEntry[] = [];
      let changed = false;
      for (const entry of cart) {
        const product = latestById.get(entry.product.id);
        if (!product || !product.isActive || product.stockQuantity < 1) {
          changed = true;
          continue;
        }
        const quantity = Math.min(entry.quantity, product.stockQuantity);
        if (product.price !== entry.product.price || quantity !== entry.quantity || !product.showPrice) changed = true;
        if (product.showPrice) currentCart.push({ product, quantity });
      }
      if (changed) {
        setProducts(latest);
        setCart(currentCart);
        persistCart(currentCart, toPersistedPharmacy(selected), selected.id);
        const msg = currentCart.length === 0
          ? "Product availability, stock or price changed. Your cart was cleared because those items are no longer available."
          : "Product availability, stock or price changed. Review the refreshed cart before submitting.";
        if (currentCart.length === 0) {
          setCheckoutError(msg);
        }
        throw new Error(msg);
      }

      const total = currentCart.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
      const screenshotPath = await uploadPharmacyPrivateFile(user.id, "orders", screenshot);
      await createPharmacyOrder({
        pharmacy_id: selected.id,
        user_id: user.id,
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        delivery_address: address.trim(),
        items: currentCart.map(({ product, quantity }) => ({
          product_id: product.id,
          name: product.name,
          qty: quantity,
          price: product.price,
          image_url: product.imageUrl,
        })),
        total_amount: total,
        patient_notes: orderNotes.trim() || null,
        status: "payment_submitted",
        payment_method: method,
        payment_screenshot_url: screenshotPath,
        payment_reference: reference || null,
      });
    } finally {
      setOrderBusy(false);
    }
    setCart([]);
    setCartPharmacyId(null);
    setCartPharmacySummary(null);
    persistCart([], null, null);
    setPatientName("");
    setPatientPhone("");
    setAddress("");
    setOrderNotes("");
    setActionMessage("Your order and payment screenshot were submitted.");
    await refreshActivity();
  }

  async function resubmitOrderPayment(
    order: CustomerPharmacyOrder,
    method: PharmacyPaymentMethod,
    screenshot: File,
    reference: string,
  ) {
    if (!user?.id) throw new Error("Sign in again to resubmit payment.");
    setPaymentBusyId(order.id);
    try {
      const path = await uploadPharmacyPrivateFile(user.id, "orders", screenshot);
      await submitOrderPayment(order.id, user.id, method, path, reference || null);
      await refreshActivity();
    } finally {
      setPaymentBusyId("");
    }
  }

  async function handlePrescriptionPayment(
    prescription: CustomerPharmacyPrescription,
    method: PharmacyPaymentMethod,
    screenshot: File,
    reference: string,
  ) {
    if (!user?.id) throw new Error("Sign in again to submit payment.");
    setPaymentBusyId(prescription.id);
    try {
      const path = await uploadPharmacyPrivateFile(user.id, "prescriptions", screenshot);
      await submitPrescriptionPayment(
        prescription.id,
        user.id,
        method,
        path,
        reference || null,
      );
      await refreshActivity();
    } finally {
      setPaymentBusyId("");
    }
  }

  function getPharmacyName(id: string) {
    return pharmacies.find((pharmacy) => pharmacy.id === id)?.pharmacyName ?? `Pharmacy ${id.slice(0, 8)}`;
  }

  return (
    <div className="pharmacy-page">
      <Navbar />
      <main className={`pharmacy-content ${isCatalogPage ? "pharmacy-catalog-page" : ""} ${isCartPage ? "pharmacy-cart-page" : ""} ${cart.length > 0 && !isCartPage ? "pharmacy-has-cart" : ""}`}>
        <div className="pharmacy-page-toolbar">
          <button
            className="pharmacy-back"
            type="button"
            onClick={() => isPrescriptionPage ? returnToCatalog() : isCartPage ? openCatalog() : navigate(isCatalogPage ? "/pharmacy" : "/clinics")}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            {isPrescriptionPage || isCartPage ? "Back to medicines" : isCatalogPage ? "Back to pharmacies" : "Back to MediHub"}
          </button>
        </div>
        {cartPersistenceError && <p className="pharmacy-error" role="alert">{cartPersistenceError}</p>}
        {!isCatalogPage && <section className="pharmacy-hero" aria-labelledby="pharmacy-title">
          <div className="pharmacy-hero-copy">
            <span className="pharmacy-eyebrow"><Pill size={15} aria-hidden="true" /> ALAKART PHARMACY</span>
            <h1 id="pharmacy-title">Medicines, closer to home.</h1>
            <p>Discover nearby pharmacies, browse their medicine catalogs and request delivery.</p>
            <a className="pharmacy-hero-link" href="#pharmacy-location">
              Find a pharmacy <ArrowRight size={17} aria-hidden="true" />
            </a>
            <span className="pharmacy-hero-note"><ShieldCheck size={15} aria-hidden="true" /> Shop directly from a selected local pharmacy</span>
          </div>
          <div className="pharmacy-hero-visual">
            <img
              src={pharmacyHeroImage}
              alt="Pharmacist reviewing medicines in a pharmacy"
              fetchPriority="high"
            />
            <span className="pharmacy-hero-caption"><Pill size={16} aria-hidden="true" /> Local pharmacy, made easier</span>
          </div>
        </section>}
        {!isCatalogPage && <nav className="pharmacy-tabs" aria-label="Pharmacy sections">
          <button className={tab === "browse" ? "active" : ""} type="button" aria-pressed={tab === "browse"} onClick={() => setTab("browse")}>
            <MapPin size={17} aria-hidden="true" /> Nearby pharmacies
          </button>
          <button className={tab === "activity" ? "active" : ""} type="button" aria-pressed={tab === "activity"} onClick={() => { setTab("activity"); void refreshActivity(); }}>
            <ClipboardList size={17} aria-hidden="true" /> My orders & requests
          </button>
        </nav>}
        {actionMessage && <p className="pharmacy-success pharmacy-message" role="status"><Check size={16} /> {actionMessage}</p>}

        {isPrescriptionPage ? (
          <section className="pharmacy-panel pharmacy-prescription-page" aria-labelledby="pharmacy-prescription-upload-title">
            {selected ? (
              <>
                <div className="pharmacy-section-heading">
                  <div>
                    <span className="pharmacy-eyebrow"><FileText size={14} aria-hidden="true" /> PRESCRIPTION REQUEST</span>
                    <h2 id="pharmacy-prescription-upload-title">Upload your prescription</h2>
                    <p>Send your prescription to {selected.pharmacyName} for review. The pharmacy will share availability and a quotation.</p>
                  </div>
                </div>
                <form className="pharmacy-prescription-form" onSubmit={(event) => void submitPrescription(event)}>
                  <div className="pharmacy-prescription-pharmacy">
                    <span className="pharmacy-empty-icon"><Pill size={19} aria-hidden="true" /></span>
                    <div><strong>{selected.pharmacyName}</strong><span>{[selected.address, selected.city, selected.state, selected.pincode].filter(Boolean).join(", ")}</span></div>
                  </div>
                  <div className="pharmacy-fields">
                    <label className="pharmacy-field">
                      Patient name *
                      <input required maxLength={120} value={prescriptionName} onChange={(event) => setPrescriptionName(event.target.value)} />
                    </label>
                    <label className="pharmacy-field">
                      Phone *
                      <input required type="tel" maxLength={30} value={prescriptionPhone} onChange={(event) => setPrescriptionPhone(event.target.value)} />
                    </label>
                    <label className="pharmacy-field">
                      Delivery address *
                      <textarea required rows={3} maxLength={1000} value={prescriptionAddress} onChange={(event) => setPrescriptionAddress(event.target.value)} />
                    </label>
                    <label className="pharmacy-field">
                      Notes <span className="pharmacy-optional">(optional)</span>
                      <textarea rows={3} maxLength={1000} value={prescriptionNotes} onChange={(event) => setPrescriptionNotes(event.target.value)} placeholder="Add any details for the pharmacist" />
                    </label>
                    <label className="pharmacy-field pharmacy-prescription-file">
                      Prescription image or PDF *
                      <input
                        key={prescriptionFile?.name ?? "no-prescription-file"}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          setPrescriptionFile(file);
                          setPrescriptionError(file ? validateFile(file, PRESCRIPTION_FILE_TYPES, "Prescription") : "");
                        }}
                      />
                      <small>JPG, PNG, WebP or PDF · maximum 10 MB</small>
                      {prescriptionFile && (
                        <span className="pharmacy-file-name">
                          <FileText size={15} aria-hidden="true" />
                          {prescriptionFile.name}
                        </span>
                      )}
                    </label>
                  </div>
                  {!user?.id && <p className="pharmacy-error" role="alert">Sign in to submit a prescription request.</p>}
                  {prescriptionError && <p className="pharmacy-error" role="alert">{prescriptionError}</p>}
                  {prescriptionBusy && <p className="pharmacy-upload-status" role="status">Uploading prescription and sending your request…</p>}
                  <div className="pharmacy-prescription-actions">
                    <button className="pharmacy-secondary" type="button" onClick={returnToCatalog}>Cancel</button>
                    <button className="pharmacy-primary" type="submit" disabled={prescriptionBusy || !user?.id}>
                      {prescriptionBusy ? "Submitting…" : "Submit prescription"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="pharmacy-page-unavailable">
                <h2 id="pharmacy-prescription-upload-title">Pharmacy details unavailable</h2>
                <p>Return to nearby pharmacies and select a pharmacy before uploading a prescription.</p>
                <button className="pharmacy-primary" type="button" onClick={() => navigate("/pharmacy")}>Browse pharmacies</button>
              </div>
            )}
          </section>
        ) : tab === "browse" ? (
          <>
            {!isCatalogPage && <section className="pharmacy-panel pharmacy-location-panel" id="pharmacy-location" aria-labelledby="pharmacy-location-title">
              <div className="pharmacy-section-heading">
                <div>
                  <span className="pharmacy-eyebrow">STEP 1 · YOUR LOCATION</span>
                  <h2 id="pharmacy-location-title">Find pharmacies near you</h2>
                  <p>Use your current location or enter coordinates to search manually.</p>
                </div>
                <label className="pharmacy-radius">
                  Radius
                  <select value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
                    {[5, 10, 25, 50, 100, 200].map((value) => <option key={value} value={value}>{value} km</option>)}
                  </select>
                </label>
              </div>
              <button className="pharmacy-primary pharmacy-locate" type="button" disabled={findingLocation || loadingNearby} onClick={useBrowserLocation}>
                <MapPin size={17} aria-hidden="true" />
                {findingLocation ? "Requesting location…" : "Use my location"}
              </button>
              <span className="pharmacy-manual-label">Or enter coordinates manually</span>
              <form className="pharmacy-manual" onSubmit={(event) => void submitManualLocation(event)}>
                <label className="pharmacy-field">
                  Latitude
                  <input type="number" step="any" min="-90" max="90" required value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Latitude" />
                </label>
                <label className="pharmacy-field">
                  Longitude
                  <input type="number" step="any" min="-180" max="180" required value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Longitude" />
                </label>
                <button className="pharmacy-secondary" type="submit" disabled={loadingNearby}>{loadingNearby ? "Searching…" : "Search coordinates"}</button>
              </form>
              {locationError && <p className="pharmacy-error" role="alert">{locationError}</p>}
              {nearbyError && <p className="pharmacy-error" role="alert">{nearbyError}</p>}
              {loadingNearby && <p className="pharmacy-muted" role="status">Finding nearby pharmacies…</p>}
            </section>}

            {!isCatalogPage && pharmacies.length > 0 && (
              <section className="pharmacy-panel pharmacy-directory" aria-labelledby="pharmacy-results-title">
                <div className="pharmacy-section-heading">
                  <div><h2 id="pharmacy-results-title">Nearby pharmacies</h2><p>{pharmacies.length} result{pharmacies.length === 1 ? "" : "s"}</p></div>
                </div>
                <div className="pharmacy-directory-grid">
                  {pharmacies.map((pharmacy) => (
                    <article className={`pharmacy-store ${selected?.id === pharmacy.id ? "selected" : ""}`} key={pharmacy.id}>
                      {pharmacy.photoUrl
                        ? <img src={getPharmacyAssetUrl(pharmacy.photoUrl)} alt="" loading="lazy" />
                        : <span className="pharmacy-store-icon" aria-hidden="true"><Pill size={21} /></span>}
                      <div className="pharmacy-store-copy">
                        <h3>{pharmacy.pharmacyName}</h3>
                        <p>{[pharmacy.address, pharmacy.city, pharmacy.state, pharmacy.pincode].filter(Boolean).join(", ")}</p>
                        {pharmacy.phone && <a href={`tel:${pharmacy.phone}`}>{pharmacy.phone}</a>}
                        {pharmacy.email && <a href={`mailto:${pharmacy.email}`}>{pharmacy.email}</a>}
                        <span className="pharmacy-distance"><MapPin size={14} /> {pharmacy.distanceKm.toFixed(1)} km away</span>
                      </div>
                      <div className="pharmacy-store-actions">
                        <button className="pharmacy-secondary" type="button" aria-pressed={selected?.id === pharmacy.id} onClick={() => choosePharmacy(pharmacy)}>
                          {selected?.id === pharmacy.id ? "Selected" : "View medicines"}
                        </button>
                        <button className="pharmacy-secondary" type="button" onClick={() => openPrescription(pharmacy)}>
                          <FileText size={15} aria-hidden="true" /> Upload Prescription
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {!isCatalogPage && pharmacies.length === 0 && !loadingNearby && !nearbyError && (
              <div className="pharmacy-empty">
                <span className="pharmacy-empty-icon"><MapPin size={20} aria-hidden="true" /></span>
                <strong>Start with a location search</strong>
                <p>Nearby pharmacies will appear here when you share your location or enter coordinates.</p>
              </div>
            )}

            {isCatalogPage && !isCartPage && !canShowCatalog && (
              <section className="pharmacy-panel pharmacy-page-unavailable">
                <h2>Pharmacy details unavailable</h2>
                <p>Return to nearby pharmacies and select a pharmacy to view its medicine catalog.</p>
                <button className="pharmacy-primary" type="button" onClick={() => navigate("/pharmacy")}>Browse pharmacies</button>
              </section>
            )}

            {canShowCatalog && isCatalogPage && !isCartPage && (
              <>
                <section className="pharmacy-panel pharmacy-catalog-panel" aria-labelledby="pharmacy-catalog-title">
                  <div className="pharmacy-section-heading">
                    <div>
                      <span className="pharmacy-eyebrow">MEDICINE CATALOG</span>
                      <h2 id="pharmacy-catalog-title">{selected?.pharmacyName ?? cartPharmacySummary?.pharmacyName}</h2>
                      <p>{[selected?.address ?? cartPharmacySummary?.address, selected?.city ?? cartPharmacySummary?.city, selected?.state ?? cartPharmacySummary?.state].filter(Boolean).join(", ")}</p>
                    </div>
                  </div>
                  <div className="pharmacy-catalog-controls">
                    <label className="pharmacy-search">
                      <Search size={17} aria-hidden="true" />
                      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search medicines" aria-label="Search medicines" />
                    </label>
                    <label className="pharmacy-category">
                      <select aria-label="Filter medicines by category" value={category} onChange={(event) => setCategory(event.target.value)}>
                        {categories.map((value) => <option key={value}>{value}</option>)}
                      </select>
                    </label>
                  </div>
                  {productsError && <p className="pharmacy-error" role="alert">{productsError}</p>}
                  {productsError ? null : loadingProducts ? (
                    <p className="pharmacy-loading" role="status"><Pill size={18} aria-hidden="true" /> Loading medicines…</p>
                  ) : products.length === 0 ? (
                    <div className="pharmacy-empty">
                      <span className="pharmacy-empty-icon"><Pill size={20} aria-hidden="true" /></span>
                      <strong>No active products listed</strong>
                      <p>This pharmacy has no active products in its catalog right now.</p>
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="pharmacy-empty">
                      <span className="pharmacy-empty-icon"><Search size={20} aria-hidden="true" /></span>
                      <strong>No matching medicines</strong>
                      <p>Try another search term or choose a different category.</p>
                    </div>
                  ) : (
                    <div className="pharmacy-product-grid">
                      {filteredProducts.map((product) => {
                          const quantity = cart.find((entry) => entry.product.id === product.id)?.quantity ?? 0;
                          const outOfStock = product.stockQuantity < 1;
                          return (
                            <article className={`pharmacy-product ${outOfStock ? "out-of-stock" : ""}`} key={product.id}>
                              {product.imageUrl
                                ? <img src={getPharmacyAssetUrl(product.imageUrl)} alt={product.name} loading="lazy" />
                                : <span className="pharmacy-product-placeholder" aria-hidden="true"><Pill size={30} /></span>}
                              <div className="pharmacy-product-copy">
                                {product.category && <span className="pharmacy-tag">{product.category}</span>}
                                <h3>{product.name}</h3>
                                {product.description && <p>{product.description}</p>}
                                <strong>{product.showPrice ? currency(product.price) : "Price not available online"}</strong>
                                <span className={outOfStock ? "pharmacy-stock out" : "pharmacy-stock"}>
                                  {outOfStock ? "Out of stock" : `${product.stockQuantity} in stock`}
                                </span>
                              </div>
                              <button className="pharmacy-secondary pharmacy-add" type="button" disabled={outOfStock || !product.showPrice} onClick={() => addToCart(product)}>
                                {!product.showPrice ? "Price unavailable" : quantity ? `Add more (${quantity})` : "Add to cart"}
                              </button>
                            </article>
                          );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {isCartPage && (cartPharmacyId === pharmacyId || selected?.id === pharmacyId) && (
              <>
                <section className="pharmacy-panel pharmacy-cart-page-heading">
                  <span className="pharmacy-eyebrow">YOUR CART</span>
                  <h2>Review your order</h2>
                  <p>{cartPharmacySummary?.pharmacyName ?? selected?.pharmacyName ?? "Selected pharmacy"}</p>
                </section>
                <section className="pharmacy-workflows">
                  <div className="pharmacy-panel" id="pharmacy-cart">
                    <h2 className="pharmacy-subheading"><ShoppingCart size={19} /> Your cart</h2>
                    {cart.length === 0 ? (
                      <div className="pharmacy-empty pharmacy-cart-empty">
                        <span className="pharmacy-empty-icon"><ShoppingCart size={20} aria-hidden="true" /></span>
                        <strong>Your cart is empty</strong>
                        <p>Add priced, in-stock products from this pharmacy to continue.</p>
                        <button className="pharmacy-secondary" type="button" onClick={openCatalog}>Browse medicines</button>
                      </div>
                    ) : (
                      <>
                        <p className="pharmacy-step-label">ORDER REVIEW</p>
                        <div className="pharmacy-cart-list">
                          {cart.map(({ product, quantity }) => (
                            <div className="pharmacy-cart-row" key={product.id}>
                              <div><strong>{product.name}</strong><span>{currency(product.price)} each</span></div>
                              <div className="pharmacy-quantity">
                                <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => setCartQuantity(product.id, quantity - 1)}><Minus size={14} /></button>
                                {quantity}
                                <button type="button" aria-label={`Add one ${product.name}`} disabled={quantity >= product.stockQuantity} onClick={() => setCartQuantity(product.id, quantity + 1)}><Plus size={14} /></button>
                              </div>
                              <strong>{currency(product.price * quantity)}</strong>
                              <button
                                className="pharmacy-remove-item"
                                type="button"
                                aria-label={`Remove ${product.name} from cart`}
                                onClick={() => setCartQuantity(product.id, 0)}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <p className="pharmacy-total"><span>Order total</span><strong>{currency(cartTotal)}</strong></p>
                        <button className="pharmacy-primary pharmacy-proceed" type="button" onClick={scrollToCheckout}>
                          Proceed to Checkout
                        </button>
                        <h3 className="pharmacy-form-section-title" id="pharmacy-checkout-section">Delivery details</h3>
                        <div className="pharmacy-fields">
                          <label className="pharmacy-field">Patient name *<input required maxLength={120} value={patientName} onChange={(event) => setPatientName(event.target.value)} /></label>
                          <label className="pharmacy-field">Phone *<input required type="tel" maxLength={30} value={patientPhone} onChange={(event) => setPatientPhone(event.target.value)} /></label>
                          <label className="pharmacy-field">Delivery address *<textarea required rows={3} maxLength={1000} value={address} onChange={(event) => setAddress(event.target.value)} /></label>
                          <label className="pharmacy-field">Notes <span className="pharmacy-optional">(optional)</span><textarea rows={2} maxLength={1000} value={orderNotes} onChange={(event) => setOrderNotes(event.target.value)} /></label>
                        </div>
                        {checkoutError && <p className="pharmacy-error" role="alert">{checkoutError}</p>}
                        {selected && selected.id === pharmacyId ? (
                          <PaymentForm
                            key={selected.id}
                            pharmacy={selected}
                            amount={cartTotal}
                            buttonLabel="Submit order with payment screenshot"
                            busy={orderBusy}
                            onSubmit={async (method, screenshot, reference) => {
                              if (!patientName.trim() || !patientPhone.trim() || !address.trim()) {
                                throw new Error("Enter the patient name, phone and delivery address.");
                              }
                              await submitOrder(method, screenshot, reference);
                            }}
                          />
                        ) : (
                          <p className="pharmacy-muted pharmacy-payment-restoration">
                            Your cart was restored. Return to Nearby pharmacies, choose this pharmacy again, then return to checkout to load its current payment options.
                          </p>
                        )}
                      </>
                    )}
                  </div>

                </section>
              </>
            )}
          </>
        ) : (
          <section className="pharmacy-activity" aria-labelledby="pharmacy-activity-title">
            <div className="pharmacy-section-heading">
              <div><h2 id="pharmacy-activity-title">My Pharmacy orders & requests</h2><p>Payment, quotation and delivery updates for your account.</p></div>
              <button className="pharmacy-secondary" type="button" disabled={loadingActivity} onClick={() => void refreshActivity()}>
                <RefreshCw size={15} /> {loadingActivity ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            {!user?.id && <p className="pharmacy-error" role="alert">Sign in to view your Pharmacy activity.</p>}
            {activityError && <p className="pharmacy-error" role="alert">{activityError}</p>}
            {loadingActivity ? <p className="pharmacy-muted" role="status">Loading your activity…</p> : (
              <>
                <div className="pharmacy-history">
                  <section className="pharmacy-panel" aria-labelledby="pharmacy-orders-title">
                    <h3 className="pharmacy-subheading" id="pharmacy-orders-title"><ShoppingCart size={18} /> Product orders</h3>
                    {orders.length === 0 ? (
                      <div className="pharmacy-empty">
                        <span className="pharmacy-empty-icon"><ShoppingCart size={20} aria-hidden="true" /></span>
                        <strong>No product orders yet</strong>
                        <p>Your submitted orders will appear here with their payment and delivery updates.</p>
                      </div>
                    ) : orders.map((order) => {
                      const orderPharmacy = pharmacies.find((item) => item.id === order.pharmacyId);
                      return (
                        <article className="pharmacy-record" key={order.id}>
                          <div className="pharmacy-record-heading">
                            <div><h4>{getPharmacyName(order.pharmacyId)}</h4><span>{dateLabel(order.createdAt)}</span></div>
                            <span className={`pharmacy-status status-${order.status}`}>{order.status.replaceAll("_", " ")}</span>
                          </div>
                          <ul className="pharmacy-record-items">{order.items.map((item) => <li key={item.product_id}><span>{item.name} × {item.qty}</span><strong>{currency(item.price * item.qty)}</strong></li>)}</ul>
                          <p className="pharmacy-record-total">Total <strong>{currency(order.totalAmount)}</strong><span>· {order.paymentMethod.toUpperCase()}</span></p>
                          <p className="pharmacy-muted">{order.deliveryAddress}</p>
                          {order.paymentRejectionReason && <p className="pharmacy-error">Payment rejected: {order.paymentRejectionReason}</p>}
                          {order.deliveryPartnerName && <p className="pharmacy-delivery"><Truck size={15} /> {order.deliveryPartnerName}{order.deliveryPartnerPhone && <> · <a href={`tel:${order.deliveryPartnerPhone}`}>{order.deliveryPartnerPhone}</a></>}{order.deliveryEtaMinutes !== null && <> · ETA {order.deliveryEtaMinutes} min</>}</p>}
                          {order.confirmationNote && <p className="pharmacy-muted">{order.confirmationNote}</p>}
                          {order.status === "payment_rejected" && (orderPharmacy ? (
                            <PaymentForm
                              key={order.id}
                              pharmacy={orderPharmacy}
                              amount={order.totalAmount}
                              buttonLabel="Resubmit payment screenshot"
                              busy={paymentBusyId === order.id}
                              onSubmit={(method, screenshot, reference) => resubmitOrderPayment(order, method, screenshot, reference)}
                            />
                          ) : <p className="pharmacy-muted">Search nearby pharmacies and select this pharmacy to load its payment details before resubmitting.</p>)}
                        </article>
                      );
                    })}
                  </section>

                  <section className="pharmacy-panel" aria-labelledby="pharmacy-prescriptions-title">
                    <h3 className="pharmacy-subheading" id="pharmacy-prescriptions-title"><ClipboardList size={18} /> Prescription requests</h3>
                    {prescriptions.length === 0 ? (
                      <div className="pharmacy-empty">
                        <span className="pharmacy-empty-icon"><ClipboardList size={20} aria-hidden="true" /></span>
                        <strong>No prescription requests yet</strong>
                        <p>Prescription reviews and quotations will appear here.</p>
                      </div>
                    ) : prescriptions.map((prescription) => {
                      const rxPharmacy = pharmacies.find((item) => item.id === prescription.pharmacyId);
                      const canPay = prescription.status === "quoted" || prescription.status === "payment_rejected";
                      return (
                        <article className="pharmacy-record" key={prescription.id}>
                          <div className="pharmacy-record-heading">
                            <div><h4>{getPharmacyName(prescription.pharmacyId)}</h4><span>{dateLabel(prescription.createdAt)}</span></div>
                            <span className={`pharmacy-status status-${prescription.status}`}>{prescription.status.replaceAll("_", " ")}</span>
                          </div>
                          <p className="pharmacy-muted">Patient: {prescription.patientName || "—"}{prescription.deliveryAddress && ` · ${prescription.deliveryAddress}`}</p>
                          {prescription.availabilityStatus && <p className="pharmacy-availability">Availability: {prescription.availabilityStatus === "all_available" ? "All medicines available" : "Some medicines available"}</p>}
                          {prescription.medicineItems.length > 0 && <ul className="pharmacy-record-items">{prescription.medicineItems.map((item) => <li key={item.id}><span>{item.name} · {item.qty} · {item.available ? "Available" : "Unavailable"}</span><strong>{currency(item.price)}</strong></li>)}</ul>}
                          {prescription.totalAmount !== null && <p className="pharmacy-record-total">Quoted total <strong>{currency(prescription.totalAmount)}</strong></p>}
                          {prescription.pharmacyNote && <p className="pharmacy-muted">{prescription.pharmacyNote}</p>}
                          {prescription.paymentRejectionReason && <p className="pharmacy-error">Payment rejected: {prescription.paymentRejectionReason}</p>}
                          {prescription.deliveryPartnerName && <p className="pharmacy-delivery"><Truck size={15} /> {prescription.deliveryPartnerName}{prescription.deliveryPartnerPhone && <> · <a href={`tel:${prescription.deliveryPartnerPhone}`}>{prescription.deliveryPartnerPhone}</a></>}{prescription.deliveryEtaMinutes !== null && <> · ETA {prescription.deliveryEtaMinutes} min</>}</p>}
                          {prescription.confirmationNote && <p className="pharmacy-muted">{prescription.confirmationNote}</p>}
                          {canPay && prescription.totalAmount !== null && (rxPharmacy ? (
                            <PaymentForm
                              key={prescription.id}
                              pharmacy={rxPharmacy}
                              amount={prescription.totalAmount}
                              buttonLabel="Submit payment screenshot"
                              busy={paymentBusyId === prescription.id}
                              onSubmit={(method, screenshot, reference) => handlePrescriptionPayment(prescription, method, screenshot, reference)}
                            />
                          ) : <p className="pharmacy-muted">Select this pharmacy from Nearby pharmacies to load payment details before submitting.</p>)}
                        </article>
                      );
                    })}
                  </section>
                </div>

              </>
            )}
          </section>
        )}
        {isCatalogPage && !isCartPage && canShowCatalog && cartPharmacyId === pharmacyId && cart.length > 0 && (
          <aside className="pharmacy-cart-bar" aria-label="Cart summary">
            <div className="pharmacy-cart-bar-summary">
              <span className="pharmacy-cart-bar-label">Your cart</span>
              <strong>{cart.length} {cart.length === 1 ? "item" : "items"}</strong>
              <span>{cartTotalQuantity} {cartTotalQuantity === 1 ? "unit" : "units"}</span>
              <strong>{currency(cartTotal)}</strong>
            </div>
            <button className="pharmacy-primary" type="button" onClick={openCart}>
              <ShoppingCart size={17} aria-hidden="true" /> Go to Cart / Checkout
            </button>
          </aside>
        )}
      </main>
      <style>{`
        .pharmacy-page {
          --pharmacy-ink: #192d20;
          --pharmacy-muted: #718078;
          --pharmacy-teal: var(--alakart-primary-green);
          --pharmacy-teal-dark: var(--alakart-primary-green-hover);
          --pharmacy-teal-soft: var(--alakart-primary-green-soft);
          --pharmacy-line: #dce7df;
          min-height: 100vh;
          overflow-x: clip;
          background: #edf3ee;
          color: var(--pharmacy-ink);
          font-family: Inter, Arial, sans-serif;
        }
        .pharmacy-content {
          width: min(calc(100% - 48px), 1220px);
          max-width: 100%;
          margin: 0 auto;
          padding: 24px 0 64px;
        }
        .pharmacy-has-cart { padding-bottom: 132px; }
        .pharmacy-catalog-page { padding-top: 32px; }
        .pharmacy-cart-page { max-width: 900px; padding-top: 32px; }
        .pharmacy-cart-page-heading { margin-top: 20px; }
        .pharmacy-cart-page-heading h2 { margin: 7px 0 5px; color: var(--pharmacy-ink); font-size: 22px; }
        .pharmacy-cart-page-heading p { margin: 0; color: var(--pharmacy-muted); font-size: 13px; line-height: 1.6; }
        .pharmacy-cart-bar {
          position: fixed;
          z-index: 20;
          right: 50%;
          bottom: max(14px, env(safe-area-inset-bottom));
          width: min(calc(100% - 32px), 880px);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          padding: 13px 15px 13px 20px;
          transform: translateX(50%);
          border: 1px solid #dce7df;
          border-radius: 18px;
          background: rgba(255,255,255,.97);
          box-shadow: 0 8px 30px rgba(22, 68, 42, .12);
          backdrop-filter: blur(12px);
        }
        .pharmacy-cart-bar-summary { min-width: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; color: #5e7264; font-size: 11px; }
        .pharmacy-cart-bar-summary strong { color: #193b29; font-size: 12px; }
        .pharmacy-cart-bar-summary strong:last-child { color: var(--alakart-primary-green); font-size: 15px; }
        .pharmacy-cart-bar-label { color: #205b35; font-weight: 800; text-transform: uppercase; letter-spacing: .5px; }
        .pharmacy-cart-bar .pharmacy-primary { min-height: 43px; flex: 0 0 auto; padding-inline: 18px; }
        .pharmacy-page-unavailable { margin-top: 20px; text-align: center; }
        .pharmacy-page-unavailable h2 { margin: 0 0 8px; color: var(--pharmacy-ink); font-size: 19px; }
        .pharmacy-page-unavailable p { margin: 0 0 18px; color: var(--pharmacy-muted); font-size: 13px; line-height: 1.6; }
        .pharmacy-back,
        .pharmacy-primary,
        .pharmacy-secondary {
          min-height: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 16px;
          border: 1px solid transparent;
          border-radius: 13px;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .16s ease, border-color .16s ease;
        }
        .pharmacy-page-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
        .pharmacy-back {
          min-height: 38px;
          padding: 8px 11px;
          border-color: var(--pharmacy-line);
          background: #fff;
          color: #193b29;
        }
        .pharmacy-back:hover { background: #e8f0ea; }
        .pharmacy-primary { background: var(--pharmacy-teal); color: #fff; }
        .pharmacy-primary:hover:not(:disabled) { background: var(--pharmacy-teal-dark); }
        .pharmacy-secondary {
          border-color: var(--alakart-primary-green-border);
          background: #f4f8f5;
          color: #205b35;
        }
        .pharmacy-secondary:hover:not(:disabled) { border-color: #a9c2ad; background: #e8f0ea; }
        .pharmacy-primary:disabled,
        .pharmacy-secondary:disabled { opacity: .55; cursor: not-allowed; }
        .pharmacy-hero {
          min-height: 320px;
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(300px, .9fr);
          align-items: center;
          gap: 36px;
          margin: 24px 0 22px;
          padding: clamp(26px, 4vw, 44px);
          overflow: hidden;
          border: 1px solid #e1eadb;
          border-radius: 22px;
          background: #e8f0ea;
        }
        .pharmacy-hero-copy { max-width: 590px; }
        .pharmacy-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: var(--alakart-primary-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }
        .pharmacy-hero h1 {
          max-width: 560px;
          margin: 13px 0 11px;
          color: #173d2b;
          font-size: clamp(32px, 4.1vw, 46px);
          font-weight: 760;
          letter-spacing: -1.3px;
          line-height: 1.1;
        }
        .pharmacy-hero-copy > p {
          max-width: 510px;
          margin: 0;
          color: #66776c;
          font-size: 15px;
          line-height: 1.7;
        }
        .pharmacy-hero-link {
          width: fit-content;
          min-height: 46px;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          margin-top: 23px;
          padding: 0 17px;
          border-radius: 13px;
          background: var(--pharmacy-teal);
          color: white;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
        }
        .pharmacy-hero-link:hover { background: var(--pharmacy-teal-dark); }
        .pharmacy-hero-note {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 18px;
          color: #4f6b55;
          font-size: 11px;
          font-weight: 650;
        }
        .pharmacy-hero-visual {
          min-width: 0;
          height: 250px;
          position: relative;
          overflow: hidden;
          border: 1px solid #dce7df;
          border-radius: 17px;
          background: #e8f0ea;
        }
        .pharmacy-hero-visual img {
          width: 100%;
          height: 100%;
          display: block;
          object-fit: cover;
          object-position: 58% center;
        }
        .pharmacy-hero-caption {
          position: absolute;
          right: 12px;
          bottom: 12px;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 12px;
          border: 1px solid rgba(255,255,255,.6);
          border-radius: 10px;
          background: rgba(255,255,255,.95);
          color: #193b29;
          font-size: 11px;
          font-weight: 700;
        }
        .pharmacy-tabs {
          display: flex;
          gap: 7px;
          margin-bottom: 19px;
          padding: 5px;
          border: 1px solid var(--pharmacy-line);
          border-radius: 13px;
          background: #fff;
        }
        .pharmacy-tabs button {
          min-height: 41px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 15px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: #68786c;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .pharmacy-tabs button.active { background: #e8f0ea; color: #205b35; }
        .pharmacy-panel {
          min-width: 0;
          margin-bottom: 18px;
          padding: 23px;
          border: 1px solid var(--pharmacy-line);
          border-radius: 20px;
          background: #fff;
          box-shadow: 0 7px 22px rgba(20, 70, 43, .045);
        }
        .pharmacy-location-panel { padding: 23px 25px; }
        .pharmacy-section-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 17px;
        }
        .pharmacy-section-heading h2 {
          margin: 6px 0 5px;
          color: var(--pharmacy-ink);
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -.25px;
        }
        .pharmacy-section-heading p { margin: 0; color: var(--pharmacy-muted); font-size: 12px; line-height: 1.6; }
        .pharmacy-radius,
        .pharmacy-category {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #526457;
          font-size: 12px;
          font-weight: 700;
        }
        .pharmacy-radius select,
        .pharmacy-category select {
          min-height: 42px;
          padding: 0 32px 0 11px;
          border: 1px solid var(--pharmacy-line);
          border-radius: 9px;
          background: #fff;
          color: #193b29;
          font: inherit;
          font-size: 12px;
        }
        .pharmacy-locate { margin-bottom: 16px; }
        .pharmacy-manual-label {
          display: block;
          margin: 0 0 10px;
          color: #77888d;
          font-size: 11px;
          font-weight: 650;
        }
        .pharmacy-manual {
          display: grid;
          grid-template-columns: minmax(140px, 220px) minmax(140px, 220px) auto;
          align-items: end;
          gap: 11px;
          padding-top: 15px;
          border-top: 1px solid #e8eee8;
        }
        .pharmacy-field {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 7px;
          color: #405a45;
          font-size: 11px;
          font-weight: 700;
        }
        .pharmacy-field input,
        .pharmacy-field textarea {
          width: 100%;
          min-height: 43px;
          padding: 10px 11px;
          border: 1px solid #d6e1d8;
          border-radius: 9px;
          background: #fff;
          color: #193b29;
          font: inherit;
          font-size: 13px;
          font-weight: 450;
          resize: vertical;
        }
        .pharmacy-field input::placeholder { color: #91a0a4; }
        .pharmacy-field input[type="file"] { min-height: auto; padding: 9px; font-size: 12px; }
        .pharmacy-field small { color: #798b90; font-size: 10px; font-weight: 400; }
        .pharmacy-file-name {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 7px;
          overflow-wrap: anywhere;
          padding: 8px 10px;
          border: 1px solid #dce7df;
          border-radius: 8px;
          background: #f4f8f5;
          color: #355b3d;
          font-size: 11px;
          font-weight: 600;
        }
        .pharmacy-file-name svg { flex: 0 0 auto; }
        .pharmacy-upload-status {
          margin: 0;
          padding: 10px 12px;
          border-radius: 9px;
          background: #e8f0ea;
          color: #285a35;
          font-size: 11px;
          line-height: 1.5;
        }
        .pharmacy-optional { color: #809095; font-weight: 450; }
        .pharmacy-field :focus-visible,
        .pharmacy-radius select:focus-visible,
        .pharmacy-category select:focus-visible,
        .pharmacy-search input:focus-visible {
          outline: 3px solid rgba(12, 66, 32, .2);
          outline-offset: 2px;
        }
        .pharmacy-error { margin: 8px 0 0; color: #a33c3c; font-size: 12px; line-height: 1.55; }
        .pharmacy-success { display: flex; align-items: center; gap: 7px; margin: 0; color: #287044; font-size: 12px; font-weight: 700; }
        .pharmacy-message {
          margin: 0 0 15px;
          padding: 12px 14px;
          border: 1px solid #cfe2d2;
          border-radius: 10px;
          background: #edf5ef;
        }
        .pharmacy-muted { margin: 0; color: var(--pharmacy-muted); font-size: 12px; line-height: 1.65; }
        .pharmacy-loading {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0;
          padding: 20px 0;
          color: #5e7264;
          font-size: 13px;
        }
        .pharmacy-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          margin: 0 0 18px;
          padding: 27px 20px;
          border: 1px dashed #cbd9ce;
          border-radius: 16px;
          background: #fbfdfb;
          color: #65756a;
          font-size: 12px;
          text-align: center;
        }
        .pharmacy-empty strong { color: #193b29; font-size: 13px; }
        .pharmacy-empty p { max-width: 460px; margin: 0; line-height: 1.55; }
        .pharmacy-empty-icon {
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          margin-bottom: 2px;
          border-radius: 12px;
          background: #e8f0ea;
          color: #205b35;
        }
        .pharmacy-directory-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .pharmacy-store {
          min-width: 0;
          display: grid;
          grid-template-columns: 58px minmax(0, 1fr) auto;
          align-items: center;
          gap: 13px;
          padding: 15px;
          border: 1px solid #e2ebe5;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 4px 14px rgba(20, 70, 43, .04);
        }
        .pharmacy-store.selected { border-color: #a9c8ae; background: #f4f9f5; }
        .pharmacy-store > img,
        .pharmacy-store-icon { width: 58px; height: 58px; border-radius: 11px; object-fit: cover; }
        .pharmacy-store-icon { display: grid; place-items: center; background: #e8f0ea; color: #205b35; }
        .pharmacy-store-copy { min-width: 0; display: grid; gap: 4px; }
        .pharmacy-store-copy h3 { margin: 0; color: #193b29; font-size: 13px; font-weight: 750; }
        .pharmacy-store-copy p,
        .pharmacy-store-copy a {
          overflow-wrap: anywhere;
          margin: 0;
          color: #66776c;
          font-size: 11px;
          line-height: 1.5;
          text-decoration: none;
        }
        .pharmacy-store-copy a { color: #205b35; }
        .pharmacy-distance { display: inline-flex; align-items: center; gap: 4px; margin-top: 3px; color: #347044; font-size: 10px; font-weight: 750; }
        .pharmacy-store-actions { min-width: 145px; display: grid; justify-items: stretch; gap: 5px; }
        .pharmacy-store-actions .pharmacy-secondary { width: 100%; }
        .pharmacy-catalog-panel { scroll-margin-top: 95px; }
        .pharmacy-catalog-controls { display: flex; align-items: center; justify-content: space-between; gap: 13px; margin: 17px 0; }
        .pharmacy-search {
          width: min(100%, 510px);
          min-height: 46px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 13px;
          border: 1px solid #d6e1d8;
          border-radius: 10px;
          background: #fff;
          color: #728078;
        }
        .pharmacy-search input { width: 100%; height: 44px; border: 0; outline: 0; background: transparent; color: #193b29; font: inherit; font-size: 13px; }
        .pharmacy-product-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .pharmacy-product {
          min-width: 0;
          min-height: 355px;
          display: grid;
          grid-template-rows: 158px 1fr auto;
          overflow: hidden;
          border: 1px solid #e2ebe5;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 4px 14px rgba(20, 70, 43, .04);
        }
        .pharmacy-product > img,
        .pharmacy-product-placeholder {
          width: 100%;
          height: 158px;
          display: grid;
          place-items: center;
          object-fit: contain;
          background: #f2f7f3;
        }
        .pharmacy-product-placeholder { color: #7aa084; }
        .pharmacy-product.out-of-stock { background: #fafbfb; }
        .pharmacy-product.out-of-stock > img { opacity: .65; }
        .pharmacy-product-copy {
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 7px;
          padding: 13px 14px 11px;
        }
        .pharmacy-tag { padding: 4px 7px; border-radius: 6px; background: #e8f0ea; color: #347044; font-size: 9px; font-weight: 750; }
        .pharmacy-product-copy h3 { margin: 0; color: #193b29; font-size: 13px; font-weight: 750; line-height: 1.4; overflow-wrap: anywhere; }
        .pharmacy-product-copy p { margin: 0; color: #6c7b70; font-size: 11px; line-height: 1.5; }
        .pharmacy-product-copy strong { margin-top: auto; padding-top: 5px; color: #205b35; font-size: 15px; font-weight: 750; }
        .pharmacy-stock { display: inline-flex; align-items: center; gap: 5px; color: #367352; font-size: 10px; font-weight: 700; }
        .pharmacy-stock.out { color: #a04b4b; }
        .pharmacy-add { width: calc(100% - 26px); margin: 0 13px 13px; }
        .pharmacy-workflows { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 17px; }
        .pharmacy-history { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, .92fr); align-items: start; gap: 17px; }
        .pharmacy-subheading { display: flex; align-items: center; gap: 9px; margin: 0 0 15px; color: #193b29; font-size: 16px; font-weight: 750; }
        .pharmacy-fields { display: grid; gap: 12px; margin-top: 14px; }
        .pharmacy-prescription-page { max-width: 860px; margin: 20px auto; }
        .pharmacy-prescription-form { display: grid; gap: 15px; }
        .pharmacy-prescription-form .pharmacy-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 0; }
        .pharmacy-prescription-form .pharmacy-field:nth-child(n+3) { grid-column: 1 / -1; }
        .pharmacy-prescription-pharmacy { display: flex; align-items: center; gap: 11px; padding: 12px; border: 1px solid #dce7df; border-radius: 11px; background: #f4f8f5; }
        .pharmacy-prescription-pharmacy .pharmacy-empty-icon { flex: 0 0 auto; margin: 0; }
        .pharmacy-prescription-pharmacy > div { min-width: 0; display: grid; gap: 4px; }
        .pharmacy-prescription-pharmacy strong { color: #193b29; font-size: 12px; }
        .pharmacy-prescription-pharmacy span:not(.pharmacy-empty-icon) { color: #66776c; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
        .pharmacy-prescription-actions { display: flex; justify-content: flex-end; gap: 9px; padding-top: 14px; border-top: 1px solid #edf2f2; }
        .pharmacy-prescription-actions .pharmacy-secondary { background: #fff; }
        .pharmacy-cart-list { display: grid; gap: 2px; }
        .pharmacy-step-label { margin: 0 0 7px; color: #53715a; font-size: 9px; font-weight: 800; letter-spacing: 1px; }
        .pharmacy-cart-row {
          min-width: 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto 34px;
          align-items: center;
          gap: 12px;
          padding: 11px 0;
          border-bottom: 1px solid #e8eee8;
          font-size: 11px;
        }
        .pharmacy-cart-row > div:first-child { min-width: 0; display: grid; gap: 4px; }
        .pharmacy-cart-row > div:first-child strong { color: #294631; overflow-wrap: anywhere; }
        .pharmacy-cart-row > div:first-child span { color: #728078; }
        .pharmacy-cart-row > strong { color: #294631; white-space: nowrap; }
        .pharmacy-remove-item {
          width: 31px;
          height: 31px;
          display: grid;
          place-items: center;
          border: 1px solid #e8dadd;
          border-radius: 8px;
          background: #fff;
          color: #a64e5c;
          cursor: pointer;
        }
        .pharmacy-remove-item:hover { background: #fff4f5; }
        .pharmacy-proceed { width: 100%; margin: 0 0 18px; }
        #pharmacy-checkout-section { scroll-margin-top: 24px; }
        .pharmacy-quantity { display: inline-flex; align-items: center; gap: 8px; color: #294631; font-size: 12px; font-weight: 700; }
        .pharmacy-quantity button {
          width: 29px;
          height: 29px;
          display: grid;
          place-items: center;
          border: 1px solid #d6e1d8;
          border-radius: 8px;
          background: #fff;
          color: #205b35;
          cursor: pointer;
        }
        .pharmacy-quantity button:disabled { opacity: .45; cursor: not-allowed; }
        .pharmacy-total {
          display: flex;
          justify-content: space-between;
          margin: 14px 0 17px;
          padding: 13px 0;
          border-block: 1px solid #e1e9e2;
          color: #405a45;
          font-size: 13px;
        }
        .pharmacy-total strong { color: #193b29; font-size: 17px; }
        .pharmacy-form-section-title { margin: 3px 0 -2px; color: #284b32; font-size: 13px; font-weight: 750; }
        .pharmacy-payment-form { display: grid; gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid #e4ecec; }
        .pharmacy-payment-form h3 { margin: 0; color: #1d442a; font-size: 14px; font-weight: 750; }
        .pharmacy-methods { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; border: 0; }
        .pharmacy-methods legend { width: 100%; margin-bottom: 2px; color: #637980; font-size: 11px; font-weight: 700; }
        .pharmacy-methods label { display: inline-flex; align-items: center; gap: 7px; padding: 8px 10px; border: 1px solid #dce7df; border-radius: 8px; color: #526457; font-size: 11px; cursor: pointer; }
        .pharmacy-methods label:has(input:checked) { border-color: #9eba9f; background: #e8f0ea; color: #205b35; }
        .pharmacy-payment-details { margin: 0; padding: 12px; border: 1px solid #dce7df; border-radius: 9px; background: #f4f8f5; color: #5e7264; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere; }
        .pharmacy-payment-details strong { color: #205b35; }
        .pharmacy-qr { display: block; width: 142px; height: 142px; margin-top: 9px; border: 1px solid #e1eaea; border-radius: 8px; object-fit: contain; background: #fff; }
        .pharmacy-bank { display: grid; grid-template-columns: minmax(95px, auto) minmax(0, 1fr); gap: 5px 12px; }
        .pharmacy-bank dt { color: #71848a; }
        .pharmacy-bank dd { min-width: 0; margin: 0; color: #294631; font-weight: 700; overflow-wrap: anywhere; }
        .pharmacy-record { min-width: 0; margin-top: 11px; padding: 15px; border: 1px solid #e2ebe5; border-radius: 16px; background: #fff; }
        .pharmacy-record-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
        .pharmacy-record-heading h4 { margin: 0 0 4px; color: #193b29; font-size: 12px; font-weight: 750; overflow-wrap: anywhere; }
        .pharmacy-record-heading span:not(.pharmacy-status) { color: #819196; font-size: 10px; }
        .pharmacy-status { display: inline-flex; flex: 0 0 auto; padding: 5px 8px; border-radius: 999px; background: #edf3ee; color: #526457; font-size: 9px; font-weight: 750; text-transform: capitalize; }
        .pharmacy-status.status-payment_submitted,
        .pharmacy-status.status-quoted { background: #eef5ff; color: #3c6391; }
        .pharmacy-status.status-payment_rejected,
        .pharmacy-status.status-rejected { background: #fff0ef; color: #a0443f; }
        .pharmacy-status.status-packing_pending { background: #fff6e8; color: #91651f; }
        .pharmacy-status.status-out_for_delivery { background: #eaf5fb; color: #326d8b; }
        .pharmacy-status.status-completed,
        .pharmacy-status.status-delivered { background: #edf7f0; color: #32704d; }
        .pharmacy-status.status-cancelled { background: #f1f2f3; color: #68777c; }
        .pharmacy-record-items { display: grid; gap: 7px; margin: 12px 0; padding: 0; list-style: none; }
        .pharmacy-record-items li { display: flex; justify-content: space-between; gap: 10px; color: #5e7264; font-size: 10px; line-height: 1.5; }
        .pharmacy-record-items li span { overflow-wrap: anywhere; }
        .pharmacy-record-items li strong { color: #355b3d; white-space: nowrap; }
        .pharmacy-record-total { display: flex; align-items: center; gap: 6px; color: #526457; font-size: 11px; }
        .pharmacy-record-total strong { color: #205b35; }
        .pharmacy-record-total span { color: #7b8c90; }
        .pharmacy-availability { color: #347044; font-size: 10px; font-weight: 700; }
        .pharmacy-delivery { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; color: #346d89; font-size: 10px; }
        .pharmacy-delivery a { color: inherit; }
        .pharmacy-record > .pharmacy-muted { margin-top: 7px; overflow-wrap: anywhere; }
        .pharmacy-record > .pharmacy-error { padding: 9px 10px; border-radius: 8px; background: #fff5f4; }
        .pharmacy-success,
        .pharmacy-message { display: flex; align-items: center; gap: 7px; color: #287044; font-size: 12px; font-weight: 700; }
        .pharmacy-message { margin-bottom: 15px; padding: 12px 14px; border: 1px solid #cfe2d2; border-radius: 12px; background: #edf5ef; }
        .pharmacy-back:focus-visible,
        .pharmacy-tabs button:focus-visible,
        .pharmacy-primary:focus-visible,
        .pharmacy-secondary:focus-visible,
        .pharmacy-hero-link:focus-visible,
        .pharmacy-quantity button:focus-visible { outline: 3px solid rgba(12, 66, 32, .25); outline-offset: 3px; }
        @media (max-width: 1080px) {
          .pharmacy-product-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .pharmacy-directory-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 900px) {
          .pharmacy-hero { grid-template-columns: minmax(0, 1.1fr) minmax(240px, .9fr); gap: 24px; }
          .pharmacy-hero-visual { height: 225px; }
          .pharmacy-product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .pharmacy-workflows,
          .pharmacy-history { grid-template-columns: 1fr; }
        }
        @media (max-width: 640px) {
          .pharmacy-content { width: calc(100% - 28px); padding: 17px 0 40px; }
          .pharmacy-has-cart { padding-bottom: 150px; }
          .pharmacy-catalog-page,
          .pharmacy-cart-page { padding-top: 22px; }
          .pharmacy-hero { grid-template-columns: 1fr; gap: 19px; margin: 18px 0; padding: 23px; border-radius: 17px; }
          .pharmacy-hero h1 { max-width: 430px; margin: 10px 0 8px; font-size: clamp(29px, 8vw, 36px); letter-spacing: -.8px; }
          .pharmacy-hero-copy > p { font-size: 13px; }
          .pharmacy-hero-link { min-height: 43px; margin-top: 17px; }
          .pharmacy-hero-note { margin-top: 13px; }
          .pharmacy-hero-visual { height: 180px; }
          .pharmacy-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
          .pharmacy-tabs button { min-width: 0; padding: 0 6px; font-size: 10px; }
          .pharmacy-tabs button svg { flex: 0 0 auto; }
          .pharmacy-panel { padding: 16px; border-radius: 14px; }
          .pharmacy-section-heading { align-items: stretch; flex-direction: column; gap: 12px; }
          .pharmacy-section-heading > div { min-width: 0; }
          .pharmacy-section-heading h2 { font-size: 17px; }
          .pharmacy-radius { width: 100%; justify-content: space-between; }
          .pharmacy-radius select { min-width: 110px; }
          .pharmacy-locate { width: 100%; }
          .pharmacy-manual { grid-template-columns: 1fr 1fr; gap: 10px; }
          .pharmacy-manual .pharmacy-secondary { grid-column: 1 / -1; width: 100%; }
          .pharmacy-store { grid-template-columns: 48px minmax(0, 1fr); gap: 10px; padding: 13px; }
          .pharmacy-store > img,
          .pharmacy-store-icon { width: 48px; height: 48px; }
          .pharmacy-store-actions { grid-column: 1 / -1; grid-template-columns: 1fr 1fr; gap: 8px; }
          .pharmacy-store-actions > button { width: 100%; min-width: 0; white-space: normal; }
          .pharmacy-prescription-form .pharmacy-fields { grid-template-columns: 1fr; }
          .pharmacy-prescription-form .pharmacy-field:nth-child(n) { grid-column: auto; }
          .pharmacy-prescription-actions { flex-direction: column-reverse; }
          .pharmacy-catalog-controls { align-items: stretch; flex-direction: column; }
          .pharmacy-search { width: 100%; }
          .pharmacy-category { justify-content: space-between; }
          .pharmacy-category select { width: min(64%, 240px); }
          .pharmacy-product-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .pharmacy-product { min-height: 340px; grid-template-rows: 132px 1fr auto; }
          .pharmacy-product > img,
          .pharmacy-product-placeholder { height: 132px; }
          .pharmacy-product-copy { padding: 11px 10px 9px; gap: 6px; }
          .pharmacy-product-copy h3 { font-size: 12px; }
          .pharmacy-product-copy p { font-size: 10px; }
          .pharmacy-product-copy strong { font-size: 13px; }
          .pharmacy-stock { font-size: 9px; }
          .pharmacy-add { width: calc(100% - 18px); min-height: 39px; margin: 0 9px 10px; padding: 7px; font-size: 10px; }
          .pharmacy-cart-row { grid-template-columns: minmax(0, 1fr) auto 31px; gap: 8px; }
          .pharmacy-cart-row > strong { grid-column: 1 / 3; grid-row: 2; text-align: left; }
          .pharmacy-remove-item { grid-column: 3; grid-row: 1; }
          .pharmacy-cart-bar { bottom: max(8px, env(safe-area-inset-bottom)); width: calc(100% - 20px); flex-direction: column; align-items: stretch; gap: 10px; padding: 12px; }
          .pharmacy-cart-bar-summary { justify-content: space-between; gap: 5px 8px; }
          .pharmacy-cart-bar .pharmacy-primary { width: 100%; min-height: 42px; }
          .pharmacy-record-heading { align-items: flex-start; flex-direction: column; }
          .pharmacy-record-heading .pharmacy-status { max-width: 100%; }
          .pharmacy-primary,
          .pharmacy-secondary { width: 100%; }
          .pharmacy-back { width: auto; }
        }
        @media (max-width: 380px) {
          .pharmacy-content { width: calc(100% - 22px); }
          .pharmacy-hero { padding: 19px; }
          .pharmacy-product-grid { grid-template-columns: 1fr; }
          .pharmacy-product { min-height: 350px; grid-template-rows: 175px 1fr auto; }
          .pharmacy-product > img,
          .pharmacy-product-placeholder { height: 175px; }
          .pharmacy-product-copy { padding: 13px; }
        }
      `}</style>
    </div>
  );
}
