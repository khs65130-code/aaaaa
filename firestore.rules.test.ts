/**
 * Adversarial "Dirty Dozen" Security Rules Test Matrix
 * Verifies all 12 security invariants against DRAFT_firestore.rules / firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const dirtyDozenPayloads: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role',
    collection: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'userA', role: 'admin', currentPoints: 0 },
    reason: 'users create requires incoming().role == "member"',
  },
  {
    id: 2,
    name: 'Initial Point Inflation',
    collection: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'userA', role: 'member', currentPoints: 99999 },
    reason: 'users create requires currentPoints == 0, totalEarnedPoints == 0',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    collection: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'userA', role: 'member', isVerified: true },
    reason: 'isValidUserProfile enforces keys().hasOnly([...])',
  },
  {
    id: 4,
    name: 'Cross-User PII Read',
    collection: 'users/userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'users get requires isOwner(userId) || isAdmin()',
  },
  {
    id: 5,
    name: 'Blanket User List Scraping',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'users list requires isAdmin()',
  },
  {
    id: 6,
    name: 'Arbitrary Point Minting',
    collection: 'users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { currentPoints: 5000, totalEarnedPoints: 5000 },
    reason: 'isEarnPointsUpdate restricts delta <= 5 and requires matching totalEarnedPoints',
  },
  {
    id: 7,
    name: 'Negative Point Balance Purchase',
    collection: 'users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { currentPoints: -10, totalUsedPoints: 10 },
    reason: 'isValidUserProfile requires currentPoints >= 0',
  },
  {
    id: 8,
    name: 'Transaction Ledger Tampering',
    collection: 'pointTransactions/tx1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { points: 300 },
    reason: 'pointTransactions update requires isAdmin()',
  },
  {
    id: 9,
    name: 'Spoofed User Purchase',
    collection: 'purchases/userB_paid-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'userB', audiobookId: 'paid-1', pointPrice: 30 },
    reason: 'purchases create requires incoming().userId == request.auth.uid',
  },
  {
    id: 10,
    name: 'Non-Admin Catalog Mutate',
    collection: 'audiobooks/paid-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { isFree: true, pointPrice: 0 },
    reason: 'audiobooks update requires isAdmin()',
  },
  {
    id: 11,
    name: 'Client Timestamp Forgery',
    collection: 'bookmarks/bm1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    reason: 'bookmarks create requires incoming().createdAt == request.time',
  },
  {
    id: 12,
    name: 'Document ID Poisoning',
    collection: 'bookmarks/../../evil',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128',
  },
];
