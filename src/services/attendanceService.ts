import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { BLUEPRINT_LIMITS, getTodayIsoDate, sanitizeAttendanceInput } from '../lib/validation';
import type {
  AttendanceInput,
  AttendanceRecord,
  Course,
  CourseFormValues,
  Student,
  StudentFormValues,
  UserProfile,
} from '../types/attendance';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid ?? user.uid),
        displayName: String(data.displayName ?? user.displayName ?? 'Instructor'),
        email: String(data.email ?? user.email ?? ''),
        department: String(data.department ?? 'Academic Operations'),
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Instructor').slice(0, 80);
    const email = (user.email || 'user@example.com').slice(0, 160);
    const payload = {
      uid: user.uid,
      displayName,
      email,
      department: 'Academic Operations',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      department: 'Academic Operations',
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCourses(
  uid: string,
  onData: (courses: Course[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'courses';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Course[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code ?? ''),
          title: String(data.title ?? ''),
          schedule: String(data.schedule ?? ''),
          room: String(data.room ?? ''),
          semester: String(data.semester ?? ''),
          instructorName: String(data.instructorName ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => a.code.localeCompare(b.code));
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeStudents(
  uid: string,
  onData: (students: Student[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'students';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Student[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          studentNumber: String(data.studentNumber ?? ''),
          fullName: String(data.fullName ?? ''),
          email: String(data.email ?? ''),
          courseId: String(data.courseId ?? ''),
          section: String(data.section ?? ''),
          status: data.status === 'inactive' ? 'inactive' : 'active',
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAttendance(
  uid: string,
  onData: (records: AttendanceRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'attendance';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const statusRaw = String(data.status ?? 'present');
        const status =
          statusRaw === 'late' || statusRaw === 'absent' || statusRaw === 'excused'
            ? statusRaw
            : 'present';
        return {
          id: d.id,
          courseId: String(data.courseId ?? ''),
          studentId: String(data.studentId ?? ''),
          studentNumber: String(data.studentNumber ?? ''),
          studentName: String(data.studentName ?? ''),
          date: String(data.date ?? ''),
          status,
          remarks: String(data.remarks ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return a.studentName.localeCompare(b.studentName);
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCourse(uid: string, values: CourseFormValues): Promise<string> {
  const ref = doc(collection(db, 'courses'));
  const path = `courses/${ref.id}`;
  try {
    await setDoc(ref, {
      code: values.code.trim().slice(0, BLUEPRINT_LIMITS.course.codeMax),
      title: values.title.trim().slice(0, BLUEPRINT_LIMITS.course.titleMax),
      schedule: values.schedule.trim().slice(0, BLUEPRINT_LIMITS.course.scheduleMax),
      room: values.room.trim().slice(0, BLUEPRINT_LIMITS.course.roomMax),
      semester: values.semester.trim().slice(0, BLUEPRINT_LIMITS.course.semesterMax),
      instructorName: values.instructorName.trim().slice(0, BLUEPRINT_LIMITS.course.instructorNameMax),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCourse(courseId: string, values: CourseFormValues): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      code: values.code.trim().slice(0, BLUEPRINT_LIMITS.course.codeMax),
      title: values.title.trim().slice(0, BLUEPRINT_LIMITS.course.titleMax),
      schedule: values.schedule.trim().slice(0, BLUEPRINT_LIMITS.course.scheduleMax),
      room: values.room.trim().slice(0, BLUEPRINT_LIMITS.course.roomMax),
      semester: values.semester.trim().slice(0, BLUEPRINT_LIMITS.course.semesterMax),
      instructorName: values.instructorName.trim().slice(0, BLUEPRINT_LIMITS.course.instructorNameMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCourseCascade(uid: string, courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    const attendanceSnap = await getDocs(
      query(
        collection(db, 'attendance'),
        where('ownerId', '==', uid),
        where('courseId', '==', courseId),
        limit(500)
      )
    );
    const studentSnap = await getDocs(
      query(
        collection(db, 'students'),
        where('ownerId', '==', uid),
        where('courseId', '==', courseId),
        limit(250)
      )
    );

    const batch = writeBatch(db);
    attendanceSnap.docs.forEach((d) => batch.delete(d.ref));
    studentSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'courses', courseId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStudent(uid: string, values: StudentFormValues): Promise<string> {
  const ref = doc(collection(db, 'students'));
  const path = `students/${ref.id}`;
  try {
    await setDoc(ref, {
      studentNumber: values.studentNumber.trim().slice(0, BLUEPRINT_LIMITS.student.studentNumberMax),
      fullName: values.fullName.trim().slice(0, BLUEPRINT_LIMITS.student.fullNameMax),
      email: values.email.trim().slice(0, BLUEPRINT_LIMITS.student.emailMax),
      courseId: values.courseId.trim(),
      section: values.section.trim().slice(0, BLUEPRINT_LIMITS.student.sectionMax),
      status: values.status,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudent(studentId: string, values: StudentFormValues): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      studentNumber: values.studentNumber.trim().slice(0, BLUEPRINT_LIMITS.student.studentNumberMax),
      fullName: values.fullName.trim().slice(0, BLUEPRINT_LIMITS.student.fullNameMax),
      email: values.email.trim().slice(0, BLUEPRINT_LIMITS.student.emailMax),
      courseId: values.courseId.trim(),
      section: values.section.trim().slice(0, BLUEPRINT_LIMITS.student.sectionMax),
      status: values.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentCascade(uid: string, studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    const attendanceSnap = await getDocs(
      query(
        collection(db, 'attendance'),
        where('ownerId', '==', uid),
        where('studentId', '==', studentId),
        limit(500)
      )
    );
    const batch = writeBatch(db);
    attendanceSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'students', studentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function makeAttendanceRecordId(courseId: string, studentId: string, date: string): string {
  return `${courseId}_${studentId}_${date}`;
}

export async function upsertAttendanceRecord(
  uid: string,
  input: AttendanceInput,
  existingRecord?: AttendanceRecord
): Promise<string> {
  const clean = sanitizeAttendanceInput(input);
  const recordId = existingRecord?.id ?? makeAttendanceRecordId(clean.courseId, clean.studentId, clean.date);
  const path = `attendance/${recordId}`;
  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'attendance', recordId), {
        status: clean.status,
        remarks: clean.remarks,
        studentNumber: clean.studentNumber,
        studentName: clean.studentName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'attendance', recordId), {
        courseId: clean.courseId,
        studentId: clean.studentId,
        studentNumber: clean.studentNumber,
        studentName: clean.studentName,
        date: clean.date,
        status: clean.status,
        remarks: clean.remarks,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return recordId;
  } catch (error) {
    handleFirestoreError(error, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function markAllStudentsPresent(
  uid: string,
  courseId: string,
  date: string,
  students: Student[],
  existingMap: Map<string, AttendanceRecord>
): Promise<void> {
  const path = 'attendance';
  try {
    const batch = writeBatch(db);
    for (const student of students) {
      const existing = existingMap.get(student.id);
      const recordId = existing?.id ?? makeAttendanceRecordId(courseId, student.id, date);
      const ref = doc(db, 'attendance', recordId);
      if (existing) {
        batch.update(ref, {
          status: 'present',
          remarks: existing.remarks,
          studentNumber: student.studentNumber,
          studentName: student.fullName,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          courseId,
          studentId: student.id,
          studentNumber: student.studentNumber,
          studentName: student.fullName,
          date,
          status: 'present',
          remarks: '',
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAttendanceRecord(recordId: string): Promise<void> {
  const path = `attendance/${recordId}`;
  try {
    await deleteDoc(doc(db, 'attendance', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleWorkspace(uid: string, instructorName: string): Promise<void> {
  const cleanInstructor = (instructorName || 'Prof. Elena Navarro').trim().slice(0, 80);
  const today = getTodayIsoDate();

  const course1Ref = doc(collection(db, 'courses'));
  const course2Ref = doc(collection(db, 'courses'));

  try {
    const courseBatch = writeBatch(db);
    courseBatch.set(course1Ref, {
      code: 'CS-204',
      title: 'Web Systems & Technologies',
      schedule: 'MWF 09:00 - 10:00',
      room: 'Engineering Hall 302',
      semester: 'Term 2 2026',
      instructorName: cleanInstructor,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    courseBatch.set(course2Ref, {
      code: 'IT-310',
      title: 'Database Management Systems',
      schedule: 'TTh 13:30 - 15:00',
      room: 'Tech Lab 105',
      semester: 'Term 2 2026',
      instructorName: cleanInstructor,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await courseBatch.commit();

    const sampleStudents = [
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2026-0104',
        fullName: 'Camille Mendoza',
        email: 'camille.mendoza@campus.edu',
        courseId: course1Ref.id,
        section: 'BSCS-2A',
      },
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2026-0118',
        fullName: 'Daniel Villanueva',
        email: 'daniel.villanueva@campus.edu',
        courseId: course1Ref.id,
        section: 'BSCS-2A',
      },
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2026-0129',
        fullName: 'Hannah Reyes',
        email: 'hannah.reyes@campus.edu',
        courseId: course1Ref.id,
        section: 'BSCS-2A',
      },
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2026-0142',
        fullName: 'Mateo Bautista',
        email: 'mateo.bautista@campus.edu',
        courseId: course1Ref.id,
        section: 'BSCS-2A',
      },
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2025-0407',
        fullName: 'Patricia Lim',
        email: 'patricia.lim@campus.edu',
        courseId: course2Ref.id,
        section: 'BSIT-3B',
      },
      {
        ref: doc(collection(db, 'students')),
        studentNumber: '2025-0419',
        fullName: 'Rafael Aquino',
        email: 'rafael.aquino@campus.edu',
        courseId: course2Ref.id,
        section: 'BSIT-3B',
      },
    ];

    const studentBatch = writeBatch(db);
    for (const s of sampleStudents) {
      studentBatch.set(s.ref, {
        studentNumber: s.studentNumber,
        fullName: s.fullName,
        email: s.email,
        courseId: s.courseId,
        section: s.section,
        status: 'active',
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await studentBatch.commit();

    const statuses: Array<'present' | 'late' | 'absent' | 'excused'> = [
      'present',
      'present',
      'late',
      'present',
      'present',
      'excused',
    ];
    const remarksList = ['', '', 'Arrived 10 mins after start', '', '', 'Medical clinic notice'];

    const attBatch = writeBatch(db);
    sampleStudents.forEach((s, index) => {
      const recordId = makeAttendanceRecordId(s.courseId, s.ref.id, today);
      attBatch.set(doc(db, 'attendance', recordId), {
        courseId: s.courseId,
        studentId: s.ref.id,
        studentNumber: s.studentNumber,
        studentName: s.fullName,
        date: today,
        status: statuses[index],
        remarks: remarksList[index],
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await attBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}
