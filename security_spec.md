# Firestore Security Specification

## Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`.
2. User profiles contain PII (`email`), so blanket `isSignedIn()` reads and `list` queries on `/users` are strictly prohibited.
3. An analysis report at `/users/{userId}/analyses/{analysisId}` cannot exist without an existing parent `/users/{userId}` document (Master Gate invariant).
4. `ownerId` and `createdAt` on `/users/{userId}/analyses/{analysisId}` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. Only explicit whitelisted keys are permitted on creation and update (`affectedKeys().hasOnly(...)`).
6. Document IDs (`userId`, `analysisId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}/analyses/{id}` -> DENIED (`request.auth == null`).
2. Cross-user read (`get`) on `/users/{victimUid}` -> DENIED (`request.auth.uid != victimUid`).
3. Cross-user `list` on `/users/{victimUid}/analyses` -> DENIED (`resource.data.ownerId != request.auth.uid`).
4. Unverified email spoofing (`email_verified == false`) writing `/users/{uid}` -> DENIED.
5. Shadow field injection on `/users/{uid}` (adding `isAdmin: true` or `role: "admin"`) -> DENIED (`hasOnly` check).
6. Shadow field injection on `/users/{uid}/analyses/{id}` (adding `extraFlag: true`) -> DENIED (`hasOnly` check).
7. Owner ID spoofing (`ownerId: "victimUid"`) on create -> DENIED (`data.ownerId == request.auth.uid`).
8. Mutating `ownerId` or `createdAt` on update -> DENIED (immutability gate).
9. Client-forged `createdAt` or `updatedAt` timestamp (`!= request.time`) -> DENIED.
10. Oversized ID poisoning (`analysisId` > 128 chars or containing invalid symbols) -> DENIED (`isValidId`).
11. Unbounded array poisoning (`previewRows.size() > 10` or `chatMessages.size() > 100`) -> DENIED.
12. Invalid model enum (`model: "arbitrary-string"`) or negative `dataQualityScore` -> DENIED.
