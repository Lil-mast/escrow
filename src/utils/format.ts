import { EscrowVault } from '../types';

export function formatKsh(amount: number, decimals = 2): string {
  return `Ksh ${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatKshCompact(amount: number): string {
  return `Ksh ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function downloadEscrowsCsv(escrows: EscrowVault[], filename = 'trustvault-escrows-report.csv') {
  const headers = ['Transaction ID', 'Title', 'Buyer', 'Creator', 'Amount (Ksh)', 'Fee (%)', 'Status', 'Delivery Info'];
  const rows = escrows.map((e) => [
    e.transactionCode,
    `"${e.title.replace(/"/g, '""')}"`,
    `"${e.buyer.replace(/"/g, '""')}"`,
    `"${e.creator.replace(/"/g, '""')}"`,
    e.amount.toFixed(2),
    `${e.feePercent}%`,
    e.status,
    `"${e.deliveryLabel.replace(/"/g, '""')}"`,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  triggerDownload(csv, filename, 'text/csv;charset=utf-8;');
}

export function downloadAuditTrailJson(escrow: EscrowVault) {
  const payload = {
    exportedAt: new Date().toISOString(),
    transactionCode: escrow.transactionCode,
    title: escrow.detailTitle || escrow.title,
    status: escrow.status,
    buyer: escrow.buyer,
    creator: escrow.creator,
    amountKsh: escrow.amount,
    serviceFeeKsh: Number((escrow.amount * (escrow.feePercent / 100)).toFixed(2)),
    depositType: escrow.depositType,
    inspectionWindow: escrow.inspectionWindow,
    settlementRail: escrow.settlementRail,
    verificationTimeline: escrow.timeline,
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `trustvault-audit-${escrow.transactionCode.toLowerCase()}.json`,
    'application/json;charset=utf-8;'
  );
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
