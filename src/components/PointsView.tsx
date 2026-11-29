import React, { useState } from 'react';
import { Coins, Headphones, Receipt } from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import {
  formatKrw,
  formatListeningHoursMinutes,
  formatTimestamp,
} from '../utils/formatters';

interface PointsViewProps {
  onGoCharge: () => void;
}

export const PointsView: React.FC<PointsViewProps> = ({ onGoCharge }) => {
  const { userProfile, transactions, histories, payments } = useLibrary();
  const [activeTab, setActiveTab] = useState<'ledger' | 'listening' | 'payments'>('ledger');

  const currentPoints = userProfile?.currentPoints ?? 0;
  const totalEarned = userProfile?.totalEarnedPoints ?? 0;
  const totalUsed = userProfile?.totalUsedPoints ?? 0;
  const todayEarned = userProfile?.todayEarnedPoints ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">포인트 및 이용내역</h1>
          <p className="text-sm text-slate-500 mt-1">
            청취 적립, 오디오북 구매, 모의 결제 충전 내역을 투명하게 확인하세요.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoCharge}
          className="min-h-[46px] px-5 rounded-xl bg-[#C59B38] text-[#122338] text-sm font-bold hover:bg-[#D4AD4C] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Coins className="w-4 h-4" />
          포인트 충전하기
        </button>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#122338] text-white rounded-2xl p-5">
          <p className="text-xs text-slate-300">현재 보유 포인트</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#C59B38] tabular-nums">
            {currentPoints.toLocaleString()} P
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500">오늘 적립 포인트</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-emerald-700 tabular-nums">
            +{todayEarned.toLocaleString()} P
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500">누적 적립 포인트</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#122338] tabular-nums">
            {totalEarned.toLocaleString()} P
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs text-slate-500">총 사용 포인트</p>
          <p className="mt-2 font-mono-num text-2xl font-bold text-slate-700 tabular-nums">
            {totalUsed.toLocaleString()} P
          </p>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="inline-flex p-1 bg-slate-200/70 rounded-xl w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'ledger' ? 'bg-white text-[#122338] shadow-sm' : 'text-slate-600'
          }`}
        >
          포인트 내역 ({transactions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('listening')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'listening' ? 'bg-white text-[#122338] shadow-sm' : 'text-slate-600'
          }`}
        >
          오디오북 이용내역 ({histories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'payments' ? 'bg-white text-[#122338] shadow-sm' : 'text-slate-600'
          }`}
        >
          충전/결제 내역 ({payments.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'ledger' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              아직 포인트 적립 또는 사용 내역이 없습니다. 오디오북을 1분 이상 청취해 보세요.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => {
                const isPositive = tx.points >= 0;
                const typeLabel =
                  tx.transactionType === 'listening_earn'
                    ? '오디오북 청취 적립'
                    : tx.transactionType === 'audiobook_purchase'
                      ? '오디오북 구매 사용'
                      : tx.transactionType === 'mock_charge'
                        ? '결제 후 포인트 충전'
                        : '기타 포인트 조정';
                return (
                  <div key={tx.transactionId} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{typeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestamp(tx.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#122338] truncate">
                        {tx.description}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono-num text-sm font-bold tabular-nums ${
                          isPositive ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isPositive ? `+${tx.points.toLocaleString()}` : tx.points.toLocaleString()} P
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono-num tabular-nums mt-0.5">
                        잔액 {tx.balanceAfter.toLocaleString()} P
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'listening' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          {histories.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <Headphones className="w-6 h-6 text-slate-400" />
              <span>청취한 오디오북 기록이 없습니다.</span>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">작품명</th>
                  <th className="py-3 px-4 font-semibold">청취 날짜</th>
                  <th className="py-3 px-4 font-semibold">실제 청취 시간</th>
                  <th className="py-3 px-4 font-semibold">적립 포인트</th>
                  <th className="py-3 px-4 font-semibold">이용 구분</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {histories.map((h) => (
                  <tr key={h.historyId}>
                    <td className="py-3 px-4 font-medium text-[#122338]">{h.audiobookTitle}</td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums">{h.listeningDate}</td>
                    <td className="py-3 px-4 text-slate-700 tabular-nums">
                      {formatListeningHoursMinutes(h.actualListeningSeconds)}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-semibold text-emerald-700 tabular-nums">
                      +{h.earnedPoints.toLocaleString()} P
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {h.usageType === 'free' ? '무료' : '구매'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <Receipt className="w-6 h-6 text-slate-400" />
              <span>모의 결제 충전 내역이 없습니다.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((pay) => (
                <div key={pay.paymentId} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#122338]">결제 완료(모의)</span>
                      <span aria-hidden="true">·</span>
                      <span>{pay.paymentMethod === 'bank_transfer' ? '계좌이체' : '신용카드'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(pay.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#122338]">
                      {pay.packageName} ({formatKrw(pay.paymentAmount)})
                    </p>
                    <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                      거래번호 {pay.transactionNumber} · {pay.payerLabel}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-bold text-emerald-700 tabular-nums">
                      +{pay.chargedPoints.toLocaleString()} P
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
