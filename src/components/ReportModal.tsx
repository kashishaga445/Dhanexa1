import React, { useState } from 'react';
import { AlertTriangle, Ban, Flag, X } from 'lucide-react';
import { Companion, ReportCategory } from '../types';

interface ReportModalProps {
  companion: Companion;
  onClose: () => void;
  onSubmitReport: (payload: {
    companion: Companion;
    category: ReportCategory;
    description: string;
    reporterName: string;
    alsoBlock: boolean;
  }) => void;
}

const REPORT_CATEGORIES: ReportCategory[] = [
  'Prohibited Sexual Solicitation',
  'Off-Platform Payment Request',
  'Private Location Request',
  'Harassment or Disrespect',
  'Profile Inaccuracy',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  companion,
  onClose,
  onSubmitReport,
}) => {
  const [category, setCategory] = useState<ReportCategory>(
    'Prohibited Sexual Solicitation',
  );
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please describe the safety or policy concern.');
      return;
    }
    onSubmitReport({
      companion,
      category,
      description: description.trim(),
      reporterName: reporterName.trim() || 'Platform Member',
      alsoBlock,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white border border-[#E5E1D8] rounded-2xl max-w-lg w-full">
        <div className="px-6 py-4 border-b border-[#E5E1D8] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#B91C1C]" />
            <h2
              id="report-modal-title"
              className="font-display text-lg font-semibold text-[#18181B]"
            >
              Report or Block {companion.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F3F1EC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl text-xs text-[#3F3F46] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <span>
              Reports route immediately to our Moderation Queue and Compliance Audit Log. Soliciting
              sexual services or off-platform cash payments results in immediate suspension.
            </span>
          </div>

          {error && <p className="text-xs text-[#B91C1C] font-medium">{error}</p>}

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Violation Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
            >
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Your Name (Optional)
            </label>
            <input
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="Anonymous Member"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Details of Incident
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide dates, venue context, or specific messages..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#3F3F46] cursor-pointer">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="accent-[#1B4D3E]"
            />
            <span className="inline-flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5 text-[#71717A]" />
              Also block this profile from my directory immediately
            </span>
          </label>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 transition-colors cursor-pointer"
            >
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
