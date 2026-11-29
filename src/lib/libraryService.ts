import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_AUDIOBOOKS, INITIAL_POINT_PACKAGES } from '../data/initialAudiobooks';
import {
  Audiobook,
  Bookmark,
  FIELD_LIMITS,
  ListeningHistory,
  PaymentMethod,
  PaymentRecord,
  PointPackage,
  PointTransaction,
  Purchase,
  UserProfile,
} from '../types/library';
import { getApiUrl } from '../utils/assets';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export const ADMIN_EMAIL = 'khs65130@gmail.com';

export function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function isValidId(id: string): boolean {
  return id.length >= 1 && id.length <= FIELD_LIMITS.ID_MAX && FIELD_LIMITS.ID_PATTERN.test(id);
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  nickname: string,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      const today = getTodayDateString();
      if (data.todayDate !== today) {
        return { ...data, todayEarnedPoints: 0, todayDate: today };
      }
      return data;
    }

    const safeNickname = sanitizeText(nickname || email.split('@')[0] || '도서관 회원', FIELD_LIMITS.NICKNAME_MAX);
    const safeEmail = sanitizeText(email, FIELD_LIMITS.EMAIL_MAX);
    const today = getTodayDateString();

    const newProfile: UserProfile = {
      userId: uid,
      email: safeEmail,
      nickname: safeNickname,
      currentPoints: 0,
      totalEarnedPoints: 0,
      totalUsedPoints: 0,
      todayEarnedPoints: 0,
      todayDate: today,
      role: 'member',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    return { ...newProfile, createdAt: new Date(), updatedAt: new Date() };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateNickname(uid: string, nickname: string): Promise<void> {
  const safe = sanitizeText(nickname, FIELD_LIMITS.NICKNAME_MAX);
  if (!safe) throw new Error('닉네임을 입력해 주세요.');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      nickname: safe,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveListeningProgressAndPoints(params: {
  uid: string;
  audiobook: Audiobook;
  usageType: 'free' | 'purchased';
  creditedDeltaSec: number;
  newUncreditedSec: number;
  earnedPointsDelta: number;
  lastPosition: number;
  completed: boolean;
  verificationSig?: string;
}): Promise<{ newBalance: number; todayEarnedPoints: number }> {
  const {
    uid,
    audiobook,
    usageType,
    creditedDeltaSec,
    newUncreditedSec,
    earnedPointsDelta,
    lastPosition,
    completed,
    verificationSig,
  } = params;

  const historyId = `${uid}_${audiobook.audiobookId}`;
  const today = getTodayDateString();
  const safeDuration = Math.max(1, Math.floor(audiobook.duration || 60));
  const safePos = Math.max(0, Math.min(Math.floor(lastPosition), safeDuration, 86400));
  const boundedDeltaPoints = Math.max(0, Math.min(Math.floor(earnedPointsDelta), 50));
  const safeTitle = sanitizeText(audiobook.title || '오디오북', FIELD_LIMITS.TITLE_MAX) || '오디오북';

  try {
    // Guarantee user profile document exists before atomic wallet + history transaction
    const existingUserSnap = await getDoc(doc(db, 'users', uid));
    if (!existingUserSnap.exists()) {
      const currentAuth = auth.currentUser;
      await ensureUserProfile(
        uid,
        currentAuth?.email || `${uid}@library.local`,
        currentAuth?.displayName || currentAuth?.email?.split('@')[0] || '도서관 회원',
      );
    }

    const result = await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const historyRef = doc(db, 'listeningHistory', historyId);

      const [userSnap, historySnap] = await Promise.all([tx.get(userRef), tx.get(historyRef)]);
      if (!userSnap.exists()) {
        throw new Error('회원 정보를 찾을 수 없습니다.');
      }

      const userData = userSnap.data() as UserProfile;
      const baseCurrent = Math.max(0, Math.floor(Number(userData.currentPoints) || 0));
      const baseTotalEarned = Math.max(0, Math.floor(Number(userData.totalEarnedPoints) || 0));
      const baseTodayEarned = Math.max(0, Math.floor(Number(userData.todayEarnedPoints) || 0));
      const prevTodayEarned = userData.todayDate === today ? baseTodayEarned : 0;
      const newBalance = baseCurrent + boundedDeltaPoints;
      const newTotalEarned = baseTotalEarned + boundedDeltaPoints;
      const newTodayEarned = prevTodayEarned + boundedDeltaPoints;

      if (boundedDeltaPoints > 0) {
        tx.update(userRef, {
          currentPoints: newBalance,
          totalEarnedPoints: newTotalEarned,
          todayEarnedPoints: newTodayEarned,
          todayDate: today,
          updatedAt: serverTimestamp(),
        });

        const txId = `tx_${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const txRef = doc(db, 'pointTransactions', txId);
        const earnedMinutes = Math.max(1, Math.round(boundedDeltaPoints / 10));
        const rateLabel = usageType === 'free' ? '무료 10P/분' : '소장 10P/분';
        tx.set(txRef, {
          transactionId: txId,
          userId: uid,
          transactionType: 'listening_earn',
          points: boundedDeltaPoints,
          balanceAfter: newBalance,
          description: sanitizeText(`${safeTitle} 청취 적립 (${rateLabel}, ${earnedMinutes}분)`, FIELD_LIMITS.TX_DESC_MAX),
          audiobookId: audiobook.audiobookId,
          verificationSig: verificationSig || 'verified-session',
          createdAt: serverTimestamp(),
        });
      }

      const safeDeltaSec = Math.max(0, Math.floor(creditedDeltaSec));
      const isComplete = Boolean(completed || safePos >= safeDuration - 3);

      if (historySnap.exists()) {
        const prev = historySnap.data() as ListeningHistory;
        const prevSeconds = Math.max(0, Math.floor(Number(prev.actualListeningSeconds) || 0));
        const prevEarned = Math.max(0, Math.floor(Number(prev.earnedPoints) || 0));
        const nextTotalSeconds = prevSeconds + safeDeltaSec;
        const syncedUncredited = nextTotalSeconds % 60;
        tx.update(historyRef, {
          audiobookTitle: safeTitle,
          usageType,
          listeningDate: today,
          actualListeningSeconds: nextTotalSeconds,
          uncreditedSeconds: syncedUncredited,
          earnedPoints: prevEarned + boundedDeltaPoints,
          lastPosition: safePos,
          completed: Boolean(prev.completed || isComplete),
          updatedAt: serverTimestamp(),
        });
      } else {
        const syncedUncredited = safeDeltaSec % 60;
        tx.set(historyRef, {
          historyId,
          userId: uid,
          audiobookId: audiobook.audiobookId,
          audiobookTitle: safeTitle,
          usageType,
          listeningDate: today,
          actualListeningSeconds: safeDeltaSec,
          uncreditedSeconds: syncedUncredited,
          earnedPoints: boundedDeltaPoints,
          lastPosition: safePos,
          completed: isComplete,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return { newBalance, todayEarnedPoints: newTodayEarned };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `listeningHistory/${historyId}`);
  }
}

export async function purchaseAudiobookWithPoints(
  uid: string,
  audiobook: Audiobook,
): Promise<{ purchase: Purchase; newBalance: number }> {
  if (audiobook.isFree || audiobook.pointPrice <= 0) {
    throw new Error('무료 오디오북은 구매 없이 바로 청취할 수 있습니다.');
  }

  const purchaseId = `${uid}_${audiobook.audiobookId}`;
  const path = `purchases/${purchaseId}`;

  try {
    const result = await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const purchaseRef = doc(db, 'purchases', purchaseId);

      const [userSnap, purchaseSnap] = await Promise.all([tx.get(userRef), tx.get(purchaseRef)]);
      if (!userSnap.exists()) throw new Error('회원 정보를 찾을 수 없습니다.');
      if (purchaseSnap.exists()) throw new Error('이미 구매하여 내 서재에 소장 중인 작품입니다.');

      const userData = userSnap.data() as UserProfile;
      if (userData.currentPoints < audiobook.pointPrice) {
        throw new Error('INSUFFICIENT_POINTS');
      }

      const newBalance = userData.currentPoints - audiobook.pointPrice;
      const newTotalUsed = userData.totalUsedPoints + audiobook.pointPrice;

      tx.update(userRef, {
        currentPoints: newBalance,
        totalUsedPoints: newTotalUsed,
        updatedAt: serverTimestamp(),
      });

      const purchasePayload: Purchase = {
        purchaseId,
        userId: uid,
        audiobookId: audiobook.audiobookId,
        audiobookTitle: sanitizeText(audiobook.title, FIELD_LIMITS.TITLE_MAX),
        pointPrice: audiobook.pointPrice,
        purchasedAt: serverTimestamp(),
        status: 'completed',
      };
      tx.set(purchaseRef, purchasePayload);

      const txId = `tx_buy_${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      tx.set(doc(db, 'pointTransactions', txId), {
        transactionId: txId,
        userId: uid,
        transactionType: 'audiobook_purchase',
        points: -audiobook.pointPrice,
        balanceAfter: newBalance,
        description: sanitizeText(`${audiobook.title} 포인트 구매`, FIELD_LIMITS.TX_DESC_MAX),
        audiobookId: audiobook.audiobookId,
        createdAt: serverTimestamp(),
      });

      return { purchase: purchasePayload, newBalance };
    });

    return result;
  } catch (err) {
    if (err instanceof Error && err.message === 'INSUFFICIENT_POINTS') {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function executeMockPointCharge(params: {
  uid: string;
  pkg: PointPackage;
  paymentMethod: PaymentMethod;
  payerLabel: string;
}): Promise<{ payment: PaymentRecord; balanceAfter: number }> {
  const { uid, pkg, paymentMethod, payerLabel } = params;
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('로그인이 필요합니다.');

  if (
    !pkg.name ||
    (paymentMethod !== 'bank_transfer' && paymentMethod !== 'credit_card') ||
    !payerLabel.trim() ||
    !Number.isInteger(pkg.amountKrw) ||
    !Number.isInteger(pkg.points) ||
    pkg.amountKrw < 100 ||
    pkg.points < 100 ||
    pkg.points > 100000
  ) {
    throw new Error('결제 입력 정보를 확인해 주세요.');
  }

  let transactionNumber = '';
  const apiUrl = getApiUrl('/api/payments/mock-verify');
  try {
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        packageName: pkg.name,
        paymentMethod,
        payerLabel,
        paymentAmount: pkg.amountKrw,
        chargedPoints: pkg.points,
      }),
    });

    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const verified = (await resp.json()) as { transactionNumber?: string };
      if (verified.transactionNumber) {
        transactionNumber = verified.transactionNumber;
      }
    } else if (resp.status !== 404 && resp.status !== 405 && contentType.includes('application/json')) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error || '모의 결제 검증에 실패했습니다.');
    }
  } catch (err) {
    // Only rethrow explicit API validation/server rejections; network/404 falls back cleanly in static GitHub Pages mode
    if (err instanceof Error && err.message !== 'Failed to fetch' && !err.message.includes('NetworkError')) {
      throw err;
    }
  }

  if (!transactionNumber) {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const bytes = new Uint8Array(3);
    crypto.getRandomValues(bytes);
    const randPart = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    transactionNumber = `MOCK-${datePart}-${randPart}`;
  }

  const paymentId = `pay_${uid}_${Date.now()}`;
  const path = `payments/${paymentId}`;

  try {
    const result = await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('회원 정보를 찾을 수 없습니다.');

      const userData = userSnap.data() as UserProfile;
      const newBalance = userData.currentPoints + pkg.points;
      const newTotalEarned = userData.totalEarnedPoints + pkg.points;

      tx.update(userRef, {
        currentPoints: newBalance,
        totalEarnedPoints: newTotalEarned,
        updatedAt: serverTimestamp(),
      });

      const paymentPayload: PaymentRecord = {
        paymentId,
        userId: uid,
        packageName: sanitizeText(pkg.name, 40),
        paymentMethod,
        payerLabel: sanitizeText(payerLabel, FIELD_LIMITS.PAYER_LABEL_MAX),
        paymentAmount: pkg.amountKrw,
        chargedPoints: pkg.points,
        paymentStatus: 'mock_completed',
        transactionNumber,
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, 'payments', paymentId), paymentPayload);

      const txId = `tx_chg_${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      tx.set(doc(db, 'pointTransactions', txId), {
        transactionId: txId,
        userId: uid,
        transactionType: 'mock_charge',
        points: pkg.points,
        balanceAfter: newBalance,
        description: sanitizeText(`모의 결제 충전 (${pkg.name} ${pkg.points.toLocaleString()}P)`, FIELD_LIMITS.TX_DESC_MAX),
        createdAt: serverTimestamp(),
      });

      return {
        payment: { ...paymentPayload, createdAt: new Date() },
        balanceAfter: newBalance,
      };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function addBookmarkRecord(params: {
  uid: string;
  audiobook: Audiobook;
  playbackPosition: number;
  note?: string;
}): Promise<void> {
  const { uid, audiobook, playbackPosition, note } = params;
  const bookmarkId = `bm_${uid}_${audiobook.audiobookId}_${Date.now()}`;
  const path = `bookmarks/${bookmarkId}`;
  try {
    await setDoc(doc(db, 'bookmarks', bookmarkId), {
      bookmarkId,
      userId: uid,
      audiobookId: audiobook.audiobookId,
      audiobookTitle: sanitizeText(audiobook.title, FIELD_LIMITS.TITLE_MAX),
      playbackPosition: Math.max(0, Math.floor(playbackPosition)),
      note: sanitizeText(note || '청취 중 저장한 책갈피', FIELD_LIMITS.NOTE_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteBookmarkRecord(bookmarkId: string): Promise<void> {
  const path = `bookmarks/${bookmarkId}`;
  try {
    await deleteDoc(doc(db, 'bookmarks', bookmarkId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleBookBookmark(params: {
  uid: string;
  audiobook: Audiobook;
  existingBookmarkIds: string[];
  playbackPosition: number;
}): Promise<boolean> {
  const { uid, audiobook, existingBookmarkIds, playbackPosition } = params;
  if (existingBookmarkIds.length > 0) {
    try {
      const batch = writeBatch(db);
      for (const bmId of existingBookmarkIds) {
        batch.delete(doc(db, 'bookmarks', bmId));
      }
      await batch.commit();
      return false;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bookmarks/${existingBookmarkIds[0]}`);
    }
  } else {
    const safePos = Math.max(0, Math.min(Math.floor(playbackPosition), audiobook.duration));
    await addBookmarkRecord({
      uid,
      audiobook,
      playbackPosition: safePos,
      note: safePos > 0 ? `${Math.floor(safePos / 60)}분 ${safePos % 60}초 위치 책갈피` : '관심 작품 책갈피',
    });
    return true;
  }
}

