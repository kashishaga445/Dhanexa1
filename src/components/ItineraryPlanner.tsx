import React, { useMemo, useState } from 'react';
import { CalendarCheck2, Clock, Compass, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { Companion, EventCategory } from '../types';
import { EVENT_CATEGORIES, formatINR, RECOMMENDED_HOTELS } from '../data/seedData';

export interface BookingPrefill {
  eventType: EventCategory;
  venueLabel: string;
  durationHours: number;
  notes: string;
}

interface ItineraryPlannerProps {
  companions: Companion[];
  onBookItinerary: (companion: Companion, prefill: BookingPrefill) => void;
}

const CITY_PUBLIC_STOPS: Record<'Bhubaneswar' | 'Puri' | 'Cuttack', Record<EventCategory, {
  landmark: string;
  agenda: string;
}>> = {
  Bhubaneswar: {
    'City Guide & Museums': {
      landmark: 'Kala Bhoomi Odisha Crafts Museum (Pokhariput)',
      agenda: 'Guided walkthrough of handloom and stone-carving galleries followed by afternoon tea at the hotel verandah.',
    },
    'Networking & Conferences': {
      landmark: 'Jayadev Vihar Business & Convention District',
      agenda: 'Pre-panel coffee briefing and post-keynote executive networking conversation in the hotel lobby cafe.',
    },
    'Cultural & Theater': {
      landmark: 'Rabindra Mandap Cultural Complex Foyer',
      agenda: 'Evening cultural program accompaniment followed by public courtyard dinner conversation.',
    },
    'Public Dinners & Galas': {
      landmark: 'Nayapalli / Jayadev Vihar Hospitality Corridor',
      agenda: 'Curated public dining conversation in an open hotel tea pavilion with scheduled arrival check-in.',
    },
  },
  Puri: {
    'City Guide & Museums': {
      landmark: 'Sudarsan Crafts Museum & Marine Drive Promenade',
      agenda: 'Daylight stone-sculpture gallery visit and coastal walk concluding at the seafront hotel terrace.',
    },
    'Networking & Conferences': {
      landmark: 'Chakratirtha Road Hospitality Forum Hall',
      agenda: 'Coastal retreat networking briefing and structured business discussion in the sunlit lobby lounge.',
    },
    'Cultural & Theater': {
      landmark: 'Puri Heritage Craft & Cultural Center',
      agenda: 'Cultural showcase attendance followed by relaxed tea on an open oceanfront hotel deck.',
    },
    'Public Dinners & Galas': {
      landmark: 'Sipasarubali & Chakratirtha Coastal Dining Strip',
      agenda: 'Public seafront terrace dining and coastal heritage discussion in an open hospitality courtyard.',
    },
  },
  Cuttack: {
    'City Guide & Museums': {
      landmark: 'Odisha Maritime Museum (Jobra) & Silver Filigree Quarter',
      agenda: 'Daytime maritime history gallery visit followed by afternoon tea at a public hotel lounge.',
    },
    'Networking & Conferences': {
      landmark: 'Badambadi Executive Convention Corridor',
      agenda: 'Conference preparation briefing and afternoon coffee networking in the public courtyard cafe.',
    },
    'Cultural & Theater': {
      landmark: 'Shaheed Bhawan Cultural Auditorium Foyer',
      agenda: 'Evening arts showcase attendance followed by dinner conversation along the Mahanadi riverfront deck.',
    },
    'Public Dinners & Galas': {
      landmark: 'Mahanadi Ring Road Riverfront Hospitality Deck',
      agenda: 'Public riverfront lounge dinner and civic heritage conversation with scheduled check-in.',
    },
  },
};

export const ItineraryPlanner: React.FC<ItineraryPlannerProps> = ({
  companions,
  onBookItinerary,
}) => {
  const [city, setCity] = useState<'Bhubaneswar' | 'Puri' | 'Cuttack'>('Bhubaneswar');
  const [eventType, setEventType] = useState<EventCategory>('City Guide & Museums');
  const [durationHours, setDurationHours] = useState<number>(3);

  const plan = useMemo(() => {
    const cityHotels = RECOMMENDED_HOTELS.filter((h) => h.city === city && h.recommended);
    const hotel =
      eventType === 'Networking & Conferences' && cityHotels[2]
        ? cityHotels[2]
        : eventType === 'Public Dinners & Galas' && cityHotels[1]
          ? cityHotels[1]
          : cityHotels[0] || RECOMMENDED_HOTELS[0];

    const matchedCompanion =
      companions.find((c) => c.city === city && c.eventTypes.includes(eventType)) ||
      companions.find((c) => c.city === city) ||
      companions[0];

    const stopInfo = CITY_PUBLIC_STOPS[city][eventType];

    const subtotal = matchedCompanion ? matchedCompanion.hourlyRate * durationHours : 0;
    const safetyFee = Number((subtotal * 0.1).toFixed(2));
    const tax = Number(((subtotal + safetyFee) * 0.08).toFixed(2));
    const total = Number((subtotal + safetyFee + tax).toFixed(2));

    return { hotel, matchedCompanion, stopInfo, total };
  }, [city, eventType, durationHours, companions]);

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#E5E1D8]">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-sm font-medium text-[#1B4D3E] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              Interactive Public Day &amp; Hotel Lounge Builder
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#18181B] tracking-tight">
              Design a compliant 2-stop Odisha itinerary in seconds.
            </h2>
            <p className="text-sm text-[#52525B]">
              Combine a verified cultural or conference stop with a 5-star hotel public lounge,
              paired automatically with an 18+ KYC-verified companion and upfront INR estimate.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">City</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['Bhubaneswar', 'Puri', 'Cuttack'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(c)}
                  className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    city === c
                      ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                      : 'bg-white text-[#52525B] border-[#D6D1C7] hover:text-[#18181B]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="planner-focus"
              className="block text-xs font-medium text-[#18181B] mb-1.5"
            >
              Session Focus
            </label>
            <select
              id="planner-focus"
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventCategory)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg text-[#18181B]"
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Duration
            </label>
            <div className="grid grid-cols-3 gap-1.5 tabular-nums">
              {[2, 3, 4].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setDurationHours(hrs)}
                  className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    durationHours === hrs
                      ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                      : 'bg-white text-[#52525B] border-[#D6D1C7] hover:text-[#18181B]'
                  }`}
                >
                  {hrs} hrs
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Itinerary Output */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#1B4D3E]">
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  Stop 01 · Public Landmark
                </span>
                <span className="tabular-nums text-[#71717A]">First {Math.max(1, durationHours - 1)}h</span>
              </div>
              <p className="text-sm font-semibold text-[#18181B]">{plan.stopInfo.landmark}</p>
              <p className="text-xs text-[#52525B] leading-relaxed">{plan.stopInfo.agenda}</p>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#1B4D3E]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Stop 02 · 5-Star Hotel Lounge
                </span>
                <span className="tabular-nums text-[#71717A]">Final 1h+</span>
              </div>
              <p className="text-sm font-semibold text-[#18181B]">{plan.hotel.hotelName}</p>
              <p className="text-xs text-[#3F3F46]">{plan.hotel.publicArea}</p>
              <p className="text-[11px] text-[#71717A]">
                {plan.hotel.locality} · 24/7 Lobby Desk &amp; Valet Drop-off
              </p>
            </div>
          </div>

          <div className="lg:col-span-4 p-5 rounded-xl border border-[#E5E1D8] bg-[#F3F1EC] flex flex-col justify-between space-y-4">
            {plan.matchedCompanion ? (
              <>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#1B4D3E] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Matched Verified Companion
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-semibold text-[#18181B]">
                      {plan.matchedCompanion.name}
                    </p>
                    <span className="text-sm font-semibold text-[#18181B] tabular-nums">
                      {formatINR(plan.total, true)}
                    </span>
                  </div>
                  <p className="text-xs text-[#52525B]">
                    {plan.matchedCompanion.languages.join(' · ')} ·{' '}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" /> {durationHours} hrs incl. safety &amp; tax
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onBookItinerary(plan.matchedCompanion, {
                      eventType,
                      venueLabel: plan.hotel.fullVenueLabel,
                      durationHours,
                      notes: `2-stop public itinerary: ${plan.stopInfo.landmark} followed by ${plan.hotel.hotelName} (${plan.hotel.publicArea}).`,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  Book This Itinerary
                </button>
              </>
            ) : (
              <p className="text-xs text-[#52525B]">
                No verified companions available for the selected filters.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
