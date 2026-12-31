
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FlaskConical,
  MapPin,
  Phone,
  Calendar,
  CalendarDays,
  Clock,
  ArrowLeft,
  CheckCircle,
  FileText,
  RefreshCw,

  X,
  Home,
  Building2,
  ClipboardList,
  AlertCircle,
  Download,
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import labsHeroImage from '../assets/landing-service-labs.webp';
import { preloadHeroImage } from '../lib/preloadHeroImage';

import {
  getApprovedLabs,
  getLabTests,
  getLabAvailability,
  createLabBooking,
  getPatientLabBookings,
  getBookingTests,
  getBookingSamples,
  getBookingReports,
  getLabReportUrl,
  type Lab,
  type LabTest,
  type LabAvailability,
  type LabBooking,
  type BookingTest,
  type LabSample,
  type LabReport,
} from '../services/Labs';

type PageView =
  | 'landing'
  | 'profile'
  | 'tests'
  | 'booking'
  | 'confirmation'
  | 'visits'
  | 'reports';
type BookingStep = 'collection' | 'schedule' | 'patient';

type TestSearchResult = {
  lab: Lab;
  test: LabTest;
};

interface Slot {
  start: string;
  end: string;
  capacity: number;
  testCapacities: Record<string, number>;
  remainingCapacity?: number;
}

const getIstDateTime = (timestamp = Date.now()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes:
      Number(values.hour) * 60 +
      Number(values.minute) +
      Number(values.second) / 60,
  };
};

const getToday = () => {
  return getIstDateTime().date;
};

const isFutureSlot = (date: string, start: string, timestamp = Date.now()) => {
  const current = getIstDateTime(timestamp);
  return date > current.date || (date === current.date && toMinutes(start) > current.minutes);
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(Date.UTC(2000, 0, 1, hours, minutes));
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).toUpperCase();
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const toTime = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
};

const getStatusClass = (status: string) => {
  const value = status.toLowerCase();

  if (
    value === 'approved' ||
    value === 'confirmed' ||
    value === 'completed' ||
    value === 'processed' ||
    value === 'published' ||
    value === 'collected'
  ) {
    return 'labs-status success';
  }

  if (value === 'cancelled' || value === 'rejected') {
    return 'labs-status danger';
  }

  return 'labs-status pending';
};

