import { supabase } from "../lib/supabase";

export type PharmacyPaymentMethod = "upi" | "qr" | "bank";

export type NearbyPharmacy = {
  id: string;
  pharmacyName: string;
  phone: string | null;
  email: string | null;
  address: string;
  city: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  serviceRadiusKm: number;
  upiId: string | null;
  upiQrUrl: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  bankName: string | null;
  photoUrl: string | null;
  distanceKm: number;
};

export type PharmacyProduct = {
  id: string;
  pharmacyId: string;
  name: string;
  description: string | null;
  price: number;
  showPrice: boolean;
  category: string | null;
  imageUrl: string | null;
  isActive: boolean;
  stockQuantity: number;
};

export type PharmacyOrderItem = {
  product_id: string;
  name: string;
  qty: number;
  price: number;
  image_url: string | null;
};

export type PharmacyOrderStatus =
  | "payment_submitted"
  | "payment_rejected"
  | "packing_pending"
  | "out_for_delivery"
  | "completed"
  | "approved"
  | "rejected"
  | "delivered"
  | "cancelled";

export type PharmacyPrescriptionStatus =
  | "pending_review"
  | "quoted"
  | "payment_submitted"
  | "payment_rejected"
  | "packing_pending"
  | "out_for_delivery"
  | "completed"
  | "approved"
  | "rejected"
  | "delivered"
  | "cancelled";

export type PharmacyMedicineItem = {
  id: string;
  name: string;
  qty: string;
  price: number;
  available: boolean;
};

export type CustomerPharmacyOrder = {
  id: string;
  pharmacyId: string;
  userId: string;
  patientName: string | null;
  patientPhone: string | null;
  deliveryAddress: string;
  items: PharmacyOrderItem[];
  totalAmount: number;
  patientNotes: string | null;
  status: PharmacyOrderStatus;
  paymentMethod: PharmacyPaymentMethod;
  paymentScreenshotUrl: string;
  paymentReference: string | null;
  deliveryPartnerName: string | null;
  deliveryPartnerPhone: string | null;
  deliveryEtaMinutes: number | null;
  confirmationNote: string | null;
  paymentRejectionReason: string | null;
  createdAt: string;
};

export type CustomerPharmacyPrescription = {
  id: string;
  pharmacyId: string;
  userId: string;
  patientName: string | null;
  patientPhone: string | null;
  deliveryAddress: string | null;
  prescriptionUrl: string;
  patientNotes: string | null;
  status: PharmacyPrescriptionStatus;
  availabilityStatus: "all_available" | "few_available" | null;
  pharmacyNote: string | null;
  medicineItems: PharmacyMedicineItem[];
  totalAmount: number | null;
  paymentMethod: PharmacyPaymentMethod | null;
  paymentScreenshotUrl: string | null;
  paymentReference: string | null;
  deliveryPartnerName: string | null;
  deliveryPartnerPhone: string | null;
  deliveryEtaMinutes: number | null;
  confirmationNote: string | null;
  paymentRejectionReason: string | null;
  createdAt: string;
};

export type CustomerNotification = {
  id: string;
  title: string;
  body: string;
  type: string | null;
  isRead: boolean | null;
  createdAt: string;
};

export type NewPharmacyOrder = {
  pharmacy_id: string;
  user_id: string;
  patient_name: string;
  patient_phone: string;
  delivery_address: string;
  items: PharmacyOrderItem[];
  total_amount: number;
  patient_notes: string | null;
  status: "payment_submitted";
  payment_method: PharmacyPaymentMethod;
  payment_screenshot_url: string;
  payment_reference: string | null;
};

export type NewPharmacyPrescription = {
  pharmacy_id: string;
  user_id: string;
  patient_name: string;
  patient_phone: string;
  delivery_address: string;
  prescription_url: string;
  patient_notes: string | null;
  status: "pending_review";
  availability_status: null;
  pharmacy_note: null;
  medicine_items: PharmacyMedicineItem[];
  total_amount: null;
  payment_method: null;
  payment_screenshot_url: null;
  payment_reference: null;
};

