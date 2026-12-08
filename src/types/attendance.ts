import type { Timestamp } from 'firebase/firestore';

export type AppRoute = 'overview' | 'roll-call' | 'roster' | 'courses' | 'reports';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export type StudentEnrollmentStatus = 'active' | 'inactive';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  department: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  schedule: string;
  room: string;
  semester: string;
  instructorName: string;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CourseFormValues {
  code: string;
  title: string;
  schedule: string;
  room: string;
  semester: string;
  instructorName: string;
}

export interface Student {
  id: string;
  studentNumber: string;
  fullName: string;
  email: string;
  courseId: string;
  section: string;
  status: StudentEnrollmentStatus;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudentFormValues {
  studentNumber: string;
  fullName: string;
  email: string;
  courseId: string;
  section: string;
  status: StudentEnrollmentStatus;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AttendanceInput {
  courseId: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
}

export type ValidationErrors<T> = Partial<Record<keyof T, string>>;
