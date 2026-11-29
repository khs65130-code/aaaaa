import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Coins,
  Headphones,
  Home,
  User,
  X,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AuthScreen } from './components/AuthScreen';
import { BookDetailView } from './components/BookDetailView';
import { CatalogView } from './components/CatalogView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { LibraryView, ShelfTab } from './components/LibraryView';
import { MiniPlayer } from './components/MiniPlayer';
import { MockChargeView, PaymentCompleteView } from './components/MockChargeView';
import { MyPageView } from './components/MyPageView';
import { PlayerView } from './components/PlayerView';
import { PointsView } from './components/PointsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { AudioPlayerProvider, useAudioPlayer } from './contexts/AudioPlayerContext';
import { LibraryProvider, useLibrary } from './contexts/LibraryContext';
import { AppTab, Audiobook, SubView } from './types/library';

function parseHashRoute(): { tab: AppTab; subView: SubView } {
  if (typeof window === 'undefined') return { tab: 'home', subView: { type: 'tab' } };
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  const head = parts[0];
  const arg = parts[1] ? decodeURIComponent(parts[1]) : '';

  if (head === 'book' && arg) {
    return { tab: 'catalog', subView: { type: 'detail', audiobookId: arg } };
  }
  if (head === 'player' && arg) {
    return { tab: 'home', subView: { type: 'player', audiobookId: arg } };
  }
  if (head === 'charge') {
    return { tab: 'points', subView: { type: 'charge' } };
  }
  if (head === 'admin') {
    return { tab: 'mypage', subView: { type: 'admin' } };
  }
  if (head === 'catalog' || head === 'points' || head === 'library' || head === 'mypage' || head === 'home') {
    return { tab: head, subView: { type: 'tab' } };
  }
  return { tab: 'home', subView: { type: 'tab' } };
}

function buildHashRoute(tab: AppTab, subView: SubView): string {
  switch (subView.type) {
    case 'detail':
      return `#/book/${encodeURIComponent(subView.audiobookId)}`;
    case 'player':
      return `#/player/${encodeURIComponent(subView.audiobookId)}`;
    case 'charge':
      return '#/charge';
    case 'payment_complete':
      return '#/points';
    case 'admin':
      return '#/admin';
    default:
      return `#/${tab}`;
  }
}

