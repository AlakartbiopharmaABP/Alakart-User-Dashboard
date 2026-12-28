
import { supabase } from '../lib/supabase';

export interface Lab {
  id: string;
  lab_name: string;
  registration_number?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  lab_type?: string | null;
  verification_status: string;
}

export interface LabTest {
  id: string;
  lab_id: string;
  test_name: string;
  test_code?: string | null;
  category?: string | null;
  description?: string | null;
  price: number;
  sample_type?: string | null;
  preparation_instructions?: string | null;
  report_tat_hours?: number | null;
  is_home_collection_available?: boolean;
  is_active: boolean;
}

export interface LabAvailability {
  id: string;
  lab_id: string;
  test_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  max_bookings_per_slot: number;
  collection_method: 'lab_visit' | 'home_collection' | 'both';
  is_available: boolean;
}

export interface LabBooking {
  id: string;
  booking_reference: string;
  lab_id: string;
  patient_id: string;
  booking_date: string;
  slot_start_time: string;
  slot_end_time: string;
  collection_method: string;
  collection_address?: string | null;
  patient_name: string;
  patient_phone: string;
  booking_status: string;
  created_at: string;
}

export interface LabSample {
  id: string;
  booking_id: string;
  sample_reference: string;
  sample_type: string;
  collection_method: string;
  sample_status: string;
  created_at: string;
}

export interface LabReport {
  id: string;
  booking_id: string;
  sample_id: string;
  report_reference: string;
  report_name: string;
  report_file_path: string;
  report_status: string;
  result_summary?: string | null;
  published_at?: string | null;
}

export interface BookingTest {
  id: string;
  booking_id: string;
  test_id: string;
  test_name: string;
  test_price: number;
  sample_type: string;
  report_tat_hours?: number | null;
  test_status: string;
}

const pendingPatientLabBookings = new Map<string, Promise<LabBooking[]>>();
const pendingBookingReports = new Map<string, Promise<LabReport[]>>();

function sharePendingRequest<T>(
  requests: Map<string, Promise<T>>,
  key: string,
  fetcher: () => Promise<T>,
): Promise<T> {
  const pendingRequest = requests.get(key);
  if (pendingRequest) return pendingRequest;

  let sharedRequest: Promise<T>;
  sharedRequest = fetcher().finally(() => {
    if (requests.get(key) === sharedRequest) {
      requests.delete(key);
    }
  });
  requests.set(key, sharedRequest);
  return sharedRequest;
}

// Approved labs
export async function getApprovedLabs(): Promise<Lab[]> {
  const { data, error } = await supabase
    .from('labs')
    .select('*')
    .eq('verification_status', 'approved')
    .order('lab_name');

  if (error) throw error;
  return (data || []) as Lab[];
}

// Active tests in a lab
export async function getLabTests(labId: string): Promise<LabTest[]> {
  const { data, error } = await supabase
    .from('lab_tests')
    .select('*')
    .eq('lab_id', labId)
    .eq('is_active', true)
    .order('test_name');

  if (error) throw error;
  return (data || []) as LabTest[];
}

// Available slots configuration for selected tests
export async function getLabAvailability(
  labId: string,
  testIds: string[]
): Promise<LabAvailability[]> {
  if (!testIds.length) return [];

  const { data, error } = await supabase
    .from('lab_test_availability')
    .select('*')
    .eq('lab_id', labId)
    .in('test_id', testIds)
    .eq('is_available', true);

  if (error) throw error;
  return (data || []) as LabAvailability[];
}

// Check current confirmed bookings for a slot
export async function isLabSlotAvailable(
  labId: string,
  bookingDate: string,
  slotStart: string,
  collectionMethod: string,
  capacity: number,
  testCapacities?: Record<string, number>,
  slotEnd?: string,
  patientId?: string
): Promise<boolean> {
  if (testCapacities) {
    const testIds = Object.keys(testCapacities);
    if (
      !testIds.length ||
      !slotEnd ||
      !patientId ||
      Object.values(testCapacities).some(
        (testCapacity) => !Number.isFinite(testCapacity) || testCapacity <= 0
      )
    ) {
      return false;
    }

    const { data: bookings, error: bookingsError } = await supabase
      .from('lab_bookings')
      .select('id, patient_id')
      .eq('lab_id', labId)
      .eq('booking_date', bookingDate)
      .eq('slot_start_time', slotStart)
      .eq('slot_end_time', slotEnd)
      .eq('collection_method', collectionMethod)
      .eq('booking_status', 'confirmed');

    if (bookingsError) throw bookingsError;
    if (!bookings?.length) return true;

    const bookingTests = await getBookingTests(
      bookings.map((booking) => booking.id)
    );
    const bookingsWithTests = new Set(
      bookingTests.map((bookingTest) => bookingTest.booking_id)
    );
    if (bookings.some((booking) => !bookingsWithTests.has(booking.id))) {
      throw new Error('Unable to verify test-specific slot capacity.');
    }

    const bookingIdsByTest = new Map<string, Set<string>>();
    let hasUserDuplicate = false;
    const patientByBookingId = new Map(
      bookings.map((booking) => [booking.id, booking.patient_id])
    );

    bookingTests.forEach((bookingTest) => {
      if (!(bookingTest.test_id in testCapacities)) return;

      if (patientByBookingId.get(bookingTest.booking_id) === patientId) {
        hasUserDuplicate = true;
      }

      const bookingIds =
        bookingIdsByTest.get(bookingTest.test_id) || new Set<string>();
      bookingIds.add(bookingTest.booking_id);
      bookingIdsByTest.set(bookingTest.test_id, bookingIds);
    });

    if (hasUserDuplicate) return false;

    return testIds.every(
      (testId) =>
        (bookingIdsByTest.get(testId)?.size || 0) < testCapacities[testId]
    );
  }

  const { count, error } = await supabase
    .from('lab_bookings')
    .select('id', { count: 'exact', head: true })
    .eq('lab_id', labId)
    .eq('booking_date', bookingDate)
    .eq('slot_start_time', slotStart)
    .eq('collection_method', collectionMethod)
    .eq('booking_status', 'confirmed');

  if (error) throw error;

  return (count || 0) < capacity;
}

