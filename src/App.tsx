import { useEffect, useState } from 'react';
import {
  AppView,
  Booking,
  Companion,
  ComplianceActionType,
  ComplianceLogEntry,
  HotelReview,
  ModerationReport,
  PaymentPreferences,
  ReportCategory,
  SafetySettings,
} from './types';
import {
  DEFAULT_PAYMENT_PREFERENCES,
  DEFAULT_SAFETY_SETTINGS,
  formatINR,
  INITIAL_BOOKINGS,
  INITIAL_COMPANIONS,
  INITIAL_COMPLIANCE_LOGS,
  INITIAL_HOTEL_REVIEWS,
  INITIAL_REPORTS,
} from './data/seedData';
import { Navbar } from './components/Navbar';
import { CompanionDirectory } from './components/CompanionDirectory';
import { CompanionModal } from './components/CompanionModal';
import { BookingModal } from './components/BookingModal';
import { ReportModal } from './components/ReportModal';
import { BookingsView } from './components/BookingsView';
import { SafetyCenter } from './components/SafetyCenter';
import { LegalHub } from './components/LegalHub';
import { AdminDashboard } from './components/AdminDashboard';
import { Footer } from './components/Footer';
import { ActiveSafetyPanel } from './components/ActiveSafetyPanel';
import { AgeGateModal } from './components/AgeGateModal';
import { BookingPrefill } from './components/ItineraryPlanner';
import { LocationsMapView } from './components/LocationsMapView';
import { PaymentsView } from './components/PaymentsView';
import { MapsAppProvider } from './components/HotelVenuePhoto';
import { NumberBookingView } from './components/NumberBookingView';

