import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { AccessRequest, AccessStatus } from '../types/reading';
import { ADMIN_EMAIL } from '../services/cloudSync';

interface AdminApprovalsModalProps {
  isOpen: boolean;
  requests: AccessRequest[];
  loading: boolean;
  busyUid: string | null;
  errorMessage: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onReview: (targetUid: string, status: AccessStatus) => Promise<void>;
  onDelete: (targetUid: string) => Promise<void>;
}

const STATUS_FILTERS: { id: 'all' | AccessStatus; label: string }[] = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'pending', label: 'កំពុងរង់ចាំ' },
  { id: 'approved', label: 'បានអនុម័ត' },
  { id: 'rejected', label: 'បានបដិសេធ' },
];

const STATUS_LABEL: Record<AccessStatus, string> = {
  pending: 'កំពុងរង់ចាំ',
  approved: 'បានអនុម័ត',
  rejected: 'បានបដិសេធ',
};

export function AdminApprovalsModal({
  isOpen,
  requests,
  loading,
  busyUid,
  errorMessage,
  onClose,
  onRefresh,
  onReview,
  onDelete,
}: AdminApprovalsModalProps) {
  const [filter, setFilter] = useState<'all' | AccessStatus>('all');

  if (!isOpen) return null;

  const filtered =
    filter === 'all' ? requests : requests.filter((r) => r.status === filter);
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-approvals-title"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#E11D74] shrink-0" />
            <div className="min-w-0">
              <h2
                id="admin-approvals-title"
                className="text-base sm:text-lg font-bold text-stone-900 truncate"
              >
                គ្រប់គ្រងការអនុម័តអ្នកប្រើប្រាស់
              </h2>
              <p className="text-xs text-stone-500 truncate">
                Admin: {ADMIN_EMAIL} · រង់ចាំអនុម័ត {pendingCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              title="ផ្ទុកឡើងវិញ"
              className="min-h-[40px] min-w-[40px] px-3 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">ផ្ទុកឡើងវិញ</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="បិទ"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-5 pt-2 border-b border-stone-200 flex items-center gap-5 overflow-x-auto">
          {STATUS_FILTERS.map((tab) => {
            const active = filter === tab.id;
            const count =
              tab.id === 'all'
                ? requests.length
                : requests.filter((r) => r.status === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#E11D74] text-stone-950'
                    : 'border-transparent text-stone-500 hover:text-stone-900'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#FAFAF7]">
          {errorMessage && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              {errorMessage}
            </div>
          )}

          {loading && requests.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              កំពុងទាញយកបញ្ជីសំណើ...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              មិនទាន់មានសំណើនៅក្នុងផ្នែកនេះទេ។
            </div>
          ) : (
            filtered.map((req) => {
              const isBusy = busyUid === req.uid;
              return (
                <div
                  key={req.uid}
                  className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {req.photoURL ? (
                      <img
                        src={req.photoURL}
                        alt={req.displayName || req.email}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-stone-100 text-stone-700 font-bold flex items-center justify-center text-sm shrink-0">
                        {(req.displayName || req.email || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {req.displayName || 'គ្មានឈ្មោះ'}
                      </p>
                      <p className="text-xs text-stone-600 truncate">{req.email}</p>
                      <p className="text-xs text-stone-500 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            req.status === 'approved'
                              ? 'text-emerald-700'
                              : req.status === 'rejected'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {req.status === 'approved' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : req.status === 'rejected' ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {STATUS_LABEL[req.status]}
                        </span>
                        {req.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-stone-700">{req.note}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || req.status === 'approved'}
                      onClick={() => onReview(req.uid, 'approved')}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 disabled:opacity-45"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>អនុម័ត</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || req.status === 'rejected'}
                      onClick={() => onReview(req.uid, 'rejected')}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-stone-700 text-xs font-semibold hover:bg-stone-50 transition-colors inline-flex items-center gap-1.5 disabled:opacity-45"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>បដិសេធ</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDelete(req.uid)}
                      title="លុបសំណើ"
                      aria-label="លុបសំណើ"
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 text-stone-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 inline-flex items-center justify-center disabled:opacity-45"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