// Create patient booking
export async function createLabBooking(params: {
  lab: Lab;
  patientId: string;
  bookingDate: string;
  slotStart: string;
  slotEnd: string;
  collectionMethod: 'lab_visit' | 'home_collection';
  collectionAddress?: string;
  patientName: string;
  patientPhone: string;
  selectedTests: LabTest[];
  capacity: number;
  testCapacities?: Record<string, number>;
}) {
  const available = await isLabSlotAvailable(
    params.lab.id,
    params.bookingDate,
    params.slotStart,
    params.collectionMethod,
    params.capacity,
    params.testCapacities,
    params.slotEnd,
    params.patientId
  );

  if (!available) {
    throw new Error('This slot is full. Please select another slot.');
  }

  const reference =
    'LAB-' +
    Date.now().toString().slice(-8) +
    '-' +
    Math.floor(Math.random() * 1000);

  const { data: booking, error: bookingError } = await supabase
    .from('lab_bookings')
    .insert({
      booking_reference: reference,
      lab_id: params.lab.id,
      patient_id: params.patientId,
      booking_date: params.bookingDate,
      slot_start_time: params.slotStart,
      slot_end_time: params.slotEnd,
      collection_method: params.collectionMethod,
      collection_address:
        params.collectionMethod === 'home_collection'
          ? params.collectionAddress?.trim() || null
          : null,
      patient_name: params.patientName.trim(),
      patient_phone: params.patientPhone.trim(),
      booking_status: 'confirmed',
    })
    .select('*')
    .single();

  if (bookingError) throw bookingError;

  const bookingTests = params.selectedTests.map((test) => ({
    booking_id: booking.id,
    test_id: test.id,
    test_name: test.test_name,
    test_price: test.price,
    sample_type: test.sample_type || '',
    report_tat_hours: test.report_tat_hours || null,
    test_status: 'pending',
  }));

  const { error: testsError } = await supabase
    .from('lab_booking_tests')
    .insert(bookingTests);

  if (testsError) {
    // Best-effort cleanup if test insertion fails.
    await supabase
      .from('lab_bookings')
      .delete()
      .eq('id', booking.id);

    throw testsError;
  }

  return booking as LabBooking;
}

// Patient's bookings
export async function getPatientLabBookings(
  patientId: string
): Promise<LabBooking[]> {
  return sharePendingRequest(
    pendingPatientLabBookings,
    patientId,
    async () => {
      const { data, error } = await supabase
        .from('lab_bookings')
        .select('*')
        .eq('patient_id', patientId)
        .order('booking_date', { ascending: false });

      if (error) throw error;
      return (data || []) as LabBooking[];
    },
  );
}

// Tests for a booking
export async function getBookingTests(
  bookingIds: string[]
): Promise<BookingTest[]> {
  if (!bookingIds.length) return [];

  const { data, error } = await supabase
    .from('lab_booking_tests')
    .select('*')
    .in('booking_id', bookingIds);

  if (error) throw error;
  return (data || []) as BookingTest[];
}

// Samples for patient bookings
export async function getBookingSamples(
  bookingIds: string[]
): Promise<LabSample[]> {
  if (!bookingIds.length) return [];

  const { data, error } = await supabase
    .from('lab_samples')
    .select('*')
    .in('booking_id', bookingIds);

  if (error) throw error;
  return (data || []) as LabSample[];
}

// Only published reports are returned to the patient
export async function getBookingReports(
  bookingIds: string[]
): Promise<LabReport[]> {
  if (!bookingIds.length) return [];

  const requestKey = [...new Set(bookingIds)].sort().join("|");
  return sharePendingRequest(
    pendingBookingReports,
    requestKey,
    async () => {
      const { data, error } = await supabase
        .from('lab_reports')
        .select('*')
        .in('booking_id', bookingIds)
        .eq('report_status', 'published');

      if (error) throw error;
      return (data || []) as LabReport[];
    },
  );
}

// Open a private report using a temporary signed URL
export async function getLabReportUrl(
  filePath: string
): Promise<string> {
  const { data, error } = await supabase.storage
    .from('lab-reports')
    .createSignedUrl(filePath, 60 * 5);

  if (error) throw error;
  return data.signedUrl;
}
