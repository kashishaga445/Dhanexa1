import React, { useState } from 'react';
import { Scale } from 'lucide-react';

type LegalDocId =
  | 'non-sexual'
  | 'terms'
  | 'privacy'
  | 'guidelines'
  | 'acceptable-use'
  | 'jurisdiction';

interface LegalDoc {
  id: LegalDocId;
  title: string;
  updated: string;
  sections: { heading: string; body: string }[];
}

const LEGAL_DOCS: LegalDoc[] = [
  {
    id: 'non-sexual',
    title: 'Non-Sexual Service Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '01. Absolute Prohibition of Sexual Services',
        body: 'This platform does not facilitate sexual services. Any request for sexual services is prohibited and will result in account termination and reporting where required by law. Linden Social is strictly a social companionship and public event-accompaniment platform.',
      },
      {
        heading: '02. Permitted Activities Only',
        body: 'Permitted bookings include attendance at public cultural events, museums, conferences, networking receptions, city architecture walks, theater performances, and dining in public restaurants.',
      },
      {
        heading: '03. Public-Place-Only Mandate',
        body: 'All sessions must begin, occur, and conclude in verifiable public venues. Meeting in private residences, hotel guest rooms, or private vehicles is strictly prohibited.',
      },
    ],
  },
  {
    id: 'terms',
    title: 'Terms of Service',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '01. Eligibility & 18+ Verification',
        body: 'Use of Linden Social is restricted strictly to individuals aged 18 years or older who successfully complete identity attestation and, for companions, government-issued KYC and background screening.',
      },
      {
        heading: '02. On-Platform Invoicing & Refunds',
        body: 'All bookings must be paid exclusively through traceable on-platform invoices. Cancellations made at least 24 hours prior receive a 100% refund; 12–24 hours receive a 50% refund. Any substantiated safety or compliance violation qualifies for a full refund.',
      },
      {
        heading: '03. Independent Conduct & Termination',
        body: 'Linden Social reserves the right to immediately suspend or permanently terminate any account found attempting off-platform solicitation, cash-only arrangements, or policy evasion.',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '01. Data Minimization & KYC Handling',
        body: 'We collect only the personal information necessary to verify 18+ eligibility, process transparent invoices, maintain emergency safety contacts, and retain legally required compliance audit records.',
      },
      {
        heading: '02. Safety & Law Enforcement Disclosures',
        body: 'Booking logs, mutual consent records, and incident reports may be preserved and disclosed to regulatory or law enforcement authorities when required by applicable law or to prevent imminent harm.',
      },
    ],
  },
  {
    id: 'guidelines',
    title: 'Community Guidelines',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '01. Mutual Respect & Clear Boundaries',
        body: 'Both clients and social companions agree to courteous communication, punctuality, and respect for personal space. Consent may be withdrawn at any moment, ending the session immediately without penalty to the party ending an unsafe situation.',
      },
      {
        heading: '02. Honest Representation',
        body: 'Companion profiles must display accurate, non-suggestive photographs, verified city availability, and clear hourly rates.',
      },
    ],
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '01. Prohibited Content & Solicitation',
        body: 'Users may not post sexually explicit language, coded adult-service terminology, disguised companionship solicitations, or links to external payment channels.',
      },
      {
        heading: '02. Anti-Fraud & Payment Integrity',
        body: 'Automated screening monitors booking notes, venue addresses, and payment patterns. Chargeback abuse, anonymous payment attempts, or impersonation result in permanent suspension.',
      },
    ],
  },
  {
    id: 'jurisdiction',
    title: 'Jurisdiction-Specific Compliance Notes',
    updated: 'Pre-Launch Legal Review Required',
    sections: [
      {
        heading: '01. Mandatory Legal Review Before Launch',
        body: 'Operators deploying this platform must obtain formal legal counsel review for each target jurisdiction (e.g., US state/federal statutes, UK, EU Digital Services Act, municipal licensing ordinances) prior to commercial launch.',
      },
      {
        heading: '02. Independent Contractor, Tax & KYC Alignment',
        body: 'Verify local classification rules for independent event guides/companions, sales or VAT tax collection on service fees, age-verification statutory standards, and mandatory record-keeping retention periods.',
      },
    ],
  },
];

export const LegalHub: React.FC = () => {
  const [activeDocId, setActiveDocId] = useState<LegalDocId>('non-sexual');
  const activeDoc = LEGAL_DOCS.find((d) => d.id === activeDocId) || LEGAL_DOCS[0];

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#1B4D3E]">Legal &amp; Compliance Hub</p>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
            Platform Policies &amp; Regulatory Governance
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-[#52525B]">
          <Scale className="w-4 h-4 text-[#1B4D3E]" />
          <span>Jurisdiction legal review required before commercial launch</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 bg-white border border-[#E5E1D8] rounded-2xl p-3 space-y-1">
          {LEGAL_DOCS.map((doc) => {
            const active = doc.id === activeDocId;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setActiveDocId(doc.id)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B4D3E] text-white'
                    : 'text-[#3F3F46] hover:bg-[#F3F1EC] hover:text-[#18181B]'
                }`}
              >
                {doc.title}
              </button>
            );
          })}
        </aside>

        <article className="lg:col-span-8 bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E5E1D8] pb-4">
            <h2 className="font-display text-2xl font-semibold text-[#18181B]">
              {activeDoc.title}
            </h2>
            <p className="text-xs text-[#71717A] mt-1">{activeDoc.updated}</p>
          </div>

          <div className="space-y-6">
            {activeDoc.sections.map((sec) => (
              <div key={sec.heading} className="space-y-2">
                <h3 className="text-base font-semibold text-[#18181B]">{sec.heading}</h3>
                <p className="text-sm text-[#3F3F46] leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>

          <div className="p-4 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl text-xs text-[#3F3F46]">
            Notice: This platform does not facilitate sexual services. Any request for sexual
            services is prohibited and will result in account termination and reporting where
            required by law.
          </div>
        </article>
      </div>
    </section>
  );
};