function asRecord(value: unknown, context: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Unexpected ${context} response from Pharmacy services.`);
  }
  return value as Record<string, unknown>;
}

function requiredString(
  record: Record<string, unknown>,
  field: string,
  context: string,
): string {
  const value = record[field];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Pharmacy ${context} is missing ${field}.`);
  }
  return value;
}

function nullableString(
  record: Record<string, unknown>,
  field: string,
): string | null {
  const value = record[field];
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`Pharmacy response field ${field} is not text.`);
  }
  return value;
}

function requiredNumber(
  record: Record<string, unknown>,
  field: string,
  context: string,
): number {
  const raw = record[field];
  if (
    raw === null ||
    raw === undefined ||
    typeof raw === "boolean" ||
    (typeof raw === "string" && !raw.trim())
  ) {
    throw new Error(`Pharmacy ${context} has an invalid ${field}.`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`Pharmacy ${context} has an invalid ${field}.`);
  }
  return value;
}

function nullableNumber(
  record: Record<string, unknown>,
  field: string,
): number | null {
  const value = record[field];
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Pharmacy response field ${field} is not numeric.`);
  }
  return number;
}

function optionalBoolean(
  record: Record<string, unknown>,
  field: string,
): boolean {
  const value = record[field];
  if (typeof value !== "boolean") {
    throw new Error(`Pharmacy response field ${field} is not boolean.`);
  }
  return value;
}

function isPaymentMethod(value: unknown): value is PharmacyPaymentMethod {
  return value === "upi" || value === "qr" || value === "bank";
}

function parseNearbyPharmacy(value: unknown): NearbyPharmacy {
  const row = asRecord(value, "nearby pharmacy");
  return {
    id: requiredString(row, "id", "record"),
    pharmacyName: requiredString(row, "pharmacy_name", "record"),
    phone: nullableString(row, "phone"),
    email: nullableString(row, "email"),
    address: requiredString(row, "address", "record"),
    city: nullableString(row, "city"),
    state: nullableString(row, "state"),
    pincode: nullableString(row, "pincode"),
    latitude: requiredNumber(row, "latitude", "record"),
    longitude: requiredNumber(row, "longitude", "record"),
    serviceRadiusKm: requiredNumber(row, "service_radius_km", "record"),
    upiId: nullableString(row, "upi_id"),
    upiQrUrl: nullableString(row, "upi_qr_url"),
    bankAccountName: nullableString(row, "bank_account_name"),
    bankAccountNumber: nullableString(row, "bank_account_number"),
    bankIfsc: nullableString(row, "bank_ifsc"),
    bankName: nullableString(row, "bank_name"),
    photoUrl: nullableString(row, "photo_url"),
    distanceKm: requiredNumber(row, "distance_km", "record"),
  };
}

function parseProduct(value: unknown): PharmacyProduct {
  const row = asRecord(value, "product");
  const price = requiredNumber(row, "price", "product");
  const stockQuantity = requiredNumber(row, "stock_quantity", "product");
  const name = requiredString(row, "name", "product");
  return {
    id: requiredString(row, "id", "product"),
    pharmacyId: requiredString(row, "pharmacy_id", "product"),
    name,
    description: nullableString(row, "description"),
    price,
    showPrice: optionalBoolean(row, "show_price"),
    category: nullableString(row, "category"),
    imageUrl: nullableString(row, "image_url"),
    isActive: optionalBoolean(row, "is_active"),
    stockQuantity,
  };
}

function parsePaymentMethod(
  value: unknown,
  nullable: boolean,
): PharmacyPaymentMethod | null {
  if (nullable && (value === null || value === undefined)) return null;
  if (!isPaymentMethod(value)) {
    throw new Error("Pharmacy record contains an unsupported payment method.");
  }
  return value;
}

const ORDER_STATUSES: PharmacyOrderStatus[] = [
  "payment_submitted",
  "payment_rejected",
  "packing_pending",
  "out_for_delivery",
  "completed",
  "approved",
  "rejected",
  "delivered",
  "cancelled",
];

const PRESCRIPTION_STATUSES: PharmacyPrescriptionStatus[] = [
  "pending_review",
  "quoted",
  "payment_submitted",
  "payment_rejected",
  "packing_pending",
  "out_for_delivery",
  "completed",
  "approved",
  "rejected",
  "delivered",
  "cancelled",
];

function parseOrderStatus(value: unknown): PharmacyOrderStatus {
  if (typeof value !== "string" || !ORDER_STATUSES.includes(value as PharmacyOrderStatus)) {
    throw new Error("Pharmacy order contains an unsupported status.");
  }
  return value as PharmacyOrderStatus;
}

function parsePrescriptionStatus(value: unknown): PharmacyPrescriptionStatus {
  if (
    typeof value !== "string" ||
    !PRESCRIPTION_STATUSES.includes(value as PharmacyPrescriptionStatus)
  ) {
    throw new Error("Pharmacy prescription contains an unsupported status.");
  }
  return value as PharmacyPrescriptionStatus;
}

function parseOrderItem(value: unknown): PharmacyOrderItem {
  const row = asRecord(value, "order item");
  return {
    product_id: requiredString(row, "product_id", "order item"),
    name: requiredString(row, "name", "order item"),
    qty: requiredNumber(row, "qty", "order item"),
    price: requiredNumber(row, "price", "order item"),
    image_url: nullableString(row, "image_url"),
  };
}

function parseMedicineItem(value: unknown): PharmacyMedicineItem {
  const row = asRecord(value, "quoted medicine");
  if (typeof row.available !== "boolean") {
    throw new Error("Pharmacy quote contains an invalid medicine availability value.");
  }
  return {
    id: requiredString(row, "id", "quoted medicine"),
    name: requiredString(row, "name", "quoted medicine"),
    qty: requiredString(row, "qty", "quoted medicine"),
    price: requiredNumber(row, "price", "quoted medicine"),
    available: row.available,
  };
}

function parseArray<T>(
  value: unknown,
  context: string,
  parse: (item: unknown) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`Pharmacy ${context} data is not a list.`);
  }
  return value.map(parse);
}

function parseOrder(value: unknown): CustomerPharmacyOrder {
  const row = asRecord(value, "order");
  const paymentMethod = parsePaymentMethod(row.payment_method, false);
  if (!paymentMethod) throw new Error("Pharmacy order is missing its payment method.");
  return {
    id: requiredString(row, "id", "order"),
    pharmacyId: requiredString(row, "pharmacy_id", "order"),
    userId: requiredString(row, "user_id", "order"),
    patientName: nullableString(row, "patient_name"),
    patientPhone: nullableString(row, "patient_phone"),
    deliveryAddress: requiredString(row, "delivery_address", "order"),
    items: parseArray(row.items, "order items", parseOrderItem),
    totalAmount: requiredNumber(row, "total_amount", "order"),
    patientNotes: nullableString(row, "patient_notes"),
    status: parseOrderStatus(row.status),
    paymentMethod,
    paymentScreenshotUrl: requiredString(row, "payment_screenshot_url", "order"),
    paymentReference: nullableString(row, "payment_reference"),
    deliveryPartnerName: nullableString(row, "delivery_partner_name"),
    deliveryPartnerPhone: nullableString(row, "delivery_partner_phone"),
    deliveryEtaMinutes: nullableNumber(row, "delivery_eta_minutes"),
    confirmationNote: nullableString(row, "confirmation_note"),
    paymentRejectionReason: nullableString(row, "payment_rejection_reason"),
    createdAt: requiredString(row, "created_at", "order"),
  };
}

function parsePrescription(value: unknown): CustomerPharmacyPrescription {
  const row = asRecord(value, "prescription");
  const availability = row.availability_status;
  if (
    availability !== null &&
    availability !== undefined &&
    availability !== "all_available" &&
    availability !== "few_available"
  ) {
    throw new Error("Pharmacy prescription has an unsupported availability status.");
  }
  return {
    id: requiredString(row, "id", "prescription"),
    pharmacyId: requiredString(row, "pharmacy_id", "prescription"),
    userId: requiredString(row, "user_id", "prescription"),
    patientName: nullableString(row, "patient_name"),
    patientPhone: nullableString(row, "patient_phone"),
    deliveryAddress: nullableString(row, "delivery_address"),
    prescriptionUrl: requiredString(row, "prescription_url", "prescription"),
    patientNotes: nullableString(row, "patient_notes"),
    status: parsePrescriptionStatus(row.status),
    availabilityStatus: availability ?? null,
    pharmacyNote: nullableString(row, "pharmacy_note"),
    medicineItems: parseArray(row.medicine_items, "quoted medicines", parseMedicineItem),
    totalAmount: nullableNumber(row, "total_amount"),
    paymentMethod: parsePaymentMethod(row.payment_method, true),
    paymentScreenshotUrl: nullableString(row, "payment_screenshot_url"),
    paymentReference: nullableString(row, "payment_reference"),
    deliveryPartnerName: nullableString(row, "delivery_partner_name"),
    deliveryPartnerPhone: nullableString(row, "delivery_partner_phone"),
    deliveryEtaMinutes: nullableNumber(row, "delivery_eta_minutes"),
    confirmationNote: nullableString(row, "confirmation_note"),
    paymentRejectionReason: nullableString(row, "payment_rejection_reason"),
    createdAt: requiredString(row, "created_at", "prescription"),
  };
}

function parseNotification(value: unknown): CustomerNotification {
  const row = asRecord(value, "notification");
  const isRead = row.is_read;
  if (isRead !== null && isRead !== undefined && typeof isRead !== "boolean") {
    throw new Error("Pharmacy notification contains an invalid read status.");
  }
  return {
    id: requiredString(row, "id", "notification"),
    title: requiredString(row, "title", "notification"),
    body: requiredString(row, "body", "notification"),
    type: nullableString(row, "type"),
    isRead: isRead ?? null,
    createdAt: requiredString(row, "created_at", "notification"),
  };
}

export async function findNearbyPharmacies(
  latitude: number,
  longitude: number,
  radiusKm: number,
): Promise<NearbyPharmacy[]> {
  const { data, error } = await supabase.rpc("get_nearby_pharmacies", {
    p_lat: latitude,
    p_lng: longitude,
    p_radius_km: radiusKm,
  });
  if (error) {
    console.error("Nearby pharmacy request failed:", error);
    throw new Error(`Unable to find nearby pharmacies: ${error.message}`);
  }
  return parseArray(data, "nearby pharmacy", parseNearbyPharmacy);
}

export async function getPharmacyProducts(
  pharmacyId: string,
): Promise<PharmacyProduct[]> {
  const { data, error } = await supabase
    .from("pharmacy_products")
    .select(
      "id,pharmacy_id,name,description,price,show_price,category,image_url,is_active,stock_quantity",
    )
    .eq("pharmacy_id", pharmacyId)
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (error) {
    console.error("Pharmacy product request failed:", error);
    throw new Error(`Unable to load this pharmacy's products: ${error.message}`);
  }
  return parseArray(data, "product", parseProduct);
}

