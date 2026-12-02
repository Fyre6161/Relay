# Firestore Security Specification

## 1. Data Invariants
1. **Master Gate Membership**: No user can read, list, create, update, or delete any channel, message, reply, task, or decision under `/projects/{projectId}` unless `/projects/{projectId}/members/{request.auth.uid}` exists.
2. **PII Isolation**: Email addresses live solely in `/users/{userId}/private/info`, accessible only when `request.auth.uid == userId`. `/users/{userId}` contains no PII and cannot be listed.
3. **Atomicity Guarantee**: Creating a project must atomically create the owner's `/projects/{projectId}/members/{uid}` record and `/users/{uid}/memberships/{projectId}` index in the same write batch (`existsAfter`). Joining via an invite code must verify `/invites/{joinCodeUsed}` points to the target `projectId` and atomically create `/projects/{projectId}/members/{uid}` and `/users/{uid}/memberships/{projectId}`.
4. **Immutable Ownership & Temporal Integrity**: `ownerId`, `authorId`, `createdBy`, `projectId`, and `createdAt` cannot be modified after creation. All `createdAt`/`updatedAt`/`joinedAt` timestamps must match `request.time`.
5. **Terminal State Locking**: Archived tasks (`status == 'archived'`) and superseded decisions (`status == 'superseded'`) cannot be updated further.
6. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
7. **Strict Validation & Bounded Arrays**: All strings have bounded `.size()`, all IDs match `^[a-zA-Z0-9_-]+$`, `memberUids.size() <= 25`, `pollOptions.size() <= 6`, and `keys().hasOnly(...)` rejects shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Project Create**: Creating `/projects/p1` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"`.
2. **Unverified Email Token Write**: Writing a message with `request.auth.token.email_verified: false`.
3. **Shadow / Ghost Field Injection**: Updating `/projects/p1/tasks/t1` with `{ status: "done", isAdminOverride: true }`.
4. **Path ID Poisoning (Denial of Wallet)**: Creating `/projects/aaaa...200chars` or `/projects/bad$id` violating `isValidId()`.
5. **PII Snooping**: Reading `/users/victim_uid/private/info` while signed in as `"attacker_uid"`.
6. **User Directory Scraping**: Listing `/users` collection to enumerate all users.
7. **Invite Code Scraping**: Listing `/invites` collection to harvest join codes.
8. **Orphaned Subresource Creation**: Creating `/projects/nonexistent/channels/c1` without being a project member.
9. **Unauthorized Membership Elevation**: Joining `/projects/p1/members/attacker` with `role: "owner"` or invalid `joinCodeUsed`.
10. **Terminal State Violation**: Updating a `Decision` whose existing `status == "superseded"` back to `"active"`.
11. **Timestamp Forgery**: Creating a message with backdated `createdAt` instead of `request.time`.
12. **Author Hijack on Message Update**: Member B editing Member A's message `body` (only reactions, pollVotes, replyCount, and isPinned are collaborative updates; `body` is author-locked or immutable).
