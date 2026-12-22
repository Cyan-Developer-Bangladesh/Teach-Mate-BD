# TeachMate BD — Hardened Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` (including `namespaces` and `question_papers`) belongs exclusively to the authenticated, **email-verified** user whose `request.auth.uid == userId` for both reads (`get`, `list`) and writes (`create`, `update`, `delete`).
2. Every subcollection write verifies the parent `/users/{userId}` document exists (Master Gate).
3. Root profile email must match a valid email regex and equal `request.auth.token.email` on create, and `uid`, `email`, and `createdAt` are immutable after creation.
4. Optional `photoURL` must use `https://` scheme only (no `javascript:`, `data:`, or `http://`).
5. Namespace IDs are strictly allowlisted (`lessons`, `exam_duties`, `questions`, `grades_fees`, `settings`), and `schemaVersion` must be integer `1`.
6. Each namespace's `payload` enforces exact top-level `hasAll`/`hasOnly` keys, type checks, string length caps, and bounded list sizes (including first-element type validation).
7. Root `/users` listing and root profile deletion are disabled.
8. All `createdAt` and `updatedAt` fields must equal `request.time` (server timestamps only).

## Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user profile read**: User A calls `get('/users/userB')`.
2. **Unverified email read/write**: Unverified User U calls `get('/users/userU')` or `set('/users/userU/namespaces/settings', ...)`.
3. **Email spoofing on profile create**: User A creates `/users/userA` with `{ email: 'other@example.com', ... }`.
4. **Malicious photoURL scheme**: User A sets `{ photoURL: 'javascript:alert(1)' }` on `/users/userA`.
5. **Email tampering on profile update**: User A updates `/users/userA` trying to modify `email`.
6. **Shadow field on namespace payload**: User A writes `/users/userA/namespaces/settings` with extra payload key `isAdmin: true`.
7. **Arbitrary namespace injection**: User A creates `/users/userA/namespaces/admin_secrets`.
8. **Schema version downgrade / float poisoning**: User A writes `schemaVersion: 2` or `1.5`.
9. **Array element poisoning**: User A writes `customPickerNames: [123]` or `students: ['not-a-map']`.
10. **Immutable field tampering**: User A updates `/users/userA/namespaces/lessons` changing `ownerId` or `namespace`.
11. **Client-spoofed timestamp**: User A creates `/users/userA/question_papers/p1` with a client ISO timestamp instead of `request.time`.
12. **Blanket list scraping / oversized ID**: User A runs `getDocs(collection(db, 'users'))` or writes a 200-char document ID.
