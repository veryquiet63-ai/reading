# Security Specification & Payload-First Verification

## Data Invariants
1. All user progress, custom lessons, and custom vocabulary pictures belong strictly to `request.auth.uid` with `email_verified == true`.
2. PII (`email`, `displayName`, `photoURL`) in `/users/{userId}` is only readable (`get`) by the owning user; listing `/users` is denied.
3. Subcollections `/users/{userId}/customLessons/{lessonId}` and `/users/{userId}/customVocab/{vocabId}` verify parent `/users/{userId}` exists and `ownerId == request.auth.uid`.
4. All IDs (`userId`, `lessonId`, `vocabId`, `uid`, `ownerId`) must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` chars.
5. `createdAt` is immutable and equals `request.time` on creation; `updatedAt` equals `request.time` on both creation and update.
6. Unbounded arrays are prohibited (`completedRowIds.size() <= 500`, `hiddenVocabIds.size() <= 100`, `rows.size() <= 12`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. Unverified email user (`email_verified: false`) writing to `/users/uid1`.
3. Cross-user read (`get`) on `/users/otherUid` or `/users/otherUid/customLessons/lesson-1`.
4. Listing `/users` collection to scrape user emails.
5. Identity spoofing: creating `/users/uid1` with `uid: "otherUid"`.
6. Ghost/shadow field injection (`isAdmin: true`) on `/users/uid1` create or update.
7. Poisoned document ID (`lessonId` > 128 chars or containing invalid symbols).
8. Client-forged `createdAt` or `updatedAt` not matching `request.time`.
9. Modifying immutable `uid`, `ownerId`, or `createdAt` during update.
10. Oversized array (`completedRowIds` > 500 items or `rows` > 12 items).
11. Creating a `customLessons` doc when parent `/users/{userId}` does not exist.
12. Creating a `customVocab` doc with `imageDataUrl` exceeding 250,000 characters or wrong type.
