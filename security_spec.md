# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be created or read by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`), starts with `role == 'member'`, `points == 3000`, `totalSpent == 0`, `tier == 'pooch_club'`, and `welcomeBonusClaimed == true`.
2. PII (`email`, `phone`, `postcode`, `address`, `addressDetail`) is strictly isolated in `/users/{userId}/private/contact` and never exposed to non-owners.
3. All subcollections (`/private`, `/pointsHistory`, `/orders`, `/orders/{orderId}/items`, `/wishlist`) require the parent `/users/{userId}` document to exist (or exist atomically via `existsAfter` during batch creation).
4. `pointsHistory` entries are strictly append-only (`update` and `delete` denied) and require atomic signup or order existence via `existsAfter`.
5. `orders` start in `status == 'confirmed'` and can only transition to terminal `status == 'cancelled'`; once `cancelled`, all further updates are blocked.
6. All `createdAt` / `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Profile Create**: Creating `/users/victimUid` while authenticated as `attackerUid` (`uid: "victimUid"`). -> `PERMISSION_DENIED`
2. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: "admin"` or ghost key `isAdmin: true`. -> `PERMISSION_DENIED`
3. **Signup Point Inflation**: Creating `/users/{uid}` with `points: 999999` instead of `3000`. -> `PERMISSION_DENIED`
4. **Shadow Key Injection on Update**: Updating `/users/{uid}` with `{ displayName: "x", role: "admin", updatedAt: serverTimestamp() }`. -> `PERMISSION_DENIED`
5. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting any write. -> `PERMISSION_DENIED`
6. **PII Blanket Read**: Authenticated user reading `/users/otherUid/private/contact`. -> `PERMISSION_DENIED`
7. **Orphaned Points Ledger Entry**: Creating `/users/{uid}/pointsHistory/fake` with `type: "order_earn"` and non-existent `orderId: "fakeOrder"`. -> `PERMISSION_DENIED`
8. **Mutating Immutable Ledger**: Updating or deleting `/users/{uid}/pointsHistory/{entryId}`. -> `PERMISSION_DENIED`
9. **Terminal State Bypass on Order**: Updating `/users/{uid}/orders/{orderId}` when existing `status == "cancelled"`. -> `PERMISSION_DENIED`
10. **Client Timestamp Forgery**: Creating an order with `createdAt: Timestamp(0, 0)` instead of `request.time`. -> `PERMISSION_DENIED`
11. **Path ID Poisoning**: Creating `/users/{uid}/orders/${"a".repeat(300)}` or non-alphanumeric ID. -> `PERMISSION_DENIED`
12. **Blanket List Scraping**: Listing `/users` or querying another user's `/orders`. -> `PERMISSION_DENIED`
