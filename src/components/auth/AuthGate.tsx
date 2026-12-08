import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../ui/AlertBanner';

export function AuthGate() {
  const { signInWithGoogle, isSigningIn, authError } = useAuth();

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto pt-4">
        <span className="text-lg font-bold tracking-tight text-slate-900 font-display">
          Rollcall
        </span>
      </div>

      <section
        aria-labelledby="auth-heading"
        className="w-full max-w-md mx-auto bg-white border border-slate-200 rounded-lg p-8 my-8"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
          <ShieldCheck className="w-4 h-4 text-blue-700" aria-hidden="true" />
          <span>Academic &amp; Workforce Attendance Ledger</span>
        </div>

        <h1 id="auth-heading" className="text-2xl font-bold text-slate-900 tracking-tight">
          Sign in to your roster workspace
        </h1>
        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
          Manage courses, maintain student directories, record daily roll calls, and export
          verified attendance reports stored in Firebase Cloud Firestore.
        </p>

        {authError && (
          <div className="mt-5">
            <AlertBanner variant="error" title="Sign-in failed" message={authError} />
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            disabled={isSigningIn}
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
          >
            {isSigningIn ? 'Connecting to Google...' : 'Continue with Google'}
          </button>
        </div>

        <dl className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs">
          <div>
            <dt className="font-semibold text-slate-900">Data Isolation</dt>
            <dd className="mt-0.5 text-slate-500">
              Courses and student records are scoped exclusively to your account.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Real-Time Sync</dt>
            <dd className="mt-0.5 text-slate-500">
              Every roll call update persists immediately to Cloud Firestore.
            </dd>
          </div>
        </dl>
      </section>

      <footer className="max-w-5xl w-full mx-auto pb-2 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>Rollcall Attendance Monitoring System</span>
        <span>Secured by Firebase Authentication &amp; Firestore Rules</span>
      </footer>
    </main>
  );
}