const STORAGE_KEYS = {
  companions: 'linden_companions_v15',
  bookings: 'linden_bookings_v14',
  reports: 'linden_reports_v12',
  logs: 'linden_compliance_logs_v12',
  safety: 'linden_safety_settings_v12',
  hotelReviews: 'linden_hotel_reviews_v16',
  paymentPrefs: 'linden_payment_prefs_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('directory');
  const [companions, setCompanions] = useState<Companion[]>(() =>
    loadStored(STORAGE_KEYS.companions, INITIAL_COMPANIONS),
  );
  const [bookings, setBookings] = useState<Booking[]>(() =>
    loadStored(STORAGE_KEYS.bookings, INITIAL_BOOKINGS),
  );
  const [reports, setReports] = useState<ModerationReport[]>(() =>
    loadStored(STORAGE_KEYS.reports, INITIAL_REPORTS),
  );
  const [complianceLogs, setComplianceLogs] = useState<ComplianceLogEntry[]>(() =>
    loadStored(STORAGE_KEYS.logs, INITIAL_COMPLIANCE_LOGS),
  );
  const [safetySettings, setSafetySettings] = useState<SafetySettings>(() => ({
    ...DEFAULT_SAFETY_SETTINGS,
    ...loadStored(STORAGE_KEYS.safety, DEFAULT_SAFETY_SETTINGS),
  }));
  const [hotelReviews, setHotelReviews] = useState<HotelReview[]>(() =>
    loadStored(STORAGE_KEYS.hotelReviews, INITIAL_HOTEL_REVIEWS),
  );
  const [paymentPreferences, setPaymentPreferences] = useState<PaymentPreferences>(() => ({
    ...DEFAULT_PAYMENT_PREFERENCES,
    ...loadStored(STORAGE_KEYS.paymentPrefs, DEFAULT_PAYMENT_PREFERENCES),
  }));

  const [selectedProfile, setSelectedProfile] = useState<Companion | null>(null);
  const [bookingCompanion, setBookingCompanion] = useState<Companion | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill | null>(null);
  const [reportingCompanion, setReportingCompanion] = useState<Companion | null>(null);
  const [mapCity, setMapCity] = useState<'Bhubaneswar' | 'Puri' | 'Cuttack'>('Bhubaneswar');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.companions, JSON.stringify(companions));
  }, [companions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
  }, [reports]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(complianceLogs));
  }, [complianceLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.safety, JSON.stringify(safetySettings));
  }, [safetySettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.hotelReviews, JSON.stringify(hotelReviews));
  }, [hotelReviews]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.paymentPrefs, JSON.stringify(paymentPreferences));
  }, [paymentPreferences]);

  const appendLog = (
    actor: string,
    actionType: ComplianceActionType,
    target: string,
    summary: string,
  ) => {
    const entry: ComplianceLogEntry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      actor,
      actionType,
      target,
      summary,
    };
    setComplianceLogs((prev) => [entry, ...prev]);
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrimaryBook = () => {
    const firstAvailable = companions.find(
      (c) =>
        c.verificationStatus === 'verified' &&
        !safetySettings.blockedCompanionIds.includes(c.id),
    );
    if (firstAvailable && activeView === 'directory') {
      const el = document.getElementById('companion-directory');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    if (firstAvailable) {
      setBookingCompanion(firstAvailable);
    } else {
      setActiveView('directory');
    }
  };

  const handleCompleteBooking = (
    booking: Booking,
    updatedSafety: Partial<SafetySettings>,
  ) => {
    setBookings((prev) => [booking, ...prev]);
    setSafetySettings((prev) => ({ ...prev, ...updatedSafety }));
    appendLog(
      `${booking.clientName} (Client)`,
      'BOOKING_CONSENT',
      `Booking ${booking.invoiceNumber}`,
      `18+ attested, public venue (${booking.publicVenueName}), and non-sexual mutual consent signed.`,
    );
    appendLog(
      'Billing & Fraud Engine',
      'INVOICE_ISSUED',
      `${booking.invoiceNumber} (${formatINR(booking.totalAmount, true)})`,
      `On-platform ${booking.paymentMethod} invoice issued; fraud check cleared.`,
    );
  };

  const handleCheckIn = (bookingId: string) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? { ...b, status: 'checked_in', safetyCheckInAt: now, lastWellnessCheckAt: now }
          : b,
      ),
    );
    const target = bookings.find((b) => b.id === bookingId);
    if (target) {
      appendLog(
        target.clientName,
        'SAFETY_CHECKIN',
        target.invoiceNumber,
        `Public arrival safety check-in confirmed at ${target.publicVenueName}.`,
      );
    }
  };

  const handleConfirmWellness = (bookingId: string) => {
    const now = new Date().toISOString();
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId ? { ...b, lastWellnessCheckAt: now } : b,
      ),
    );
    const target = bookings.find((b) => b.id === bookingId);
    if (target) {
      appendLog(
        target.clientName,
        'SAFETY_CHECKIN',
        target.invoiceNumber,
        `Active session wellness confirmation logged at ${target.publicVenueName}.`,
      );
    }
  };

  const handleTriggerSos = (bookingId: string, note: string) => {
    const now = new Date().toISOString();
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId ? { ...b, status: 'disputed', sosTriggeredAt: now } : b,
      ),
    );
    const sosReport: ModerationReport = {
      id: `rep-${Date.now()}`,
      targetCompanionId: target.companionId,
      targetCompanionName: target.companionName,
      reporterName: `${target.clientName} (SOS Alert)`,
      category: 'Harassment or Disrespect',
      description: `SOS Safety Escalation on ${target.invoiceNumber} at ${target.publicVenueName}: ${note}`,
      severity: 'high',
      status: 'open',
      createdAt: now,
    };
    setReports((prev) => [sosReport, ...prev]);
    appendLog(
      target.clientName,
      'SOS_ESCALATION',
      target.invoiceNumber,
      `Emergency SOS triggered at ${target.publicVenueName}. Payout frozen & Trust Desk alerted: ${note}`,
    );
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)),
    );
    const target = bookings.find((b) => b.id === bookingId);
    if (target) {
      appendLog(
        target.clientName,
        'DISPUTE_REFUNDED',
        target.invoiceNumber,
        'Session cancelled under policy refund terms.',
      );
    }
  };

  const handleUpdateBookingNumbers = (
    bookingId: string,
    nextClientPhone: string,
    nextEmergencyPhone: string,
  ) => {
    const cleanClient = nextClientPhone.replace(/\D/g, '').slice(-10);
    const cleanEmergency = nextEmergencyPhone.replace(/\D/g, '').slice(-10);
    const formattedClient = `+91 ${cleanClient.slice(0, 5)} ${cleanClient.slice(5)}`;
    const formattedEmergency = `+91 ${cleanEmergency.slice(0, 5)} ${cleanEmergency.slice(5)}`;
    const target = bookings.find((b) => b.id === bookingId);

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              clientPhone: formattedClient,
              emergencyContactPhone: formattedEmergency,
            }
          : b,
      ),
    );
    setSafetySettings((prev) => ({
      ...prev,
      emergencyContactPhone: formattedEmergency,
    }));
    if (target) {
      appendLog(
        target.clientName,
        'SAFETY_CHECKIN',
        target.invoiceNumber,
        `Booking mobile updated to ${formattedClient} and SOS contact updated to ${formattedEmergency}.`,
      );
    }
  };

  const handleDisputeBooking = (bookingId: string, reason: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'disputed' } : b)),
    );
    const newReport: ModerationReport = {
      id: `rep-${Date.now()}`,
      targetCompanionId: target.companionId,
      targetCompanionName: target.companionName,
      reporterName: target.clientName,
      category: 'Harassment or Disrespect',
      description: `Booking ${target.invoiceNumber} dispute: ${reason}`,
      severity: 'high',
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setReports((prev) => [newReport, ...prev]);
    appendLog(
      target.clientName,
      'REPORT_FILED',
      target.invoiceNumber,
      `Dispute & payout freeze opened: ${reason}`,
    );
  };

  const handleBlockCompanion = (companion: Companion) => {
    setSafetySettings((prev) => {
      if (prev.blockedCompanionIds.includes(companion.id)) return prev;
      return {
        ...prev,
        blockedCompanionIds: [...prev.blockedCompanionIds, companion.id],
      };
    });
    appendLog(
      safetySettings.verifiedUserName || 'Platform User',
      'ACCOUNT_BLOCKED',
      companion.name,
      'Companion hidden from user directory via personal block list.',
    );
  };

  const handleUnblockCompanion = (companionId: string) => {
    setSafetySettings((prev) => ({
      ...prev,
      blockedCompanionIds: prev.blockedCompanionIds.filter((id) => id !== companionId),
    }));
  };

  const handleSubmitReport = ({
    companion,
    category,
    description,
    reporterName,
    alsoBlock,
  }: {
    companion: Companion;
    category: ReportCategory;
    description: string;
    reporterName: string;
    alsoBlock: boolean;
  }) => {
    const severity: ModerationReport['severity'] =
      category === 'Prohibited Sexual Solicitation' ||
      category === 'Private Location Request' ||
      category === 'Off-Platform Payment Request'
        ? 'high'
        : 'medium';

    const newReport: ModerationReport = {
      id: `rep-${Date.now()}`,
      targetCompanionId: companion.id,
      targetCompanionName: companion.name,
      reporterName,
      category,
      description,
      severity,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setReports((prev) => [newReport, ...prev]);
    appendLog(
      reporterName,
      'REPORT_FILED',
      companion.name,
      `${category} (${severity.toUpperCase()}): ${description}`,
    );
    if (alsoBlock) {
      handleBlockCompanion(companion);
    }
  };

  const handleVerifyCompanion = (companionId: string) => {
    setCompanions((prev) =>
      prev.map((c) =>
        c.id === companionId
          ? {
              ...c,
              verificationStatus: 'verified',
              kycDetails: {
                ...c.kycDetails,
                govIdVerified: true,
                backgroundCheckCleared: true,
                ageVerified18Plus: true,
              },
            }
          : c,
      ),
    );
    const target = companions.find((c) => c.id === companionId);
    if (target) {
      appendLog(
        'Admin Compliance Officer',
        'KYC_VERIFIED',
        target.name,
        'KYC government ID and background screening approved for public listing.',
      );
    }
  };

  const handleSuspendCompanion = (companionId: string, reason = 'Policy violation') => {
    setCompanions((prev) =>
      prev.map((c) =>
        c.id === companionId ? { ...c, verificationStatus: 'suspended' } : c,
      ),
    );
    const target = companions.find((c) => c.id === companionId);
    if (target) {
      appendLog(
        'Admin Compliance Officer',
        'ACCOUNT_SUSPENDED',
        target.name,
        `Account suspended and removed from directory: ${reason}`,
      );
    }
  };

  const handleReinstateCompanion = (companionId: string) => {
    setCompanions((prev) =>
      prev.map((c) =>
        c.id === companionId ? { ...c, verificationStatus: 'verified' } : c,
      ),
    );
    const target = companions.find((c) => c.id === companionId);
    if (target) {
      appendLog(
        'Admin Compliance Officer',
        'ACCOUNT_REINSTATED',
        target.name,
        'Account reinstated after compliance clearance.',
      );
    }
  };

  const handleUpdateReportStatus = (
    reportId: string,
    status: ModerationReport['status'],
    suspendTarget: boolean,
  ) => {
    const report = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status } : r)),
    );
    if (suspendTarget && report) {
      handleSuspendCompanion(report.targetCompanionId, report.category);
    }
  };

  const handleRefundDisputedBooking = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)),
    );
    if (target) {
      appendLog(
        'Admin Compliance Officer',
        'DISPUTE_REFUNDED',
        target.invoiceNumber,
        `Full refund (${formatINR(target.totalAmount, true)}) issued after dispute audit.`,
      );
    }
  };

  const handleAgeGateVerify = ({ calculatedAge }: { dateOfBirth: string; calculatedAge: number }) => {
    const now = new Date().toISOString();
    setSafetySettings((prev) => ({
      ...prev,
      age18Verified: true,
      verifiedAt: prev.verifiedAt || now,
    }));
    appendLog(
      safetySettings.verifiedUserName || 'Platform Visitor',
      'AGE_VERIFIED',
      `18+ Gate (${calculatedAge} yrs)`,
      'Mandatory 18+ adult entry gate and strict non-sexual public-venue compliance attested.',
    );
  };

  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <MapsAppProvider apiKey={googleMapsApiKey}>
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18181B]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        onPrimaryBook={handlePrimaryBook}
        bookingCount={bookings.filter((b) => b.status !== 'cancelled').length}
      />

      <main className="flex-1">
        {activeView !== 'bookings' &&
          activeView !== 'safety' &&
          bookings.some((b) => b.status === 'checked_in') && (
            <div className="max-w-[1200px] mx-auto px-6 pt-5">
              {bookings
                .filter((b) => b.status === 'checked_in')
                .slice(0, 1)
                .map((activeBooking) => (
                  <ActiveSafetyPanel
                    key={activeBooking.id}
                    booking={activeBooking}
                    safetySettings={safetySettings}
                    onConfirmWellness={handleConfirmWellness}
                    onTriggerSos={handleTriggerSos}
                    compact
                  />
                ))}
            </div>
          )}

        {activeView === 'directory' && (
          <CompanionDirectory
            companions={companions}
            hotelReviews={hotelReviews}
            blockedIds={safetySettings.blockedCompanionIds}
            onSelectCompanion={(c) => setSelectedProfile(c)}
            onBookCompanion={(c, prefill) => {
              setBookingPrefill(prefill || null);
              setBookingCompanion(c);
            }}
            onReportCompanion={(c) => setReportingCompanion(c)}
            onUnblockCompanion={handleUnblockCompanion}
            onAddHotelReview={(review) =>
              setHotelReviews((prev) => [review, ...prev])
            }
            onNavigateLegal={() => handleNavigate('legal')}
            onNavigateSafety={() => handleNavigate('safety')}
            onNavigatePayments={() => handleNavigate('payments')}
            onNavigateLocations={(city) => {
              if (city) setMapCity(city);
              handleNavigate('locations');
            }}
          />
        )}

        {activeView === 'locations' && (
          <LocationsMapView
            key={mapCity}
            companions={companions}
            initialCity={mapCity}
            onBookAtVenue={(c, prefill) => {
              setBookingPrefill(prefill);
              setBookingCompanion(c);
            }}
          />
        )}

        {activeView === 'payments' && (
          <PaymentsView
            paymentPreferences={paymentPreferences}
            bookings={bookings}
            onUpdatePaymentPreferences={(updated) => setPaymentPreferences(updated)}
            onStartBooking={handlePrimaryBook}
            onNavigateBookings={() => handleNavigate('bookings')}
          />
        )}

        {activeView === 'number-booking' && (
          <NumberBookingView
            companions={companions}
            bookings={bookings}
            safetySettings={safetySettings}
            paymentPreferences={paymentPreferences}
            onCreateBooking={handleCompleteBooking}
            onCheckIn={handleCheckIn}
            onCancelBooking={handleCancelBooking}
            onUpdateBookingNumbers={handleUpdateBookingNumbers}
            onNavigateBookings={() => handleNavigate('bookings')}
          />
        )}

        {activeView === 'bookings' && (
          <BookingsView
            bookings={bookings}
            safetySettings={safetySettings}
            onCheckIn={handleCheckIn}
            onConfirmWellness={handleConfirmWellness}
            onTriggerSos={handleTriggerSos}
            onCancelBooking={handleCancelBooking}
            onDisputeBooking={handleDisputeBooking}
            onUpdateBookingNumbers={handleUpdateBookingNumbers}
            onBrowseCompanions={() => handleNavigate('directory')}
            onOpenNumberBooking={() => handleNavigate('number-booking')}
          />
        )}

        {activeView === 'safety' && (
          <SafetyCenter
            companions={companions}
            activeBooking={bookings.find((b) => b.status === 'checked_in')}
            safetySettings={safetySettings}
            onUpdateSafetySettings={(updates) =>
              setSafetySettings((prev) => ({ ...prev, ...updates }))
            }
            onConfirmWellness={handleConfirmWellness}
            onTriggerSos={handleTriggerSos}
            onSubmitIncidentReport={handleSubmitReport}
          />
        )}

        {activeView === 'legal' && <LegalHub />}

        {activeView === 'admin' && (
          <AdminDashboard
            companions={companions}
            bookings={bookings}
            reports={reports}
            complianceLogs={complianceLogs}
            onVerifyCompanion={handleVerifyCompanion}
            onSuspendCompanion={handleSuspendCompanion}
            onReinstateCompanion={handleReinstateCompanion}
            onUpdateReportStatus={handleUpdateReportStatus}
            onRefundDisputedBooking={handleRefundDisputedBooking}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      {selectedProfile && (
        <CompanionModal
          companion={selectedProfile}
          onClose={() => setSelectedProfile(null)}
          onBook={(c) => {
            setSelectedProfile(null);
            setBookingCompanion(c);
          }}
          onReport={(c) => {
            setSelectedProfile(null);
            setReportingCompanion(c);
          }}
          onBlock={handleBlockCompanion}
        />
      )}

      {bookingCompanion && (
        <BookingModal
          companion={bookingCompanion}
          safetySettings={safetySettings}
          paymentPreferences={paymentPreferences}
          initialPrefill={bookingPrefill}
          onClose={() => {
            setBookingCompanion(null);
            setBookingPrefill(null);
          }}
          onCompleteBooking={handleCompleteBooking}
        />
      )}

      {reportingCompanion && (
        <ReportModal
          companion={reportingCompanion}
          onClose={() => setReportingCompanion(null)}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {!safetySettings.age18Verified && (
        <AgeGateModal onVerifyAge18={handleAgeGateVerify} />
      )}
      </div>
    </MapsAppProvider>
  );
}