const AppShell: React.FC = () => {
  const {
    authUser,
    userProfile,
    isAuthReady,
    notifications,
    markNotificationsRead,
  } = useLibrary();
  const { playAudiobook, statusBanner, clearStatusBanner } = useAudioPlayer();

  const initialRoute = parseHashRoute();
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [subView, setSubView] = useState<SubView>(initialRoute.subView);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [libraryTab, setLibraryTab] = useState<ShelfTab | undefined>(undefined);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  useEffect(() => {
    const nextHash = buildHashRoute(activeTab, subView);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, [activeTab, subView]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActiveTab(parsed.tab);
      setSubView(parsed.subView);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#122338] text-[#C59B38] flex items-center justify-center mx-auto">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-600">오디오북 도서관을 여는 중...</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen />;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigateTab = (tab: AppTab) => {
    if (tab !== 'library') {
      setLibraryTab(undefined);
    }
    setActiveTab(tab);
    setSubView({ type: 'tab' });
  };

  const handlePlayBook = (book: Audiobook, startPosition?: number) => {
    void playAudiobook(book, startPosition);
    setSubView({ type: 'player', audiobookId: book.audiobookId });
  };

  const handleSelectBook = (audiobookId: string) => {
    setSubView({ type: 'detail', audiobookId });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex flex-col">
      <OfflineIndicator />

      {/* Top Bar (Clean 3-Zone Contract on Desktop, Compact on Mobile) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#122338] text-[#C59B38] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </span>
            <span className="font-serif-kr text-base sm:text-lg font-bold text-[#122338]">
              오디오북 포인트 도서관
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { key: 'home', label: '홈' },
              { key: 'catalog', label: '오디오북' },
              { key: 'points', label: '포인트' },
              { key: 'library', label: '내 서재' },
              { key: 'mypage', label: '마이페이지' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTab(item.key as AppTab)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === item.key && subView.type === 'tab'
                    ? 'border-[#122338] text-[#122338] font-semibold'
                    : 'border-transparent hover:text-[#122338]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Points & Notifications Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => navigateTab('points')}
              className="min-h-[38px] px-3 rounded-xl bg-[#122338] text-[#C59B38] font-mono-num text-xs font-bold tabular-nums whitespace-nowrap shrink-0"
            >
              {(userProfile?.currentPoints ?? 0).toLocaleString()} P
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNotifDrawer(true);
                markNotificationsRead();
              }}
              aria-label="알림 보기"
              className="relative min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C59B38] text-[#122338] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Live Point Earn / Sleep Timer Toast */}
      {statusBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 max-w-sm w-[calc(100%-2rem)] bg-[#122338] text-white rounded-xl px-4 py-3 shadow-lg border border-white/15 flex items-center justify-between gap-3 text-xs">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={clearStatusBanner}
            aria-label="알림 닫기"
            className="text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-36 lg:pb-24">
        {subView.type === 'detail' && (
          <BookDetailView
            audiobookId={subView.audiobookId}
            onBack={() => setSubView({ type: 'tab' })}
            onPlayBook={handlePlayBook}
            onGoCharge={() => setSubView({ type: 'charge' })}
            onGoLibrary={(tab) => {
              setLibraryTab(tab);
              setActiveTab('library');
              setSubView({ type: 'tab' });
            }}
          />
        )}

        {subView.type === 'player' && (
          <PlayerView
            audiobookId={subView.audiobookId}
            onBack={() => setSubView({ type: 'tab' })}
          />
        )}

        {subView.type === 'charge' && (
          <MockChargeView
            onBack={() => setSubView({ type: 'tab' })}
            onPaymentComplete={(payment, balanceAfter) =>
              setSubView({ type: 'payment_complete', payment, balanceAfter })
            }
          />
        )}

        {subView.type === 'payment_complete' && (
          <PaymentCompleteView
            payment={subView.payment}
            balanceAfter={subView.balanceAfter}
            onGoHome={() => navigateTab('home')}
            onGoPoints={() => navigateTab('points')}
          />
        )}

        {subView.type === 'admin' && (
          <AdminView onBack={() => navigateTab('mypage')} />
        )}

        {subView.type === 'tab' && activeTab === 'home' && (
          <HomeView
            onSelectBook={handleSelectBook}
            onPlayBook={handlePlayBook}
            onGoCharge={() => setSubView({ type: 'charge' })}
            onGoCatalog={(f) => {
              setCatalogFilter(f);
              navigateTab('catalog');
            }}
            onGoPoints={() => navigateTab('points')}
          />
        )}

        {subView.type === 'tab' && activeTab === 'catalog' && (
          <CatalogView
            initialFilter={catalogFilter}
            onSelectBook={handleSelectBook}
            onPlayBook={handlePlayBook}
          />
        )}

        {subView.type === 'tab' && activeTab === 'points' && (
          <PointsView onGoCharge={() => setSubView({ type: 'charge' })} />
        )}

        {subView.type === 'tab' && activeTab === 'library' && (
          <LibraryView
            initialTab={libraryTab}
            onSelectBook={handleSelectBook}
            onPlayBook={handlePlayBook}
          />
        )}

        {subView.type === 'tab' && activeTab === 'mypage' && (
          <MyPageView
            onGoPoints={() => navigateTab('points')}
            onGoAdmin={() => setSubView({ type: 'admin' })}
            onSelectBook={handleSelectBook}
            onPlayBook={handlePlayBook}
          />
        )}
      </main>

      {/* Mini Player */}
      {subView.type !== 'player' && (
        <MiniPlayer
          onOpenPlayer={(audiobookId) => setSubView({ type: 'player', audiobookId })}
        />
      )}

      {/* Mobile Fixed 5-Tab Bottom Navigation */}
      <nav
        aria-label="하단 주 메뉴"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {[
            { key: 'home', label: '홈', icon: Home },
            { key: 'catalog', label: '오디오북', icon: Headphones },
            { key: 'points', label: '포인트', icon: Coins },
            { key: 'library', label: '내 서재', icon: BookMarked },
            { key: 'mypage', label: '마이페이지', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key && subView.type === 'tab';
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTab(item.key as AppTab)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#122338] font-bold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] tracking-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Notifications Modal */}
      {showNotifDrawer && (
        <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-200 mt-12">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#122338]">활동 알림</h3>
              <button
                type="button"
                onClick={() => setShowNotifDrawer(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                새로운 알림이 없습니다. 오디오북을 청취하면 적립 알림이 표시됩니다.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3">
                    <p className="text-xs font-bold text-[#122338]">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LibraryProvider>
        <AudioPlayerProvider>
          <AppShell />
        </AudioPlayerProvider>
      </LibraryProvider>
    </ErrorBoundary>
  );
}
