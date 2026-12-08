import type {
  AttendanceInput,
  AttendanceRecord,
  Course,
  CourseFormValues,
  StudentFormValues,
  ValidationErrors,
} from '../types/attendance';

/**
 * Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  courseCodePattern: /^[A-Za-z0-9\-\s]+$/,
  studentNumberPattern: /^[A-Za-z0-9-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  course: {
    codeMin: 2,
    codeMax: 24,
    titleMin: 2,
    titleMax: 120,
    scheduleMin: 2,
    scheduleMax: 80,
    roomMin: 1,
    roomMax: 60,
    semesterMin: 2,
    semesterMax: 40,
    instructorNameMin: 2,
    instructorNameMax: 80,
  },
  student: {
    studentNumberMin: 3,
    studentNumberMax: 32,
    fullNameMin: 2,
    fullNameMax: 100,
    emailMin: 3,
    emailMax: 160,
    sectionMin: 1,
    sectionMax: 40,
  },
  attendance: {
    remarksMax: 240,
  },
} as const;

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateCourseForm(values: CourseFormValues): ValidationErrors<CourseFormValues> {
  const errors: ValidationErrors<CourseFormValues> = {};
  const code = values.code.trim();
  const title = values.title.trim();
  const schedule = values.schedule.trim();
  const room = values.room.trim();
  const semester = values.semester.trim();
  const instructorName = values.instructorName.trim();

  if (code.length < BLUEPRINT_LIMITS.course.codeMin || code.length > BLUEPRINT_LIMITS.course.codeMax) {
    errors.code = `Course code must be ${BLUEPRINT_LIMITS.course.codeMin}–${BLUEPRINT_LIMITS.course.codeMax} characters.`;
  } else if (!BLUEPRINT_LIMITS.courseCodePattern.test(code)) {
    errors.code = 'Course code may only contain letters, numbers, spaces, and hyphens.';
  }

  if (title.length < BLUEPRINT_LIMITS.course.titleMin || title.length > BLUEPRINT_LIMITS.course.titleMax) {
    errors.title = `Course title must be ${BLUEPRINT_LIMITS.course.titleMin}–${BLUEPRINT_LIMITS.course.titleMax} characters.`;
  }

  if (schedule.length < BLUEPRINT_LIMITS.course.scheduleMin || schedule.length > BLUEPRINT_LIMITS.course.scheduleMax) {
    errors.schedule = `Schedule must be ${BLUEPRINT_LIMITS.course.scheduleMin}–${BLUEPRINT_LIMITS.course.scheduleMax} characters.`;
  }

  if (room.length < BLUEPRINT_LIMITS.course.roomMin || room.length > BLUEPRINT_LIMITS.course.roomMax) {
    errors.room = `Room must be ${BLUEPRINT_LIMITS.course.roomMin}–${BLUEPRINT_LIMITS.course.roomMax} characters.`;
  }

  if (semester.length < BLUEPRINT_LIMITS.course.semesterMin || semester.length > BLUEPRINT_LIMITS.course.semesterMax) {
    errors.semester = `Semester must be ${BLUEPRINT_LIMITS.course.semesterMin}–${BLUEPRINT_LIMITS.course.semesterMax} characters.`;
  }

  if (
    instructorName.length < BLUEPRINT_LIMITS.course.instructorNameMin ||
    instructorName.length > BLUEPRINT_LIMITS.course.instructorNameMax
  ) {
    errors.instructorName = `Instructor name must be ${BLUEPRINT_LIMITS.course.instructorNameMin}–${BLUEPRINT_LIMITS.course.instructorNameMax} characters.`;
  }

  return errors;
}

export function validateStudentForm(values: StudentFormValues): ValidationErrors<StudentFormValues> {
  const errors: ValidationErrors<StudentFormValues> = {};
  const studentNumber = values.studentNumber.trim();
  const fullName = values.fullName.trim();
  const email = values.email.trim();
  const section = values.section.trim();

  if (
    studentNumber.length < BLUEPRINT_LIMITS.student.studentNumberMin ||
    studentNumber.length > BLUEPRINT_LIMITS.student.studentNumberMax
  ) {
    errors.studentNumber = `Student ID must be ${BLUEPRINT_LIMITS.student.studentNumberMin}–${BLUEPRINT_LIMITS.student.studentNumberMax} characters.`;
  } else if (!BLUEPRINT_LIMITS.studentNumberPattern.test(studentNumber)) {
    errors.studentNumber = 'Student ID may only contain letters, numbers, and hyphens.';
  }

  if (fullName.length < BLUEPRINT_LIMITS.student.fullNameMin || fullName.length > BLUEPRINT_LIMITS.student.fullNameMax) {
    errors.fullName = `Full name must be ${BLUEPRINT_LIMITS.student.fullNameMin}–${BLUEPRINT_LIMITS.student.fullNameMax} characters.`;
  }

  if (email.length < BLUEPRINT_LIMITS.student.emailMin || email.length > BLUEPRINT_LIMITS.student.emailMax) {
    errors.email = 'Please provide a valid email address.';
  } else if (!BLUEPRINT_LIMITS.emailPattern.test(email)) {
    errors.email = 'Email address format is invalid.';
  }

  if (!values.courseId || !BLUEPRINT_LIMITS.idPattern.test(values.courseId)) {
    errors.courseId = 'Please select an assigned course.';
  }

  if (section.length < BLUEPRINT_LIMITS.student.sectionMin || section.length > BLUEPRINT_LIMITS.student.sectionMax) {
    errors.section = `Section must be ${BLUEPRINT_LIMITS.student.sectionMin}–${BLUEPRINT_LIMITS.student.sectionMax} characters.`;
  }

  return errors;
}

export function sanitizeAttendanceInput(input: AttendanceInput): AttendanceInput {
  return {
    courseId: input.courseId.trim(),
    studentId: input.studentId.trim(),
    studentNumber: input.studentNumber.trim().slice(0, BLUEPRINT_LIMITS.student.studentNumberMax),
    studentName: input.studentName.trim().slice(0, BLUEPRINT_LIMITS.student.fullNameMax),
    date: input.date.trim(),
    status: input.status,
    remarks: input.remarks.trim().slice(0, BLUEPRINT_LIMITS.attendance.remarksMax),
  };
}

export function buildAttendanceCsv(records: AttendanceRecord[], courses: Course[]): string {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const escapeCell = (value: string): string => {
    const safe = value.replace(/"/g, '""');
    return `"${safe}"`;
  };

  const headers = ['Date', 'Course Code', 'Course Title', 'Student ID', 'Student Name', 'Status', 'Remarks'];
  const rows = records.map((rec) => {
    const course = courseMap.get(rec.courseId);
    return [
      escapeCell(rec.date),
      escapeCell(course?.code ?? rec.courseId),
      escapeCell(course?.title ?? 'Unknown Course'),
      escapeCell(rec.studentNumber),
      escapeCell(rec.studentName),
      escapeCell(rec.status),
      escapeCell(rec.remarks),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
