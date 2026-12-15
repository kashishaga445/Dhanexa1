import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { Booking, Companion, ReportCategory, SafetySettings } from '../types';
import { detectComplianceViolation, isValidIndianPhone } from '../data/seedData';
import { ActiveSafetyPanel } from './ActiveSafetyPanel';

interface SafetyCenterProps {
  companions: Companion[];
  activeBooking?: Booking;
  safetySettings: SafetySettings;
  onUpdateSafetySettings: (updates: Partial<SafetySettings>) => void;
  onConfirmWellness: (bookingId: string) => void;
  onTriggerSos: (bookingId: string, note: string) => void;
  onSubmitIncidentReport: (payload: {
    companion: Companion;
    category: ReportCategory;
    description: string;
    reporterName: string;
    alsoBlock: boolean;
  }) => void;
}

const PRE_MEETING_CHECKLIST = [
  'Confirmed the venue is a well-lit public location (museum, cafe, conference hall, or public dining room)',
  'Shared session venue address and expected end time with my emergency contact',
  'Verified that all payments are handled strictly via on-platform invoice (zero cash transfers)',
  'Reviewed the strict non-sexual boundaries and mutual consent policy',
  'Arranged independent arrival and return transportation',
];

const FAQS = [
  {
    q: 'What types of companionship are permitted on Linden Social?',
    a: 'Only strictly non-sexual social companionship in public venues: museum and gallery visits, conferences and networking receptions, architectural city walks, theater or symphony evenings, and dining in public restaurants.',
  },
  {
    q: 'Why are private residences and hotel rooms prohibited?',
    a: 'Our Public-Place-Only rule protects both clients and companions by ensuring all interactions take place in verifiable, populated public venues with clear exit access and zero ambiguity.',
  },
  {
    q: 'How does 18+ age and KYC verification work?',
    a: 'All companions undergo government-issued photo ID verification, third-party background screening, and boundaries training before appearing in the public directory. Clients must attest 18+ eligibility and matching legal identity prior to booking.',
  },
  {
    q: 'Can I pay in cash or tip off-platform?',
    a: 'No. Cash-only payments, anonymous payment channels, and off-platform solicitation are prohibited. Every session uses traceable on-platform invoicing with fraud monitoring and automated refund protections.',
  },
  {
    q: 'What happens if someone requests sexual or intimate services?',
    a: 'Any request or implication of sexual or intimate services triggers immediate account suspension, permanent removal from the platform, full client/companion protection, and reporting to authorities where required by law.',
  },
];

