import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { INITIAL_AUDIOBOOKS, INITIAL_POINT_PACKAGES } from '../data/initialAudiobooks';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ADMIN_EMAIL, ensureUserProfile } from '../lib/libraryService';
import {
  Audiobook,
  Bookmark,
  ListeningHistory,
  PaymentRecord,
  PointPackage,
  PointTransaction,
  Purchase,
  UserProfile,
} from '../types/library';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  read: boolean;
}

interface LibraryContextValue {
  authUser: User | null;
  userProfile: UserProfile | null;
  isAuthReady: boolean;
  isAdmin: boolean;
  audiobooks: Audiobook[];
  freeAudiobooks: Audiobook[];
  paidAudiobooks: Audiobook[];
  histories: ListeningHistory[];
  transactions: PointTransaction[];
  bookmarks: Bookmark[];
  purchases: Purchase[];
  payments: PaymentRecord[];
  pointPackages: PointPackage[];
  notifications: AppNotification[];
  pushNotification: (title: string, body: string) => void;
  markNotificationsRead: () => void;
  isBookUnlocked: (book: Audiobook) => boolean;
  isBookBookmarked: (audiobookId: string) => boolean;
  getBookHistory: (audiobookId: string) => ListeningHistory | undefined;
  signOut: () => Promise<void>;
}

function getEpochSeconds(ts: unknown): number {
  if (!ts) return Math.floor(Date.now() / 1000) + 1;
  if (ts instanceof Date) return Math.floor(ts.getTime() / 1000);
  if (typeof ts === 'object' && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) || 0;
  }
  return 0;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [firestoreBooks, setFirestoreBooks] = useState<Audiobook[]>([]);
  const [histories, setHistories] = useState<ListeningHistory[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [pointPackages, setPointPackages] = useState<PointPackage[]>(INITIAL_POINT_PACKAGES);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const pushNotification = (title: string, body: string) => {
    setNotifications((prev) => [
      { id: `${Date.now()}_${Math.random()}`, title, body, createdAt: new Date(), read: false },
      ...prev.slice(0, 19),
    ]);
  };

  const markNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(
            user.uid,
            user.email || `${user.uid}@library.local`,
            user.displayName || user.email?.split('@')[0] || '도서관 회원',
          );
          setUserProfile(profile);
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
        }
      } else {
        setUserProfile(null);
        setHistories([]);
        setTransactions([]);
        setBookmarks([]);
        setPurchases([]);
        setPayments([]);
      }
      setIsAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Listen to active audiobooks & point packages (public/active catalog)
  useEffect(() => {
    const qBooks = query(collection(db, 'audiobooks'), where('isActive', '==', true));
    const unsubBooks = onSnapshot(
      qBooks,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Audiobook);
        setFirestoreBooks(list);
      },
      (error) => {
        console.warn('Audiobooks listener note:', error.message);
      },
    );

    const unsubPkg = onSnapshot(
      doc(db, 'appConfig', 'pointPackages'),
      (snap) => {
        if (snap.exists()) {
          try {
            const parsed = JSON.parse(String(snap.data().packagesJson || '[]'));
            if (Array.isArray(parsed) && parsed.length > 0) {
              setPointPackages(parsed as PointPackage[]);
            }
          } catch {
            // fallback to default packages
          }
        }
      },
      (error) => {
        console.warn('Point packages listener note:', error.message);
      },
    );

    return () => {
      unsubBooks();
      unsubPkg();
    };
  }, []);

  // Listen to authenticated user's private collections
  useEffect(() => {
    if (!authUser) return;
    const uid = authUser.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const unsubHist = onSnapshot(
      query(collection(db, 'listeningHistory'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => d.data() as ListeningHistory);
        items.sort((a, b) => getEpochSeconds(b.updatedAt) - getEpochSeconds(a.updatedAt));
        setHistories(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'listeningHistory'),
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'pointTransactions'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => d.data() as PointTransaction);
        items.sort((a, b) => getEpochSeconds(b.createdAt) - getEpochSeconds(a.createdAt));
        setTransactions(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'pointTransactions'),
    );

    const unsubBm = onSnapshot(
      query(collection(db, 'bookmarks'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Bookmark);
        items.sort((a, b) => getEpochSeconds(b.createdAt) - getEpochSeconds(a.createdAt));
        setBookmarks(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookmarks'),
    );

    const unsubPur = onSnapshot(
      query(collection(db, 'purchases'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Purchase);
        items.sort((a, b) => getEpochSeconds(b.purchasedAt) - getEpochSeconds(a.purchasedAt));
        setPurchases(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'purchases'),
    );

    const unsubPay = onSnapshot(
      query(collection(db, 'payments'), where('userId', '==', uid)),
      (snap) => {
        const items = snap.docs.map((d) => d.data() as PaymentRecord);
        items.sort((a, b) => getEpochSeconds(b.createdAt) - getEpochSeconds(a.createdAt));
        setPayments(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments'),
    );

    return () => {
      unsubProfile();
      unsubHist();
      unsubTx();
      unsubBm();
      unsubPur();
      unsubPay();
    };
  }, [authUser]);

  // Merge baseline INITIAL_AUDIOBOOKS with Firestore catalog overrides & additions
  const audiobooks = useMemo(() => {
    const legacyIds = new Set([
      'free-1', 'free-2', 'free-3', 'free-4', 'free-5',
      'paid-1', 'paid-2', 'paid-3', 'paid-4', 'paid-5',
    ]);
    const map = new Map<string, Audiobook>();
    for (const b of INITIAL_AUDIOBOOKS) {
      map.set(b.audiobookId, b);
    }
    for (const fb of firestoreBooks) {
      if (legacyIds.has(fb.audiobookId)) continue;
      const base = map.get(fb.audiobookId);
      map.set(fb.audiobookId, {
        ...(base || {}),
        ...fb,
        chapters: fb.chapters || base?.chapters,
        coverPalette: fb.coverPalette || base?.coverPalette,
      });
    }
    return Array.from(map.values()).filter((b) => b.isActive);
  }, [firestoreBooks]);

  const freeAudiobooks = useMemo(() => audiobooks.filter((b) => b.isFree), [audiobooks]);
  const paidAudiobooks = useMemo(() => audiobooks.filter((b) => !b.isFree), [audiobooks]);

  const isAdmin = useMemo(() => {
    if (!authUser) return false;
    return (
      (authUser.email === ADMIN_EMAIL && authUser.emailVerified) ||
      userProfile?.role === 'admin'
    );
  }, [authUser, userProfile]);

  const isBookUnlocked = (book: Audiobook) => {
    if (book.isFree) return true;
    return purchases.some((p) => p.audiobookId === book.audiobookId && p.status === 'completed');
  };

  const isBookBookmarked = (audiobookId: string) =>
    bookmarks.some((bm) => bm.audiobookId === audiobookId);

  const getBookHistory = (audiobookId: string) =>
    histories.find((h) => h.audiobookId === audiobookId);

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <LibraryContext.Provider
      value={{
        authUser,
        userProfile,
        isAuthReady,
        isAdmin,
        audiobooks,
        freeAudiobooks,
        paidAudiobooks,
        histories,
        transactions,
        bookmarks,
        purchases,
        payments,
        pointPackages,
        notifications,
        pushNotification,
        markNotificationsRead,
        isBookUnlocked,
        isBookBookmarked,
        getBookHistory,
        signOut,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
};

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}
