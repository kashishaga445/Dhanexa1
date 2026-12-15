import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import {
  Booking,
  Companion,
  ComplianceLogEntry,
  ModerationReport,
} from '../types';
import { detectComplianceViolation, formatINR } from '../data/seedData';

interface AdminDashboardProps {
  companions: Companion[];
  bookings: Booking[];
  reports: ModerationReport[];
  complianceLogs: ComplianceLogEntry[];
  onVerifyCompanion: (companionId: string) => void;
  onSuspendCompanion: (companionId: string, reason?: string) => void;
  onReinstateCompanion: (companionId: string) => void;
  onUpdateReportStatus: (
    reportId: string,
    status: ModerationReport['status'],
    suspendTarget: boolean,
  ) => void;
  onRefundDisputedBooking: (bookingId: string) => void;
}

type AdminTab = 'kyc' | 'moderation' | 'bookings' | 'logs';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  companions,
  bookings,
  reports,
  complianceLogs,
  onVerifyCompanion,
  onSuspendCompanion,
  onReinstateCompanion,
  onUpdateReportStatus,
  onRefundDisputedBooking,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('kyc');
  const [logSearch, setLogSearch] = useState('');
  const [reportFilter, setReportFilter] = useState<'all' | 'open'>('all');

  const stats = useMemo(() => {
    const verified = companions.filter((c) => c.verificationStatus === 'verified').length;
    const pending = companions.filter((c) => c.verificationStatus === 'pending_kyc').length;
    const openReports = reports.filter(
      (r) => r.status === 'open' || r.status === 'investigating',
    ).length;
    const auditedVolume = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((sum, b) => sum + b.totalAmount, 0);
    return { verified, pending, openReports, auditedVolume };
  }, [companions, reports, bookings]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'open') {
      return reports.filter((r) => r.status === 'open' || r.status === 'investigating');
    }
    return reports;
  }, [reports, reportFilter]);

  const filteredLogs = useMemo(() => {
    if (!logSearch.trim()) return complianceLogs;
    const q = logSearch.toLowerCase();
    return complianceLogs.filter(
      (l) =>
        l.actor.toLowerCase().includes(q) ||
        l.actionType.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q),
    );
  }, [complianceLogs, logSearch]);

  const exportCsvLogs = () => {
    const headers = ['ID', 'Timestamp', 'Actor', 'ActionType', 'Target', 'Summary'];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = complianceLogs.map((l) =>
      [l.id, l.timestamp, l.actor, l.actionType, l.target, l.summary].map(escape).join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linden-compliance-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJsonAudit = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'Linden Social',
      summary: stats,
      companions: companions.map((c) => ({
        id: c.id,
        name: c.name,
        city: c.city,
        verificationStatus: c.verificationStatus,
        kycDetails: c.kycDetails,
      })),
      bookings,
      reports,
      complianceLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linden-full-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E1D8] pb-6">
        <div>
          <p className="text-sm font-medium text-[#1B4D3E]">
            Operations &amp; Regulatory Governance
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
            Admin Compliance Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsvLogs}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Compliance CSV
          </button>
          <button
            type="button"
            onClick={exportJsonAudit}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Full Audit JSON
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Verified Companions</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {stats.verified}
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E]">ID &amp; Background Cleared</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Pending KYC Review</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-[#B45309]">Awaiting officer approval</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Open Moderation Reports</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {stats.openReports}
          </p>
          <p className="mt-1 text-xs text-[#B91C1C]">Zero-tolerance queue</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Audited Booking Volume</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {formatINR(stats.auditedVolume, true)}
          </p>
          <p className="mt-1 text-xs text-[#52525B] tabular-nums">
            {bookings.length} total booking records
          </p>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl w-fit">
        {(
          [
            { id: 'kyc', label: 'KYC & Companion Accounts' },
            { id: 'moderation', label: `Moderation Queue (${stats.openReports})` },
            { id: 'bookings', label: `Bookings & Fraud Audit (${bookings.length})` },
            { id: 'logs', label: `Compliance Logs (${complianceLogs.length})` },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: KYC & Accounts */}
      {activeTab === 'kyc' && (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E5E1D8] text-xs font-medium text-[#52525B] bg-[#FAF9F6]">
                <th className="py-3.5 px-5">Companion</th>
                <th className="py-3.5 px-4">City</th>
                <th className="py-3.5 px-4">KYC &amp; Bio Scan</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Rate</th>
                <th className="py-3.5 px-5 text-right">Compliance Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EC] text-sm">
              {companions.map((c) => {
                const bioFlag = detectComplianceViolation(c.bio);
                return (
                  <tr key={c.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#18181B]">{c.name}</p>
                      <p className="text-xs text-[#52525B]">{c.title}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#3F3F46]">{c.city}</td>
                    <td className="py-3.5 px-4 text-xs text-[#52525B]">
                      <p>
                        ID: {c.kycDetails.govIdVerified ? 'Verified' : 'Missing'} · BG:{' '}
                        {c.kycDetails.backgroundCheckCleared ? 'Cleared' : 'Pending'}
                      </p>
                      <p className={bioFlag ? 'text-[#B91C1C]' : 'text-[#1B4D3E]'}>
                        Bio Scan: {bioFlag ? `Flagged (${bioFlag})` : 'Compliant'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      {c.verificationStatus === 'verified' && (
                        <span className="inline-flex items-center gap-1 text-[#1B4D3E]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      )}
                      {c.verificationStatus === 'pending_kyc' && (
                        <span className="inline-flex items-center gap-1 text-[#B45309]">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Pending KYC
                        </span>
                      )}
                      {c.verificationStatus === 'suspended' && (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                          <UserX className="w-3.5 h-3.5" />
                          Suspended
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#18181B]">
                      {formatINR(c.hourlyRate)}/hr
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-2">
                      {c.verificationStatus === 'pending_kyc' && (
                        <button
                          type="button"
                          onClick={() => onVerifyCompanion(c.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] cursor-pointer"
                        >
                          Approve KYC
                        </button>
                      )}
                      {c.verificationStatus !== 'suspended' ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSuspendCompanion(c.id, 'Administrative compliance suspension')
                          }
                          className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReinstateCompanion(c.id)}
                          className="px-3 py-1.5 text-xs font-medium text-[#1B4D3E] bg-[#F3F1EC] rounded-lg hover:bg-[#E7E3DA] cursor-pointer"
                        >
                          Reinstate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: Moderation Queue */}
      {activeTab === 'moderation' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  reportFilter === 'all'
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#52525B] border-[#E5E1D8]'
                }`}
              >
                All Reports ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setReportFilter('open')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                  reportFilter === 'open'
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#52525B] border-[#E5E1D8]'
                }`}
              >
                Open Only ({stats.openReports})
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredReports.length === 0 ? (
              <div className="p-10 bg-white border border-[#E5E1D8] rounded-2xl text-center text-sm text-[#52525B]">
                No reports matching this filter.
              </div>
            ) : (
              filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 bg-white border border-[#E5E1D8] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span
                        className={`font-semibold ${
                          rep.severity === 'high'
                            ? 'text-[#B91C1C]'
                            : rep.severity === 'medium'
                              ? 'text-[#B45309]'
                              : 'text-[#52525B]'
                        }`}
                      >
                        Severity: {rep.severity.toUpperCase()}
                      </span>
                      <span className="text-[#A1A1AA]">·</span>
                      <span className="font-medium text-[#18181B]">{rep.category}</span>
                      <span className="text-[#A1A1AA]">·</span>
                      <span className="text-[#52525B] tabular-nums">
                        {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-[#18181B]">
                      Subject: {rep.targetCompanionName}{' '}
                      <span className="font-normal text-[#52525B]">
                        (Reported by {rep.reporterName})
                      </span>
                    </p>
                    <p className="text-sm text-[#3F3F46]">{rep.description}</p>
                    <p className="text-xs text-[#52525B]">
                      Current Status: <strong className="text-[#18181B]">{rep.status}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(rep.status === 'open' || rep.status === 'investigating') && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateReportStatus(rep.id, 'resolved_suspended', true)
                          }
                          className="px-3.5 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 cursor-pointer"
                        >
                          Suspend Account
                        </button>
                        {rep.status === 'open' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateReportStatus(rep.id, 'investigating', false)
                            }
                            className="px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] rounded-lg hover:bg-[#E7E3DA] cursor-pointer"
                          >
                            Investigate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateReportStatus(rep.id, 'dismissed', false)}
                          className="px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Bookings & Fraud Audit */}
      {activeTab === 'bookings' && (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#E5E1D8] text-xs font-medium text-[#52525B] bg-[#FAF9F6]">
                <th className="py-3.5 px-5">Invoice</th>
                <th className="py-3.5 px-4">Client &amp; Companion</th>
                <th className="py-3.5 px-4">Public Venue</th>
                <th className="py-3.5 px-4">Fraud &amp; Check-In</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-5 text-right">Audit Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EC] text-sm">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#FAF9F6]">
                  <td className="py-3.5 px-5">
                    <p className="font-mono text-xs font-medium text-[#18181B]">
                      {b.invoiceNumber}
                    </p>
                    <p className="text-xs text-[#52525B] tabular-nums">{b.date}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#18181B]">{b.clientName}</p>
                    <p className="text-xs text-[#52525B]">with {b.companionName}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#3F3F46]">
                    <p className="font-medium text-[#18181B]">{b.publicVenueName}</p>
                    <p>{b.eventType}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <p className="text-[#1B4D3E] font-medium">
                      Fraud: {b.fraudCheckStatus} · 18+ Signed
                    </p>
                    <p className="text-[#52525B]">
                      Status: {b.status}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-medium text-[#18181B]">
                    {formatINR(b.totalAmount, true)}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {b.status === 'disputed' ? (
                      <button
                        type="button"
                        onClick={() => onRefundDisputedBooking(b.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] cursor-pointer"
                      >
                        Approve Full Refund
                      </button>
                    ) : (
                      <span className="text-xs text-[#71717A] inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#1B4D3E]" />
                        Audited
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: Compliance Logs */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Filter logs by actor, action, or target..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
            />
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-xs font-medium text-[#52525B] bg-[#FAF9F6]">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EC] text-xs">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-5 font-mono text-[#52525B] tabular-nums whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-[#1B4D3E] whitespace-nowrap">
                      {log.actionType}
                    </td>
                    <td className="py-3 px-4 text-[#18181B]">{log.actor}</td>
                    <td className="py-3 px-4 font-medium text-[#18181B]">{log.target}</td>
                    <td className="py-3 px-5 text-[#3F3F46]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