export async function getCustomerPharmacyOrders(
  userId: string,
): Promise<CustomerPharmacyOrder[]> {
  const { data, error } = await supabase
    .from("pharmacy_orders")
    .select(
      "id,pharmacy_id,user_id,patient_name,patient_phone,delivery_address,items,total_amount,patient_notes,status,payment_method,payment_screenshot_url,payment_reference,delivery_partner_name,delivery_partner_phone,delivery_eta_minutes,confirmation_note,payment_rejection_reason,created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Customer pharmacy order request failed:", error);
    throw new Error(`Unable to load your pharmacy orders: ${error.message}`);
  }
  return parseArray(data, "order", parseOrder);
}

export async function getCustomerPharmacyPrescriptions(
  userId: string,
): Promise<CustomerPharmacyPrescription[]> {
  const { data, error } = await supabase
    .from("pharmacy_prescriptions")
    .select(
      "id,pharmacy_id,user_id,patient_name,patient_phone,delivery_address,prescription_url,patient_notes,status,availability_status,pharmacy_note,medicine_items,total_amount,payment_method,payment_screenshot_url,payment_reference,delivery_partner_name,delivery_partner_phone,delivery_eta_minutes,confirmation_note,payment_rejection_reason,created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Customer pharmacy prescription request failed:", error);
    throw new Error(`Unable to load your prescription requests: ${error.message}`);
  }
  return parseArray(data, "prescription", parsePrescription);
}

