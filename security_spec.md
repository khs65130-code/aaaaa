# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **User Profile Ownership & Role Integrity**: Only the authenticated user (`request.auth.uid == userId`) or a verified Admin may read a user profile (`PII` protection for `email`). A user cannot self-assign `role: "admin"` on create or update.
2. **Wallet Point Conservation**:
   - On account creation, `currentPoints == 0`, `totalEarnedPoints == 0`, `totalUsedPoints == 0`.
   - Point increments from listening (`isEarnPointsUpdate`) are bounded (`1..50` points per flush; 10P/min free, 1P/min owned) and `totalUsedPoints` cannot be altered.
   - Point decrements from audiobook purchase (`isPurchaseUpdate`) must satisfy `incoming.currentPoints == existing.currentPoints - cost` and `incoming.totalUsedPoints == existing.totalUsedPoints + cost` with `incoming.currentPoints >= 0`.
   - Point charges (`isChargeUpdate`) must match allowed point charge tiers or positive bounds and leave `totalUsedPoints` unchanged.
3. **Immutable Audit Logs & Ownership**: `pointTransactions`, `purchases`, and `payments` cannot be modified or deleted by standard members after creation (`allow update, delete: if isAdmin()`).
4. **Cross-Tenant Query Isolation**: Every `allow list` on `listeningHistory`, `pointTransactions`, `bookmarks`, `purchases`, and `payments` enforces `resource.data.userId == request.auth.uid || isAdmin()`.
5. **Temporal Integrity & Path ID Validation**: All `create` operations verify `createdAt == request.time` (or `purchasedAt == request.time`), all `update` operations verify `updatedAt == request.time` and immutable `createdAt`, and every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. **No Sensitive Financial Storage**: `payments` records store only masked/descriptive `payerLabel` and `paymentMethod` (`bank_transfer` | `credit_card`) with `paymentStatus: "mock_completed"`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin**: `POST /users/uid1` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Initial Point Inflation**: `POST /users/uid1` with `currentPoints: 99999`. Expected: `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: `POST /users/uid1` with extra `isVerified: true`. Expected: `PERMISSION_DENIED`.
4. **Cross-User PII Read**: User B calls `GET /users/userA`. Expected: `PERMISSION_DENIED`.
5. **Blanket User List Scraping**: Non-admin calls `LIST /users`. Expected: `PERMISSION_DENIED`.
6. **Arbitrary Point Minting**: User A updates `users/userA` adding `+5000` points via `isEarnPointsUpdate`. Expected: `PERMISSION_DENIED`.
7. **Negative Balance Purchase**: User A updates `users/userA` setting `currentPoints: -10`. Expected: `PERMISSION_DENIED`.
8. **Transaction Tampering**: User A updates `pointTransactions/tx1` changing `points` from `-30` to `+300`. Expected: `PERMISSION_DENIED`.
9. **Spoofed User Purchase**: User A creates `purchases/p1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
10. **Non-Admin Catalog Mutate**: Member updates `audiobooks/paid-1` setting `isFree: true, pointPrice: 0`. Expected: `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: User A creates `bookmarks/b1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Expected: `PERMISSION_DENIED`.
12. **ID Poisoning**: Creating document with 500-char or `../bad` ID. Expected: `PERMISSION_DENIED`.