export const SafetyCenter: React.FC<SafetyCenterProps> = ({
  companions,
  activeBooking,
  safetySettings,
  onUpdateSafetySettings,
  onConfirmWellness,
  onTriggerSos,
  onSubmitIncidentReport,
}) => {
  const [name, setName] = useState(safetySettings.verifiedUserName);
  const [email, setEmail] = useState(safetySettings.verifiedUserEmail);
  const [emergencyName, setEmergencyName] = useState(safetySettings.emergencyContactName);
  const [emergencyPhone, setEmergencyPhone] = useState(safetySettings.emergencyContactPhone);
  const [safetyPin, setSafetyPin] = useState(safetySettings.safetyPin || '');
  const [shareUpdates, setShareUpdates] = useState(
    safetySettings.shareUpdatesWithEmergencyContact ?? true,
  );
  const [age18, setAge18] = useState(safetySettings.age18Verified);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setAge18(safetySettings.age18Verified);
  }, [safetySettings.age18Verified]);

  const [venueTestInput, setVenueTestInput] = useState('');
  const [venueTestResult, setVenueTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [checkedItems, setCheckedItems] = useState<number[]>([]);

  const [reportTargetId, setReportTargetId] = useState(companions[0]?.id || '');
  const [reportCategory, setReportCategory] = useState<ReportCategory>(
    'Prohibited Sexual Solicitation',
  );
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [phoneError, setPhoneError] = useState('');

  const handleSaveSafety = (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError('');
    if (emergencyPhone.trim() && !isValidIndianPhone(emergencyPhone)) {
      setPhoneError('Enter a valid 10-digit Indian mobile number (e.g., +91 98610 44192).');
      return;
    }
    onUpdateSafetySettings({
      verifiedUserName: name.trim(),
      verifiedUserEmail: email.trim(),
      emergencyContactName: emergencyName.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
      safetyPin: safetyPin.replace(/\D/g, '').slice(0, 4),
      shareUpdatesWithEmergencyContact: shareUpdates,
      age18Verified: age18,
      verifiedAt: age18 ? safetySettings.verifiedAt || new Date().toISOString() : undefined,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleVenueCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const val = venueTestInput.trim();
    if (!val) {
      setVenueTestResult({
        ok: false,
        message: 'Enter a venue name or street address to verify compliance.',
      });
      return;
    }
    const violation = detectComplianceViolation(val);
    if (violation) {
      setVenueTestResult({
        ok: false,
        message: `Rejected by Public-Place-Only filter: contains restricted term "${violation}". Private residences, hotel rooms, and off-platform requests are barred.`,
      });
    } else {
      setVenueTestResult({
        ok: true,
        message:
          'Venue text cleared automated compliance screening. Remember to confirm it is an open, populated public venue.',
      });
    }
  };

  const toggleChecklist = (idx: number) => {
    setCheckedItems((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
    );
  };

  const handleIncidentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = companions.find((c) => c.id === reportTargetId) || companions[0];
    if (!target || !reportDescription.trim()) return;

    onSubmitIncidentReport({
      companion: target,
      category: reportCategory,
      description: reportDescription.trim(),
      reporterName: name.trim() || 'Safety Center Reporter',
      alsoBlock: false,
    });
    setReportDescription('');
    setReportSubmitted(true);
    setTimeout(() => setReportSubmitted(false), 4000);
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-12">
      <div className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-[#1B4D3E]">
          Trust, Safety &amp; Incident Response
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#18181B] tracking-tight">
          Safety-first architecture for every public session.
        </h1>
        <p className="text-base text-[#52525B] leading-relaxed">
          Linden Social enforces strict non-sexual boundaries, mandatory 18+ identity verification,
          public-venue-only bookings, scheduled arrival check-ins, and zero-tolerance moderation.
        </p>
      </div>

      {/* Live Active Session Safety Panel if checked in */}
      {activeBooking && (
        <ActiveSafetyPanel
          booking={activeBooking}
          safetySettings={safetySettings}
          onConfirmWellness={onConfirmWellness}
          onTriggerSos={onTriggerSos}
        />
      )}

      {/* Prominent Zero-Tolerance Notice */}
      <div className="p-5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-2xl text-sm text-[#3F3F46] leading-relaxed">
        <strong className="text-[#18181B]">Mandatory Compliance Notice: </strong>
        This platform does not facilitate sexual services. Any request for sexual services is
        prohibited and will result in account termination and reporting where required by law.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Emergency Contact, 18+ Verification & Safety PIN */}
        <form
          onSubmit={handleSaveSafety}
          className="lg:col-span-6 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18181B]">
                18+ Verification, Emergency Contact &amp; Safety PIN
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                Configure your trusted contact and optional 4-digit PIN for SOS &amp; check-ins.
              </p>
            </div>
            <PhoneCall className="w-5 h-5 text-[#1B4D3E] shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Your Full Legal Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hannah Brooks"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Emergency Contact Name
              </label>
              <input
                type="text"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="Trusted family member or friend"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Emergency Contact Phone
              </label>
              <input
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="+91 98610 44192"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
              />
              {phoneError && <p className="mt-1 text-xs text-[#B91C1C]">{phoneError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Personal 4-Digit Safety PIN (Optional)
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  maxLength={4}
                  value={safetyPin}
                  onChange={(e) => setSafetyPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 4829"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#3F3F46] cursor-pointer pt-4 sm:pt-5">
              <input
                type="checkbox"
                checked={shareUpdates}
                onChange={(e) => setShareUpdates(e.target.checked)}
                className="mt-0.5 accent-[#1B4D3E]"
              />
              <span>Auto-notify my emergency contact if a check-in is missed</span>
            </label>
          </div>

          <label className="flex items-start gap-3 p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl text-sm text-[#3F3F46] cursor-pointer">
            <input
              type="checkbox"
              checked={age18}
              onChange={(e) => setAge18(e.target.checked)}
              className="mt-1 accent-[#1B4D3E]"
            />
            <span>
              I verify that I am <strong>18 years or older</strong> and consent to KYC identity
              validation and public-venue-only participation.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
              >
                Save Safety Profile
              </button>
              {safetySettings.age18Verified && (
                <button
                  type="button"
                  onClick={() => {
                    setAge18(false);
                    onUpdateSafetySettings({ age18Verified: false });
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer"
                >
                  Re-verify 18+ Gate
                </button>
              )}
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4D3E]">
                <CheckCircle2 className="w-4 h-4" />
                Saved to Safety Profile
              </span>
            )}
          </div>
        </form>

        {/* Direct Incident Report Form */}
        <form
          onSubmit={handleIncidentSubmit}
          className="lg:col-span-6 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18181B]">
                Submit a Safety or Compliance Report
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                Reports escalate directly to our Moderation Queue and Compliance Audit Log.
              </p>
            </div>
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Profile Concerned
              </label>
              <select
                value={reportTargetId}
                onChange={(e) => setReportTargetId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
              >
                {companions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                Incident Category
              </label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value as ReportCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
              >
                <option value="Prohibited Sexual Solicitation">Prohibited Sexual Solicitation</option>
                <option value="Off-Platform Payment Request">Off-Platform Payment Request</option>
                <option value="Private Location Request">Private Location Request</option>
                <option value="Harassment or Disrespect">Harassment or Disrespect</option>
                <option value="Profile Inaccuracy">Profile Inaccuracy</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Incident Details
            </label>
            <textarea
              rows={4}
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Include booking ID, venue name, and details for rapid compliance review..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 transition-colors cursor-pointer"
            >
              File Report to Moderation Queue
            </button>
            {reportSubmitted && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4D3E]">
                <CheckCircle2 className="w-4 h-4" />
                Logged in Moderation Queue
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Interactive Safety Toolkit: Public Venue Screening + Pre-Meeting Readiness Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleVenueCheck}
          className="lg:col-span-5 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18181B]">
                Public Venue Compliance Screener
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                Test any venue or meeting note against our Public-Place-Only compliance filter.
              </p>
            </div>
            <MapPin className="w-5 h-5 text-[#1B4D3E] shrink-0" />
          </div>

          <input
            type="text"
            value={venueTestInput}
            onChange={(e) => setVenueTestInput(e.target.value)}
            placeholder="e.g., Mayfair Lagoon Tea Lounge, Bhubaneswar or Taj Puri Courtyard"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
          />

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
          >
            Check Venue Compliance
          </button>

          {venueTestResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                venueTestResult.ok
                  ? 'bg-[#F3F1EC] border-[#D6D1C7] text-[#1B4D3E]'
                  : 'bg-red-50 border-red-200 text-[#B91C1C]'
              }`}
            >
              {venueTestResult.message}
            </div>
          )}

          <div className="pt-2 border-t border-[#F3F1EC] text-xs text-[#52525B] space-y-1">
            <p className="font-semibold text-[#18181B]">Emergency Helplines</p>
            <p className="tabular-nums">
              Emergency Dispatch: 112 / 100 · Women&apos;s Safety Helpline: 1091 · 24/7 Trust Desk
              via SOS
            </p>
          </div>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18181B]">
                Pre-Session Safety Readiness Checklist
              </h2>
              <p className="text-xs text-[#52525B] mt-1">
                Complete these five precautions before arriving at any public venue.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#1B4D3E] tabular-nums whitespace-nowrap">
              {checkedItems.length} / {PRE_MEETING_CHECKLIST.length} ready
            </span>
          </div>

          <div className="space-y-2.5">
            {PRE_MEETING_CHECKLIST.map((item, idx) => {
              const checked = checkedItems.includes(idx);
              return (
                <label
                  key={item}
                  className={`flex items-start gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#F3F1EC] border-[#1B4D3E]/40 text-[#18181B]'
                      : 'bg-[#FAF9F6] border-[#E5E1D8] text-[#3F3F46]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklist(idx)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>{item}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Incident Response Process */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#1B4D3E]" />
          <h2 className="font-display text-2xl font-semibold text-[#18181B]">
            Moderation Policy &amp; Incident Response Process
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-1.5">
            <p className="font-semibold text-[#18181B]">01. Immediate Triage &amp; Freeze</p>
            <p className="text-[#52525B] leading-relaxed">
              High-severity reports (prohibited solicitation, private location pressure, or SOS
              alerts) freeze payouts and restrict profile visibility while under review.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-[#18181B]">02. Audit &amp; Evidence Preservation</p>
            <p className="text-[#52525B] leading-relaxed">
              Compliance officers inspect booking logs, check-in timestamps, and venue records,
              recording every decision in an exportable compliance ledger.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-[#18181B]">03. Account Termination &amp; Reporting</p>
            <p className="text-[#52525B] leading-relaxed">
              Confirmed violations result in permanent account termination, full client refunds, and
              escalation to law enforcement where legally mandated.
            </p>
          </div>
        </div>
      </div>

      {/* FAQ Accordion */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#18181B]">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-[#E5E1D8] bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#18181B]">{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#52525B] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#52525B] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#52525B] leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
