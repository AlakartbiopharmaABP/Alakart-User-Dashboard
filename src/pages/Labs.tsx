
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FlaskConical,
  MapPin,
  Phone,
  Calendar,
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
}

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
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
  const routeTestId = new URLSearchParams(location.search).get('testId') || '';
  const [view, setView] = useState<PageView>(routePage);
  const [bookingStep, setBookingStep] = useState<BookingStep>('collection');

  const [labs, setLabs] = useState<Lab[]>([]);
  const [selectedLab, setSelectedLab] = useState<Lab | null>(null);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const testCatalogCache = useRef(new Map<string, LabTest[]>());
  const testCatalogRequests = useRef(new Map<string, Promise<LabTest[]>>());
  const [searchMode, setSearchMode] = useState<'labs' | 'tests'>('labs');
  const [testSearchResults, setTestSearchResults] = useState<TestSearchResult[]>([]);
  const [testSearchLoading, setTestSearchLoading] = useState(false);
  const [testSearchError, setTestSearchError] = useState('');
  const [availability, setAvailability] = useState<LabAvailability[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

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

  const categories = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(tests.map((test) => test.category).filter(Boolean) as string[])
      ),
    ],
    [tests]
  );

  const filteredLabs = useMemo(() => {
    const term = search.toLowerCase().trim();

    return labs.filter((lab) =>
      (typeFilter === 'all' || lab.lab_type === typeFilter) &&
      (locationFilter === 'all' ||
        (lab.city || lab.state || '') === locationFilter) &&
      (!term || searchMode !== 'labs' ||
        [
          lab.lab_name,
          lab.city,
          lab.state,
          lab.lab_type,
          lab.pincode,
          lab.address,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term))
      )
    );
  }, [labs, search, searchMode, typeFilter, locationFilter]);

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

      setSelectedLab(lab);
      setTests([]);
      setSelectedTestIds([]);
      setSelectedSlot(null);
      setAvailability([]);
      setSlots([]);
      setCategory('All');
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
    const term = search.trim().toLowerCase();
    if (view !== 'landing' || searchMode !== 'tests' || term.length < 2) {
      setTestSearchResults([]);
      setTestSearchLoading(false);
      setTestSearchError('');
      return;
    }

    let isCurrent = true;
    setTestSearchLoading(true);
    setTestSearchError('');

    Promise.all(
      labs.map(async (lab) => ({
        lab,
        tests: await getCachedLabTests(lab.id),
      })),
    )
      .then((catalogues) => {
        if (!isCurrent) return;
        setTestSearchResults(
          catalogues.flatMap(({ lab, tests: labTests }) =>
            labTests
              .filter((test) =>
                [
                  test.test_name,
                  test.test_code,
                  test.category,
                  test.description,
                  test.sample_type,
                ]
                  .filter(Boolean)
                  .some((value) => String(value).toLowerCase().includes(term)),
              )
              .map((test) => ({ lab, test })),
          ),
        );
      })
      .catch((err: unknown) => {
        if (!isCurrent) return;
        setTestSearchError(
          err instanceof Error ? err.message : 'Unable to search lab tests.',
        );
      })
      .finally(() => {
        if (isCurrent) setTestSearchLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [view, searchMode, search, labs, getCachedLabTests]);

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
    const day = new Date(`${date}T00:00:00`).getDay();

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

      let commonCapacity = Number(row.max_bookings_per_slot);

      const matchingRows = testRows.slice(1).map((items) =>
        items.find(
          (item) =>
            item.start_time === row.start_time &&
            item.end_time === row.end_time &&
            Number(item.slot_duration_minutes) === duration
        )
      );

      if (matchingRows.some((item) => !item)) return;

      matchingRows.forEach((item) => {
        if (item) {
          commonCapacity = Math.min(
            commonCapacity,
            Number(item.max_bookings_per_slot)
          );
        }
      });

      for (
        let current = start;
        current + duration <= end;
        current += duration
      ) {
        result.push({
          start: toTime(current),
          end: toTime(current + duration),
          capacity: commonCapacity,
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
        setError(
          'Home collection is not available for one or more selected tests.'
        );
        return;
      }

      const rows = await getLabAvailability(
        selectedLab.id,
        selectedTestIds
      );

      setAvailability(rows);
      const generated = generateSlots(
        rows,
        selectedDate,
        collectionMethod
      );
      setSlots(generated);
      setBookingStep('collection');
      setView('booking');

      if (!generated.length) {
        setMessage(
          'No common slots are configured for the selected tests and date.'
        );
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load available slots.');
    } finally {
      setDetailsLoading(false);
    }
  };

  // Refresh displayed slots when date or collection method changes
  useEffect(() => {
    if (view !== 'booking' || !availability.length) return;

    setSelectedSlot(null);

    const generated = generateSlots(
      availability,
      selectedDate,
      collectionMethod
    );

    setSlots(generated);
  }, [selectedDate, collectionMethod, view, availability, selectedTestIds]);

  const confirmBooking = async () => {
    if (!selectedLab || !selectedSlot || !patientId) {
      setError('Please select a time slot and login again.');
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
      });

      setSuccessBooking(booking);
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

  const renderVisits = () => (
    <div className="labs-visits">
      <div className="labs-section-heading">
        <div>
          <h2>My Lab Bookings</h2>
          <p>View your lab bookings, sample status and published reports.</p>
        </div>
        <button
          className="labs-outline-button"
          onClick={() => void loadMyVisits()}
          type="button"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {visitsLoading ? (
        <div className="labs-loading">Loading your visits...</div>
      ) : bookings.length === 0 ? (
        <div className="labs-empty">
          <ClipboardList size={42} />
          <h3>No lab visits yet</h3>
          <p>Your confirmed lab bookings will appear here.</p>
          <button className="labs-primary-button" onClick={resetToLabs}>
            Explore Labs
          </button>
        </div>
      ) : (
        <div className="labs-booking-list">
          {bookings.map((booking) => {
            const relatedTests = bookingTests.filter(
              (item) => item.booking_id === booking.id
            );

            const relatedSamples = samples.filter(
              (item) => item.booking_id === booking.id
            );

            const relatedReports = reports.filter(
              (item) => item.booking_id === booking.id
            );

            return (
              <article className="labs-visit-card" key={booking.id}>
                <div className="labs-visit-top">
                  <div className="labs-visit-icon">
                    <FlaskConical size={24} />
                  </div>

                  <div className="labs-visit-title">
                    <h3>{labNames[booking.lab_id] || 'Diagnostic Lab'}</h3>
                    <span>{booking.booking_reference}</span>
                  </div>

                  <span className={getStatusClass(booking.booking_status)}>
                    {booking.booking_status}
                  </span>
                </div>

                <div className="labs-visit-info">
                  <span>
                    <Calendar size={15} />
                    {formatDate(booking.booking_date)}
                  </span>
                  <span>
                    <Clock size={15} />
                    {formatTime(booking.slot_start_time)}
                  </span>
                  <span>
                    {booking.collection_method === 'home_collection' ? (
                      <Home size={15} />
                    ) : (
                      <Building2 size={15} />
                    )}
                    {booking.collection_method === 'home_collection'
                      ? 'Home Collection'
                      : 'Lab Visit'}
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
                    <p className="labs-muted">
                      Report will appear here after the lab publishes it.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderReports = () => (
    <div className="labs-visits">
      <div className="labs-section-heading">
        <div>
          <h2>My Lab Reports</h2>
          <p>Only reports published for your lab bookings are shown here.</p>
        </div>
        <button
          className="labs-outline-button"
          onClick={() => void loadMyVisits('reports')}
          type="button"
        >
          <RefreshCw size={16} /> Refresh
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
        <div className="labs-booking-list">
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
              <article className="labs-visit-card" key={report.id}>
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

                <div className="labs-visit-info">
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
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 24px;
          padding: 24px;
          border: 1px solid #dcebe1;
          border-radius: 22px;
          background:
            radial-gradient(circle at 92% 10%, rgba(147,203,165,.18), transparent 25%),
            linear-gradient(120deg, #fbfdfb 0%, #eaf4ed 100%);
          box-shadow: 0 4px 14px rgba(20,70,43,.035);
        }
        .labs-brand { display:flex; align-items:center; gap:14px; min-width:0; }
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
          gap:5px;
          flex-wrap:wrap;
          padding:5px;
          border:1px solid #e2ebe5;
          border-radius:14px;
          background:rgba(255,255,255,.82);
        }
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
          gap:16px;
        }
        .labs-card, .labs-panel, .labs-visit-card {
          min-width:0;
          background:#fff;
          border:1px solid #e2ebe5;
          border-radius:17px;
          padding:20px;
          box-shadow:0 4px 14px rgba(20,70,43,.035);
        }
        .labs-card {
          display:flex;
          flex-direction:column;
          transition:border-color .18s ease, box-shadow .18s ease, transform .18s ease;
        }
        .labs-card:hover { border-color:#d3e6d8; box-shadow:0 12px 25px rgba(25,64,39,.075); transform:translateY(-2px); }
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
        .labs-card h3 { margin:15px 0 7px; color:#193d2d; font-size:17px; line-height:1.4; font-weight:750; }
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
          grid-template-columns:repeat(auto-fill,minmax(115px,1fr));
          gap:9px;
          margin:12px 0 22px;
        }
        .labs-slot {
          min-height:42px;
          border:1px solid #e1e9e3;
          background:#fff;
          padding:10px 8px;
          border-radius:10px;
          color:#42584a;
          cursor:pointer;
          font:inherit;
          font-size:13px;
          font-weight:700;
          transition:background .16s ease, color .16s ease, border-color .16s ease;
        }
        .labs-slot:hover:not(.selected) { border-color:#b7d8c2; background:#f4faf6; }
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
        .labs-booking-list { display:grid; gap:16px; }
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
          display:grid;
          grid-template-columns:minmax(0,1.35fr) minmax(260px,.75fr);
          align-items:center;
          gap:30px;
          min-height:340px;
          padding:clamp(25px,5vw,58px);
          overflow:hidden;
          border:1px solid #dcebe1;
          border-radius:24px;
          background:
            radial-gradient(circle at 88% 18%,rgba(119,185,139,.2),transparent 30%),
            linear-gradient(120deg,#fbfdfb 0%,#e9f4ec 100%);
          box-shadow:0 6px 20px rgba(20,70,43,.04);
        }
        .labs-hero-content { max-width:690px; }
        .labs-eyebrow { display:block; margin-bottom:9px; color:var(--alakart-primary-green); font-size:10px; font-weight:800; letter-spacing:1.15px; }
        .labs-hero h2 { max-width:630px; margin:0; color:#123d2b; font-size:clamp(30px,4.2vw,48px); font-weight:800; letter-spacing:-1.35px; line-height:1.12; }
        .labs-hero-content > p { max-width:560px; margin:15px 0 20px; color:#61796a; font-size:14px; line-height:1.7; }
        .labs-search-tabs { display:flex; gap:5px; width:max-content; max-width:100%; margin-bottom:9px; padding:4px; border:1px solid #e1e9e3; border-radius:11px; background:rgba(255,255,255,.82); }
        .labs-search-tabs button { display:inline-flex; align-items:center; gap:7px; min-height:34px; padding:7px 12px; border:0; border-radius:8px; background:transparent; color:#65756b; cursor:pointer; font:inherit; font-size:12px; font-weight:700; }
        .labs-search-tabs button.active { background:var(--alakart-primary-green-soft); color:var(--alakart-primary-green); }
        .labs-hero-search { max-width:660px; margin-bottom:14px; }
        .labs-clear-search { border:0; background:transparent; color:var(--alakart-primary-green); cursor:pointer; font:inherit; font-size:12px; font-weight:700; }
        .labs-hero-actions { display:flex; align-items:center; gap:13px; flex-wrap:wrap; }
        .labs-hero-actions > span { color:#718078; font-size:12px; }
        .labs-hero-art { position:relative; display:grid; min-height:242px; place-items:center; }
        .labs-hero-orbit { position:relative; display:grid; width:212px; height:212px; place-items:center; border:1px solid rgba(78,146,101,.18); border-radius:50%; background:rgba(255,255,255,.32); }
        .labs-hero-orbit::before, .labs-hero-orbit::after { position:absolute; content:""; border:1px solid rgba(78,146,101,.14); border-radius:50%; }
        .labs-hero-orbit::before { inset:19px; }
        .labs-hero-orbit::after { inset:41px; }
        .labs-hero-flask { z-index:1; display:grid; width:112px; height:112px; place-items:center; border:1px solid #d5e9db; border-radius:34px; background:linear-gradient(145deg,#fff,#eaf5ee); color:var(--alakart-primary-green); box-shadow:0 13px 30px rgba(29,93,56,.12); }
        .labs-hero-dot { position:absolute; z-index:2; width:12px; height:12px; border:3px solid #f7fbf8; border-radius:50%; background:#4d9b69; box-shadow:0 0 0 1px #acd1b5; }
        .labs-hero-dot.dot-one { top:36px; right:40px; }
        .labs-hero-dot.dot-two { bottom:36px; left:38px; width:9px; height:9px; }
        .labs-hero-dot.dot-three { top:88px; left:15px; width:7px; height:7px; }
        .labs-hero-note { position:absolute; right:0; bottom:2px; display:flex; flex-direction:column; gap:3px; padding:12px 15px; border:1px solid #e0ebe3; border-radius:12px; background:#fff; box-shadow:0 8px 20px rgba(20,70,43,.06); }
        .labs-hero-note strong { color:#193d2d; font-size:12px; }
        .labs-hero-note span { color:#718078; font-size:11px; }
        .labs-search-results { margin-top:24px; }
        .labs-test-results { display:grid; gap:10px; }
        .labs-test-result { display:grid; grid-template-columns:auto minmax(0,1fr) auto auto; align-items:center; gap:14px; padding:16px; border:1px solid #e2ebe5; border-radius:14px; background:#fff; box-shadow:0 3px 12px rgba(20,70,43,.025); }
        .labs-test-result-icon { display:grid; width:42px; height:42px; place-items:center; border-radius:12px; background:#eaf5ee; color:var(--alakart-primary-green); }
        .labs-test-result-copy { min-width:0; }
        .labs-test-result-copy h3 { margin:0 0 4px; color:#193d2d; font-size:14px; }
        .labs-test-result-copy p, .labs-test-result-copy span { display:block; margin:0; color:#718078; font-size:12px; line-height:1.5; }
        .labs-test-result > strong { color:var(--alakart-primary-green); font-size:14px; white-space:nowrap; }
        .labs-browse-callout { display:flex; align-items:center; justify-content:space-between; gap:20px; margin-top:26px; padding:21px 23px; border:1px solid #dcebe1; border-radius:17px; background:#fff; }
        .labs-browse-callout h2 { margin:0 0 5px; color:#193d2d; font-size:17px; }
        .labs-browse-callout p { margin:0; color:#718078; font-size:12px; line-height:1.55; }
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
        .labs-profile-test { display:flex; align-items:flex-start; justify-content:space-between; gap:18px; padding:17px 19px; border:1px solid #e2ebe5; border-radius:14px; background:#fff; }
        .labs-profile-test h3 { margin:0 0 5px; color:#193d2d; font-size:14px; }
        .labs-profile-test p { margin:4px 0; color:#718078; font-size:12px; line-height:1.55; }
        .labs-profile-test > strong { color:var(--alakart-primary-green); font-size:14px; white-space:nowrap; }
        .labs-catalog-tools { grid-template-columns:minmax(0,1fr) 210px; }
        .labs-test-selection { padding:10px 14px; }
        .labs-test-copy { flex:1; min-width:0; }
        .labs-booking-summary { position:sticky; top:18px; }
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
          .labs-header { align-items:flex-start; flex-direction:column; padding:20px; border-radius:19px; }
          .labs-nav { width:100%; }
          .labs-nav button { flex:1 1 auto; }
          .labs-detail-layout { grid-template-columns:1fr; gap:13px; }
          .labs-form-grid { grid-template-columns:1fr; gap:0; }
          .labs-section-heading { align-items:flex-start; flex-direction:column; }
          .labs-section-heading > button { align-self:stretch; }
          .labs-panel, .labs-visit-card { padding:17px; }
          .labs-confirmation { padding:21px; }
          .labs-hero { grid-template-columns:1fr; gap:8px; min-height:0; padding:30px; }
          .labs-hero-art { display:none; }
          .labs-browse-callout { align-items:flex-start; flex-direction:column; }
          .labs-browse-callout .labs-outline-button { width:100%; }
          .labs-booking-summary { position:static; }
        }
        @media(max-width:560px) {
          .labs-grid { grid-template-columns:1fr; gap:12px; }
          .labs-header { gap:16px; padding:18px; }
          .labs-brand { align-items:flex-start; }
          .labs-brand-icon { flex-basis:46px; width:46px; height:46px; border-radius:14px; }
          .labs-nav { display:grid; grid-template-columns:1fr; gap:3px; padding:4px; }
          .labs-nav button { min-width:0; min-height:42px; padding:8px 5px; gap:4px; font-size:11px; line-height:1.25; }
          .labs-nav button svg { width:15px; height:15px; flex:0 0 auto; }
          .labs-card, .labs-panel, .labs-visit-card { padding:16px; border-radius:15px; }
          .labs-visit-top { align-items:flex-start; flex-wrap:wrap; }
          .labs-visit-top > .labs-status { margin-left:60px; }
          .labs-report-line { align-items:flex-start; flex-direction:column; }
          .labs-report-button { width:100%; justify-content:center; }
          .labs-method { min-width:100%; min-height:96px; }
          .labs-slot-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .labs-test-price { font-size:13px; }
          .labs-confirmation { margin:18px auto; padding:18px 15px; }
          .labs-hero { padding:23px 18px; border-radius:18px; }
          .labs-hero h2 { font-size:29px; letter-spacing:-.8px; }
          .labs-hero-content > p { font-size:13px; }
          .labs-hero-actions { align-items:stretch; flex-direction:column; }
          .labs-hero-actions .labs-primary-button { width:100%; }
          .labs-hero-actions > span { text-align:center; }
          .labs-directory-tools, .labs-catalog-tools { grid-template-columns:1fr; }
          .labs-directory-tools .labs-search { grid-column:auto; }
          .labs-profile-card { padding:18px; }
          .labs-profile-heading { align-items:flex-start; }
          .labs-profile-heading h2 { font-size:19px; }
          .labs-profile-facts { grid-template-columns:1fr 1fr; gap:15px 10px; }
          .labs-profile-test { padding:14px; }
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
            <button
              type="button"
              className="labs-back"
              onClick={() => navigate('/clinics')}
            >
              <ArrowLeft size={17} />
              Back to Clinics
            </button>

            <header className="labs-header">
          <div className="labs-brand">
            <div className="labs-brand-icon">
              <FlaskConical size={27} />
            </div>
            <div>
              <h1>Diagnostic Labs</h1>
              <p>Find labs, book tests and track your reports</p>
            </div>
          </div>

          <nav className="labs-nav">
            <button
              type="button"
              onClick={() => void loadMyVisits()}
            >
              <ClipboardList size={16} /> My Lab Bookings
            </button>
          </nav>
            </header>
          </>
        )}

        {error && (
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

        {message && (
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
                <h2>Search Labs &amp; Tests</h2>
                <p>
                  Search approved laboratories and their active test catalogues,
                  then continue with the existing booking flow.
                </p>

                <div className="labs-search-tabs" role="tablist" aria-label="Search labs or tests">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={searchMode === 'labs'}
                    className={searchMode === 'labs' ? 'active' : ''}
                    onClick={() => setSearchMode('labs')}
                  >
                    <FlaskConical size={16} /> Labs
                  </button>
                </div>

                <div className="labs-search labs-hero-search">
                  <Search size={19} color="#71847b" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={
                      searchMode === 'labs'
                        ? 'Search by lab, city or pincode'
                        : 'Search by test name, category or sample'
                    }
                    aria-label={searchMode === 'labs' ? 'Search labs' : 'Search tests'}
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

                <div className="labs-hero-actions">
                  <span>{labs.length} approved {labs.length === 1 ? 'lab' : 'labs'} available</span>
                </div>
              </div>
              <div className="labs-hero-art" aria-hidden="true">
                <div className="labs-hero-orbit">
                  <div className="labs-hero-flask"><FlaskConical size={62} /></div>
                  <span className="labs-hero-dot dot-one" />
                  <span className="labs-hero-dot dot-two" />
                  <span className="labs-hero-dot dot-three" />
                </div>
                <div className="labs-hero-note">
                  <strong>One simple place</strong>
                  <span>to explore diagnostics</span>
                </div>
              </div>
            </section>

            {searchMode === 'tests' ? (
              <section className="labs-search-results">
                <div className="labs-section-heading">
                  <div>
                    <h2>Matching Tests</h2>
                    <p>
                      {search.trim().length < 2
                        ? 'Enter at least two characters to search active lab tests.'
                        : 'Results are from the active catalogues of approved labs.'}
                    </p>
                  </div>
                </div>
                {testSearchLoading ? (
                  <div className="labs-loading">Searching active lab catalogues...</div>
                ) : testSearchError ? (
                  <div className="labs-alert error"><AlertCircle size={17} /> {testSearchError}</div>
                ) : search.trim().length >= 2 && testSearchResults.length === 0 ? (
                  <div className="labs-empty">
                    <Search size={38} />
                    <h3>No matching tests found</h3>
                    <p>Try another test name or browse the lab directory.</p>
                  </div>
                ) : (
                  <div className="labs-test-results">
                    {testSearchResults.map(({ lab, test }) => (
                      <article className="labs-test-result" key={`${lab.id}-${test.id}`}>
                        <div className="labs-test-result-icon"><FlaskConical size={19} /></div>
                        <div className="labs-test-result-copy">
                          <h3>{test.test_name}</h3>
                          <p>{lab.lab_name}{test.category ? ` · ${test.category}` : ''}</p>
                          {test.description && <span>{test.description}</span>}
                        </div>
                        <strong>₹{Number(test.price).toFixed(2)}</strong>
                        <button
                          type="button"
                          className="labs-outline-button"
                          onClick={() => openLab(lab, test.id)}
                        >
                          Select
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            <section className="labs-available-section">
              <div className="labs-section-heading">
                <div>
                  <h2>Available Labs</h2>
                  <p>{filteredLabs.length} of {labs.length} approved laboratories</p>
                </div>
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
              {filteredLabs.length === 0 ? (
                <div className="labs-empty">
                  <FlaskConical size={42} />
                  <h3>No laboratories found</h3>
                  <p>Try changing your search or filters.</p>
                </div>
              ) : (
                <div className="labs-grid">
                  {filteredLabs.map((lab) => (
                    <article className="labs-card" key={lab.id}>
                      <div className="labs-card-icon"><FlaskConical size={25} /></div>
                      <h3>{lab.lab_name}</h3>
                      <p>{lab.lab_type || 'Laboratory type not available'}</p>
                      <p>
                        <MapPin size={14} style={{ verticalAlign: 'middle' }} />{' '}
                        {[lab.address, lab.city, lab.state, lab.pincode].filter(Boolean).join(', ') || 'Address not available'}
                      </p>
                      {lab.phone && <p><Phone size={14} style={{ verticalAlign: 'middle' }} /> {lab.phone}</p>}
                      <button type="button" className="labs-primary-button" onClick={() => openLab(lab)}>
                        View Details
                      </button>
                    </article>
                  ))}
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
              <>
                <section className="labs-profile-card">
                  <div className="labs-profile-heading">
                    <div className="labs-card-icon"><FlaskConical size={26} /></div>
                    <div>
                      <span className="labs-eyebrow">APPROVED LABORATORY</span>
                      <h2>{selectedLab.lab_name}</h2>
                      <p>
                        {[selectedLab.address, selectedLab.city, selectedLab.state, selectedLab.pincode].filter(Boolean).join(', ') || 'Address not available'}
                      </p>
                    </div>
                  </div>
                  <div className="labs-profile-facts">
                    <div><span>Laboratory type</span><strong>{selectedLab.lab_type || 'Not available'}</strong></div>
                    <div><span>Phone</span><strong>{selectedLab.phone || 'Not available'}</strong></div>
                    <div><span>Email</span><strong>{selectedLab.email || 'Not available'}</strong></div>
                    <div><span>Registration number</span><strong>{selectedLab.registration_number || 'Not available'}</strong></div>
                  </div>
                </section>

                <div className="labs-section-heading">
                  <div>
                    <h2>Available Tests</h2>
                    <p>{tests.length} active {tests.length === 1 ? 'test' : 'tests'} in this lab’s catalogue</p>
                  </div>
                  <button
                    type="button"
                    className="labs-primary-button"
                    disabled={!tests.length}
                    onClick={() => navigate(`/clinics/labs/${encodeURIComponent(selectedLab.id)}/tests`)}
                  >
                    Select Tests
                  </button>
                </div>
                {tests.length === 0 ? (
                  <div className="labs-empty">
                    <FileText size={38} />
                    <h3>No active tests available</h3>
                    <p>This laboratory does not currently have active tests in its catalogue.</p>
                  </div>
                ) : (
                  <div className="labs-profile-test-list">
                    {tests.map((test) => (
                      <article className="labs-profile-test" key={test.id}>
                        <div>
                          <h3>{test.test_name}</h3>
                          <p>{[test.category, test.sample_type].filter(Boolean).join(' · ') || 'Test details not available'}</p>
                          {test.description && <p>{test.description}</p>}
                          {test.preparation_instructions && <p><strong>Preparation:</strong> {test.preparation_instructions}</p>}
                        </div>
                        <strong>₹{Number(test.price).toFixed(2)}</strong>
                      </article>
                    ))}
                  </div>
                )}
              </>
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
              <>
                <div className="labs-section-heading">
                  <div>
                    <span className="labs-eyebrow">{selectedLab.lab_name}</span>
                    <h2>Select your tests</h2>
                    <p>Choose one or more active tests to continue with this lab.</p>
                  </div>
                </div>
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
                    {filteredTests.length === 0 ? (
                      <div className="labs-empty compact">
                        <FileText size={34} />
                        <h3>No matching active tests</h3>
                        <p>Try another search or category.</p>
                      </div>
                    ) : (
                      filteredTests.map((test) => (
                        <label className="labs-test-row" key={test.id}>
                          <input type="checkbox" checked={selectedTestIds.includes(test.id)} onChange={() => toggleTest(test.id)} />
                          <div className="labs-test-copy">
                            <h4>{test.test_name}</h4>
                            <p>{[test.category, test.sample_type].filter(Boolean).join(' · ') || 'Test details not available'}</p>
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
                    <h3>Booking Summary</h3>
                    <p className="labs-muted">{selectedTestIds.length} test(s) selected</p>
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
                      Continue to Booking
                    </button>
                    <p className="labs-muted" style={{ marginTop: 12 }}>
                      No online payment is collected in this booking flow.
                    </p>
                  </aside>
                </div>
              </>
            )}
          </>
        ) : view === 'booking' ? (
          <>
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
                      <label>Booking date</label>
                      <input
                        type="date"
                        min={getToday()}
                        value={selectedDate}
                        onChange={(event) => setSelectedDate(event.target.value)}
                      />
                    </div>
                    <h3>Available time slots</h3>
                    {slots.length === 0 ? (
                      <p className="labs-muted">No slots available for this date and collection method.</p>
                    ) : (
                      <div className="labs-slot-grid">
                        {slots.map((slot) => (
                          <button
                            type="button"
                            key={`${slot.start}-${slot.end}`}
                            className={`labs-slot ${selectedSlot?.start === slot.start ? 'selected' : ''}`}
                            onClick={() => setSelectedSlot(slot)}
                          >
                            {formatTime(slot.start)}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      className="labs-primary-button"
                      disabled={!selectedSlot}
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
              <ArrowLeft size={17} /> Back to Labs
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
