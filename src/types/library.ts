export const FIELD_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_MAX: 200,
  NICKNAME_MAX: 40,
  TITLE_MAX: 120,
  AUTHOR_MAX: 80,
  NARRATOR_MAX: 80,
  DESCRIPTION_MAX: 2000,
  CATEGORY_MAX: 40,
  URL_MAX: 1000,
  NOTE_MAX: 120,
  TX_DESC_MAX: 200,
  PAYER_LABEL_MAX: 60,
} as const;

export type UserRole = 'member' | 'admin';

export interface UserProfile {
  userId: string;
  email: string;
  nickname: string;
  currentPoints: number;
  totalEarnedPoints: number;
  totalUsedPoints: number;
  todayEarnedPoints: number;
  todayDate: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AudiobookChapter {
  index: number;
  title: string;
  startSec: number;
  endSec: number;
}

export interface Audiobook {
  audiobookId: string;
  title: string;
  author: string;
  narrator: string;
  description: string;
  coverImage: string;
  audioFile: string;
  duration: number; // seconds
  category: string;
  isFree: boolean;
  pointPrice: number;
  isActive: boolean;
  featuredTag?: string;
  audioStatus?: 'attached' | 'test_stream';
  coverPalette?: {
    bg: string;
    accent: string;
    motif: 'arch' | 'botanical' | 'orbit' | 'waves';
  };
  chapters?: AudiobookChapter[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ListeningHistory {
  historyId: string;
  userId: string;
  audiobookId: string;
  audiobookTitle: string;
  usageType: 'free' | 'purchased';
  listeningDate: string;
  actualListeningSeconds: number;
  uncreditedSeconds: number;
  earnedPoints: number;
  lastPosition: number;
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PointTransactionType =
  | 'listening_earn'
  | 'audiobook_purchase'
  | 'mock_charge'
  | 'admin_adjustment';

export interface PointTransaction {
  transactionId: string;
  userId: string;
  transactionType: PointTransactionType;
  points: number;
  balanceAfter: number;
  description: string;
  audiobookId?: string;
  verificationSig?: string;
  createdAt?: unknown;
}

export interface Bookmark {
  bookmarkId: string;
  userId: string;
  audiobookId: string;
  audiobookTitle: string;
  playbackPosition: number;
  note?: string;
  createdAt?: unknown;
}

export interface Purchase {
  purchaseId: string;
  userId: string;
  audiobookId: string;
  audiobookTitle: string;
  pointPrice: number;
  purchasedAt?: unknown;
  status: 'completed' | 'refunded';
}

export type PaymentMethod = 'bank_transfer' | 'credit_card';

export interface PaymentRecord {
  paymentId: string;
  userId: string;
  packageName: string;
  paymentMethod: PaymentMethod;
  payerLabel: string;
  paymentAmount: number;
  chargedPoints: number;
  paymentStatus: 'mock_completed';
  transactionNumber: string;
  createdAt?: unknown;
}

export interface PointPackage {
  id: string;
  name: string;
  amountKrw: number;
  points: number;
  subtitle: string;
}

export type AppTab = 'home' | 'catalog' | 'points' | 'library' | 'mypage';

export type SubView =
  | { type: 'tab' }
  | { type: 'detail'; audiobookId: string }
  | { type: 'player'; audiobookId: string }
  | { type: 'charge' }
  | { type: 'payment_complete'; payment: PaymentRecord; balanceAfter: number }
  | { type: 'admin' };