export async function getCustomerNotifications(
  userId: string,
): Promise<CustomerNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id,user_id,title,body,type,is_read,created_at,is_bulk")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("Customer notification request failed:", error);
    throw new Error(`Unable to load your notifications: ${error.message}`);
  }
  return parseArray(data, "notification", parseNotification);
}

export function getPharmacyAssetUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return supabase.storage.from("pharmacy-assets").getPublicUrl(pathOrUrl).data.publicUrl;
}

export async function uploadPharmacyPrivateFile(
  userId: string,
  category: "orders" | "prescriptions",
  file: File,
): Promise<string> {
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };
  const extension = extensionByType[file.type];
  if (!extension) {
    throw new Error("Choose a JPG, PNG, WebP image or PDF file.");
  }
  const path = `${userId}/${category}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("pharmacy-prescriptions")
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  if (error) {
    console.error("Private Pharmacy file upload failed:", error);
    throw new Error(`Unable to upload the file: ${error.message}`);
  }
  return path;
}

export async function createPharmacyOrder(payload: NewPharmacyOrder): Promise<void> {
  const { error } = await supabase.from("pharmacy_orders").insert(payload);
  if (error) {
    console.error("Pharmacy order submission failed:", error);
    throw new Error(`Unable to submit the order: ${error.message}`);
  }
}

export async function createPharmacyPrescription(
  payload: NewPharmacyPrescription,
): Promise<void> {
  const { error } = await supabase.from("pharmacy_prescriptions").insert(payload);
  if (error) {
    console.error("Pharmacy prescription submission failed:", error);
    throw new Error(`Unable to submit the prescription: ${error.message}`);
  }
}

export async function submitOrderPayment(
  orderId: string,
  userId: string,
  paymentMethod: PharmacyPaymentMethod,
  paymentScreenshotUrl: string,
  paymentReference: string | null,
): Promise<void> {
  const { data, error } = await supabase
    .from("pharmacy_orders")
    .update({
      status: "payment_submitted",
      payment_method: paymentMethod,
      payment_screenshot_url: paymentScreenshotUrl,
      payment_reference: paymentReference,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .eq("user_id", userId)
    .eq("status", "payment_rejected")
    .select("id");
  if (error) {
    console.error("Pharmacy order payment resubmission failed:", error);
    throw new Error(`Unable to resubmit order payment: ${error.message}`);
  }
  if (!data?.length) {
    throw new Error("This order is no longer awaiting a payment resubmission.");
  }
}

export async function submitPrescriptionPayment(
  prescriptionId: string,
  userId: string,
  paymentMethod: PharmacyPaymentMethod,
  paymentScreenshotUrl: string,
  paymentReference: string | null,
): Promise<void> {
  const { data, error } = await supabase
    .from("pharmacy_prescriptions")
    .update({
      status: "payment_submitted",
      payment_method: paymentMethod,
      payment_screenshot_url: paymentScreenshotUrl,
      payment_reference: paymentReference,
      updated_at: new Date().toISOString(),
    })
    .eq("id", prescriptionId)
    .eq("user_id", userId)
    .in("status", ["quoted", "payment_rejected"])
    .select("id");
  if (error) {
    console.error("Pharmacy prescription payment submission failed:", error);
    throw new Error(`Unable to submit prescription payment: ${error.message}`);
  }
  if (!data?.length) {
    throw new Error("This prescription is no longer ready for payment.");
  }
}
