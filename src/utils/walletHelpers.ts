import { DayBookEntry, Wallet } from '../types';

/**
 * Formats a wallet name for transfer logs / Day Book display so BANK/MFS accounts
 * clearly show their account type prefix (e.g., "Tarikul Islam" -> "Bank Tarikul Islam")
 * when the name itself does not already include that keyword.
 */
export function formatWalletTransferLabel(
  wallet?: Pick<Wallet, 'name' | 'type'> | null,
  fallbackName?: string
): string {
  const rawName = (wallet?.name || fallbackName || '').trim();
  if (!rawName) return 'Account';

  if (wallet?.type === 'BANK' && !/\bbank\b|ব্যাংক/i.test(rawName)) {
    return `Bank ${rawName}`;
  }

  if (
    wallet?.type === 'MFS' &&
    !/\b(mfs|bkash|nagad|rocket|upay|cellfin|surecash|wallet)\b|বিকাশ|নগদ|রকেট/i.test(rawName)
  ) {
    return `MFS ${rawName}`;
  }

  return rawName;
}

function findWalletByLabelOrId(
  wallets: Wallet[],
  rawLabel: string,
  preferredId?: string
): Wallet | undefined {
  const normalized = rawLabel.trim().toLowerCase();
  if (normalized) {
    const byName = wallets.find(
      w =>
        w.name.trim().toLowerCase() === normalized ||
        formatWalletTransferLabel(w).toLowerCase() === normalized
    );
    if (byName) return byName;
  }
  if (preferredId) {
    return wallets.find(w => w.id === preferredId);
  }
  return undefined;
}

/**
 * Formats DayBookEntry.partyName for WALLET_TRANSFER rows (both new and historical records)
 * so e.g. "Main Cash Drawer ➔ Tarikul Islam" displays as "Main Cash Drawer ➔ Bank Tarikul Islam".
 */
export function formatDayBookTransferPartyName(
  entry: Pick<DayBookEntry, 'type' | 'partyName' | 'walletId' | 'flow'>,
  wallets: Wallet[]
): string {
  const rawParty = entry.partyName || '';
  if (entry.type !== 'WALLET_TRANSFER' || !rawParty) {
    return rawParty || '-';
  }

  const parts = rawParty.split(/\s*(?:➔|->)\s*/);
  if (parts.length !== 2) {
    return rawParty;
  }

  const [rawFrom, rawTo] = parts;
  const fromWallet = findWalletByLabelOrId(
    wallets,
    rawFrom,
    entry.flow === 'OUT' ? entry.walletId : undefined
  );
  const toWallet = findWalletByLabelOrId(
    wallets,
    rawTo,
    entry.flow === 'IN' ? entry.walletId : undefined
  );

  const fromLabel = fromWallet ? formatWalletTransferLabel(fromWallet, rawFrom) : rawFrom.trim();
  const toLabel = toWallet ? formatWalletTransferLabel(toWallet, rawTo) : rawTo.trim();
  return `${fromLabel} ➔ ${toLabel}`;
}

/**
 * Extracts formatted source and destination account names for WALLET_TRANSFER_VOUCHER printing.
 */
export function parseTransferVoucherSides(
  entry: Pick<DayBookEntry, 'type' | 'partyName' | 'walletId' | 'walletName' | 'flow'>,
  wallets: Wallet[]
): { fromLabel: string; toLabel: string } {
  const formatted = formatDayBookTransferPartyName(entry, wallets);
  const parts = formatted.split(/\s*(?:➔|->)\s*/);
  if (parts.length === 2) {
    return { fromLabel: parts[0].trim(), toLabel: parts[1].trim() };
  }

  const matchedWallet = wallets.find(w => w.id === entry.walletId);
  const walletLabel = matchedWallet
    ? formatWalletTransferLabel(matchedWallet, entry.walletName)
    : entry.walletName || 'Account';

  return {
    fromLabel: entry.flow === 'OUT' ? walletLabel : 'Source Wallet',
    toLabel: entry.flow === 'IN' ? walletLabel : entry.partyName || 'Destination Wallet',
  };
}
