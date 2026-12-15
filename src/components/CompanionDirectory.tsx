import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  MapPin,
  MessageSquarePlus,
  Phone,
  Search,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { Companion, EventCategory, HotelReview } from '../types';
import {
  detectComplianceViolation,
  EVENT_CATEGORIES,
  EVENT_VENUE_IMAGES,
  formatINR,
  getHotelDirectoryCode,
  HERO_IMAGE_URL,
  PLATFORM_METRICS,
  RECOMMENDED_HOTELS,
  SUPPORTED_LANGUAGES,
} from '../data/seedData';

import { BookingPrefill, ItineraryPlanner } from './ItineraryPlanner';
import { HotelVenuePhoto } from './HotelVenuePhoto';

interface CompanionDirectoryProps {
  companions: Companion[];
  hotelReviews: HotelReview[];
  blockedIds: string[];
  onSelectCompanion: (companion: Companion) => void;
  onBookCompanion: (companion: Companion, prefill?: BookingPrefill) => void;
  onReportCompanion: (companion: Companion) => void;
  onUnblockCompanion: (companionId: string) => void;
  onAddHotelReview: (review: HotelReview) => void;
  onNavigateLegal: () => void;
  onNavigateSafety: () => void;
  onNavigatePayments?: () => void;
  onNavigateLocations?: (city?: 'Bhubaneswar' | 'Puri' | 'Cuttack') => void;
}

const CompanionPhoto: React.FC<{ companion: Companion; className?: string }> = ({
  companion,
  className = '',
}) => {
  const rawVenue = companion.publicVenues[0] || '';
  const hotelName = rawVenue.split('—')[0].split('(')[0].trim() || `${companion.city} Hotel`;
  const hotelQuery = `${hotelName}, ${companion.city}, Odisha, India`;

  return (
    <HotelVenuePhoto
      hotelQuery={hotelQuery}
      hotelLabel={hotelName}
      fallbackSrc={companion.imageUrl}
      fallbackInitials={companion.initials}
      fallbackCity={companion.city}
      className={className}
      showCaption={true}
    />
  );
};

