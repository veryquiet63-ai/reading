import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AccessRequest } from '../types/reading';
import { ADMIN_EMAIL } from '../services/cloudSync';
import { isEmbeddedIframe } from '../firebase';

export const DEFAULT_REQUEST_MESSAGE =
  'សូមអនុម័តសិទ្ធិចូលប្រើកម្មវិធី អានសប្បាយ ផង។';

interface AccessGateProps {
  authReady: boolean;
  user: User | null;
  checkingAccess: boolean;
  accessRequest: AccessRequest | null;
  busy: boolean;
  errorMessage: string;
  onSignInAndRequest: (note: string, useRedirect?: boolean) => void;
  onSignOut: () => void;
  onSubmitRequest: (note: string) => Promise<void>;
  onRefreshAccess: () => Promise<void>;
}

export function AccessGate({
  authReady,
  user,
  checkingAccess,
  accessRequest,
  busy,
  errorMessage,
  onSignInAndRequest,
  onSignOut,
  onSubmitRequest,
  onRefreshAccess,
}: AccessGateProps) {
  const [note, setNote] = useState(accessRequest?.note || DEFAULT_REQUEST_MESSAGE);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const inIframe = isEmbeddedIframe();
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  useEffect(() => {
    if (accessRequest?.note) {
      setNote(accessRequest.note);
    } else if (user && !accessRequest) {
      setNote((prev) => prev || DEFAULT_REQUEST_MESSAGE);
    }
  }, [user, accessRequest]);

  const handleCopyAdminEmail = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  const handleCopyAppLink = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSignInAndRequest(note.trim() || DEFAULT_REQUEST_MESSAGE, false);
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitRequest(note.trim() || DEFAULT_REQUEST_MESSAGE);
  };

  const effectiveMessage = note.trim() || DEFAULT_REQUEST_MESSAGE;
  const mailSubject = encodeURIComponent('ស្នើសុំការអនុម័តចូលប្រើកម្មវិធី អានសប្បាយ');
  const mailBody = encodeURIComponent(
    `សួស្ដី Admin,\n\n${effectiveMessage}\n\nគណនី Google៖ ${user?.email || '(ចូលតាម Google ក្នុងកម្មវិធី)'}\nឈ្មោះ៖ ${user?.displayName || '-'}\n`
  );

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-stone-900 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-lg bg-white border border-stone-200 rounded-3xl shadow-sm p-5 sm:p-8 space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3.5">
          <img
            src={`${import.meta.env.BASE_URL}icon.svg`}
            alt="អានសប្បាយ"
            className="w-12 h-12 rounded-2xl shadow-xs shrink-0"
          />
          <div>
            <h1 className="font-khmer-textbook text-2xl sm:text-3xl font-bold text-[#E11D74] tracking-tight">
              អានសប្បាយ
            </h1>
            <p className="text-xs sm:text-sm text-stone-500">
              កម្មវិធីរៀនអានភាសាខ្មែរតាមរូបភាពតំណាង
            </p>
          </div>
        </div>

        {/* Admin Gmail Approval Notice (Shown before access) */}
        <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-pink-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-stone-900">
                ត្រូវការការអនុម័តពី Admin មុនពេលចូលប្រើ
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Gmail អ្នកគ្រប់គ្រង (Admin)៖
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-stone-200 rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 text-pink-600 shrink-0" />
              <span className="text-sm font-semibold text-stone-900 truncate select-all">
                {ADMIN_EMAIL}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyAdminEmail}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">បានចម្លង</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>ចម្លង</span>
                  </>
                )}
              </button>
              <a
                href={`mailto:${ADMIN_EMAIL}?subject=${mailSubject}&body=${mailBody}`}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-pink-50 border border-pink-200 text-xs font-semibold text-pink-700 hover:bg-pink-100 inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>ផ្ញើ Gmail</span>
              </a>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-xs font-semibold text-amber-900 space-y-2">
            <p className="leading-relaxed">{errorMessage}</p>
            {inIframe && currentUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>បើកក្នុង Chrome / Safari ពេញ</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyAppLink}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>បានចម្លងតំណ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>ចម្លងតំណ</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Auth & Approval State */}
        {!authReady || checkingAccess ? (
          <div className="py-8 flex flex-col items-center justify-center gap-3 text-stone-500">
            <RefreshCw className="w-6 h-6 animate-spin text-pink-600" />
            <p className="text-sm font-medium">
              {!authReady
                ? 'កំពុងផ្ទៀងផ្ទាត់គណនី...'
                : 'កំពុងផ្ញើសារស្នើសុំ និងពិនិត្យការអនុម័ត...'}
            </p>
          </div>
        ) : !user ? (
          <form onSubmit={handleSignInSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="access-request-note-guest"
                className="block text-xs font-bold text-stone-800 mb-1.5"
              >
                សារស្នើសុំផ្ញើទៅកាន់ Admin ({ADMIN_EMAIL})
              </label>
              <textarea
                id="access-request-note-guest"
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ឧ. សូមអនុម័តសិទ្ធិចូលប្រើកម្មវិធី អានសប្បាយ (ឈ្មោះសិស្ស / គ្រូ ថ្នាក់ទី១)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-500 resize-none"
              />
              <p className="mt-1 text-[11px] text-stone-500">
                ពេលចុចប៊ូតុងខាងក្រោម សារនេះនឹងត្រូវផ្ញើទៅ Admin ភ្លាមៗក្រោយចូលគណនី Google។
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#E11D74] text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center justify-center gap-2.5 disabled:opacity-60 shadow-xs"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>
                  {busy
                    ? 'កំពុងភ្ជាប់ និងផ្ញើសំណើ...'
                    : 'ចូលគណនី Google និងផ្ញើសំណើទៅ Admin តែម្ដង'}
                </span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                {!inIframe ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onSignInAndRequest(note.trim() || DEFAULT_REQUEST_MESSAGE, true)
                    }
                    className="text-stone-600 hover:text-stone-900 underline font-medium"
                  >
                    បើ Popup មានបញ្ហា ចុចទីនេះដើម្បីចូលតាម Redirect
                  </button>
                ) : (
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-stone-600 hover:text-stone-900 underline font-medium inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>បើចូលមិនបាន សូមបើកក្នុង Browser ពេញ</span>
                  </a>
                )}
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Current Signed-In User Bar */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 px-3.5 py-3 bg-stone-50/60">
              <div className="flex items-center gap-3 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google'}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-pink-100 text-pink-700 font-bold flex items-center justify-center text-sm shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 truncate">
                    {user.displayName || 'អ្នកប្រើប្រាស់ Google'}
                  </p>
                  <p className="text-xs text-stone-500 truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onSignOut}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ប្ដូរគណនី</span>
              </button>
            </div>

            {/* Status Banner when request exists */}
            {accessRequest?.status === 'pending' && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>បានផ្ញើសារស្នើសុំទៅ Admin រួចរាល់ · កំពុងរង់ចាំការអនុម័ត</span>
                </div>
                {accessRequest.note && (
                  <p className="text-xs text-stone-800 bg-white/80 border border-amber-200/80 rounded-xl px-3 py-2">
                    <span className="font-semibold text-stone-600">សារដែលបានផ្ញើ៖ </span>
                    {accessRequest.note}
                  </p>
                )}
                <p className="text-xs text-amber-800 leading-relaxed">
                  Admin ({ADMIN_EMAIL}) នឹងពិនិត្យ និងអនុម័តគណនីរបស់អ្នកឆាប់ៗនេះ។
                  ប្រសិនបើ Admin បានអនុម័តរួច សូមចុច «ពិនិត្យម្ដងទៀត»។
                </p>
              </div>
            )}

            {accessRequest?.status === 'rejected' && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-2">
                <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>សំណើមិនទាន់ត្រូវបានអនុម័ត</span>
                </div>
                <p className="text-xs text-rose-800 leading-relaxed">
                  សូមទាក់ទងទៅកាន់ {ADMIN_EMAIL} ឬកែសម្រួលសារស្នើសុំរួចផ្ញើម្ដងទៀត។
                </p>
              </div>
            )}

            {/* Edit / Resend Request Form */}
            <form onSubmit={handleUpdateSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="access-request-note"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  សារស្នើសុំផ្ញើជូន Admin
                </label>
                <textarea
                  id="access-request-note"
                  rows={2}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ឧ. ឈ្មោះសិស្ស ថ្នាក់ទី១ ឬ គ្រូបង្រៀន..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-500 resize-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D74] text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {busy
                      ? 'កំពុងផ្ញើសំណើ...'
                      : accessRequest
                        ? 'ផ្ញើសារស្នើសុំម្ដងទៀត'
                        : 'ផ្ញើសំណើសុំការអនុម័ត'}
                  </span>
                </button>

                {accessRequest && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onRefreshAccess}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-semibold hover:bg-stone-50 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                    <span>ពិនិត្យម្ដងទៀត</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