const Labs: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';
  const pathSegments = normalizedPath.split('/').filter(Boolean);
  const isClinicsLabsPath =
    normalizedPath === '/clinics/labs' ||
    normalizedPath.startsWith('/clinics/labs/');
  const routeLabId = isClinicsLabsPath ? pathSegments[2] || '' : '';
  const routePage: PageView = !routeLabId
    ? 'landing'
    : pathSegments[3] === 'tests'
      ? 'tests'
      : 'profile';
  if (routePage === 'landing') preloadHeroImage(labsHeroImage);
  const routeTestId = new URLSearchParams(location.search).get('testId') || '';
  const [view, setView] = useState<PageView>(routePage);
  const [bookingStep, setBookingStep] = useState<BookingStep>('collection');

  const [labs, setLabs] = useState<Lab[]>([]);
  const [selectedLab, setSelectedLab] = useState<Lab | null>(null);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const testCatalogCache = useRef(new Map<string, LabTest[]>());
  const testCatalogRequests = useRef(new Map<string, Promise<LabTest[]>>());
  const [catalogTests, setCatalogTests] = useState<TestSearchResult[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [catalogReloadKey, setCatalogReloadKey] = useState(0);
  const [availability, setAvailability] = useState<LabAvailability[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [currentTime, setCurrentTime] = useState(Date.now());
  const slotAvailabilityRequest = useRef(0);

  const [search, setSearch] = useState('');
  const [testSearch, setTestSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [typeFilter, setTypeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [collectionMethod, setCollectionMethod] = useState<
    'lab_visit' | 'home_collection'
  >('lab_visit');

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [collectionAddress, setCollectionAddress] = useState('');

  const [bookings, setBookings] = useState<LabBooking[]>([]);
  const [bookingTests, setBookingTests] = useState<BookingTest[]>([]);
  const [samples, setSamples] = useState<LabSample[]>([]);
  const [reports, setReports] = useState<LabReport[]>([]);
  const [labNames, setLabNames] = useState<Record<string, string>>({});

  const [successBooking, setSuccessBooking] = useState<LabBooking | null>(null);
  const [patientId, setPatientId] = useState('');

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [visitsLoading, setVisitsLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const selectedTests = useMemo(
    () => tests.filter((test) => selectedTestIds.includes(test.id)),
    [tests, selectedTestIds]
  );

  const totalPrice = selectedTests.reduce(
    (total, test) => total + Number(test.price || 0),
    0
  );
  const visibleSlots = slots.filter((slot) =>
    isFutureSlot(selectedDate, slot.start, currentTime)
  );

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (selectedSlot && !isFutureSlot(selectedDate, selectedSlot.start, currentTime)) {
      setSelectedSlot(null);
    }
  }, [currentTime, selectedDate, selectedSlot]);

  const categories = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(tests.map((test) => test.category).filter(Boolean) as string[])
      ),
    ],
    [tests]
  );

  const catalogCategories = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(
          catalogTests
            .map(({ test }) => test.category?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    ],
    [catalogTests],
  );

  const filteredLabs = useMemo(() => {
    const term = search.toLowerCase().trim();

    return labs.filter((lab) => {
      const labTests = catalogTests
        .filter(({ lab: testLab }) => testLab.id === lab.id)
        .map(({ test }) => test);
      const matchesCategory =
        category === 'All' ||
        labTests.some((test) => test.category?.trim() === category);
      const matchesSearch =
        !term ||
        [
          lab.lab_name,
          lab.city,
          lab.state,
          lab.lab_type,
          lab.pincode,
          lab.address,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term)) ||
        labTests.some((test) =>
          [
            test.test_name,
            test.test_code,
            test.category,
            test.description,
            test.sample_type,
          ]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(term)),
        );

      return (
        matchesCategory &&
        matchesSearch &&
        (typeFilter === 'all' || lab.lab_type === typeFilter) &&
        (locationFilter === 'all' ||
          (lab.city || lab.state || '') === locationFilter)
      );
    });
  }, [labs, search, typeFilter, locationFilter, catalogTests, category]);

  const filteredTests = useMemo(() => {
    const term = testSearch.trim().toLowerCase();
    return tests.filter((test) =>
      (category === 'All' || test.category === category) &&
      (!term ||
        [
          test.test_name,
          test.test_code,
          test.category,
          test.description,
          test.sample_type,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term))
      )
    );
  }, [tests, category, testSearch]);

  const labProfileTests = useMemo(
    () =>
      tests.filter(
        (test) => category === 'All' || test.category?.trim() === category,
      ),
    [tests, category],
  );

  const labTypes = useMemo(
    () =>
      [
        ...new Set(
          labs
            .map((lab) => lab.lab_type)
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort(),
    [labs],
  );
  const labLocations = useMemo(
    () =>
      [
        ...new Set(
          labs
            .map((lab) => lab.city || lab.state)
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort(),
    [labs],
  );

  // Initial patient and approved labs
  useEffect(() => {
    const initialize = async () => {
      try {
        setLoading(true);
        setError('');

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          setError('Please login to view and book laboratory tests.');
          return;
        }

        setPatientId(user.id);

        const name =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          '';

        const phone = user.user_metadata?.phone || '';

        setPatientName(name);
        setPatientPhone(phone);

        const result = await getApprovedLabs();
        setLabs(result);
      } catch (err: any) {
        setError(err.message || 'Unable to load laboratories.');
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, []);

  const getCachedLabTests = useCallback((labId: string) => {
    const cached = testCatalogCache.current.get(labId);
    if (cached) return Promise.resolve(cached);

    const pending = testCatalogRequests.current.get(labId);
    if (pending) return pending;

    const request = getLabTests(labId)
      .then((result) => {
        testCatalogCache.current.set(labId, result);
        return result;
      })
      .finally(() => {
        testCatalogRequests.current.delete(labId);
      });

    testCatalogRequests.current.set(labId, request);
    return request;
  }, []);

  const loadLab = useCallback(async (lab: Lab, initialTestId?: string) => {
    try {
      setDetailsLoading(true);
      setError('');
      setMessage('');
      setCategory('all');

      setSelectedLab(lab);
      setTests([]);
      setSelectedTestIds([]);
      setSelectedSlot(null);
      setAvailability([]);
      setSlots([]);
      setTestSearch('');

      const labTests = await getCachedLabTests(lab.id);
      setTests(labTests);
      if (initialTestId && labTests.some((test) => test.id === initialTestId)) {
        setSelectedTestIds([initialTestId]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load lab tests.');
    } finally {
      setDetailsLoading(false);
    }
  }, [getCachedLabTests]);

  useEffect(() => {
    if (loading) return;

    if (!routeLabId) {
      setSelectedLab(null);
      setTests([]);
      setSelectedTestIds([]);
      setSelectedSlot(null);
      setAvailability([]);
      setSlots([]);
      setView('landing');
      return;
    }

    const lab = labs.find((item) => item.id === routeLabId);
    if (!lab) {
      setSelectedLab(null);
      setTests([]);
      setError('This approved laboratory could not be found.');
      setView(routePage);
      return;
    }

    setView(routePage);
    if (selectedLab?.id !== lab.id) {
      void loadLab(lab, routeTestId);
    }
  }, [loading, labs, routeLabId, routePage, routeTestId, selectedLab?.id, loadLab]);

  useEffect(() => {
    if (
      routePage !== 'tests' ||
      !routeTestId ||
      !tests.some((test) => test.id === routeTestId)
    ) {
      return;
    }
    setSelectedTestIds((current) =>
      current.includes(routeTestId) ? current : [routeTestId],
    );
  }, [routePage, routeTestId, tests]);

  useEffect(() => {
    if (loading || view !== 'landing') return;
    if (!labs.length) {
      setCatalogTests([]);
      setCatalogLoading(false);
      setCatalogError('');
      return;
    }

    let isCurrent = true;
    setCatalogLoading(true);
    setCatalogError('');

    Promise.all(
      labs.map(async (lab) => ({
        lab,
        tests: await getCachedLabTests(lab.id),
      })),
    )
      .then((catalogues) => {
        if (!isCurrent) return;
        setCatalogTests(
          catalogues.flatMap(({ lab, tests: labTests }) =>
            labTests.map((test) => ({ lab, test })),
          ),
        );
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        setCatalogError(
          err instanceof Error ? err.message : 'Unable to load active lab tests.',
        );
      })
      .finally(() => {
        if (isCurrent) setCatalogLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [loading, view, labs, getCachedLabTests, catalogReloadKey]);

  const toggleTest = (testId: string) => {
    setSelectedTestIds((previous) =>
      previous.includes(testId)
        ? previous.filter((id) => id !== testId)
        : [...previous, testId]
    );

    setSelectedSlot(null);
    setSlots([]);
  };

  const canUseHomeCollection = selectedTests.every(
    (test) => test.is_home_collection_available === true
  );

  const generateSlots = (
    rows: LabAvailability[],
    date: string,
    method: 'lab_visit' | 'home_collection'
  ): Slot[] => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();

    const testRows = selectedTestIds.map((testId) =>
      rows.filter(
        (row) =>
          row.test_id === testId &&
          Number(row.day_of_week) === day &&
          (row.collection_method === method ||
            row.collection_method === 'both')
      )
    );

    if (!testRows.length || testRows.some((items) => items.length === 0)) {
      return [];
    }

    const firstTestRows = testRows[0];
    const result: Slot[] = [];

    firstTestRows.forEach((row) => {
      const start = toMinutes(row.start_time);
      const end = toMinutes(row.end_time);
      const duration = Number(row.slot_duration_minutes);

      if (!duration || end <= start) return;

      const matchingRows = testRows.slice(1).map((items) =>
        items.find(
          (item) =>
            item.start_time === row.start_time &&
            item.end_time === row.end_time &&
            Number(item.slot_duration_minutes) === duration
        )
      );

      if (matchingRows.some((item) => !item)) return;

      const testCapacities: Record<string, number> = {
        [selectedTestIds[0]]: Number(row.max_bookings_per_slot),
      };

      matchingRows.forEach((item, index) => {
        if (item) {
          testCapacities[selectedTestIds[index + 1]] = Number(
            item.max_bookings_per_slot
          );
        }
      });

      const configuredCapacities = Object.values(testCapacities);
      if (
        configuredCapacities.some(
          (capacity) => !Number.isFinite(capacity) || capacity <= 0
        )
      ) {
        return;
      }

      const commonCapacity = Math.min(...configuredCapacities);

      for (
        let current = start;
        current + duration <= end;
        current += duration
      ) {
        result.push({
          start: toTime(current),
          end: toTime(current + duration),
          capacity: commonCapacity,
          testCapacities,
        });
      }
    });

    const unique = new Map<string, Slot>();

    result.forEach((slot) => {
      unique.set(`${slot.start}-${slot.end}`, slot);
    });

    return Array.from(unique.values()).sort(
      (a, b) => toMinutes(a.start) - toMinutes(b.start)
    );
  };

  const getAvailableSlots = async (
    rows: LabAvailability[],
    date: string,
    method: 'lab_visit' | 'home_collection',
    labId: string,
    testIds: string[],
    userId: string
  ) => {
    if (!userId) {
      throw new Error('Please login to check lab slot availability.');
    }

    const now = Date.now();
    const futureSlots = generateSlots(rows, date, method).filter((slot) =>
      isFutureSlot(date, slot.start, now)
    );
    if (!futureSlots.length) return [];

    const { data: bookings, error: bookingsError } = await supabase
      .from('lab_bookings')
      .select('id, patient_id, slot_start_time, slot_end_time')
      .eq('lab_id', labId)
      .eq('booking_date', date)
      .eq('collection_method', method)
      .eq('booking_status', 'confirmed');

    if (bookingsError) throw bookingsError;

    const bookingById = new Map(
      (bookings || []).map((booking) => [
        booking.id,
        {
          patientId: booking.patient_id,
          slotKey: `${toMinutes(booking.slot_start_time)}-${toMinutes(booking.slot_end_time)}`,
        },
      ])
    );
    const bookingTests = await getBookingTests(Array.from(bookingById.keys()));
    const bookingIdsBySlotAndTest = new Map<string, Set<string>>();
    const userBookedSlots = new Set<string>();
    const bookingsWithTests = new Set(
      bookingTests.map((bookingTest) => bookingTest.booking_id)
    );

    if (Array.from(bookingById.keys()).some((bookingId) => !bookingsWithTests.has(bookingId))) {
      throw new Error('Unable to verify the test details for existing bookings.');
    }

    bookingTests.forEach((bookingTest) => {
      if (!testIds.includes(bookingTest.test_id)) return;

      const booking = bookingById.get(bookingTest.booking_id);
      if (!booking) return;

      const slotAndTestKey = `${booking.slotKey}-${bookingTest.test_id}`;
      const bookingIds = bookingIdsBySlotAndTest.get(slotAndTestKey) || new Set<string>();
      bookingIds.add(bookingTest.booking_id);
      bookingIdsBySlotAndTest.set(slotAndTestKey, bookingIds);

      if (booking.patientId === userId) {
        userBookedSlots.add(slotAndTestKey);
      }
    });

    return futureSlots.flatMap((slot) => {
      const slotKey = `${toMinutes(slot.start)}-${toMinutes(slot.end)}`;
      if (testIds.some((testId) => userBookedSlots.has(`${slotKey}-${testId}`))) {
        return [];
      }

      const remainingByTest = testIds.map((testId) => {
        const capacity = slot.testCapacities[testId];
        const bookedCount =
          bookingIdsBySlotAndTest.get(`${slotKey}-${testId}`)?.size || 0;
        return capacity - bookedCount;
      });
      const remainingCapacity = Math.min(...remainingByTest);

      return remainingCapacity > 0
        ? [{ ...slot, remainingCapacity }]
        : [];
    });
  };

  const loadAvailability = async () => {
    if (!selectedLab || !selectedTestIds.length) {
      setError('Please select at least one test.');
      return;
    }

    try {
      setDetailsLoading(true);
      setError('');
      setMessage('');
      setSelectedSlot(null);

      if (
        collectionMethod === 'home_collection' &&
        !canUseHomeCollection
      ) {
        setCollectionMethod('lab_visit');
        setMessage(
          'Switched to Lab Visit because one or more selected tests do not support home collection.'
        );
      }

      const rows = await getLabAvailability(
        selectedLab.id,
        selectedTestIds
      );

      setAvailability(rows);
      setSlots([]);
      setBookingStep('collection');
      setView('booking');
    } catch (err: any) {
      setError(err.message || 'Unable to load available slots.');
    } finally {
      setDetailsLoading(false);
    }
  };

  // Refresh displayed slots when date or collection method changes
  useEffect(() => {
    const requestId = ++slotAvailabilityRequest.current;

    if (view !== 'booking' || !availability.length || !selectedLab) {
      setSlots([]);
      setSlotsLoading(false);
      setSlotsError('');
      return;
    }

    let active = true;
    setSlots([]);
    setSelectedSlot(null);
    setSlotsLoading(true);
    setSlotsError('');
    setError('');

    void getAvailableSlots(
      availability,
      selectedDate,
      collectionMethod,
      selectedLab.id,
      selectedTestIds,
      patientId
    )
      .then((availableSlots) => {
        if (active && requestId === slotAvailabilityRequest.current) {
          setSlots(availableSlots);
        }
      })
      .catch((err: unknown) => {
        if (active && requestId === slotAvailabilityRequest.current) {
          const errorMessage =
            err instanceof Error
              ? `Unable to refresh slot availability: ${err.message}`
              : 'Unable to refresh slot availability.';
          setSlotsError(errorMessage);
          setError(errorMessage);
        }
      })
      .finally(() => {
        if (active && requestId === slotAvailabilityRequest.current) {
          setSlotsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    selectedDate,
    collectionMethod,
    view,
    availability,
    selectedTestIds,
    selectedLab,
    patientId,
  ]);

  const confirmBooking = async () => {
    if (!selectedLab || !selectedSlot || !patientId) {
      setError('Please select a time slot and login again.');
      return;
    }

    if (!isFutureSlot(selectedDate, selectedSlot.start)) {
      setSelectedSlot(null);
      setError('Please select a future available time slot.');
      return;
    }

    if (!patientName.trim() || !patientPhone.trim()) {
      setError('Please enter patient name and phone number.');
      return;
    }

    if (!/^[0-9]{10}$/.test(patientPhone.trim())) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    if (
      collectionMethod === 'home_collection' &&
      !collectionAddress.trim()
    ) {
      setError('Please enter the home collection address.');
      return;
    }

    try {
      setBookingLoading(true);
      setError('');

      const booking = await createLabBooking({
        lab: selectedLab,
        patientId,
        bookingDate: selectedDate,
        slotStart: selectedSlot.start,
        slotEnd: selectedSlot.end,
        collectionMethod,
        collectionAddress,
        patientName,
        patientPhone,
        selectedTests,
        capacity: selectedSlot.capacity,
        testCapacities: selectedSlot.testCapacities,
      });

      setSuccessBooking(booking);
      try {
        const refreshedSlots = await getAvailableSlots(
          availability,
          selectedDate,
          collectionMethod,
          selectedLab.id,
          selectedTestIds,
          patientId
        );
        setSlots(refreshedSlots);
      } catch (refreshError: unknown) {
        setError(
          refreshError instanceof Error
            ? `Booking confirmed, but availability could not be refreshed: ${refreshError.message}`
            : 'Booking confirmed, but availability could not be refreshed.'
        );
      }
      setView('confirmation');
    } catch (err: any) {
      setError(err.message || 'Booking failed. Please try again.');
    } finally {
      setBookingLoading(false);
    }
  };

  const loadMyVisits = async (targetView: 'visits' | 'reports' = 'visits') => {
    if (!patientId) {
      setError('Please login to view your visits.');
      return;
    }

    try {
      setVisitsLoading(true);
      setError('');

      const patientBookings = await getPatientLabBookings(patientId);
      setBookings(patientBookings);

      const bookingIds = patientBookings.map((booking) => booking.id);

      const [testRows, sampleRows, reportRows] = await Promise.all([
        getBookingTests(bookingIds),
        getBookingSamples(bookingIds),
        getBookingReports(bookingIds),
      ]);

      setBookingTests(testRows);
      setSamples(sampleRows);
      setReports(reportRows);

      const labIds = Array.from(
        new Set(patientBookings.map((booking) => booking.lab_id))
      );

      if (labIds.length) {
        const { data, error: labError } = await supabase
          .from('labs')
          .select('id, lab_name')
          .in('id', labIds);

        if (labError) throw labError;

        const names: Record<string, string> = {};
        (data || []).forEach((lab: { id: string; lab_name: string }) => {
          names[lab.id] = lab.lab_name;
        });

        setLabNames(names);
      } else {
        setLabNames({});
      }

      setView(targetView);
    } catch (err: any) {
      setError(err.message || 'Unable to load your lab visits.');
    } finally {
      setVisitsLoading(false);
    }
  };

  const openReport = async (report: LabReport) => {
    try {
      setReportLoading(report.id);
      setError('');

      const url = await getLabReportUrl(report.report_file_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setError(err.message || 'Unable to open report.');
    } finally {
      setReportLoading(null);
    }
  };

  const resetToLabs = () => {
    setSelectedLab(null);
    setTests([]);
    setSelectedTestIds([]);
    setSelectedSlot(null);
    setAvailability([]);
    setSlots([]);
    setSuccessBooking(null);
    setError('');
    setMessage('');
    setSearch('');
    setTestSearch('');
    setCategory('all');
    setTypeFilter('all');
    setLocationFilter('all');
    setBookingStep('collection');
    setView('landing');
    navigate('/clinics/labs');
  };

  const openLab = (lab: Lab, initialTestId?: string) => {
    const basePath = `/clinics/labs/${encodeURIComponent(lab.id)}`;
    navigate(
      initialTestId
        ? `${basePath}/tests?testId=${encodeURIComponent(initialTestId)}`
        : basePath,
    );
  };

  const openLabTests = (lab: Lab) => {
    navigate(`/clinics/labs/${encodeURIComponent(lab.id)}/tests`);
  };

  const renderBookingCard = (booking: LabBooking) => {
    const relatedTests = bookingTests.filter((item) => item.booking_id === booking.id);
    const relatedSamples = samples.filter((item) => item.booking_id === booking.id);
    const relatedReports = reports.filter((item) => item.booking_id === booking.id);

    return (
      <article className="labs-visit-card" key={booking.id}>
        <div className="labs-visit-top">
          <div className="labs-visit-icon"><FlaskConical size={24} /></div>
          <div className="labs-visit-title">
            <h3>{labNames[booking.lab_id] || 'Diagnostic Lab'}</h3>
            <span>{booking.booking_reference}</span>
          </div>
          <span className={getStatusClass(booking.booking_status)}>{booking.booking_status}</span>
        </div>

        <div className="labs-visit-info">
          <span><Calendar size={15} />{formatDate(booking.booking_date)}</span>
          <span><Clock size={15} />{formatTime(booking.slot_start_time)}</span>
          <span>
            {booking.collection_method === 'home_collection' ? <Home size={15} /> : <Building2 size={15} />}
            {booking.collection_method === 'home_collection' ? 'Home Collection' : 'Lab Visit'}
          </span>
        </div>

        <div className="labs-visit-details">
          <strong>Selected Tests</strong>
          {relatedTests.length ? (
            relatedTests.map((test) => (
              <div className="labs-test-line" key={test.id}>
                <span>{test.test_name}</span>
                <span>₹{Number(test.test_price).toFixed(2)}</span>
              </div>
            ))
          ) : (
            <p>No test details available.</p>
          )}
        </div>

        {relatedSamples.length > 0 && (
          <div className="labs-progress-section">
            <strong>Sample Status</strong>
            {relatedSamples.map((sample) => (
              <div className="labs-status-line" key={sample.id}>
                <span>{sample.sample_reference}</span>
                <span className={getStatusClass(sample.sample_status)}>
                  {sample.sample_status.replaceAll('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="labs-progress-section">
          <strong>Reports</strong>
          {relatedReports.length ? (
            relatedReports.map((report) => (
              <div className="labs-report-line" key={report.id}>
                <div>
                  <FileText size={18} />
                  <span>{report.report_name || report.report_reference}</span>
                </div>
                <button
                  type="button"
                  className="labs-report-button"
                  disabled={reportLoading === report.id}
                  onClick={() => openReport(report)}
                >
                  <Download size={15} />
                  {reportLoading === report.id ? 'Opening...' : 'View PDF'}
                </button>
              </div>
            ))
          ) : (
            <p className="labs-muted">Report will appear here after the lab publishes it.</p>
          )}
        </div>
      </article>
    );
  };

  const renderBookingGroup = (
    title: string,
    bookingsInGroup: LabBooking[],
    groupId: string,
  ) => (
    <section className="labs-booking-group" aria-labelledby={groupId}>
      <div className="labs-section-heading labs-booking-group-heading">
        <div>
          <h2 id={groupId}>{title}</h2>
          <p>{bookingsInGroup.length} {bookingsInGroup.length === 1 ? 'booking' : 'bookings'}</p>
        </div>
      </div>
      {bookingsInGroup.length ? (
        <div className="labs-booking-list">{bookingsInGroup.map(renderBookingCard)}</div>
      ) : (
        <div className="labs-booking-empty">
          <Calendar size={19} aria-hidden="true" />
          <p>No {title.toLowerCase()} lab bookings.</p>
        </div>
      )}
    </section>
  );

  const renderVisits = () => {
    const today = getToday();
    const upcomingBookings = bookings
      .filter((booking) => booking.booking_date >= today)
      .sort((a, b) => `${a.booking_date}T${a.slot_start_time}`.localeCompare(`${b.booking_date}T${b.slot_start_time}`));
    const pastBookings = bookings
      .filter((booking) => booking.booking_date < today)
      .sort((a, b) => `${b.booking_date}T${b.slot_start_time}`.localeCompare(`${a.booking_date}T${a.slot_start_time}`));

    return (
      <div className="labs-visits">
        {visitsLoading ? (
          <div className="labs-loading">Loading your visits...</div>
        ) : bookings.length === 0 ? (
          <div className="labs-empty">
            <ClipboardList size={42} />
            <h3>No lab bookings yet</h3>
            <p>Your lab bookings will appear here.</p>
            <button className="labs-primary-button" onClick={resetToLabs} type="button">
              Explore Labs
            </button>
          </div>
        ) : (
          <>
            {renderBookingGroup('Upcoming', upcomingBookings, 'upcoming-lab-bookings-title')}
            {renderBookingGroup('Past', pastBookings, 'past-lab-bookings-title')}
          </>
        )}
      </div>
    );
  };

  const renderReports = () => (
    <div className="labs-visits">
      <section className="labs-reports-shell" aria-labelledby="my-lab-reports-title">
        <div className="labs-section-heading labs-reports-heading">
          <div className="labs-reports-heading-copy">
            <span className="labs-reports-icon"><FileText size={22} /></span>
            <div>
              <span className="labs-reports-eyebrow">YOUR HEALTH RECORDS</span>
              <h2 id="my-lab-reports-title">My Lab Reports</h2>
              <p>Only reports published for your lab bookings are shown here.</p>
            </div>
          </div>
          <button
            className="labs-outline-button"
            onClick={() => void loadMyVisits('reports')}
            type="button"
            disabled={visitsLoading}
            aria-label={visitsLoading ? 'Refreshing lab reports' : 'Refresh lab reports'}
          >
            <RefreshCw size={16} className={visitsLoading ? 'labs-refreshing' : ''} />
            {visitsLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {visitsLoading ? (
          <div className="labs-loading">Loading your lab reports...</div>
        ) : reports.length === 0 ? (
          <div className="labs-empty">
            <FileText size={42} />
            <h3>No published lab reports</h3>
            <p>Your reports will appear here after the laboratory publishes them.</p>
          </div>
        ) : (
          <div className="labs-booking-list labs-reports-list">
            {reports.map((report) => {
              const booking = bookings.find((item) => item.id === report.booking_id);
              const publishedDate = report.published_at
                ? new Date(report.published_at).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Date not available';

              return (
                <article className="labs-visit-card labs-report-card" key={report.id}>
                  <div className="labs-visit-top">
                    <div className="labs-visit-icon">
                      <FileText size={23} />
                    </div>
                    <div className="labs-visit-title">
                      <h3>{report.report_name || report.report_reference}</h3>
                      <span>{report.report_reference}</span>
                    </div>
                    <span className={getStatusClass(report.report_status)}>
                      {report.report_status}
                    </span>
                  </div>

                  <div className="labs-visit-info labs-report-info">
                    <span>
                      <FlaskConical size={15} />
                      {labNames[booking?.lab_id || ''] || 'Lab name not available'}
                    </span>
                    <span>
                      <Calendar size={15} />
                      Published {publishedDate}
                    </span>
                    {booking && <span>Booking {booking.booking_reference}</span>}
                  </div>

                  <div className="labs-report-line">
                    <div>
                      <FileText size={18} />
                      <span>{report.report_name || report.report_reference}</span>
                    </div>
                    <button
                      type="button"
                      className="labs-report-button"
                      disabled={reportLoading === report.id || !report.report_file_path}
                      onClick={() => void openReport(report)}
                    >
                      <Download size={15} />
                      {reportLoading === report.id ? 'Opening...' : 'View PDF'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <>
    <Navbar />
    <div className="labs-page">
      <style>{`
        .labs-page {
          min-height: calc(100vh - 78px);
          padding: 28px 0 52px;
          background: #f3f7f4;
          color: #173a2b;
          font-family: Inter, "Segoe UI", Arial, sans-serif;
          box-sizing: border-box;
        }
        .labs-page * { box-sizing: border-box; }
        .labs-container { width: min(1280px, calc(100% - 48px)); margin: 0 auto; }
        .labs-header {
          display: grid;
          grid-template-columns:60px minmax(0,1fr) auto;
          align-items: center;
          gap: 16px;
          margin-bottom: 34px;
          padding: 8px 0 0;
        }
        .labs-header-back {
          display:grid;
          width:60px;
          height:60px;
          place-items:center;
          border:0;
          border-radius:20px;
          background:#fff;
          color:#193b29;
          cursor:pointer;
          box-shadow:0 2px 6px rgba(20,70,43,.07);
          transition:background .16s ease;
        }
        .labs-header-back:hover { background:#f4faf6 !important; }
        .labs-header-title { grid-column:2; justify-self:center; margin:0; color:#173a2b; text-align:center; font-size:clamp(24px,2.4vw,34px); font-weight:850; letter-spacing:-.7px; }
        .labs-brand { grid-column:2; display:flex; align-items:center; gap:14px; min-width:0; }
        .labs-brand-icon {
          display:grid;
          flex: 0 0 52px;
          width:52px;
          height:52px;
          place-items:center;
          border:1px solid #d4e8db;
          border-radius:16px;
          background:#e8f5ed;
          color:var(--alakart-primary-green);
        }
        .labs-brand h1 { margin:0; color:#123d2b; font-size:clamp(23px,3vw,30px); font-weight:800; letter-spacing:-.7px; }
        .labs-brand p { margin:5px 0 0; color:#61796a; font-size:13px; line-height:1.55; }
        .labs-nav {
          display:flex;
          align-items:center;
          grid-column:3;
          justify-self:end;
        }
        .labs-header-bookings { width:60px !important; height:60px; min-height:60px !important; padding:0 !important; border:0 !important; border-radius:50% !important; background:#dce3de !important; color:#193b29 !important; box-shadow:0 2px 5px #173b2810; transition:background .16s ease,box-shadow .16s ease,transform .16s ease !important; }
        .labs-header-bookings svg { color:var(--alakart-primary-green); }
        .labs-header-bookings:hover { transform:translateY(-1px); background:#d2ddd5 !important; box-shadow:0 5px 12px rgba(20,70,43,.12); }
        .labs-header-bookings:active { transform:translateY(0); }
        .labs-nav button, .labs-outline-button {
          min-height:42px;
          border:1px solid transparent;
          background:transparent;
          color:#65756b;
          border-radius:10px;
          padding:10px 13px;
          cursor:pointer;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          gap:7px;
          font:inherit;
          font-size:13px;
          font-weight:700;
          transition:background .16s ease, color .16s ease, border-color .16s ease, box-shadow .16s ease;
        }
        .labs-nav button:hover:not(.active) { background:#f0f7f2; color:var(--alakart-primary-green); }
        .labs-nav button.active { background:var(--alakart-primary-green); color:#fff; border-color:var(--alakart-primary-green); box-shadow:0 3px 8px rgba(14,112,71,.16); }
        .labs-nav button:focus-visible, .labs-outline-button:focus-visible,
        .labs-primary-button:focus-visible, .labs-back:focus-visible,
        .labs-report-button:focus-visible, .labs-slot:focus-visible,
        .labs-method:focus-visible { outline:3px solid rgba(57,132,90,.28); outline-offset:2px; }
        .labs-search {
          display:flex;
          align-items:center;
          gap:10px;
          background:#fff;
          color:#849188;
          border:1px solid #e1e9e3;
          padding:0 15px;
          border-radius:12px;
          margin-bottom:22px;
          box-shadow:0 3px 10px rgba(20,70,43,.025);
          transition:border-color .16s ease, box-shadow .16s ease;
        }
        .labs-search:focus-within { border-color:var(--alakart-primary-green-border); box-shadow:0 0 0 3px rgba(57,132,90,.1); }
        .labs-search svg { flex:0 0 auto; }
        .labs-search input {
          border:0;
          outline:0;
          width:100%;
          min-height:48px;
          color:#344d3d;
          font:inherit;
          font-size:14px;
          background:transparent;
        }
        .labs-grid {
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          align-items:stretch;
          gap:18px;
        }
        .labs-card, .labs-panel, .labs-visit-card {
          min-width:0;
          background:#fff;
          border:1px solid #e2ebe5;
          border-radius:18px;
          padding:21px;
          box-shadow:0 4px 14px rgba(20,70,43,.035);
        }
        .labs-card {
          display:flex;
          min-height:100%;
          flex-direction:column;
          transition:border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .labs-card:hover { border-color:#d3e6d8; box-shadow:0 12px 25px rgba(25,64,39,.075); transform:translateY(-2px); }
        .labs-card:focus-within { border-color:#cfe2d5; box-shadow:0 0 0 3px rgba(57,132,90,.1), 0 8px 20px rgba(25,64,39,.06); }
        .labs-card-icon, .labs-visit-icon {
          display:grid;
          flex:0 0 48px;
          width:48px;
          height:48px;
          place-items:center;
          border-radius:14px;
          background:#eaf5ee;
          color:var(--alakart-primary-green);
        }
        .labs-card h3 { margin:15px 0 7px; color:#193d2d; font-size:18px; line-height:1.4; font-weight:750; letter-spacing:-.2px; }
        .labs-card p { margin:7px 0; color:#66776c; font-size:13px; line-height:1.6; overflow-wrap:anywhere; }
        .labs-muted { color:#718078; font-size:13px; line-height:1.6; }
        .labs-primary-button {
          min-height:42px;
          border:1px solid var(--alakart-primary-green);
          background:var(--alakart-primary-green);
          color:#fff;
          border-radius:10px;
          padding:10px 16px;
          font:inherit;
          font-size:13px;
          font-weight:750;
          cursor:pointer;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          gap:8px;
          transition:background .16s ease, border-color .16s ease, box-shadow .16s ease, transform .16s ease;
        }
        .labs-primary-button:hover:not(:disabled) { background:var(--alakart-primary-green-hover); border-color:var(--alakart-primary-green-hover); box-shadow:0 5px 12px rgba(23,107,62,.16); transform:translateY(-1px); }
        .labs-primary-button:disabled { opacity:.55; cursor:not-allowed; }
        .labs-card .labs-primary-button { width:100%; margin-top:auto; padding-top:11px; }
        .labs-outline-button { border-color:#dce8e0; background:#fff; color:var(--alakart-primary-green); }
        .labs-outline-button:hover { border-color:#cfe2d5; background:#f4faf6; color:var(--alakart-primary-green-hover); }
        .labs-section-heading {
          display:flex;
          align-items:flex-end;
          justify-content:space-between;
          gap:15px;
          margin:24px 0 16px;
        }
        .labs-section-heading h2 { margin:0 0 5px; color:#173a2b; font-size:22px; line-height:1.3; font-weight:800; letter-spacing:-.35px; }
        .labs-section-heading p { margin:0; color:#718078; font-size:13px; line-height:1.55; }
        .labs-back {
          min-height:36px;
          border:0;
          background:transparent;
          color:#47705a;
          cursor:pointer;
          display:inline-flex;
          align-items:center;
          gap:7px;
          padding:0;
          margin-bottom:14px;
          font:inherit;
          font-size:13px;
          font-weight:700;
          transition:color .16s ease;
        }
        .labs-back:hover { color:var(--alakart-primary-green); }
        .labs-detail-layout {
          display:grid;
          grid-template-columns:minmax(0,1.45fr) minmax(270px,.8fr);
          align-items:start;
          gap:16px;
        }
        .labs-panel h3 { margin:0 0 14px; color:#193d2d; font-size:16px; line-height:1.4; }
        .labs-panel > .labs-brand { margin:0; }
        .labs-test-row {
          display:flex;
          align-items:flex-start;
          gap:12px;
          padding:15px 12px;
          border-bottom:1px solid #edf1ee;
          border-radius:10px;
          cursor:pointer;
          transition:background .16s ease;
        }
        .labs-test-row:last-child { border-bottom:0; }
        .labs-test-row:hover { background:#f7faf8; }
        .labs-test-row input { margin-top:4px; accent-color:var(--alakart-primary-green); }
        .labs-test-row h4 { margin:0 0 5px; color:#193d2d; font-size:14px; line-height:1.4; }
        .labs-test-row p { margin:4px 0; color:#718078; font-size:12px; line-height:1.55; }
        .labs-test-price { margin-left:auto; color:var(--alakart-primary-green); font-size:14px; font-weight:800; white-space:nowrap; }
        .labs-select {
          min-height:42px;
          border:1px solid #e1e9e3;
          background:#fff;
          padding:9px 12px;
          border-radius:10px;
          color:#42584a;
          font:inherit;
          font-size:13px;
          outline-color:#71ad86;
        }
        .labs-summary-line {
          display:flex;
          justify-content:space-between;
          gap:10px;
          padding:11px 0;
          border-bottom:1px solid #edf1ee;
          color:#526b5f;
          font-size:13px;
          overflow-wrap:anywhere;
        }
        .labs-summary-total { color:#183c2c; font-size:17px; font-weight:800; }
        .labs-form-grid {
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:14px;
        }
        .labs-field { display:flex; flex-direction:column; gap:7px; min-width:0; margin-bottom:14px; }
        .labs-field label { color:#405b49; font-size:12px; font-weight:700; }
        .labs-field input, .labs-field textarea {
          width:100%;
          min-height:44px;
          padding:11px 12px;
          border:1px solid #e1e9e3;
          border-radius:10px;
          outline:0;
          color:#344d3d;
          font:inherit;
          font-size:13px;
          background:#fff;
          transition:border-color .16s ease, box-shadow .16s ease;
        }
        .labs-field input:focus, .labs-field textarea:focus { border-color:#71ad86; box-shadow:0 0 0 3px rgba(57,132,90,.1); }
        .labs-field textarea { min-height:85px; resize:vertical; }
        .labs-methods { display:flex; gap:12px; margin:14px 0 22px; flex-wrap:wrap; }
        .labs-method {
          flex:1;
          min-width:180px;
          min-height:116px;
          padding:15px;
          border:1px solid #e1e9e3;
          background:#fff;
          border-radius:13px;
          cursor:pointer;
          text-align:left;
          color:#42584a;
          transition:border-color .16s ease, background .16s ease, box-shadow .16s ease;
        }
        .labs-method:hover:not(:disabled) { border-color:#b7d8c2; }
        .labs-method:disabled { cursor:not-allowed; }
        .labs-method.selected { border:1px solid #65a67b; background:#eef7f1; box-shadow:0 0 0 2px rgba(23,107,62,.08); color:var(--alakart-primary-green); }
        .labs-method strong { display:block; margin:7px 0 4px; color:#193d2d; font-size:13px; }
        .labs-method .labs-muted { display:block; font-size:12px; }
        .labs-slot-grid {
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:8px;
          margin:12px 0 22px;
        }
        .labs-slot {
          min-height:38px;
          display:flex;
          align-items:center;
          justify-content:center;
          border:1px solid #e1e9e3;
          background:#fff;
          padding:8px 5px;
          border-radius:10px;
          color:#42584a;
          cursor:pointer;
          font:inherit;
          font-size:clamp(10px, 2.8vw, 12px);
          font-weight:700;
          white-space:nowrap;
          transition:background .16s ease, color .16s ease, border-color .16s ease, box-shadow .16s ease;
        }
        .labs-slot:hover:not(.selected) { border-color:#b7d8c2; background:#f4faf6; box-shadow:0 2px 8px rgba(20,70,43,.06); }
        .labs-slot.selected { background:var(--alakart-primary-green); color:#fff; border-color:var(--alakart-primary-green); }
        .labs-status {
          display:inline-flex;
          align-items:center;
          border-radius:20px;
          padding:5px 9px;
          font-size:11px;
          font-weight:700;
          text-transform:capitalize;
          white-space:nowrap;
        }
        .labs-status.success { background:#eaf5ee; color:var(--alakart-primary-green); }
        .labs-status.pending { background:#fff5df; color:#896400; }
        .labs-status.danger { background:#fff0ef; color:#a12c25; }
        .labs-visits { display:grid; gap:20px; }
        .labs-reports-shell {
          padding:24px;
          border:1px solid #dfeae2;
          border-radius:20px;
          background:linear-gradient(145deg,#f9fcfa 0%,#f1f7f3 100%);
          box-shadow:0 10px 28px rgba(20,70,43,.045);
        }
        .labs-reports-heading {
          align-items:center;
          margin:0 0 20px;
          padding:0 0 19px;
          border-bottom:1px solid #e2ebe5;
        }
        .labs-reports-heading-copy { display:flex; align-items:center; gap:14px; min-width:0; }
        .labs-reports-icon {
          display:grid;
          flex:0 0 50px;
          width:50px;
          height:50px;
          place-items:center;
          border:1px solid #dcebe0;
          border-radius:15px;
          background:#eaf5ee;
          color:var(--alakart-primary-green);
        }
        .labs-reports-eyebrow { display:block; margin-bottom:4px; color:#718078; font-size:10px; font-weight:800; letter-spacing:1px; }
        .labs-reports-heading h2 { margin:0 0 5px; color:#173a2b; font-size:24px; line-height:1.25; font-weight:850; letter-spacing:-.5px; }
        .labs-reports-heading p { margin:0; color:#718078; font-size:13px; line-height:1.55; }
        .labs-reports-heading > button { flex:0 0 auto; min-height:44px; padding:0 16px; }
        .labs-reports-heading > button:disabled { opacity:.7; cursor:wait; }
        .labs-refreshing { animation:labs-spin .8s linear infinite; }
        .labs-reports-list { gap:14px; }
        .labs-report-card { border-color:#deebe2; box-shadow:0 5px 16px rgba(20,70,43,.04); }
        .labs-report-info { gap:9px; }
        .labs-report-info span { min-height:31px; padding:6px 9px; border:1px solid #e8f0ea; border-radius:9px; background:#f8fbf9; }
        .labs-booking-group {
          padding:20px;
          border:1px solid #e1ebe4;
          border-radius:18px;
          background:rgba(255,255,255,.72);
        }
        .labs-booking-group-heading { align-items:center; margin:0 0 16px; }
        .labs-booking-group-heading h2 { margin-bottom:4px; font-size:20px; }
        .labs-booking-empty {
          display:flex;
          align-items:center;
          gap:10px;
          min-height:58px;
          padding:13px 15px;
          border:1px dashed #dce8df;
          border-radius:12px;
          background:#fbfdfb;
          color:#718078;
        }
        .labs-booking-empty svg { flex:0 0 auto; color:#779582; }
        .labs-booking-empty p { margin:0; font-size:13px; line-height:1.5; }
        .labs-booking-list { display:grid; gap:16px; }
        .labs-visit-card { transition:border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
        .labs-visit-card:hover { transform:translateY(-1px); border-color:#d4e5d9; box-shadow:0 10px 24px rgba(20,70,43,.07); }
        .labs-visit-top { display:flex; align-items:center; gap:12px; min-width:0; }
        .labs-visit-title { flex:1; min-width:0; }
        .labs-visit-title h3 { margin:0 0 5px; color:#193d2d; font-size:16px; line-height:1.4; overflow-wrap:anywhere; }
        .labs-visit-title span { color:#718078; font-size:12px; overflow-wrap:anywhere; }
        .labs-visit-info {
          display:flex;
          gap:12px 18px;
          flex-wrap:wrap;
          margin:15px 0;
          color:#66776c;
          font-size:12px;
        }
        .labs-visit-info span { display:flex; align-items:center; gap:6px; min-width:0; overflow-wrap:anywhere; }
        .labs-visit-info svg { flex:0 0 auto; color:#72907d; }
        .labs-visit-details, .labs-progress-section {
          border-top:1px solid #edf1ee;
          padding-top:14px;
          margin-top:12px;
          color:#405b49;
          font-size:13px;
        }
        .labs-test-line, .labs-status-line {
          display:flex;
          justify-content:space-between;
          gap:12px;
          padding:8px 0;
          color:#526b5f;
          font-size:12px;
          overflow-wrap:anywhere;
        }
        .labs-report-line {
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          padding:12px 0;
          border-top:1px solid #edf1ee;
          margin-top:10px;
        }
        .labs-report-line > div { display:flex; align-items:center; gap:8px; min-width:0; color:#526b5f; font-size:12px; overflow-wrap:anywhere; }
        .labs-report-button {
          flex:0 0 auto;
          min-height:36px;
          border:1px solid #d6e8db;
          color:var(--alakart-primary-green);
          background:#f4faf6;
          padding:8px 11px;
          border-radius:9px;
          cursor:pointer;
          display:flex;
          align-items:center;
          gap:6px;
          font:inherit;
          font-size:12px;
          font-weight:700;
          transition:background .16s ease, border-color .16s ease;
        }
        .labs-report-button:hover:not(:disabled) { background:#eaf5ee; border-color:#bdd9c7; }
        .labs-report-button:disabled { opacity:.55; cursor:not-allowed; }
        .labs-empty, .labs-loading {
          display:flex;
          flex-direction:column;
          align-items:center;
          justify-content:center;
          gap:9px;
          min-height:190px;
          background:#fff;
          border:1px solid #e2ebe5;
          border-radius:17px;
          padding:32px 20px;
          text-align:center;
          color:#718078;
          font-size:13px;
          box-shadow:0 4px 14px rgba(20,70,43,.025);
        }
        .labs-empty h3 { margin:4px 0 0; color:#173a2b; font-size:17px; }
        .labs-empty p { max-width:440px; margin:0; line-height:1.6; }
        .labs-empty > svg { color:var(--alakart-primary-green); }
        .labs-quick-filters { display:flex; justify-content:flex-end; gap:10px; margin:-5px 0 15px; }
        .labs-stepper { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin:0 0 19px; padding:0; list-style:none; }
        .labs-stepper li { display:flex; align-items:center; gap:9px; min-width:0; padding:11px 12px; border:1px solid #e2ebe5; border-radius:12px; background:#fff; color:#718078; }
        .labs-stepper li > span { display:grid; flex:0 0 25px; width:25px; height:25px; place-items:center; border-radius:50%; background:#eef2ef; color:#708078; font-size:11px; font-weight:800; }
        .labs-stepper li strong { overflow:hidden; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
        .labs-stepper li.active { border-color:var(--alakart-primary-green-border); background:var(--alakart-primary-green-soft); color:var(--alakart-primary-green); }
        .labs-stepper li.active > span, .labs-stepper li.complete > span { background:var(--alakart-primary-green); color:#fff; }
        .labs-stepper li.complete { color:#4c715b; }
        .labs-view-tabs { display:flex; gap:5px; width:max-content; max-width:100%; margin:0 0 18px; padding:4px; border:1px solid #e1e9e3; border-radius:12px; background:#fff; }
        .labs-view-tabs button { min-height:38px; padding:8px 13px; border:0; border-radius:9px; background:transparent; color:#65756b; cursor:pointer; font:inherit; font-size:12px; font-weight:700; }
        .labs-view-tabs button.active { background:var(--alakart-primary-green-soft); color:var(--alakart-primary-green); }
        .labs-loading::before {
          content:"";
          width:24px;
          height:24px;
          border:3px solid #dcebe1;
          border-top-color:var(--alakart-primary-green);
          border-radius:50%;
          animation:labs-spin .8s linear infinite;
        }
        @keyframes labs-spin { to { transform:rotate(360deg); } }
        .labs-alert {
          padding:12px 14px;
          border-radius:11px;
          margin:14px 0;
          font-size:13px;
          line-height:1.5;
          display:flex;
          align-items:center;
          gap:8px;
        }
        .labs-alert.error { background:#fff0ef; color:#a12c25; }
        .labs-alert.info { background:#edf7f0; color:var(--alakart-primary-green); }
        .labs-confirmation { text-align:center; max-width:620px; margin:28px auto; padding:28px; }
        .labs-confirmation-icon {
          margin:auto;
          width:62px;
          height:62px;
          border-radius:50%;
          background:#e8f5ed;
          color:var(--alakart-primary-green);
          display:grid;
          place-items:center;
        }
        .labs-confirmation h2 { margin:16px 0 7px; color:#173a2b; font-size:24px; }
        .labs-hero {
          position:relative;
          isolation:isolate;
          display:flex;
          align-items:center;
          min-height:430px;
          padding:48px;
          overflow:hidden;
          border:1px solid #dfe9e1;
          border-radius:28px;
          background:#173d2b;
          box-shadow:0 18px 42px rgba(27,62,42,.12);
          color:#fff;
        }
        .labs-hero::before, .labs-hero::after { position:absolute; z-index:-1; inset:0; content:""; pointer-events:none; }
        .labs-hero::before { background-image:url(${labsHeroImage}); background-position:center 45%; background-size:cover; }
        .labs-hero::after { background:linear-gradient(90deg,rgba(10,43,29,.96) 0%,rgba(12,49,33,.9) 42%,rgba(14,53,36,.55) 70%,rgba(14,53,36,.18) 100%); }
        .labs-hero-content { position:relative; z-index:1; width:min(840px,100%); }
        .labs-eyebrow { display:block; margin-bottom:9px; color:var(--alakart-primary-green); font-size:10px; font-weight:800; letter-spacing:1.15px; }
        .labs-hero .labs-eyebrow { color:#d5eadb; }
        .labs-hero h2 { max-width:700px; margin:0; color:#fff; font-size:clamp(32px,4vw,48px); font-weight:800; letter-spacing:-1.35px; line-height:1.12; }
        .labs-hero-content > p { max-width:620px; margin:15px 0 20px; color:rgba(255,255,255,.88); font-size:15px; line-height:1.65; }
        .labs-hero-search { max-width:700px; margin-bottom:0; border-radius:14px; }
        .labs-clear-search { border:0; background:transparent; color:var(--alakart-primary-green); cursor:pointer; font:inherit; font-size:12px; font-weight:700; }
        .labs-main-section { margin-top:24px; padding:24px; border:1px solid #e1ebe4; border-radius:22px; background:#fff; box-shadow:0 8px 24px rgba(20,70,43,.035); }
        .labs-main-section > .labs-section-heading { margin:0 0 18px; }
        .labs-main-section .labs-quick-filters { margin:0; }
        .labs-category-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; }
        .labs-category-card { min-width:0; min-height:112px; padding:16px; border:1px solid #e0e9e2; border-radius:15px; background:#fbfdfb; color:#365846; text-align:left; cursor:pointer; font:inherit; transition:border-color .16s ease,background .16s ease,box-shadow .16s ease,transform .16s ease; }
        .labs-category-card:hover { border-color:#b9d7c2; background:#f4faf6; transform:translateY(-1px); }
        .labs-category-card.active { border-color:#72ae86; background:#eef7f1; box-shadow:0 0 0 2px rgba(23,107,62,.07); color:var(--alakart-primary-green); }
        .labs-category-card strong, .labs-category-card span { display:block; overflow-wrap:anywhere; }
        .labs-category-card strong { margin-bottom:7px; font-size:14px; }
        .labs-category-card span { color:#718078; font-size:11px; }
        .labs-card-actions { display:flex; gap:9px; margin-top:auto; padding-top:14px; }
        .labs-card-actions > button { flex:1; }
        .labs-card-actions .labs-primary-button { margin-top:0; }
        .labs-directory-card { gap:15px; padding:19px; border-color:#dfe9e2; border-radius:17px; }
        .labs-directory-card-header { display:flex; align-items:center; gap:12px; min-width:0; }
        .labs-directory-card-header .labs-card-icon { flex-basis:48px; width:48px; height:48px; border:1px solid #e0eee4; border-radius:14px; }
        .labs-directory-card-title { flex:1; min-width:0; }
        .labs-directory-card .labs-directory-card-title h3 { margin:0 0 5px; color:#193d2d; font-size:17px; line-height:1.35; overflow-wrap:anywhere; }
        .labs-lab-type { color:#718078; font-size:12px; line-height:1.4; text-transform:capitalize; }
        .labs-directory-card-header > .labs-status { flex:0 0 auto; align-self:flex-start; margin-top:2px; }
        .labs-directory-card-info { display:grid; gap:9px; }
        .labs-directory-card-info > div { display:flex; align-items:flex-start; gap:9px; min-width:0; color:#63766a; font-size:12px; line-height:1.55; overflow-wrap:anywhere; }
        .labs-directory-info-icon { display:grid; flex:0 0 25px; width:25px; height:25px; place-items:center; border-radius:8px; background:#f0f6f2; color:#62836e; }
        .labs-directory-info-icon svg { flex:0 0 auto; }
        .labs-directory-test-count { display:inline-flex; align-items:center; align-self:flex-start; gap:7px; padding:7px 10px; border:1px solid #e1ece4; border-radius:999px; background:#f7fbf8; color:#42664f; font-size:11px; font-weight:750; }
        .labs-directory-test-count svg { color:var(--alakart-primary-green); }
        .labs-directory-card .labs-card-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; padding-top:2px; }
        .labs-directory-card .labs-card-actions > button { min-width:0; min-height:44px; padding:9px 10px; border-radius:11px; font-size:12px; line-height:1.3; }
        .labs-section-heading .labs-card-actions { align-items:center; margin-top:0; padding-top:0; }
        .labs-section-heading .labs-card-actions .labs-select { min-width:150px; }
        .labs-card > .labs-status { align-self:flex-start; }
        .labs-directory-heading { margin-top:5px; }
        .labs-directory-heading .labs-eyebrow { margin-bottom:6px; }
        .labs-directory-heading h2 { margin-bottom:5px; }
        .labs-directory-tools, .labs-catalog-tools { display:grid; grid-template-columns:minmax(0,1fr) 190px 190px; gap:10px; margin-bottom:20px; }
        .labs-directory-tools .labs-search, .labs-catalog-tools .labs-search { margin-bottom:0; }
        .labs-profile-card { padding:24px; border:1px solid #e2ebe5; border-radius:18px; background:#fff; box-shadow:0 4px 14px rgba(20,70,43,.035); }
        .labs-profile-heading { display:flex; align-items:center; gap:15px; padding-bottom:21px; border-bottom:1px solid #edf1ee; }
        .labs-profile-heading h2 { margin:0 0 5px; color:#173a2b; font-size:23px; line-height:1.35; }
        .labs-profile-heading .labs-eyebrow { margin-bottom:5px; }
        .labs-profile-heading p { margin:0; color:#718078; font-size:13px; line-height:1.6; }
        .labs-profile-facts { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; padding-top:19px; }
        .labs-profile-facts > div { min-width:0; display:flex; flex-direction:column; gap:5px; }
        .labs-profile-facts span { color:#718078; font-size:11px; }
        .labs-profile-facts strong { color:#405b49; font-size:13px; overflow-wrap:anywhere; }
        .labs-profile-test-list { display:grid; gap:10px; }
        .labs-detail-page { display:grid; width:100%; max-width:none; gap:20px; margin:0 0 30px; padding:0; border:0; border-radius:0; background:transparent; box-shadow:none; }
        .labs-profile-card { position:relative; overflow:hidden; padding:clamp(20px,3vw,32px); border:1px solid #dcebe1; border-radius:20px; background:radial-gradient(circle at 92% 8%,rgba(147,203,165,.22),transparent 30%),linear-gradient(120deg,#fbfdfb 0%,#edf6ef 100%); box-shadow:none; }
        .labs-profile-heading { align-items:flex-start; padding-bottom:22px; border-bottom:1px solid rgba(37,95,58,.12); }
        .labs-profile-heading .labs-card-icon { flex-basis:58px; width:58px; height:58px; border-radius:17px; }
        .labs-profile-heading-copy { min-width:0; flex:1; }
        .labs-profile-heading h2 { font-size:clamp(22px,3vw,30px); letter-spacing:-.6px; }
        .labs-profile-heading .labs-status { margin-left:auto; }
        .labs-profile-facts { grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:12px; padding-top:20px; }
        .labs-profile-facts > div { min-height:72px; justify-content:center; padding:13px 15px; border:1px solid #e5eee7; border-radius:13px; background:rgba(255,255,255,.82); }
        .labs-profile-facts span { text-transform:uppercase; letter-spacing:.45px; font-size:10px; font-weight:750; }
        .labs-profile-facts strong { font-size:13px; }
        .labs-profile-test-list { grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:13px; }
        .labs-profile-test { min-height:100%; flex-direction:column; padding:18px; border-radius:16px; transition:border-color .16s ease,box-shadow .16s ease,transform .16s ease; }
        .labs-profile-test:hover { transform:translateY(-2px); border-color:#cfe2d5; box-shadow:0 8px 20px rgba(20,70,43,.06); }
        .labs-profile-test-copy { min-width:0; }
        .labs-profile-test-heading { display:flex; align-items:flex-start; gap:11px; }
        .labs-profile-test-icon { display:grid; flex:0 0 38px; width:38px; height:38px; place-items:center; border-radius:12px; background:#eaf5ee; color:var(--alakart-primary-green); }
        .labs-profile-test h3 { margin:0 0 4px; color:#193d2d; font-size:15px; line-height:1.4; }
        .labs-profile-test p { margin:6px 0 0; color:#718078; font-size:12px; line-height:1.55; overflow-wrap:anywhere; }
        .labs-profile-test .labs-test-category { display:inline-flex; margin:0 0 7px; color:#34704b; font-size:10px; font-weight:750; text-transform:uppercase; letter-spacing:.5px; }
        .labs-profile-test-footer { display:flex; width:100%; align-items:center; justify-content:space-between; gap:12px; margin-top:auto; padding-top:15px; }
        .labs-profile-test-footer strong { color:var(--alakart-primary-green); font-size:17px; white-space:nowrap; }
        .labs-profile-test-footer .labs-primary-button { min-height:38px; padding:8px 12px; }
        .labs-profile-tests-section { margin-top:0; padding:clamp(18px,2.2vw,26px); border:1px solid #e1ebe4; border-radius:20px; background:linear-gradient(155deg,#fff 0%,#fbfdfb 100%); box-shadow:0 8px 24px rgba(20,70,43,.045); }
        .labs-profile-tests-section .labs-section-heading { margin:0 0 18px; }
        .labs-catalog-tools { grid-template-columns:minmax(0,1fr) 210px; }
        .labs-tests-page { width:100%; padding:clamp(16px,2.4vw,30px); border:1px solid #e0eae3; border-radius:24px; background:#fff; box-shadow:0 12px 32px rgba(20,70,43,.055); }
        .labs-booking-page { width:100%; padding:clamp(18px,2.4vw,30px); border:1px solid #e0eae3; border-radius:24px; background:#fff; box-shadow:0 12px 32px rgba(20,70,43,.055); }
        .labs-tests-page-intro { margin:0 0 20px; }
        .labs-tests-page-intro .labs-eyebrow { margin-bottom:7px; }
        .labs-tests-page-intro h2 { margin:0 0 7px; color:#173a2b; font-size:clamp(24px,3vw,32px); line-height:1.2; letter-spacing:-.7px; }
        .labs-tests-page-intro p { margin:0; color:#718078; font-size:13px; line-height:1.6; }
        .labs-tests-lab-banner { display:flex; align-items:center; gap:14px; margin-bottom:20px; padding:16px 18px; border:1px solid #dcebe1; border-radius:16px; background:linear-gradient(110deg,#f7fbf8,#edf6ef); }
        .labs-tests-lab-banner .labs-card-icon { flex-basis:46px; width:46px; height:46px; }
        .labs-tests-lab-copy { flex:1; min-width:0; }
        .labs-tests-lab-copy strong { display:block; color:#193d2d; font-size:15px; }
        .labs-tests-lab-copy span { display:block; margin-top:4px; color:#718078; font-size:12px; }
        .labs-catalog-tools { margin-bottom:16px; }
        .labs-test-selection { padding:16px; }
        .labs-test-selection-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:0 2px 12px; }
        .labs-test-selection-heading h3 { margin:0; }
        .labs-test-selection-heading span { padding:5px 9px; border-radius:999px; background:#edf6ef; color:#32704a; font-size:11px; font-weight:750; white-space:nowrap; }
        .labs-test-row { align-items:flex-start; margin:4px 0; padding:15px; border:1px solid #e5ece7; border-radius:13px; background:#fff; }
        .labs-test-row.selected { border-color:#9fc8aa; background:#f3faf5; box-shadow:0 0 0 2px rgba(23,107,62,.045); }
        .labs-test-row input { flex:0 0 auto; width:17px; height:17px; margin:2px 0 0; }
        .labs-test-copy { flex:1; min-width:0; }
        .labs-test-meta { display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin:0 0 6px; }
        .labs-test-meta span { padding:4px 7px; border-radius:999px; background:#f0f5f1; color:#61796a; font-size:10px; font-weight:700; }
        .labs-test-row h4 { font-size:14px; }
        .labs-test-row p { overflow-wrap:anywhere; }
        .labs-test-price { padding-top:2px; font-size:15px; }
        .labs-booking-summary { position:sticky; top:18px; padding:22px; border-color:#dce9df; background:linear-gradient(160deg,#fff,#f8fbf8); }
        .labs-booking-summary-heading { display:flex; align-items:center; gap:10px; margin-bottom:4px; }
        .labs-booking-summary-heading .labs-card-icon { width:38px; height:38px; flex-basis:38px; border-radius:12px; }
        .labs-booking-summary-heading h3 { margin:0; }
        .labs-booking-summary .labs-primary-button { min-height:46px; }
        .labs-empty.compact { min-height:160px; border:0; box-shadow:none; }
        @media(max-width:980px) {
          .labs-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-detail-layout { grid-template-columns:minmax(0,1fr) minmax(250px,.8fr); }
          .labs-profile-facts { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-directory-tools { grid-template-columns:minmax(0,1fr) 170px; }
          .labs-directory-tools .labs-search { grid-column:1 / -1; }
        }
        @media(max-width:760px) {
          .labs-page { padding:20px 0 36px; }
          .labs-container { width:calc(100% - 30px); }
          .labs-header { grid-template-columns:44px minmax(0,1fr) 44px; gap:12px; margin-bottom:25px; padding:0 0 22px; }
          .labs-header-back { width:44px; height:44px; border-radius:15px; }
          .labs-header-title { font-size:24px; }
          .labs-header-bookings { width:44px !important; height:44px; min-height:44px !important; }
          .labs-nav { width:auto; }
          .labs-detail-layout { grid-template-columns:1fr; gap:13px; }
          .labs-form-grid { grid-template-columns:1fr; gap:0; }
          .labs-section-heading { align-items:flex-start; flex-direction:column; }
          .labs-section-heading > button { align-self:stretch; }
          .labs-reports-shell { padding:18px; border-radius:17px; }
          .labs-reports-heading-copy { align-items:flex-start; }
          .labs-reports-icon { flex-basis:42px; width:42px; height:42px; border-radius:13px; }
          .labs-reports-heading h2 { font-size:21px; }
          .labs-booking-group { padding:16px; border-radius:16px; }
          .labs-booking-group-heading { align-items:center; flex-direction:row; }
          .labs-panel, .labs-visit-card { padding:17px; }
          .labs-confirmation { padding:21px; }
          .labs-hero { min-height:400px; padding:36px; }
          .labs-booking-summary { position:static; }
        }
        @media(max-width:560px) {
          .labs-grid { grid-template-columns:1fr; gap:12px; }
          .labs-header { grid-template-columns:38px minmax(0,1fr) 38px; gap:8px; padding:0 0 18px; }
          .labs-brand { align-items:flex-start; }
          .labs-brand-icon { flex-basis:46px; width:46px; height:46px; border-radius:14px; }
          .labs-nav { display:flex; width:auto; gap:0; padding:0; border:0; background:transparent; }
          .labs-header-back { width:38px; height:38px; border-radius:12px; }
          .labs-header-title { font-size:19px; letter-spacing:-.35px; }
          .labs-header-bookings { width:38px !important; height:38px; min-height:38px !important; }
          .labs-nav button { flex:0 0 auto; min-width:38px; min-height:38px; padding:0; gap:0; }
          .labs-nav button svg { width:15px; height:15px; flex:0 0 auto; }
          .labs-card, .labs-panel, .labs-visit-card { padding:16px; border-radius:15px; }
          .labs-reports-shell { padding:14px; border-radius:15px; }
          .labs-reports-heading { margin-bottom:15px; padding-bottom:15px; }
          .labs-reports-heading-copy { gap:11px; }
          .labs-reports-icon { flex-basis:38px; width:38px; height:38px; }
          .labs-reports-eyebrow { font-size:9px; }
          .labs-reports-heading h2 { font-size:19px; }
          .labs-report-info span { width:100%; }
          .labs-booking-group { padding:13px; border-radius:15px; }
          .labs-booking-empty { padding:11px; }
          .labs-visit-top { align-items:flex-start; flex-wrap:wrap; }
          .labs-visit-top > .labs-status { margin-left:60px; }
          .labs-report-line { align-items:flex-start; flex-direction:column; }
          .labs-report-button { width:100%; justify-content:center; }
          .labs-method { min-width:100%; min-height:96px; }
          .labs-slot-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-test-price { font-size:13px; }
          .labs-confirmation { margin:18px auto; padding:18px 15px; }
          .labs-hero { min-height:430px; align-items:flex-start; padding:30px 20px; border-radius:20px; }
          .labs-hero h2 { font-size:clamp(30px,9vw,39px); letter-spacing:-1.1px; }
          .labs-hero-content > p { font-size:13px; }
          .labs-main-section { padding:17px; border-radius:18px; }
          .labs-card-actions { flex-direction:column; }
          .labs-card-actions > button { width:100%; }
          .labs-directory-card { gap:13px; padding:16px; }
          .labs-directory-card-header { align-items:flex-start; gap:10px; }
          .labs-directory-card-header .labs-card-icon { flex-basis:42px; width:42px; height:42px; border-radius:12px; }
          .labs-directory-card .labs-directory-card-title h3 { font-size:16px; }
          .labs-directory-card .labs-card-actions { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-directory-card .labs-card-actions > button { padding:8px 7px; font-size:11px; }
          .labs-directory-tools, .labs-catalog-tools { grid-template-columns:1fr; }
          .labs-directory-tools .labs-search { grid-column:auto; }
          .labs-profile-card { padding:18px; }
          .labs-profile-heading { align-items:flex-start; }
          .labs-profile-heading h2 { font-size:19px; }
          .labs-profile-facts { grid-template-columns:1fr 1fr; gap:15px 10px; }
          .labs-detail-page { gap:14px; padding:0; }
          .labs-profile-tests-section { margin-top:14px; padding:14px; border-radius:16px; }
          .labs-profile-heading .labs-status { margin-left:0; }
          .labs-tests-page { padding:13px; border-radius:19px; }
          .labs-booking-page { padding:14px; border-radius:19px; }
          .labs-tests-lab-banner { align-items:flex-start; padding:13px; }
          .labs-test-row { display:grid; grid-template-columns:18px minmax(0,1fr); gap:10px; }
          .labs-test-row input { grid-column:1; grid-row:1; }
          .labs-test-copy { grid-column:2; grid-row:1; }
          .labs-test-price { grid-column:2; margin-left:0; padding-top:2px; }
          .labs-booking-summary { padding:17px; }
          .labs-profile-test { padding:15px; }
          .labs-profile-test-list { grid-template-columns:1fr; }
          .labs-profile-test-footer { align-items:stretch; }
          .labs-profile-test-footer .labs-primary-button { flex:1; }
          .labs-test-result { grid-template-columns:auto minmax(0,1fr) auto; gap:10px; padding:13px; }
          .labs-test-result > strong { grid-column:2; }
          .labs-test-result > .labs-outline-button { grid-column:3; grid-row:1 / span 2; padding:8px; }
          .labs-quick-filters { display:grid; grid-template-columns:1fr 1fr; }
          .labs-stepper { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-stepper li { padding:9px; }
          .labs-stepper li strong { font-size:10px; }
          .labs-view-tabs { width:100%; }
          .labs-view-tabs button { flex:1; padding:8px 6px; }
        }
        @media(prefers-reduced-motion:reduce) {
          .labs-page *, .labs-page *::before, .labs-page *::after { scroll-behavior:auto !important; animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; }
        }
      `}</style>

     <div className="labs-container">

        {view === 'landing' && (
          <>
            <header className="labs-header">
              <button
                type="button"
                className="labs-header-back"
                onClick={() => navigate('/clinics')}
                aria-label="Back to Clinics"
                title="Back to Clinics"
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
              <h1 className="labs-header-title">Diagnostic Labs</h1>

              <nav className="labs-nav" aria-label="Diagnostic Labs navigation">
                <button
                  type="button"
                  className="labs-header-bookings"
                  onClick={() => void loadMyVisits()}
                  aria-label="My Lab Bookings"
                  title="My Lab Bookings"
                >
                  <CalendarDays size={20} aria-hidden="true" />
                </button>
              </nav>
            </header>
          </>
        )}

        {error && view !== 'booking' && (
          <div className="labs-alert error">
            <AlertCircle size={17} /> {error}
            <button
              type="button"
              onClick={() => setError('')}
              style={{ marginLeft: 'auto', border: 0, background: 'none', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {message && view !== 'booking' && (
          <div className="labs-alert info">
            <AlertCircle size={17} /> {message}
          </div>
        )}

        {loading && view === 'landing' ? (
          <div className="labs-loading">Loading approved laboratories...</div>
        ) : view === 'landing' ? (
          <>
            <section className="labs-hero">
              <div className="labs-hero-content">
                <span className="labs-eyebrow">DIAGNOSTICS, MADE SIMPLE</span>
                <h2>Find Trusted Diagnostic Labs</h2>
                <p>Book diagnostic tests and access your health reports with ease.</p>
                <div className="labs-search labs-hero-search">
                  <Search size={19} color="#71847b" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search labs, locations or available tests"
                    aria-label="Search lab names, locations and diagnostic tests"
                  />
                  {search && (
                    <button
                      type="button"
                      className="labs-clear-search"
                      onClick={() => setSearch('')}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </section>

            <section className="labs-main-section" aria-labelledby="labs-categories-title">
              <div className="labs-section-heading">
                <div>
                  <span className="labs-eyebrow">BROWSE THE ACTIVE CATALOGUE</span>
                  <h2 id="labs-categories-title">Find Your Test</h2>
                  <p>Choose a category from tests currently offered by approved labs.</p>
                </div>
              </div>
              {catalogLoading ? (
                <div className="labs-loading">Loading active test categories...</div>
              ) : catalogError ? (
                <div className="labs-alert error" role="alert">
                  <AlertCircle size={17} /> {catalogError}
                  <button type="button" className="labs-outline-button" onClick={() => setCatalogReloadKey((key) => key + 1)}>
                    <RefreshCw size={15} /> Retry
                  </button>
                </div>
              ) : catalogCategories.length === 1 ? (
                <div className="labs-empty">
                  <FileText size={38} />
                  <h3>No test categories available</h3>
                  <p>Active test categories will appear here when available.</p>
                </div>
              ) : (
                <div className="labs-category-grid">
                  {catalogCategories.map((item) => {
                    const count = item === 'All'
                      ? catalogTests.length
                      : catalogTests.filter(({ test }) => test.category?.trim() === item).length;
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`labs-category-card ${category === item ? 'active' : ''}`}
                        aria-pressed={category === item}
                        onClick={() => setCategory(item)}
                      >
                        <strong>{item === 'All' ? 'All Tests' : item}</strong>
                        <span>{count} {count === 1 ? 'active test' : 'active tests'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="labs-main-section" aria-labelledby="labs-directory-title">
              <div className="labs-section-heading">
                <div>
                  <span className="labs-eyebrow">APPROVED PROVIDERS</span>
                  <h2 id="labs-directory-title">Find Diagnostic Labs</h2>
                  <p>{filteredLabs.length} of {labs.length} approved laboratories</p>
                </div>
                <div className="labs-quick-filters">
                  <select className="labs-select" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter by laboratory type">
                    <option value="all">All lab types</option>
                    {labTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                  <select className="labs-select" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} aria-label="Filter by location">
                    <option value="all">All locations</option>
                    {labLocations.map((locationName) => <option key={locationName} value={locationName}>{locationName}</option>)}
                  </select>
                </div>
              </div>
              {filteredLabs.length === 0 ? (
                <div className="labs-empty">
                  <FlaskConical size={42} />
                  <h3>No laboratories found</h3>
                  <p>Try changing your search or filters.</p>
                </div>
              ) : (
                <div className="labs-grid">
                  {filteredLabs.map((lab) => {
                    const address = [lab.address, lab.city, lab.state, lab.pincode].filter(Boolean).join(', ');
                    const testCount = catalogTests.filter(({ lab: testLab }) => testLab.id === lab.id).length;
                    return (
                      <article className="labs-card labs-directory-card" key={lab.id}>
                        <div className="labs-directory-card-header">
                          <div className="labs-card-icon"><FlaskConical size={24} /></div>
                          <div className="labs-directory-card-title">
                            <h3>{lab.lab_name}</h3>
                            {lab.lab_type && <span className="labs-lab-type">{lab.lab_type}</span>}
                          </div>
                          <span className={getStatusClass(lab.verification_status)}>
                            {lab.verification_status}
                          </span>
                        </div>
                        {(address || lab.phone) && (
                          <div className="labs-directory-card-info">
                            {address && (
                              <div>
                                <span className="labs-directory-info-icon"><MapPin size={15} /></span>
                                <span>{address}</span>
                              </div>
                            )}
                            {lab.phone && (
                              <div>
                                <span className="labs-directory-info-icon"><Phone size={15} /></span>
                                <span>{lab.phone}</span>
                              </div>
                            )}
                          </div>
                        )}
                        {!catalogLoading && !catalogError && testCount > 0 && (
                          <div className="labs-directory-test-count">
                            <FlaskConical size={15} />
                            <span>{testCount} active {testCount === 1 ? 'test' : 'tests'}</span>
                          </div>
                        )}
                        <div className="labs-card-actions">
                          <button type="button" className="labs-outline-button" onClick={() => openLab(lab)}>
                            View Lab Details
                          </button>
                          <button type="button" className="labs-primary-button" onClick={() => openLabTests(lab)}>
                            View Tests
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

          </>
        ) : view === 'profile' ? (
          <>
            <button type="button" className="labs-back" onClick={() => navigate('/clinics/labs')}>
              <ArrowLeft size={17} /> Back to Labs Directory
            </button>
            {loading || detailsLoading ? (
              <div className="labs-loading">Loading lab profile and active tests...</div>
            ) : !selectedLab ? (
              <div className="labs-empty">
                <FlaskConical size={42} />
                <h3>Laboratory not found</h3>
                <p>This laboratory is not available in the approved directory.</p>
                <button type="button" className="labs-primary-button" onClick={() => navigate('/clinics/labs')}>
                  Browse approved labs
                </button>
              </div>
            ) : (
              <div className="labs-detail-page">
                <section className="labs-profile-card">
                  <div className="labs-profile-heading">
                    <div className="labs-card-icon"><FlaskConical size={26} /></div>
                    <div className="labs-profile-heading-copy">
                      <span className="labs-eyebrow">LAB OVERVIEW</span>
                      <h2>{selectedLab.lab_name}</h2>
                      {[selectedLab.address, selectedLab.city, selectedLab.state, selectedLab.pincode].some(Boolean) && (
                        <p>{[selectedLab.address, selectedLab.city, selectedLab.state, selectedLab.pincode].filter(Boolean).join(', ')}</p>
                      )}
                    </div>
                    <span className={getStatusClass(selectedLab.verification_status)}>
                      {selectedLab.verification_status}
                    </span>
                  </div>
                  <div className="labs-profile-facts">
                    {selectedLab.lab_type && <div><span>Laboratory type</span><strong>{selectedLab.lab_type}</strong></div>}
                    {selectedLab.phone && <div><span>Phone</span><strong>{selectedLab.phone}</strong></div>}
                    {selectedLab.email && <div><span>Email</span><strong>{selectedLab.email}</strong></div>}
                    {selectedLab.registration_number && <div><span>Registration number</span><strong>{selectedLab.registration_number}</strong></div>}
                  </div>
                </section>

                <section className="labs-profile-tests-section" aria-labelledby="lab-profile-tests-title">
                <div className="labs-section-heading">
                  <div>
                    <span className="labs-eyebrow">ACTIVE TEST CATALOGUE</span>
                    <h2 id="lab-profile-tests-title">Available Diagnostic Tests</h2>
                    <p>{labProfileTests.length} active {labProfileTests.length === 1 ? 'test' : 'tests'} in this lab’s catalogue</p>
                  </div>
                  <div className="labs-card-actions">
                    <select
                      className="labs-select"
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      aria-label="Filter diagnostic tests by category"
                    >
                      {categories.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="labs-primary-button"
                      disabled={!tests.length}
                      onClick={() => navigate(`/clinics/labs/${encodeURIComponent(selectedLab.id)}/tests`)}
                    >
                      Select Tests
                    </button>
                  </div>
                </div>
                {tests.length === 0 ? (
                  <div className="labs-empty">
                    <FileText size={38} />
                    <h3>No active tests available</h3>
                    <p>This laboratory does not currently have active tests in its catalogue.</p>
                  </div>
                ) : labProfileTests.length === 0 ? (
                  <div className="labs-empty">
                    <FileText size={38} />
                    <h3>No tests in this category</h3>
                    <p>This laboratory has no active tests in the selected category.</p>
                  </div>
                ) : (
                  <div className="labs-profile-test-list">
                    {labProfileTests.map((test) => (
                      <article className="labs-profile-test" key={test.id}>
                        <div className="labs-profile-test-heading">
                          <span className="labs-profile-test-icon"><FlaskConical size={19} aria-hidden="true" /></span>
                          <div className="labs-profile-test-copy">
                            {test.category && <span className="labs-test-category">{test.category}</span>}
                            <h3>{test.test_name}</h3>
                            {test.test_code && <p>Test code: {test.test_code}</p>}
                          </div>
                        </div>
                        {test.description && <p>{test.description}</p>}
                        {test.sample_type && <p><strong>Sample type:</strong> {test.sample_type}</p>}
                        {test.preparation_instructions && <p><strong>Preparation:</strong> {test.preparation_instructions}</p>}
                        {test.report_tat_hours && <p>Report turnaround: {test.report_tat_hours} hours</p>}
                        {test.is_home_collection_available && <p>Home collection available</p>}
                        <div className="labs-profile-test-footer">
                          <strong>₹{Number(test.price).toFixed(2)}</strong>
                          <button
                            type="button"
                            className="labs-primary-button"
                            onClick={() => openLab(selectedLab, test.id)}
                          >
                            Select Test
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                </section>
              </div>
            )}
          </>
        ) : view === 'tests' ? (
          <>
            <button type="button" className="labs-back" onClick={() => selectedLab && navigate(`/clinics/labs/${encodeURIComponent(selectedLab.id)}`)}>
              <ArrowLeft size={17} /> Back to Lab Profile
            </button>
            {loading || detailsLoading || !selectedLab ? (
              <div className="labs-loading">Loading test selection...</div>
            ) : (
              <div className="labs-tests-page">
                <header className="labs-tests-page-intro">
                  <span className="labs-eyebrow">DIAGNOSTIC TEST CATALOGUE</span>
                  <h2>Select tests for your visit</h2>
                  <p>Compare available tests and add the ones you need to your booking.</p>
                </header>

                <section className="labs-tests-lab-banner" aria-label="Selected laboratory">
                  <div className="labs-card-icon"><FlaskConical size={23} aria-hidden="true" /></div>
                  <div className="labs-tests-lab-copy">
                    <strong>{selectedLab.lab_name}</strong>
                    {([selectedLab.city, selectedLab.state].filter(Boolean).length > 0) && (
                      <span>{[selectedLab.city, selectedLab.state].filter(Boolean).join(', ')}</span>
                    )}
                  </div>
                  <span className={getStatusClass(selectedLab.verification_status)}>
                    {selectedLab.verification_status}
                  </span>
                </section>

                <div className="labs-catalog-tools">
                  <div className="labs-search">
                    <Search size={18} color="#71847b" />
                    <input
                      value={testSearch}
                      onChange={(event) => setTestSearch(event.target.value)}
                      placeholder="Search tests in this lab..."
                      aria-label="Search tests in this lab"
                    />
                  </div>
                  <select className="labs-select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter tests by category">
                    {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
                <div className="labs-detail-layout">
                  <div className="labs-panel labs-test-selection">
                    <div className="labs-test-selection-heading">
                      <h3>Available tests</h3>
                      <span>{filteredTests.length} {filteredTests.length === 1 ? 'test' : 'tests'}</span>
                    </div>
                    {filteredTests.length === 0 ? (
                      <div className="labs-empty compact">
                        <FileText size={34} />
                        <h3>No matching active tests</h3>
                        <p>Try another search or category.</p>
                      </div>
                    ) : (
                      filteredTests.map((test) => (
                        <label
                          className={`labs-test-row ${selectedTestIds.includes(test.id) ? 'selected' : ''}`}
                          key={test.id}
                        >
                          <input type="checkbox" checked={selectedTestIds.includes(test.id)} onChange={() => toggleTest(test.id)} />
                          <div className="labs-test-copy">
                            <div className="labs-test-meta">
                              {test.category && <span>{test.category}</span>}
                              {test.test_code && <span>{test.test_code}</span>}
                              {test.sample_type && <span>{test.sample_type}</span>}
                            </div>
                            <h4>{test.test_name}</h4>
                            {test.description && <p>{test.description}</p>}
                            {test.preparation_instructions && <p><strong>Preparation:</strong> {test.preparation_instructions}</p>}
                            {test.report_tat_hours && <p>Report turnaround: {test.report_tat_hours} hours</p>}
                            {test.is_home_collection_available && <p>Home collection available</p>}
                          </div>
                          <span className="labs-test-price">₹{Number(test.price).toFixed(2)}</span>
                        </label>
                      ))
                    )}
                  </div>
                  <aside className="labs-panel labs-booking-summary">
                    <div className="labs-booking-summary-heading">
                      <span className="labs-card-icon"><ClipboardList size={19} aria-hidden="true" /></span>
                      <h3>Booking Summary</h3>
                    </div>
                    <p className="labs-muted">
                      {selectedTestIds.length
                        ? `${selectedTestIds.length} ${selectedTestIds.length === 1 ? 'test' : 'tests'} selected`
                        : 'Select tests to see your booking summary.'}
                    </p>
                    {selectedTests.map((test) => (
                      <div className="labs-summary-line" key={test.id}>
                        <span>{test.test_name}</span>
                        <strong>₹{Number(test.price).toFixed(2)}</strong>
                      </div>
                    ))}
                    <div className="labs-summary-line labs-summary-total">
                      <span>Total</span><span>₹{totalPrice.toFixed(2)}</span>
                    </div>
                    <button type="button" className="labs-primary-button" style={{ width: '100%', marginTop: 18 }} disabled={!selectedTestIds.length || detailsLoading} onClick={loadAvailability}>
                      Continue to Booking <ArrowLeft size={16} style={{ transform: 'rotate(180deg)' }} aria-hidden="true" />
                    </button>
                    <p className="labs-muted" style={{ marginTop: 12 }}>
                      No online payment is collected in this booking flow.
                    </p>
                  </aside>
                </div>
              </div>
            )}
          </>
        ) : view === 'booking' ? (
          <>
            <div className="labs-booking-page">
            {error && (
              <div className="labs-alert error" role="alert">
                <AlertCircle size={17} /> {error}
                <button
                  type="button"
                  onClick={() => setError('')}
                  style={{ marginLeft: 'auto', border: 0, background: 'none', cursor: 'pointer' }}
                  aria-label="Dismiss error"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {message && (
              <div className="labs-alert info" role="status">
                <AlertCircle size={17} /> {message}
              </div>
            )}

            <button
              className="labs-back"
              onClick={() => {
                setError('');
                setMessage('');
                if (bookingStep === 'patient') {
                  setBookingStep('schedule');
                } else if (bookingStep === 'schedule') {
                  setBookingStep('collection');
                } else {
                  setView('tests');
                }
              }}
            >
              <ArrowLeft size={17} />
              {bookingStep === 'collection'
                ? 'Back to Tests'
                : bookingStep === 'schedule'
                  ? 'Back to Collection Method'
                  : 'Back to Date & Time'}
            </button>

            <div className="labs-section-heading">
              <div>
                <h2>Book Your Lab Visit</h2>
                <p>{selectedLab?.lab_name}</p>
              </div>
            </div>

            <ol className="labs-stepper" aria-label="Booking progress">
              <li className="complete"><span>1</span><strong>Select Tests</strong></li>
              <li className={bookingStep === 'collection' ? 'active' : 'complete'}><span>2</span><strong>Collection Method</strong></li>
              <li className={bookingStep === 'schedule' ? 'active' : bookingStep === 'patient' ? 'complete' : ''}><span>3</span><strong>Date &amp; Time</strong></li>
              <li className={bookingStep === 'patient' ? 'active' : ''}><span>4</span><strong>Confirm</strong></li>
            </ol>

            <div className="labs-detail-layout">
              <div className="labs-panel">
                {bookingStep === 'collection' && (
                  <>
                    <h3>Choose a collection method</h3>
                    <div className="labs-methods">
                      <button
                        type="button"
                        className={`labs-method ${collectionMethod === 'lab_visit' ? 'selected' : ''}`}
                        onClick={() => setCollectionMethod('lab_visit')}
                      >
                        <Building2 size={21} />
                        <strong>Visit Lab</strong>
                        <span className="labs-muted">Visit the laboratory</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canUseHomeCollection}
                        className={`labs-method ${collectionMethod === 'home_collection' ? 'selected' : ''}`}
                        onClick={() => setCollectionMethod('home_collection')}
                        style={{ opacity: canUseHomeCollection ? 1 : 0.5 }}
                      >
                        <Home size={21} />
                        <strong>Home Collection</strong>
                        <span className="labs-muted">
                          {canUseHomeCollection
                            ? 'Sample collected from your home'
                            : 'Not available for all selected tests'}
                        </span>
                      </button>
                    </div>
                    <button type="button" className="labs-primary-button" onClick={() => setBookingStep('schedule')}>
                      Continue to Date &amp; Time
                    </button>
                  </>
                )}

                {bookingStep === 'schedule' && (
                  <>
                    <h3>Select a date and time</h3>
                    <div className="labs-field">
                      <label htmlFor="labs-booking-date">Booking date</label>
                      <input
                        id="labs-booking-date"
                        type="date"
                        min={getToday()}
                        value={selectedDate}
                        onChange={(event) => setSelectedDate(event.target.value)}
                      />
                    </div>
                    <h3>Available time slots</h3>
                    {slotsLoading ? (
                      <p className="labs-muted" role="status">Checking availability...</p>
                    ) : slotsError ? (
                      <p className="labs-muted" role="alert">Availability could not be checked. Please try again.</p>
                    ) : visibleSlots.length === 0 ? (
                      <p className="labs-muted" role="status">No available slots for this date</p>
                    ) : (
                      <div className="labs-slot-grid">
                        {visibleSlots.map((slot) => (
                          <button
                            type="button"
                            key={`${slot.start}-${slot.end}`}
                            className={`labs-slot ${selectedSlot?.start === slot.start ? 'selected' : ''}`}
                            aria-label={`${formatTime(slot.start)} - ${formatTime(slot.end)}`}
                            onClick={() => setSelectedSlot(slot)}
                          >
                            {formatTime(slot.start)} - {formatTime(slot.end)}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      className="labs-primary-button"
                      disabled={
                        !selectedSlot ||
                        slotsLoading ||
                        !isFutureSlot(selectedDate, selectedSlot.start, currentTime)
                      }
                      onClick={() => setBookingStep('patient')}
                    >
                      Continue to Patient Details
                    </button>
                  </>
                )}

                {bookingStep === 'patient' && (
                  <>
                    <h3>Confirm patient details</h3>
                    <div className="labs-form-grid">
                      <div className="labs-field">
                        <label>Patient Name *</label>
                        <input
                          value={patientName}
                          onChange={(event) => setPatientName(event.target.value)}
                          placeholder="Enter patient name"
                        />
                      </div>
                      <div className="labs-field">
                        <label>Phone Number *</label>
                        <input
                          value={patientPhone}
                          onChange={(event) => setPatientPhone(event.target.value)}
                          maxLength={10}
                          inputMode="numeric"
                          placeholder="10-digit mobile number"
                        />
                      </div>
                    </div>
                    {collectionMethod === 'home_collection' && (
                      <div className="labs-field">
                        <label>Home Collection Address *</label>
                        <textarea
                          value={collectionAddress}
                          onChange={(event) => setCollectionAddress(event.target.value)}
                          placeholder="Enter complete address"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      className="labs-primary-button"
                      disabled={!selectedSlot || bookingLoading}
                      onClick={confirmBooking}
                    >
                      {bookingLoading ? 'Confirming...' : 'Confirm Appointment'}
                    </button>
                  </>
                )}
              </div>

              <aside className="labs-panel">
                <h3 style={{ marginTop: 0 }}>Booking Summary</h3>
                <p className="labs-muted">{selectedLab?.lab_name}</p>
                {selectedTests.map((test) => (
                  <div className="labs-summary-line" key={test.id}>
                    <span>{test.test_name}</span>
                    <strong>₹{Number(test.price).toFixed(2)}</strong>
                  </div>
                ))}
                <div className="labs-summary-line">
                  <strong>Total Amount</strong>
                  <strong>₹{totalPrice.toFixed(2)}</strong>
                </div>
                <p className="labs-muted">
                  Payment is not included. This will create a booking in your
                  lab bookings.
                </p>
              </aside>
            </div>
            </div>
          </>
        ) : view === 'confirmation' ? (
          <div className="labs-panel labs-confirmation">
            <div className="labs-confirmation-icon">
              <CheckCircle size={38} />
            </div>
            <h2>Booking Confirmed!</h2>
            <p className="labs-muted">
              Your lab booking has been created successfully.
            </p>

            {successBooking && (
              <>
                <div className="labs-summary-line">
                  <span>Booking Reference</span>
                  <strong>{successBooking.booking_reference}</strong>
                </div>
                <div className="labs-summary-line">
                  <span>Lab</span>
                  <strong>{selectedLab?.lab_name}</strong>
                </div>
                <div className="labs-summary-line">
                  <span>Date</span>
                  <strong>{formatDate(successBooking.booking_date)}</strong>
                </div>
                <div className="labs-summary-line">
                  <span>Time</span>
                  <strong>{formatTime(successBooking.slot_start_time)}</strong>
                </div>
                <div className="labs-summary-line">
                  <span>Total</span>
                  <strong>₹{totalPrice.toFixed(2)}</strong>
                </div>
              </>
            )}

            <p className="labs-muted">
              You can track sample status and published reports in My Lab Bookings.
            </p>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 20 }}>
              <button
                type="button"
                className="labs-primary-button"
                onClick={() => void loadMyVisits()}
              >
                <ClipboardList size={17} /> Go to My Lab Bookings
              </button>
              <button
                type="button"
                className="labs-outline-button"
                onClick={resetToLabs}
              >
                Explore More Labs
              </button>
            </div>
          </div>
        ) : view === 'visits' || view === 'reports' ? (
          <>
            <button type="button" className="labs-back" onClick={resetToLabs}>
              <ArrowLeft size={17} /> Back to Diagnostic Labs
            </button>
            <div className="labs-view-tabs" role="tablist" aria-label="Your lab records">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'visits'}
                className={view === 'visits' ? 'active' : ''}
                onClick={() => void loadMyVisits('visits')}
              >
                My Lab Bookings
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'reports'}
                className={view === 'reports' ? 'active' : ''}
                onClick={() => void loadMyVisits('reports')}
              >
                Lab Reports
              </button>
            </div>
            {view === 'visits' ? renderVisits() : renderReports()}
          </>
        ) : null}
      </div>
    </div>
    </>
  );
};

export default Labs;
