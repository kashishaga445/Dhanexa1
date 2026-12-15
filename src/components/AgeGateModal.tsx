import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';

interface AgeGateModalProps {
  onVerifyAge18: (payload: { dateOfBirth: string; calculatedAge: number }) => void;
}

function calculateAgeFromDob(dobStr: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

export const AgeGateModal: React.FC<AgeGateModalProps> = ({ onVerifyAge18 }) => {
  const [dob, setDob] = useState('');
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [confirmNonSexual, setConfirmNonSexual] = useState(false);
  const [error, setError] = useState('');
  const [underageBlocked, setUnderageBlocked] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const age = calculateAgeFromDob(dob);
    if (age === null || age < 0 || age > 115) {
      setError('Please enter your valid date of birth to verify 18+ eligibility.');
      return;
    }

    if (age < 18) {
      setUnderageBlocked(true);
      return;
    }

    if (!confirmAdult || !confirmNonSexual) {
      setError('Please confirm both the 18+ age attestation and the non-sexual public-venue terms.');
      return;
    }

    onVerifyAge18({ dateOfBirth: dob, calculatedAge: age });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
    >
      <div className="bg-[#FAF9F6] border border-[#E5E1D8] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div className="bg-white border-b border-[#E5E1D8] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1B4D3E] text-white flex items-center justify-center font-semibold text-sm tabular-nums shrink-0">
              18+
            </div>
            <div>
              <p className="text-xs font-medium text-[#1B4D3E]">Linden Social · Bhubaneswar, Puri &amp; Cuttack</p>
              <h2
                id="age-gate-title"
                className="font-display text-xl font-semibold text-[#18181B] leading-tight"
              >
                Adults-Only (18+) Platform Verification
              </h2>
            </div>
          </div>
          <ShieldCheck className="w-6 h-6 text-[#1B4D3E] shrink-0" />
        </div>

        {underageBlocked ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-[#B91C1C]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Access Restricted — 18+ Only</p>
                <p className="leading-relaxed">
                  Linden Social is strictly restricted to verified adults aged 18 and older. Visitors
                  under 18 years of age are not permitted to browse companion profiles or place
                  bookings.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setUnderageBlocked(false);
                  setDob('');
                  setError('');
                }}
                className="px-4 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg cursor-pointer"
              >
                Re-enter Date of Birth
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div className="p-4 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl text-xs sm:text-sm text-[#3F3F46] leading-relaxed">
              <strong className="text-[#18181B]">18+ Non-Sexual Social Companionship: </strong>
              All visitors and companions must be <strong>18 years of age or older</strong>. This
              platform does not facilitate sexual services; sessions occur strictly in public venues
              such as hotel lounges, cafes, museums, and conferences.
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="age-gate-dob"
                className="block text-xs font-medium text-[#18181B] mb-1.5"
              >
                Date of Birth (Must be 18+ to enter)
              </label>
              <input
                id="age-gate-dob"
                type="date"
                value={dob}
                onChange={(e) => {
                  setDob(e.target.value);
                  setError('');
                }}
                max={new Date().toISOString().split('T')[0]}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-3 bg-white border border-[#E5E1D8] rounded-xl p-4">
              <label className="flex items-start gap-3 text-xs sm:text-sm text-[#3F3F46] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="mt-0.5 accent-[#1B4D3E]"
                />
                <span>
                  I certify that I am <strong>18 years of age or older</strong> and carry valid
                  government-issued photo identification.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs sm:text-sm text-[#3F3F46] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmNonSexual}
                  onChange={(e) => setConfirmNonSexual(e.target.checked)}
                  className="mt-0.5 accent-[#1B4D3E]"
                />
                <span>
                  I agree to the <strong>Strict Non-Sexual Policy</strong> and{' '}
                  <strong>Public-Place-Only</strong> rule across Bhubaneswar, Puri, and Cuttack.
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setUnderageBlocked(true)}
                className="px-4 py-2.5 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg transition-colors cursor-pointer"
              >
                I am under 18
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Verify 18+ &amp; Enter Site
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