// Admin operations
const LEGACY_SEED_IDS = [
  'free-1', 'free-2', 'free-3', 'free-4', 'free-5',
  'paid-1', 'paid-2', 'paid-3', 'paid-4', 'paid-5',
];

export async function syncInitialCatalogToFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const legacyId of LEGACY_SEED_IDS) {
    batch.delete(doc(db, 'audiobooks', legacyId));
  }
  for (const book of INITIAL_AUDIOBOOKS) {
    const ref = doc(db, 'audiobooks', book.audiobookId);
    batch.set(ref, {
      audiobookId: book.audiobookId,
      title: book.title,
      author: book.author,
      narrator: book.narrator,
      description: book.description,
      coverImage: book.coverImage,
      audioFile: book.audioFile,
      duration: book.duration,
      category: book.category,
      isFree: book.isFree,
      pointPrice: book.pointPrice,
      isActive: book.isActive,
      featuredTag: book.featuredTag || '',
      audioStatus: book.audioStatus || 'attached',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  const pkgRef = doc(db, 'appConfig', 'pointPackages');
  batch.set(pkgRef, {
    configId: 'pointPackages',
    isActive: true,
    packagesJson: JSON.stringify(INITIAL_POINT_PACKAGES),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'audiobooks');
  }
}

export async function saveAudiobookAdmin(book: Omit<Audiobook, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `audiobooks/${book.audiobookId}`;
  if (!isValidId(book.audiobookId)) {
    throw new Error('작품 ID는 영문, 숫자, -, _만 사용할 수 있습니다.');
  }
  const payload = {
    audiobookId: book.audiobookId,
    title: sanitizeText(book.title, FIELD_LIMITS.TITLE_MAX),
    author: sanitizeText(book.author, FIELD_LIMITS.AUTHOR_MAX),
    narrator: sanitizeText(book.narrator, FIELD_LIMITS.NARRATOR_MAX),
    description: sanitizeText(book.description, FIELD_LIMITS.DESCRIPTION_MAX),
    coverImage: sanitizeText(book.coverImage, FIELD_LIMITS.URL_MAX),
    audioFile: sanitizeText(book.audioFile, FIELD_LIMITS.URL_MAX),
    duration: Math.max(60, Math.min(86400, Math.floor(book.duration))),
    category: sanitizeText(book.category, FIELD_LIMITS.CATEGORY_MAX),
    isFree: Boolean(book.isFree),
    pointPrice: book.isFree ? 0 : Math.max(1, Math.min(100000, Math.floor(book.pointPrice))),
    isActive: Boolean(book.isActive),
    featuredTag: sanitizeText(book.featuredTag || '', 40),
    audioStatus: book.audioStatus || 'test_stream',
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'audiobooks', book.audiobookId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(doc(db, 'audiobooks', book.audiobookId));
      if (!existing.exists()) {
        await setDoc(doc(db, 'audiobooks', book.audiobookId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'audiobooks', book.audiobookId), payload);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAudiobookAdmin(audiobookId: string): Promise<void> {
  const path = `audiobooks/${audiobookId}`;
  try {
    await deleteDoc(doc(db, 'audiobooks', audiobookId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function savePointPackagesAdmin(packages: PointPackage[]): Promise<void> {
  const path = 'appConfig/pointPackages';
  try {
    await setDoc(doc(db, 'appConfig', 'pointPackages'), {
      configId: 'pointPackages',
      isActive: true,
      packagesJson: JSON.stringify(packages),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAllAdminOverview(): Promise<{
  users: UserProfile[];
  payments: PaymentRecord[];
  transactions: PointTransaction[];
  histories: ListeningHistory[];
}> {
  try {
    const [uSnap, pSnap, tSnap, hSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'))),
      getDocs(query(collection(db, 'pointTransactions'), orderBy('createdAt', 'desc'))),
      getDocs(query(collection(db, 'listeningHistory'), orderBy('updatedAt', 'desc'))),
    ]);
    return {
      users: uSnap.docs.map((d) => d.data() as UserProfile),
      payments: pSnap.docs.map((d) => d.data() as PaymentRecord),
      transactions: tSnap.docs.map((d) => d.data() as PointTransaction),
      histories: hSnap.docs.map((d) => d.data() as ListeningHistory),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_overview');
  }
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  try {
    const collections = ['listeningHistory', 'pointTransactions', 'bookmarks', 'purchases', 'payments'];
    const batch = writeBatch(db);
    for (const colName of collections) {
      const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid)));
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
