import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Landmark, ShieldAlert } from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { executeMockPointCharge } from '../lib/libraryService';
import { PaymentMethod, PaymentRecord, PointPackage } from '../types/library';
import { formatKrw, formatTimestamp } from '../utils/formatters';

interface MockChargeViewProps {
  onBack: () => void;
  onPaymentComplete: (payment: PaymentRecord, balanceAfter: number) => void;
}

export const MockChargeView: React.FC<MockChargeViewProps> = ({ onBack, onPaymentComplete }) => {
  const { authUser, pointPackages, userProfile, pushNotification } = useLibrary();

  const [selectedPkg, setSelectedPkg] = useState<PointPackage>(pointPackages[1] || pointPackages[0]);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [depositorName, setDepositorName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCardNumberChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    const grouped = digits.replace(/(\d{4})(?=\d)/g, '$1-');
    setCardNumber(grouped);
  };

  const handleExpiryChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!authUser) return;
    if (!method) {
      setErrorMsg('결제 방법(계좌이체 또는 신용카드)을 선택해 주세요.');
      return;
    }

    let payerLabel = '';
    if (method === 'bank_transfer') {
      if (!depositorName.trim()) {
        setErrorMsg('입금자명을 입력해 주세요.');
        return;
      }
      payerLabel = `입금자 ${depositorName.trim()}`;
    } else {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        setErrorMsg('테스트용 가상 카드번호 12~16자리를 입력해 주세요.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
        setErrorMsg('유효기간을 MM/YY 형식으로 입력해 주세요.');
        return;
      }
      if (!cardHolder.trim()) {
        setErrorMsg('카드 소유자 이름을 입력해 주세요.');
        return;
      }
      // Never transmit or persist raw card number; only safe masked label
      payerLabel = `${cardHolder.trim()} (****-${digits.slice(-4)})`;
    }

    setSubmitting(true);
    try {
      const res = await executeMockPointCharge({
        uid: authUser.uid,
        pkg: selectedPkg,
        paymentMethod: method,
        payerLabel,
      });
      pushNotification(
        '모의 결제 충전 완료',
        `${selectedPkg.name} (+${selectedPkg.points.toLocaleString()}P) 충전이 완료되었습니다.`,
      );
      onPaymentComplete(res.payment, res.balanceAfter);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '모의 결제 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#122338] min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        뒤로 가기
      </button>

      <div>
        <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">포인트 충전 (모의 결제)</h1>
        <p className="text-sm text-slate-500 mt-1">
          원하는 충전 상품을 선택하고 테스트용 결제 방법을 진행해 보세요.
        </p>
      </div>

      {/* Clear Mock Payment Notice */}
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-900 leading-relaxed">
          <strong className="font-semibold">모의 결제 안내:</strong> 본 화면은 실제 금융기관 및
          카드사와 연동되지 않는 테스트용 모의 결제 시스템입니다. 실제 금액이 출금·청구되지 않으며,
          카드번호와 계좌정보 등 민감한 정보는 데이터베이스에 저장되지 않습니다.
        </div>
      </div>

      <form onSubmit={handleSavePayment} className="space-y-6">
        {/* Step 1: Select Package */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#122338]">1. 충전 상품 선택</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              현재 보유 {(userProfile?.currentPoints ?? 0).toLocaleString()} P
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {pointPackages.map((pkg) => {
              const selected = selectedPkg.id === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkg(pkg)}
                  className={`text-left rounded-2xl p-4 border transition-colors ${
                    selected
                      ? 'bg-[#122338] text-white border-[#122338]'
                      : 'bg-white text-[#122338] border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-semibold ${selected ? 'text-[#C59B38]' : 'text-slate-500'}`}>
                    {pkg.name}
                  </p>
                  <p className="mt-1 font-mono-num text-xl font-bold tabular-nums">
                    {pkg.points.toLocaleString()} P
                  </p>
                  <p className={`mt-1 text-xs tabular-nums ${selected ? 'text-slate-200' : 'text-slate-600'}`}>
                    결제 금액 {formatKrw(pkg.amountKrw)}
                  </p>
                  <p className={`mt-2 text-[11px] ${selected ? 'text-slate-300' : 'text-slate-400'}`}>
                    {pkg.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Select Payment Method */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-bold text-[#122338]">2. 결제 방법 선택</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMethod('bank_transfer')}
              className={`min-h-[56px] rounded-xl border px-4 flex items-center gap-3 text-sm font-semibold transition-colors ${
                method === 'bank_transfer'
                  ? 'bg-[#122338] text-white border-[#122338]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Landmark className="w-5 h-5" />
              계좌이체 (모의)
            </button>
            <button
              type="button"
              onClick={() => setMethod('credit_card')}
              className={`min-h-[56px] rounded-xl border px-4 flex items-center gap-3 text-sm font-semibold transition-colors ${
                method === 'credit_card'
                  ? 'bg-[#122338] text-white border-[#122338]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <CreditCard className="w-5 h-5" />
              신용카드 (모의)
            </button>
          </div>

          {method === 'bank_transfer' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  입금자명
                </label>
                <input
                  type="text"
                  required
                  value={depositorName}
                  onChange={(e) => setDepositorName(e.target.value)}
                  placeholder="입금자 성함 입력"
                  maxLength={50}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                />
              </div>
              <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-200">
                <span className="text-slate-600">확인된 모의 결제 금액</span>
                <strong className="text-[#122338] tabular-nums">{formatKrw(selectedPkg.amountKrw)}</strong>
              </div>
            </div>
          )}

          {method === 'credit_card' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  카드번호 (테스트용 가상 번호 입력)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={cardNumber}
                  onChange={(e) => handleCardNumberChange(e.target.value)}
                  placeholder="0000-0000-0000-0000"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono-num text-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    유효기간 (MM/YY)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={cardExpiry}
                    onChange={(e) => handleExpiryChange(e.target.value)}
                    placeholder="12/29"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-mono-num text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    카드 소유자 이름
                  </label>
                  <input
                    type="text"
                    required
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    placeholder="홍길동"
                    maxLength={40}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-200">
                <span className="text-slate-600">확인된 모의 결제 금액</span>
                <strong className="text-[#122338] tabular-nums">{formatKrw(selectedPkg.amountKrw)}</strong>
              </div>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={!method || submitting}
            className="w-full min-h-[50px] rounded-xl bg-[#122338] text-white text-sm font-bold hover:bg-[#1D3557] disabled:opacity-40 transition-colors"
          >
            {submitting
              ? '모의 결제 및 내역 저장 중...'
              : `결제 내역 저장 (${formatKrw(selectedPkg.amountKrw)} → +${selectedPkg.points.toLocaleString()}P)`}
          </button>
        </section>
      </form>
    </div>
  );
};

interface PaymentCompleteViewProps {
  payment: PaymentRecord;
  balanceAfter: number;
  onGoHome: () => void;
  onGoPoints: () => void;
}

export const PaymentCompleteView: React.FC<PaymentCompleteViewProps> = ({
  payment,
  balanceAfter,
  onGoHome,
  onGoPoints,
}) => {
  return (
    <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-6">
      <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-8 h-8" />
      </div>

      <div>
        <p className="text-xs font-semibold text-amber-700">테스트용 모의 결제 결과</p>
        <h1 className="mt-1 font-serif-kr text-2xl font-bold text-[#122338]">결제 완료(모의)</h1>
        <p className="mt-2 text-sm text-slate-600">
          실제 금융거래 없이 모의 결제가 정상 처리되어 포인트가 적립되었습니다.
        </p>
      </div>

      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-sm space-y-3 text-left">
        <div className="flex justify-between">
          <span className="text-slate-500">결제 상태</span>
          <span className="font-semibold text-emerald-700">결제 완료(모의)</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">결제 방법</span>
          <span className="font-medium text-[#122338]">
            {payment.paymentMethod === 'bank_transfer' ? '계좌이체' : '신용카드'} ({payment.payerLabel})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">결제 금액</span>
          <span className="font-semibold text-[#122338] tabular-nums">
            {formatKrw(payment.paymentAmount)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">충전 포인트</span>
          <span className="font-bold text-emerald-700 font-mono-num tabular-nums">
            +{payment.chargedPoints.toLocaleString()} P
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">결제 일시</span>
          <span className="text-slate-700 tabular-nums">{formatTimestamp(payment.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">거래번호</span>
          <span className="font-mono-num text-xs text-slate-700">{payment.transactionNumber}</span>
        </div>
        <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
          <span className="font-bold text-[#122338]">결제 후 보유 포인트</span>
          <span className="font-mono-num text-lg font-bold text-[#C59B38] tabular-nums">
            {balanceAfter.toLocaleString()} P
          </span>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onGoPoints}
          className="flex-1 min-h-[46px] rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          결제/포인트 내역
        </button>
        <button
          type="button"
          onClick={onGoHome}
          className="flex-1 min-h-[46px] rounded-xl bg-[#122338] text-white text-sm font-semibold hover:bg-[#1D3557]"
        >
          도서관 홈으로
        </button>
      </div>
    </div>
  );
};
