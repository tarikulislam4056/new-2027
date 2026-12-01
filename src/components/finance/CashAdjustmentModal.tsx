import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/translations';
import { X, Sliders, ArrowDownLeft, ArrowUpRight, Wallet as WalletIcon } from 'lucide-react';
import { Wallet } from '../../types';

interface CashAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: 'CASH_ADD' | 'CASH_WITHDRAW';
}

const pickDefaultWalletId = (mode: 'ADD' | 'WITHDRAW', list: Wallet[]): string => {
  if (!Array.isArray(list) || list.length === 0) return '';
  if (mode === 'WITHDRAW') {
    const fundedCash = list.find(w => w.type === 'CASH' && Number(w.balance || 0) > 0);
    if (fundedCash) return fundedCash.id;
    const anyFunded = list.find(w => Number(w.balance || 0) > 0);
    if (anyFunded) return anyFunded.id;
  }
  const cashWallet = list.find(w => w.type === 'CASH');
  return (cashWallet || list[0])?.id || '';
};

export const CashAdjustmentModal: React.FC<CashAdjustmentModalProps> = ({
  isOpen,
  onClose,
  defaultType = 'CASH_ADD',
}) => {
  const { language, wallets, adjustCash, showToast, formatCurrency } = useApp();
  const { t } = useTranslation(language);

  const initialMode: 'ADD' | 'WITHDRAW' = defaultType === 'CASH_WITHDRAW' ? 'WITHDRAW' : 'ADD';
  const [type, setType] = useState<'ADD' | 'WITHDRAW'>(initialMode);
  const [walletId, setWalletId] = useState<string>(() => pickDefaultWalletId(initialMode, wallets));
  const [amount, setAmount] = useState<string>('');
  const [reason, setReason] = useState<string>(
    initialMode === 'WITHDRAW'
      ? language === 'bn'
        ? 'মালিকের ব্যক্তিগত উত্তোলন'
        : 'Owner personal drawing'
      : language === 'bn'
        ? 'মালিকের মূলধন জমা'
        : 'Owner initial capital investment'
  );

  // Sync modal state whenever opened or defaultType changes
  useEffect(() => {
    if (!isOpen) return;
    const nextMode: 'ADD' | 'WITHDRAW' = defaultType === 'CASH_WITHDRAW' ? 'WITHDRAW' : 'ADD';
    setType(nextMode);
    setWalletId(pickDefaultWalletId(nextMode, wallets));
    setAmount('');
    setReason(
      nextMode === 'WITHDRAW'
        ? language === 'bn'
          ? 'মালিকের ব্যক্তিগত উত্তোলন'
          : 'Owner personal drawing'
        : language === 'bn'
          ? 'মালিকের মূলধন জমা'
          : 'Owner initial capital investment'
    );
  }, [isOpen, defaultType]);

  // Keep selected walletId valid if wallets finish syncing while open
  useEffect(() => {
    if (!isOpen || wallets.length === 0) return;
    if (!walletId || !wallets.some(w => w.id === walletId)) {
      setWalletId(pickDefaultWalletId(type, wallets));
    }
  }, [isOpen, wallets, walletId, type]);

  const totalCashInHand = useMemo(
    () => wallets.reduce((sum, w) => sum + Math.max(0, Number(w.balance || 0)), 0),
    [wallets]
  );

  const selectedWallet = useMemo(
    () => wallets.find(w => w.id === walletId) || wallets.find(w => w.type === 'CASH') || wallets[0],
    [wallets, walletId]
  );

  if (!isOpen) return null;

  const parsedAmount = Number.isFinite(parseFloat(amount)) && parseFloat(amount) > 0 ? parseFloat(amount) : 0;
  const currentWalletBal = Math.max(0, Number(selectedWallet?.balance || 0));
  const projectedWalletBal =
    type === 'ADD'
      ? Number((currentWalletBal + parsedAmount).toFixed(2))
      : Math.max(0, Number((currentWalletBal - parsedAmount).toFixed(2)));
  const projectedCashInHand =
    type === 'ADD'
      ? Number((totalCashInHand + parsedAmount).toFixed(2))
      : Math.max(0, Number((totalCashInHand - parsedAmount).toFixed(2)));

  const handleSwitchMode = (nextMode: 'ADD' | 'WITHDRAW') => {
    setType(nextMode);
    setReason(
      nextMode === 'ADD'
        ? language === 'bn'
          ? 'মালিকের মূলধন জমা'
          : 'Owner capital injection'
        : language === 'bn'
          ? 'মালিকের ব্যক্তিগত উত্তোলন'
          : 'Owner personal drawing'
    );
    if (nextMode === 'WITHDRAW') {
      const current = wallets.find(w => w.id === walletId);
      if (!current || Number(current.balance || 0) <= 0) {
        setWalletId(pickDefaultWalletId('WITHDRAW', wallets));
      }
    } else if (!walletId || !wallets.some(w => w.id === walletId)) {
      setWalletId(pickDefaultWalletId('ADD', wallets));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      showToast(language === 'bn' ? 'সঠিক টাকার পরিমাণ দিন!' : 'Please enter valid cash amount!', 'warning');
      return;
    }

    if (!selectedWallet) {
      showToast(language === 'bn' ? 'কোনো ক্যাশ বা ওয়ালেট অ্যাকাউন্ট পাওয়া যায়নি!' : 'No valid wallet found!', 'error');
      return;
    }

    if (type === 'WITHDRAW' && Number(selectedWallet.balance || 0) < numAmount) {
      showToast(
        language === 'bn'
          ? `অপর্যাপ্ত ব্যালেন্স! "${selectedWallet.name}"-এ বর্তমান ব্যালেন্স: ৳${Number(selectedWallet.balance || 0).toLocaleString()}। ব্যালেন্স মাইনাস (-) হতে পারবে না।`
          : `Insufficient balance! Available in "${selectedWallet.name}": ৳${Number(selectedWallet.balance || 0).toLocaleString()}. Balance cannot go negative.`,
        'error'
      );
      return;
    }

    adjustCash({
      walletId: selectedWallet.id,
      type,
      amount: numAmount,
      reason: reason.trim() || (type === 'ADD' ? 'Capital injection' : 'Owner drawing'),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-amber-50/50 dark:bg-amber-950/30">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-zinc-900 dark:text-white text-base">
              {t('cash_adjustment')}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {/* Live Cash In Hand Summary */}
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                <WalletIcon className="w-3.5 h-3.5 text-indigo-500" />
                <span>{language === 'bn' ? 'বর্তমান হাতে নগদ (Cash In Hand)' : 'Current Cash In Hand'}</span>
              </div>
              <div className="text-base font-black font-mono text-zinc-900 dark:text-white mt-0.5">
                {formatCurrency(totalCashInHand)}
              </div>
            </div>
            {parsedAmount > 0 && (
              <div className="text-right">
                <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  {language === 'bn' ? 'সমন্বয়ের পর হাতে নগদ' : 'After Adjustment'}
                </div>
                <div
                  className={`text-base font-black font-mono mt-0.5 ${
                    type === 'ADD'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatCurrency(projectedCashInHand)}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              {language === 'bn' ? 'সমন্বয়ের ধরন *' : 'Adjustment Type *'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchMode('ADD')}
                className={`py-2 rounded-lg font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  type === 'ADD'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-zinc-50 dark:bg-zinc-850 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'Cash Add (+) জমা' : 'Cash Add (+)'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('WITHDRAW')}
                className={`py-2 rounded-lg font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  type === 'WITHDRAW'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-zinc-50 dark:bg-zinc-850 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'Cash Withdrawal (-) উত্তোলন' : 'Cash Withdrawal (-)'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              {language === 'bn' ? 'টার্গেট ওয়ালেট / অ্যাকাউন্ট *' : 'Target Wallet / Account *'}
            </label>
            <select
              value={selectedWallet?.id || walletId}
              onChange={e => setWalletId(e.target.value)}
              className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg"
            >
              {wallets.map(w => (
                <option key={w.id} value={w.id}>
                  {w.name} [{w.type}] (Current: ৳{Number(w.balance || 0).toLocaleString()})
                </option>
              ))}
            </select>
            {selectedWallet && parsedAmount > 0 && (
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between px-0.5">
                <span>{selectedWallet.name}:</span>
                <span className="font-mono font-bold">
                  ৳{currentWalletBal.toLocaleString()} {type === 'ADD' ? '+' : '-'} ৳{parsedAmount.toLocaleString()} ={' '}
                  <span className={type === 'ADD' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                    ৳{projectedWalletBal.toLocaleString()}
                  </span>
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
              Amount (৳) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0"
              className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg font-mono font-bold text-sm"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                Reason / Source Description
              </label>
            </div>
            <div className="flex flex-wrap gap-1 mb-1.5">
              <button
                type="button"
                onClick={() => setReason('দৈনিক বিক্রয় (Daily Sales)')}
                className="text-[10px] bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded font-bold cursor-pointer"
              >
                + দৈনিক বিক্রয় (Daily Sales)
              </button>
              <button
                type="button"
                onClick={() => setReason('Owner capital injection')}
                className="text-[10px] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-2 py-0.5 rounded font-semibold cursor-pointer"
              >
                Capital Injection
              </button>
              <button
                type="button"
                onClick={() => setReason('Extra cash adjustment')}
                className="text-[10px] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-2 py-0.5 rounded font-semibold cursor-pointer"
              >
                Extra Cash
              </button>
            </div>
            <input
              type="text"
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg font-medium cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className={`px-5 py-2 text-white rounded-lg font-bold shadow-xs cursor-pointer ${
                type === 'ADD'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {type === 'ADD'
                ? language === 'bn'
                  ? 'ক্যাশ যোগ নিশ্চিত করুন (+)'
                  : 'Confirm Cash Add (+)'
                : language === 'bn'
                  ? 'ক্যাশ উত্তোলন নিশ্চিত করুন (-)'
                  : 'Confirm Withdrawal (-)'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
