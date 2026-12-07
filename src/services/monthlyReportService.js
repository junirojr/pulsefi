import { buildMonthlyReportCsv } from '../domain/monthlyReport';
import { escapeCsvField } from './transferService';

/**
 * Triggers a client-side UTF-8 BOM CSV download for the selected month's report.
 */
export function exportMonthlyReportToCsv(snapshot) {
  const csvContent = buildMonthlyReportCsv(snapshot, escapeCsvField);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `pulsefi-relatorio-${snapshot.monthKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
