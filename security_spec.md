# Security Specification & Threat Model — Attendance Monitoring System

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `Course`, `Student`, and `AttendanceRecord` carries an immutable `ownerId` matching the authenticated creator's `request.auth.uid`. Users cannot read, list, modify, or delete records owned by another user unless verified as an administrator.
2. **Relational Integrity (Master Gate)**:
   - A `Student` cannot be created without a valid `courseId` pointing to an existing `/courses/{courseId}` document owned by the same `ownerId`.
   - An `AttendanceRecord` cannot be created without valid `courseId` and `studentId` pointing to existing `/courses/{courseId}` and `/students/{studentId}` documents owned by the same `ownerId`.
3. **PII Isolation**: User profiles (`/users/{userId}`) and student records containing email addresses are readable only by the owner (`request.auth.uid == userId` / `resource.data.ownerId == request.auth.uid`) or a verified administrator.
4. **Temporal Integrity**: `createdAt` and `updatedAt` are strictly enforced against `request.time`; `createdAt` and `ownerId` are immutable after creation.
5. **No Shadow Fields / Type Poisoning**: All creates validate exact key allowlists (`hasAll` + `hasOnly`), field types, string `.size()` bounds, and regex patterns; all updates validate `isValid*` plus explicit `affectedKeys().hasOnly(...)` action allowlists.
6. **Verified Email Gate**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Course Create**: Authenticated user `userA` attempts to create `/courses/c1` with `ownerId: "userB"`.
2. **Ghost / Shadow Field Injection**: Authenticated user creates `/courses/c2` with all valid fields plus `"isApproved": true`.
3. **Orphaned Student Create**: Authenticated user creates `/students/s1` referencing a non-existent `courseId: "missing-course"`.
4. **Cross-Tenant Student Attachment**: `userA` creates `/students/s2` referencing `courseId` owned by `userB`.
5. **Orphaned Attendance Record**: `userA` creates `/attendance/a1` referencing a non-existent `studentId`.
6. **ID Poisoning**: `userA` attempts to write `/courses/invalid$id!with*spaces` or a 200-character document ID.
7. **Unverified Email Bypass**: User with `email_verified: false` (including spoofed admin email) attempts to create or read admin-protected data.
8. **Invalid Attendance Enum**: `userA` submits `/attendance/a2` with `status: "super-present"` instead of `present|late|absent|excused`.
9. **Client Timestamp Forgery**: `userA` submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Owner Mutation**: `userA` updates `/courses/c1` attempting to reassign `ownerId: "userB"`.
11. **Oversized String Resource Exhaustion**: `userA` submits `/attendance/a3` with a 5,000-character `remarks` field (exceeding `maxLength: 240`).
12. **Blanket List Query Scraping**: `userB` runs a collection `list` query on `/students` or `/attendance` without scoping `where('ownerId', '==', 'userB')`.
