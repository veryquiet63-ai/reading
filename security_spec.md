# Security Specification & Payload-First Verification

## Data Invariants
1. All user progress, custom lessons, custom vocabulary pictures, and access requests require `request.auth != null && request.auth.token.email_verified == true`.
2. Access to `/users/{userId}` and its subcollections (`customLessons`, `customVocab`) requires `isOwner(userId) && isApprovedUser(userId)` — meaning the user is either the verified admin (`veryquiet63@gmail.com` or `/admins/{uid}`) or has `/accessRequests/{userId}.data.status == 'approved'`.
3. `/accessRequests/{userId}` is only readable (`get`) by the owning user or the admin; listing `/accessRequests` is strictly restricted to the admin (`isAdmin()`).
4. On `/accessRequests/{userId}` creation, the requester must enforce `uid == request.auth.uid`, `email == request.auth.token.email`, `status == 'pending'`, and `reviewedBy == ''` (preventing self-approval).
5. On `/accessRequests/{userId}` update, non-admin owners cannot update an already `'approved'` request, cannot alter `status` away from `'pending'`, and cannot alter `reviewedBy`; only the admin can update `['status', 'reviewedBy', 'updatedAt']`.
6. PII (`email`, `displayName`, `photoURL`) in `/users/{userId}` is only readable (`get`) by the approved owning user; listing `/users` is denied.
7. Subcollections `/users/{userId}/customLessons/{lessonId}`, `/users/{userId}/customVocab/{vocabId}`, `/users/{userId}/customAudio/{audioId}`, and `/users/{userId}/appSettings/{settingId}` verify parent `/users/{userId}` exists and `ownerId == request.auth.uid`.
8. All IDs (`userId`, `lessonId`, `vocabId`, `audioId`, `settingId`, `adminId`, `uid`, `ownerId`) must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` chars.
9. `createdAt` is immutable and equals `request.time` on creation; `updatedAt` equals `request.time` on both creation and update.
10. Unbounded arrays and strings are prohibited (`completedRowIds.size() <= 500`, `hiddenVocabIds.size() <= 100`, `rows.size() <= 12`, `tableConsonantChars.size() == 4`, `pointerConfig.customImageDataUrl.size() <= 250000`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1` or `/accessRequests/uid1`.
2. Unverified email user (`email_verified: false`) writing to `/accessRequests/uid1` or `/users/uid1`.
3. Self-approval attack: non-admin user creating `/accessRequests/uid1` with `status: "approved"` or `reviewedBy: "veryquiet63@gmail.com"`.
4. Privilege escalation update: non-admin user updating `/accessRequests/uid1` to `status: "approved"`.
5. Unapproved user (with `status: "pending"` or `"rejected"`, or no access request) reading or creating `/users/uid1`.
6. Non-admin listing `/accessRequests` or `/users` to harvest user emails.
7. Cross-user read (`get`) on `/accessRequests/otherUid`, `/users/otherUid`, or `/users/otherUid/customLessons/lesson-1`.
8. Identity spoofing: creating `/accessRequests/uid1` with `uid: "otherUid"` or spoofed `email`.
9. Ghost/shadow field injection (`isAdmin: true`) on `/accessRequests/uid1` or `/users/uid1`.
10. Poisoned document ID (`lessonId` > 128 chars or containing invalid symbols).
11. Client-forged `createdAt` or `updatedAt` not matching `request.time`, or modifying immutable `uid`, `email`, `ownerId`, or `createdAt` on update.
12. Creating a `customVocab` or `customAudio` doc with `imageDataUrl` exceeding 250,000 characters, `audioDataUrl` exceeding 350,000 characters, or oversized `rows`/`completedRowIds` arrays.