export const CompanionDirectory: React.FC<CompanionDirectoryProps> = ({
  companions,
  hotelReviews,
  blockedIds,
  onSelectCompanion,
  onBookCompanion,
  onReportCompanion,
  onUnblockCompanion,
  onAddHotelReview,
  onNavigateLegal,
  onNavigateSafety,
  onNavigatePayments,
  onNavigateLocations,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | EventCategory>('All');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [reviewCityFilter, setReviewCityFilter] = useState<'All' | 'Bhubaneswar' | 'Puri' | 'Cuttack'>('All');
  const [hotelTierFilter, setHotelTierFilter] = useState<'All' | 'Normal Price' | 'Luxury'>('All');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revHotel, setRevHotel] = useState(RECOMMENDED_HOTELS[0].hotelName);
  const [revReviewer, setRevReviewer] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revEventType, setRevEventType] = useState<EventCategory>(EVENT_CATEGORIES[0]);
  const [revComment, setRevComment] = useState('');
  const [revError, setRevError] = useState('');
  const [revSuccess, setRevSuccess] = useState(false);
  const [copiedHotelPhone, setCopiedHotelPhone] = useState<string | null>(null);

  const handleCopyHotelPhone = (hotelName: string, phone: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(phone).catch(() => {});
    }
    setCopiedHotelPhone(hotelName);
    setTimeout(() => setCopiedHotelPhone(null), 1600);
  };

  const verifiedCompanions = useMemo(
    () =>
      companions.filter(
        (c) => c.verificationStatus === 'verified' && !blockedIds.includes(c.id),
      ),
    [companions, blockedIds],
  );

  const cities = useMemo(
    () => Array.from(new Set(verifiedCompanions.map((c) => c.city))).sort(),
    [verifiedCompanions],
  );

  const languages = SUPPORTED_LANGUAGES;

  const matchingHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return RECOMMENDED_HOTELS.filter((h) => {
      if (selectedCity !== 'All' && h.city !== selectedCity) return false;
      const hay = `${getHotelDirectoryCode(h.hotelName)} ${h.hotelName} ${h.brandNote} ${h.priceTier} ${h.publicArea} ${h.locality} ${h.city} ${h.contactPhone || ''}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }, [searchQuery, selectedCity]);

  const filteredCompanions = useMemo(() => {
    const matchedHotelCities = new Set<string>(matchingHotels.map((h) => h.city));
    return verifiedCompanions.filter((c) => {
      if (selectedCategory !== 'All' && !c.eventTypes.includes(selectedCategory)) {
        return false;
      }
      if (selectedCity !== 'All' && c.city !== selectedCity) {
        return false;
      }
      if (selectedLanguage !== 'All' && !c.languages.includes(selectedLanguage)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.name} ${c.title} ${c.city} ${c.neighborhood} ${c.bio} ${c.interests.join(' ')} ${c.languages.join(' ')} ${c.publicVenues.join(' ')}`.toLowerCase();
        if (!hay.includes(q) && !matchedHotelCities.has(c.city)) return false;
      }
      return true;
    });
  }, [verifiedCompanions, selectedCategory, selectedCity, selectedLanguage, searchQuery, matchingHotels]);

  const blockedCompanions = useMemo(
    () => companions.filter((c) => blockedIds.includes(c.id)),
    [companions, blockedIds],
  );

  const filteredReviews = useMemo(() => {
    if (reviewCityFilter === 'All') return hotelReviews;
    return hotelReviews.filter((r) => r.city === reviewCityFilter);
  }, [hotelReviews, reviewCityFilter]);

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    if (!revReviewer.trim() || !revComment.trim()) {
      setRevError('Please enter your name and your review of the public hotel venue.');
      return;
    }
    const violation = detectComplianceViolation(`${revReviewer} ${revComment}`);
    if (violation) {
      setRevError(
        `Compliance block: "${violation}" is prohibited. Reviews must cover public ground-floor hotel hospitality spaces only.`,
      );
      return;
    }
    const matchedHotel =
      RECOMMENDED_HOTELS.find((h) => h.hotelName === revHotel) || RECOMMENDED_HOTELS[0];
    onAddHotelReview({
      id: `hrev-${Date.now()}`,
      hotelName: matchedHotel.hotelName,
      city: matchedHotel.city,
      publicArea: matchedHotel.publicArea,
      rating: revRating,
      reviewerName: revReviewer.trim(),
      eventType: revEventType,
      date: new Date().toISOString().slice(0, 10),
      comment: revComment.trim(),
      safetyVerified: true,
    });
    setRevReviewer('');
    setRevComment('');
    setRevRating(5);
    setShowReviewForm(false);
    setRevSuccess(true);
    setTimeout(() => setRevSuccess(false), 3500);
  };

  const scrollToDirectory = () => {
    const el = document.getElementById('companion-directory');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <p className="text-sm font-medium text-[#1B4D3E]">
                18+ KYC-Verified · Public Venues Only · Non-Sexual Service
              </p>
              <h1
                className="font-display font-semibold tracking-tight text-[#18181B] leading-[1.12]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.35rem)',
                  textWrap: 'balance',
                }}
              >
                Thoughtful social companions for public events and city life.
              </h1>
              <p className="text-base sm:text-lg text-[#52525B] leading-relaxed max-w-xl">
                Verified social companions for public events, networking, and city experiences.
                Non-sexual, consent-based, and safety-first.
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToDirectory}
                  className="px-6 py-3 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Browse Verified Companions
                </button>
                <button
                  type="button"
                  onClick={onNavigateSafety}
                  className="px-5 py-3 text-sm font-medium text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Review Safety Standards
                </button>
              </div>

              {/* Prominent Non-Sexual Compliance Notice */}
              <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] text-xs sm:text-sm text-[#3F3F46] leading-relaxed">
                <span className="font-semibold text-[#18181B]">Strict Non-Sexual Policy: </span>
                This platform does not facilitate sexual services. Any request for sexual services
                is prohibited and will result in account termination and reporting where required
                by law.{' '}
                <button
                  type="button"
                  onClick={onNavigateLegal}
                  className="underline font-medium text-[#1B4D3E] hover:text-[#143B2F] cursor-pointer"
                >
                  Read Policy
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-[#E5E1D8] bg-[#EFECE4]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE_URL}
                  alt="Two professionals conversing over espresso at a sunlit museum courtyard cafe"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                  <ShieldCheck className="w-10 h-10 text-[#1B4D3E] mb-3" />
                  <p className="font-display text-xl text-[#18181B]">
                    Public Venues &amp; Cultural Gatherings
                  </p>
                  <p className="text-sm text-[#52525B] mt-1 max-w-sm">
                    Conversation, museum visits, networking conferences, and dining in verified public spaces.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
                <p className="text-sm font-medium">
                  Bhubaneswar · Puri · Cuttack — Verified Public Venues
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 4-column Interactive Compliance & Trust Grid */}
        <div className="mt-10 pt-8 border-t border-[#E5E1D8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 01: Sessions + Interactive City Split */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#1B4D3E]/50 transition-colors">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#71717A] tabular-nums">
                <span className="font-medium">01. Odisha Network</span>
                <button
                  type="button"
                  onClick={() => onNavigateLocations?.('Bhubaneswar')}
                  className="inline-flex items-center gap-0.5 font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                >
                  City Map
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-display text-3xl font-semibold text-[#18181B] tabular-nums tracking-tight">
                {PLATFORM_METRICS.sessionsCompleted2026.toLocaleString('en-IN')}
              </p>
              <p className="text-sm font-semibold text-[#18181B]">
                Verified Public Sessions (2026)
              </p>
              <p className="text-xs text-[#52525B] leading-relaxed">
                Museums, cafes &amp; hotel lobbies across Bhubaneswar, Puri &amp; Cuttack.
              </p>
            </div>

            <div className="pt-3 border-t border-[#F3F1EC] space-y-2">
              <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-[#F3F1EC] gap-0.5">
                <span className="bg-[#1B4D3E] w-[55%]" title="Bhubaneswar 55%" />
                <span className="bg-[#3E7B67] w-[27%]" title="Puri 27%" />
                <span className="bg-[#8BB2A4] w-[18%]" title="Cuttack 18%" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#52525B] tabular-nums">
                {(
                  [
                    { city: 'Bhubaneswar', count: 814 },
                    { city: 'Puri', count: 398 },
                    { city: 'Cuttack', count: 270 },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.city}
                    type="button"
                    onClick={() => {
                      setSelectedCity(item.city);
                      scrollToDirectory();
                    }}
                    className={`hover:text-[#1B4D3E] hover:underline cursor-pointer ${
                      selectedCity === item.city ? 'font-semibold text-[#1B4D3E]' : ''
                    }`}
                  >
                    {item.city === 'Bhubaneswar' ? 'BBSR' : item.city} {item.count}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card 02: 100% KYC & Screening Track */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#1B4D3E]/50 transition-colors">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#71717A] tabular-nums">
                <span className="font-medium">02. Identity Gate</span>
                <button
                  type="button"
                  onClick={onNavigateSafety}
                  className="inline-flex items-center gap-0.5 font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                >
                  Standards
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-display text-3xl font-semibold text-[#18181B] tabular-nums tracking-tight">
                {PLATFORM_METRICS.kycPassRate}
              </p>
              <p className="text-sm font-semibold text-[#18181B]">
                18+ KYC &amp; Background Screened
              </p>
              <p className="text-xs text-[#52525B] leading-relaxed">
                Government ID verification, criminal screening &amp; annual boundaries training.
              </p>
            </div>

            <div className="pt-3 border-t border-[#F3F1EC] space-y-2">
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#F3F1EC]">
                <div className="h-full bg-[#1B4D3E] w-full" />
              </div>
              <p className="text-[11px] text-[#52525B] flex items-center justify-between">
                <span>Gov ID · Background</span>
                <span className="font-medium text-[#1B4D3E]">3-Step Cleared</span>
              </p>
            </div>
          </div>

          {/* Card 03: Arrival Check-In & Escrow Link */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#1B4D3E]/50 transition-colors">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#71717A] tabular-nums">
                <span className="font-medium">03. Arrival Log</span>
                {onNavigatePayments ? (
                  <button
                    type="button"
                    onClick={onNavigatePayments}
                    className="inline-flex items-center gap-0.5 font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                  >
                    Escrow Modes
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onNavigateSafety}
                    className="inline-flex items-center gap-0.5 font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                  >
                    Check-In
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="font-display text-3xl font-semibold text-[#18181B] tabular-nums tracking-tight">
                {PLATFORM_METRICS.onTimeCheckInRate}
              </p>
              <p className="text-sm font-semibold text-[#18181B]">
                Arrival Check-In Compliance
              </p>
              <p className="text-xs text-[#52525B] leading-relaxed">
                Scheduled public-venue arrival confirmations linked to emergency contacts.
              </p>
            </div>

            <div className="pt-3 border-t border-[#F3F1EC] space-y-2">
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#F3F1EC]">
                <div className="h-full bg-[#1B4D3E]" style={{ width: '99.6%' }} />
              </div>
              <p className="text-[11px] text-[#52525B] flex items-center justify-between tabular-nums">
                <span>Lobby Handshake PIN</span>
                <span className="font-medium text-[#1B4D3E]">+91 Contact Sync</span>
              </p>
            </div>
          </div>

          {/* Card 04: Median Triage SLA Timeline */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#1B4D3E]/50 transition-colors">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#71717A] tabular-nums">
                <span className="font-medium">04. Response SLA</span>
                <button
                  type="button"
                  onClick={onNavigateLegal}
                  className="inline-flex items-center gap-0.5 font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                >
                  Policy
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-display text-3xl font-semibold text-[#18181B] tabular-nums tracking-tight">
                {PLATFORM_METRICS.medianIncidentTriageMinutes} min
              </p>
              <p className="text-sm font-semibold text-[#18181B]">
                Median Safety Triage Time
              </p>
              <p className="text-xs text-[#52525B] leading-relaxed">
                Immediate payout freeze, instant blocking, and 24-hour compliance log auditing.
              </p>
            </div>

            <div className="pt-3 border-t border-[#F3F1EC] space-y-2">
              <div className="grid grid-cols-3 gap-1 text-[11px] text-center tabular-nums">
                <div className="py-1 rounded bg-[#F3F1EC] font-medium text-[#1B4D3E]">
                  0m Freeze
                </div>
                <div className="py-1 rounded bg-[#F3F1EC] font-medium text-[#18181B]">
                  14m Triage
                </div>
                <div className="py-1 rounded bg-[#F3F1EC] text-[#52525B]">
                  24h Audit
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Companion Directory */}
      <section
        id="companion-directory"
        className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#E5E1D8]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#18181B] tracking-tight">
              Verified Social Companions
            </h2>
            <p className="mt-1 text-sm text-[#52525B]">
              Select a social, event, city guide, or networking companion for verified public venues.
            </p>
          </div>
          <p className="text-sm text-[#52525B] tabular-nums">
            Showing {filteredCompanions.length} of {verifiedCompanions.length} verified companions
          </p>
        </div>

        {/* Interactive Filter Toolbar */}
        <div className="space-y-4 mb-8">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F3F1EC] rounded-xl border border-[#E5E1D8]">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              All Event Types
            </button>
            {EVENT_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any hotel (Trident, Marrion, Ginger, Panthanivas), place, or name..."
                aria-label="Search companions, hotels, or places"
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg text-[#18181B] placeholder:text-[#71717A]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#18181B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="sm:col-span-3">
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label="Filter by city"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg text-[#18181B]"
              >
                <option value="All">All Cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                aria-label="Filter by language"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg text-[#18181B]"
              >
                <option value="All">All Languages</option>
                {languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {searchQuery.trim() && (
            <div className="p-4 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#18181B] tabular-nums">
                  Matching Public Hotels &amp; Places ({matchingHotels.length})
                </p>
                <span className="text-[11px] text-[#52525B]">
                  All luxury &amp; normal-price hotel lounges · Public seating only
                </span>
              </div>

              {matchingHotels.length === 0 ? (
                <p className="text-xs text-[#52525B]">
                  No hotel venue matched &ldquo;{searchQuery.trim()}&rdquo; — try a hotel name
                  (Mayfair, Ginger, Marrion, Keshari, Holiday Resort, Panthanivas, Sagar Shree) or
                  a locality (Nayapalli, Jayadev Vihar, Chakratirtha, Dolamundai).
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {matchingHotels.map((hotel) => {
                    const hostCompanion =
                      filteredCompanions.find((c) => c.city === hotel.city) ||
                      verifiedCompanions.find((c) => c.city === hotel.city);
                    return (
                      <div
                        key={hotel.hotelName}
                        className="p-3.5 bg-white border border-[#E5E1D8] rounded-xl flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[#18181B]">
                              <span className="font-mono text-xs text-[#1B4D3E] mr-1.5 tabular-nums">
                                #{getHotelDirectoryCode(hotel.hotelName)}
                              </span>
                              {hotel.hotelName}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] tabular-nums shrink-0">
                              <Star className="w-3 h-3 fill-[#B45309] text-[#B45309]" />
                              {hotel.rating.toFixed(1)}
                            </span>
                          </div>
                          <p className="text-xs text-[#3F3F46]">{hotel.publicArea}</p>
                          <p className="text-[11px] text-[#52525B] flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#1B4D3E] shrink-0 mt-0.5" />
                            <span>
                              {hotel.locality}, {hotel.city}
                            </span>
                          </p>
                          {hotel.contactPhone && (
                            <p className="text-[11px] font-mono text-[#1B4D3E] tabular-nums flex items-center gap-1.5">
                              <Phone className="w-3 h-3 shrink-0" />
                              <a
                                href={`tel:${hotel.contactPhone.replace(/\s+/g, '')}`}
                                className="hover:underline"
                              >
                                {hotel.contactPhone}
                              </a>
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#F3F1EC] flex items-center justify-between gap-2 text-[11px] tabular-nums">
                          <span className="text-[#71717A]">
                            {hotel.priceTier} · {hotel.cafeSpendNote}
                          </span>
                          {hostCompanion && (
                            <button
                              type="button"
                              onClick={() =>
                                onBookCompanion(hostCompanion, {
                                  eventType:
                                    hostCompanion.eventTypes[0] || 'Public Dinners & Galas',
                                  venueLabel: hotel.fullVenueLabel,
                                  durationHours: hostCompanion.minHours,
                                  notes: `Public session hosted at ${hotel.hotelName}, ${hotel.locality} (${hotel.publicArea}).`,
                                })
                              }
                              className="font-semibold text-[#1B4D3E] hover:underline whitespace-nowrap cursor-pointer"
                            >
                              Book Here
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Companion Grid */}
        {filteredCompanions.length === 0 ? (
          <div className="p-12 text-center bg-white border border-[#E5E1D8] rounded-2xl">
            <p className="font-display text-lg font-medium text-[#18181B]">
              No matching verified companions found
            </p>
            <p className="mt-1 text-sm text-[#52525B]">
              Try adjusting your event category, city, or language filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedCity('All');
                setSelectedLanguage('All');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCompanions.map((companion) => (
              <article
                key={companion.id}
                className="flex flex-col bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFECE4]">
                  <CompanionPhoto companion={companion} className="w-full h-full" />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-xl font-semibold text-[#18181B]">
                          {companion.name}
                        </h3>
                        <span className="text-base font-semibold text-[#18181B] tabular-nums whitespace-nowrap shrink-0">
                          {formatINR(companion.hourlyRate)}/hr
                        </span>
                      </div>
                      <p className="text-sm text-[#52525B] mt-0.5">{companion.title}</p>
                    </div>

                    {/* Zero-pill unboxed metadata with typographic separators */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#1B4D3E] font-medium">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ID &amp; KYC Verified
                      </span>
                      <span aria-hidden="true" className="text-[#A1A1AA]">
                        ·
                      </span>
                      <span className="text-[#52525B] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        {companion.city}
                      </span>
                      <span aria-hidden="true" className="text-[#A1A1AA]">
                        ·
                      </span>
                      <span className="text-[#52525B] tabular-nums">
                        {companion.completedSessions} sessions
                      </span>
                    </div>

                    <p className="text-sm text-[#3F3F46] leading-relaxed line-clamp-3">
                      {companion.bio}
                    </p>

                    <div className="pt-2 border-t border-[#F3F1EC] space-y-1.5 text-xs text-[#52525B]">
                      <p className="tabular-nums">
                        <span className="font-medium text-[#18181B]">Reliability: </span>
                        {companion.onTimeRate}% on-time · Avg. reply {companion.avgReplyMinutes} min
                      </p>
                      <p>
                        <span className="font-medium text-[#18181B]">Languages: </span>
                        {companion.languages.join(' · ')}
                      </p>
                      <p>
                        <span className="font-medium text-[#18181B]">Event Focus: </span>
                        {companion.eventTypes.join(' · ')}
                      </p>
                      <p className="truncate" title={companion.publicVenues[0]}>
                        <span className="font-medium text-[#18181B]">Preferred Hotel Lounge: </span>
                        {companion.publicVenues[0]}
                      </p>
                      <p>
                        <span className="font-medium text-[#18181B]">Availability: </span>
                        {companion.availability}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5E1D8] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCompanion(companion)}
                        className="px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] rounded-lg hover:bg-[#E7E3DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookCompanion(companion)}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Book Session
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onReportCompanion(companion)}
                      className="p-2 text-[#71717A] hover:text-[#B91C1C] rounded-lg hover:bg-[#F3F1EC] transition-colors cursor-pointer"
                      title={`Report or block ${companion.name}`}
                      aria-label={`Report or block ${companion.name}`}
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {blockedCompanions.length > 0 && (
          <div className="mt-8 p-4 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-[#3F3F46]">
              <Ban className="w-4 h-4 text-[#71717A] shrink-0" />
              <span>
                Hidden by your block list:{' '}
                {blockedCompanions.map((c) => c.name).join(', ')}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {blockedCompanions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onUnblockCompanion(c.id)}
                  className="text-xs font-medium text-[#1B4D3E] underline hover:text-[#143B2F] cursor-pointer"
                >
                  Unblock {c.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* How It Works & Non-Sexual Event Categories */}
      <section className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#E5E1D8]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#18181B] tracking-tight">
              Structured for safety, clarity, and mutual respect.
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Every booking follows a documented four-stage compliance workflow: verified 18+
              identity, public venue selection, mutual non-sexual consent acknowledgment, and
              itemized on-platform invoicing.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateSafety}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#1B4D3E] hover:underline cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                Explore Moderation &amp; Incident Response
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {(
              [
                {
                  category: 'Networking & Conferences',
                  title: 'Networking & Conference Companion',
                  desc: 'Supportive conversational partners for trade summits, panel receptions, and professional mixers.',
                  stats: '412 sessions · Avg. 3.0 hrs · ₹4,200/hr median',
                },
                {
                  category: 'City Guide & Museums',
                  title: 'City Guide & Museum Companion',
                  desc: 'Local cultural insight for architecture walks, museum retrospectives, and independent bookstore tours.',
                  stats: '538 sessions · Avg. 2.5 hrs · ₹3,500/hr median',
                },
                {
                  category: 'Cultural & Theater',
                  title: 'Cultural & Theater Companion',
                  desc: 'Poised company for symphony evenings, matinee performances, film festivals, and public lectures.',
                  stats: '294 sessions · Avg. 3.0 hrs · ₹4,000/hr median',
                },
                {
                  category: 'Public Dinners & Galas',
                  title: 'Public Dinner & Gala Companion',
                  desc: 'Engaging conversation at public dining rooms, charity benefits, and civic awards banquets.',
                  stats: '238 sessions · Avg. 2.5 hrs · ₹3,800/hr median',
                },
              ] as const
            ).map((item) => (
              <div
                key={item.category}
                className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] w-full bg-[#EFECE4] overflow-hidden">
                  <img
                    src={EVENT_VENUE_IMAGES[item.category]}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#18181B]">{item.title}</p>
                    <p className="text-xs text-[#52525B] leading-relaxed mt-1">{item.desc}</p>
                  </div>
                  <p className="pt-2 text-xs font-medium text-[#1B4D3E] tabular-nums">
                    {item.stats}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 2-Stop Public Itinerary & 5-Star Hotel Builder */}
      <ItineraryPlanner
        companions={verifiedCompanions}
        onBookItinerary={(companion, prefill) => onBookCompanion(companion, prefill)}
      />

      {/* Highly Recommended Public Hotel Venues */}
      <section className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#E5E1D8]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#1B4D3E]">
              Renowned &amp; Highly Recommended Hospitality Spaces
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
              Curated public hotel lounges in Bhubaneswar, Puri &amp; Cuttack.
            </h2>
            <p className="mt-1.5 text-sm text-[#52525B]">
              Meetings take place exclusively in public ground-floor tea lounges, courtyard cafes,
              verandah dining rooms, and convention halls—never private guest rooms.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg border border-[#E5E1D8] w-fit shrink-0">
            {(
              [
                { id: 'All', label: 'All Hotels' },
                { id: 'Normal Price', label: 'Normal Price' },
                { id: 'Luxury', label: '5-Star Luxury' },
              ] as const
            ).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setHotelTierFilter(tier.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  hotelTierFilter === tier.id
                    ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['Bhubaneswar', 'Puri', 'Cuttack'] as const).map((cityName) => {
            const cityHotels = RECOMMENDED_HOTELS.filter(
              (h) =>
                h.city === cityName &&
                (hotelTierFilter === 'All' || h.priceTier === hotelTierFilter),
            );
            return (
              <div
                key={cityName}
                className="bg-white border border-[#E5E1D8] rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
                    <h3 className="font-display text-xl font-semibold text-[#18181B]">
                      {cityName}
                    </h3>
                    <span className="text-xs font-medium text-[#1B4D3E] tabular-nums">
                      {cityHotels.length} public venues
                    </span>
                  </div>

                  <ul className="space-y-3.5">
                    {cityHotels.map((hotel) => {
                      const cityCompanion = verifiedCompanions.find((c) => c.city === cityName);
                      return (
                        <li key={hotel.hotelName} className="space-y-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-[#18181B]">
                              <span className="font-mono text-xs text-[#1B4D3E] mr-1.5 tabular-nums">
                                #{getHotelDirectoryCode(hotel.hotelName)}
                              </span>
                              {hotel.hotelName}
                            </p>
                            <span
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] tabular-nums whitespace-nowrap"
                              aria-label={`${hotel.rating.toFixed(1)} out of 5 stars from ${hotel.reviewCount} reviews`}
                            >
                              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-3 h-3 ${
                                      n <= Math.round(hotel.rating)
                                        ? 'fill-[#B45309] text-[#B45309]'
                                        : 'text-[#D6D1C7]'
                                    }`}
                                  />
                                ))}
                              </span>
                              <span>
                                {hotel.rating.toFixed(1)} ({hotel.reviewCount})
                              </span>
                            </span>
                          </div>
                          <p className="text-xs text-[#3F3F46]">{hotel.publicArea}</p>
                          {hotel.contactPhone && (
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                              <a
                                href={`tel:${hotel.contactPhone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 text-[#1B4D3E] hover:underline"
                              >
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{hotel.contactPhone}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyHotelPhone(hotel.hotelName, hotel.contactPhone!)
                                }
                                aria-label={`Copy reception number for ${hotel.hotelName}`}
                                className="inline-flex items-center gap-1 font-sans text-[10px] font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                              >
                                {copiedHotelPhone === hotel.hotelName ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#1B4D3E]" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copy No.
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#71717A] tabular-nums">
                            <span>
                              {hotel.priceTier} · {hotel.cafeSpendNote} · {hotel.locality}
                            </span>
                            {cityCompanion && (
                              <button
                                type="button"
                                onClick={() =>
                                  onBookCompanion(cityCompanion, {
                                    eventType: cityCompanion.eventTypes[0] || 'Public Dinners & Galas',
                                    venueLabel: hotel.fullVenueLabel,
                                    durationHours: cityCompanion.minHours,
                                    notes: `Public session hosted at ${hotel.hotelName} (${hotel.publicArea}).`,
                                  })
                                }
                                className="font-medium text-[#1B4D3E] hover:underline whitespace-nowrap cursor-pointer"
                              >
                                Book Here
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="pt-2 border-t border-[#F3F1EC] text-[11px] text-[#52525B]">
                    Safety Scorecard: 24/7 Lobby Desk · Valet Drop-off · Bright Open Seating
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCity(cityName);
                      scrollToDirectory();
                    }}
                    className="w-full px-3 py-2 text-xs font-medium text-[#1B4D3E] bg-[#F3F1EC] hover:bg-[#E7E3DA] rounded-lg transition-colors cursor-pointer"
                  >
                    Filter Companions
                  </button>
                  {onNavigateLocations && (
                    <button
                      type="button"
                      onClick={() => onNavigateLocations(cityName)}
                      className="w-full px-3 py-2 text-xs font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      View {cityName} Map
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Verified Public Hotel Venue Reviews */}
        <div className="mt-12 pt-10 border-t border-[#E5E1D8] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#18181B]">
                Verified Public Hotel Venue Reviews
              </h3>
              <p className="text-sm text-[#52525B] mt-1">
                Feedback on lighting, seating comfort, acoustics, and staff hospitality in public
                hotel lounges and dining terraces.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg border border-[#E5E1D8]">
                {(['All', 'Bhubaneswar', 'Puri', 'Cuttack'] as const).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setReviewCityFilter(city)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      reviewCityFilter === city
                        ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowReviewForm((prev) => !prev);
                  setRevError('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                {showReviewForm ? 'Close Form' : 'Write Hotel Review'}
              </button>
            </div>
          </div>

          {revSuccess && (
            <div className="p-3.5 bg-[#F3F1EC] border border-[#D6D1C7] rounded-xl text-xs text-[#1B4D3E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Your public hotel venue review has been screened and published.</span>
            </div>
          )}

          {showReviewForm && (
            <form
              onSubmit={handleReviewSubmit}
              className="p-6 bg-white border border-[#E5E1D8] rounded-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#18181B]">
                  Submit a Public Hotel Venue Review
                </p>
                <span className="text-xs text-[#52525B]">
                  Public lobbies, lounges &amp; dining terraces only
                </span>
              </div>

              {revError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{revError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    Hotel Venue
                  </label>
                  <select
                    value={revHotel}
                    onChange={(e) => setRevHotel(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  >
                    {RECOMMENDED_HOTELS.map((h) => (
                      <option key={h.hotelName} value={h.hotelName}>
                        {h.hotelName} ({h.city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={revReviewer}
                    onChange={(e) => setRevReviewer(e.target.value)}
                    placeholder="e.g., Ankit Mohapatra"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    Session Type
                  </label>
                  <select
                    value={revEventType}
                    onChange={(e) => setRevEventType(e.target.value as EventCategory)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1">
                    5-Star Rating
                  </label>
                  <div className="flex items-center justify-between px-3 py-2 bg-white border border-[#D6D1C7] rounded-lg">
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Select hotel star rating">
                      {[1, 2, 3, 4, 5].map((starValue) => (
                        <button
                          key={starValue}
                          type="button"
                          onClick={() => setRevRating(starValue)}
                          aria-label={`${starValue} star${starValue > 1 ? 's' : ''}`}
                          aria-pressed={revRating >= starValue}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 transition-colors ${
                              starValue <= revRating
                                ? 'fill-[#B45309] text-[#B45309]'
                                : 'text-[#D6D1C7]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <span className="text-xs font-semibold text-[#18181B] tabular-nums">
                      {revRating.toFixed(1)} / 5
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1">
                  Public Venue Experience
                </label>
                <textarea
                  rows={2}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share observations about the public lobby, courtyard seating, lighting, or hospitality..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="px-4 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] cursor-pointer"
                >
                  Publish Hotel Review
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredReviews.map((review) => (
              <article
                key={review.id}
                className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#18181B]">{review.hotelName}</h4>
                      <p className="text-xs text-[#52525B]">{review.publicArea}</p>
                    </div>
                    <div
                      className="inline-flex items-center gap-1.5 shrink-0"
                      aria-label={`${review.rating.toFixed(1)} out of 5 stars`}
                    >
                      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= Math.round(review.rating)
                                ? 'fill-[#B45309] text-[#B45309]'
                                : 'text-[#D6D1C7]'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="text-xs font-semibold text-[#18181B] tabular-nums">
                        {review.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-[#3F3F46] leading-relaxed">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F3F1EC] flex items-center justify-between gap-2 text-xs text-[#71717A]">
                  <span className="font-medium text-[#18181B]">
                    {review.reviewerName} · {review.city}
                  </span>
                  <span className="tabular-nums">{review.date}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
