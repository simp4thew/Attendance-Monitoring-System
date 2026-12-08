import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './components/auth/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { AlertBanner } from './components/ui/AlertBanner';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  subscribeAttendance,
  subscribeCourses,
  subscribeStudents,
} from './services/attendanceService';
import type { AppRoute, AttendanceRecord, Course, Student } from './types/attendance';
import { CoursesView } from './views/CoursesView';
import { OverviewView } from './views/OverviewView';
import { ReportsView } from './views/ReportsView';
import { RollCallView } from './views/RollCallView';
import { RosterView } from './views/RosterView';

const VALID_ROUTES: AppRoute[] = ['overview', 'roll-call', 'roster', 'courses', 'reports'];

function getRouteFromHash(): AppRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (VALID_ROUTES.includes(raw as AppRoute)) {
    return raw as AppRoute;
  }
  return 'overview';
}

function AttendanceWorkspace() {
  const { user, profile, authReady, signOut } = useAuth();
  const [activeRoute, setActiveRoute] = useState<AppRoute>(() => getRouteFromHash());
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');

  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setActiveRoute(getRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((route: AppRoute) => {
    setActiveRoute(route);
    window.location.hash = route;
  }, []);

  const openRollForCourse = useCallback(
    (courseId: string) => {
      setSelectedCourseId(courseId);
      navigate('roll-call');
    },
    [navigate]
  );

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) {
      setCourses([]);
      setStudents([]);
      setAttendance([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    setSyncError(null);
    let coursesLoaded = false;
    let studentsLoaded = false;
    let attendanceLoaded = false;

    const markLoaded = () => {
      if (coursesLoaded && studentsLoaded && attendanceLoaded) {
        setDataLoading(false);
      }
    };

    const handleErr = (err: Error) => {
      setSyncError(err.message);
      setDataLoading(false);
    };

    const unsubCourses = subscribeCourses(
      uid,
      (items) => {
        setCourses(items);
        coursesLoaded = true;
        markLoaded();
      },
      handleErr
    );

    const unsubStudents = subscribeStudents(
      uid,
      (items) => {
        setStudents(items);
        studentsLoaded = true;
        markLoaded();
      },
      handleErr
    );

    const unsubAttendance = subscribeAttendance(
      uid,
      (items) => {
        setAttendance(items);
        attendanceLoaded = true;
        markLoaded();
      },
      handleErr
    );

    return () => {
      unsubCourses();
      unsubStudents();
      unsubAttendance();
    };
  }, [authReady, uid]);

  if (!authReady) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">Initializing workspace...</p>
      </main>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const displayName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Instructor';
  const email = profile?.email || user.email || '';

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={navigate}
      userName={displayName}
      userEmail={email}
      onSignOut={() => void signOut()}
    >
      {syncError && (
        <div className="mb-6">
          <AlertBanner
            variant="error"
            title="Firestore synchronization error"
            message={syncError}
            onDismiss={() => setSyncError(null)}
          />
        </div>
      )}

      {activeRoute === 'overview' && (
        <OverviewView
          uid={user.uid}
          userName={displayName}
          courses={courses}
          students={students}
          attendance={attendance}
          loading={dataLoading}
          onNavigate={navigate}
          onOpenRollForCourse={openRollForCourse}
        />
      )}

      {activeRoute === 'roll-call' && (
        <RollCallView
          uid={user.uid}
          courses={courses}
          students={students}
          attendance={attendance}
          selectedCourseId={selectedCourseId}
          onSelectCourse={setSelectedCourseId}
          onNavigate={navigate}
        />
      )}

      {activeRoute === 'roster' && (
        <RosterView
          uid={user.uid}
          courses={courses}
          students={students}
          attendance={attendance}
          loading={dataLoading}
          onNavigate={navigate}
        />
      )}

      {activeRoute === 'courses' && (
        <CoursesView
          uid={user.uid}
          defaultInstructorName={displayName}
          courses={courses}
          students={students}
          loading={dataLoading}
          onOpenRollForCourse={openRollForCourse}
        />
      )}

      {activeRoute === 'reports' && (
        <ReportsView
          uid={user.uid}
          courses={courses}
          students={students}
          attendance={attendance}
          loading={dataLoading}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AttendanceWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
