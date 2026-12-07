import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { DEFAULT_ACCOUNTS } from '../domain/constants';
import { formatCurrency, formatShortDate } from '../domain/formatters';
import {
  buildImportPreviewRows,
  detectColumnMapping,
} from '../domain/statementImport';
import { parseStatementSpreadsheetFile } from '../services/statementParserService';

/**
 * Accessible modal for client-side .csv / .xlsx statement import
 * with column mapping, live preview, and import_hash deduplication.
 */
export function StatementImportModal({
  isOpen,
  existingTransactions,
  categorizationRules = [],
  onClose,
  onImportTransactions,
}) {
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState(null);
  const [defaultAccountName, setDefaultAccountName] = useState('Conta Principal');
  const [cleanDescriptions, setCleanDescriptions] = useState(true);
  const [parseError, setParseError] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setMapping(null);
    setDefaultAccountName('Conta Principal');
    setCleanDescriptions(true);
    setParseError('');
    setIsParsing(false);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const preview = useMemo(() => {
    if (!mapping || rawRows.length === 0) {
      return {
        rows: [],
        totalRows: 0,
        validCount: 0,
        duplicateCount: 0,
        invalidCount: 0,
      };
    }
    return buildImportPreviewRows({
      rows: rawRows,
      mapping,
      existingTransactions,
      categorizationRules,
      cleanDescriptions,
      defaultAccountName,
    });
  }, [
    rawRows,
    mapping,
    existingTransactions,
    categorizationRules,
    cleanDescriptions,
    defaultAccountName,
  ]);

  if (!isOpen) return null;

  const handleFileChange = async (changeEvent) => {
    const selectedFile = changeEvent.target.files?.[0];
    if (!selectedFile) return;

    setIsParsing(true);
    setParseError('');
    try {
      const parsed = await parseStatementSpreadsheetFile(selectedFile);
      setFileName(selectedFile.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setMapping(detectColumnMapping(parsed.headers));
    } catch (error) {
      setParseError(error?.message || 'Erro ao ler planilha.');
      setHeaders([]);
      setRawRows([]);
      setMapping(null);
    } finally {
      setIsParsing(false);
      changeEvent.target.value = '';
    }
  };

  const updateMappingField = (fieldName, rawValue) => {
    setMapping((previous) => {
      if (!previous) return previous;
      if (fieldName === 'signMode') {
        return { ...previous, signMode: rawValue };
      }
      return { ...previous, [fieldName]: Number(rawValue) };
    });
  };

  const handleConfirmImport = () => {
    const draftsToImport = preview.rows
      .filter((item) => item.status === 'new' && item.transactionDraft)
      .map((item) => item.transactionDraft);

    if (draftsToImport.length === 0) return;
    onImportTransactions(draftsToImport);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="statement-import-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-2xl rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <div>
              <h2
                id="statement-import-modal-title"
                className="text-sm font-semibold text-white tracking-tight"
              >
                Importar Extrato (.CSV / .XLSX / .OFX / .PDF)
              </h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Processamento 100% local no navegador com deduplicação automática
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* File Picker */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-dashed border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-xs font-medium text-white truncate">
              {resolveFileLabel(fileName)}
            </p>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Suporta extratos de bancos ou faturas em .csv, .xlsx, .ofx ou .pdf (até 10 MB)
            </p>
          </div>
          <input
            ref={fileInputRef}
            id="statement-file-input"
            type="file"
            accept=".csv,.xlsx,.ofx,.pdf,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isParsing}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            {resolveUploadButtonLabel(isParsing, fileName)}
          </button>
        </div>

        <label
          htmlFor="statement-clean-descriptions-checkbox"
          className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none"
        >
          <input
            id="statement-clean-descriptions-checkbox"
            type="checkbox"
            checked={cleanDescriptions}
            onChange={(changeEvent) =>
              setCleanDescriptions(changeEvent.target.checked)
            }
            className="w-4 h-4 rounded border-white/20 bg-neutral-950 text-emerald-500 focus:ring-emerald-500/40"
          />
          <span>
            Padronizar nomes do banco e reconhecer serviços automaticamente
          </span>
        </label>

        {parseError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Column Mapping */}
        {mapping && headers.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="map-date-col"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Coluna Data
                </label>
                <select
                  id="map-date-col"
                  value={mapping.dateIndex}
                  onChange={(e) => updateMappingField('dateIndex', e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                >
                  {headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={index}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="map-desc-col"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Coluna Descrição
                </label>
                <select
                  id="map-desc-col"
                  value={mapping.descriptionIndex}
                  onChange={(e) =>
                    updateMappingField('descriptionIndex', e.target.value)
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                >
                  {headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={index}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="map-amount-col"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Coluna Valor
                </label>
                <select
                  id="map-amount-col"
                  value={mapping.amountIndex}
                  onChange={(e) => updateMappingField('amountIndex', e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                >
                  {headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={index}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="map-sign-mode"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Regra de Sinal
                </label>
                <select
                  id="map-sign-mode"
                  value={mapping.signMode}
                  onChange={(e) => updateMappingField('signMode', e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                >
                  <option value="signed">Extrato (- saída / + entrada)</option>
                  <option value="expenses_positive">Fatura (+ saída)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="map-default-account"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Conta Padrão
                </label>
                <select
                  id="map-default-account"
                  value={defaultAccountName}
                  onChange={(e) => setDefaultAccountName(e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                >
                  {DEFAULT_ACCOUNTS.map((account) => (
                    <option key={account} value={account}>
                      {account}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Summary badges */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {preview.validCount} novas
              </span>
              <span className="px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-medium">
                {preview.duplicateCount} duplicadas (ignoradas)
              </span>
              {preview.invalidCount > 0 && (
                <span className="px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 font-medium">
                  {preview.invalidCount} inválidas
                </span>
              )}
            </div>

            {/* Preview list (first 30 rows) */}
            <div className="max-h-56 overflow-y-auto rounded-lg border border-white/[0.08] bg-neutral-950/70 divide-y divide-white/[0.05]">
              {preview.rows.slice(0, 30).map((row) => (
                <div
                  key={row.rowNumber}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${resolvePreviewBadgeClass(
                        row.status
                      )}`}
                    >
                      {resolvePreviewBadgeLabel(row.status)}
                    </span>
                    {row.transactionDraft && (
                      <span className="text-neutral-400 font-mono shrink-0">
                        {formatShortDate(row.transactionDraft.occurredDate)}
                      </span>
                    )}
                    <span className="text-neutral-200 truncate">
                      {resolvePreviewRowText(row)}
                    </span>
                  </div>
                  {row.transactionDraft && (
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${resolvePreviewAmountClass(
                        row.transactionDraft.type
                      )}`}
                    >
                      {formatPreviewAmount(
                        row.transactionDraft.type,
                        row.transactionDraft.amount
                      )}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={preview.validCount === 0}
            onClick={handleConfirmImport}
            className="min-h-[40px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-neutral-950 text-xs font-semibold transition-colors"
          >
            Importar {preview.validCount} transações
          </button>
        </div>
      </div>
    </div>
  );
}

export default StatementImportModal;

function resolveFileLabel(fileName) {
  if (fileName) return fileName;
  return 'Nenhum arquivo selecionado';
}

function resolveUploadButtonLabel(isParsing, fileName) {
  if (isParsing) return 'Lendo...';
  if (fileName) return 'Trocar arquivo';
  return 'Escolher arquivo';
}

function resolvePreviewBadgeClass(status) {
  if (status === 'new') return 'bg-emerald-500/15 text-emerald-300';
  if (status === 'duplicate') return 'bg-amber-500/15 text-amber-300';
  return 'bg-rose-500/15 text-rose-300';
}

function resolvePreviewBadgeLabel(status) {
  if (status === 'new') return 'Nova';
  if (status === 'duplicate') return 'Duplicada';
  return 'Inválida';
}

function resolvePreviewRowText(row) {
  if (row.transactionDraft) return row.transactionDraft.description;
  return `Linha ${row.rowNumber}: ${row.reason}`;
}

function resolvePreviewAmountClass(type) {
  if (type === 'income') return 'text-emerald-400';
  return 'text-white';
}

function formatPreviewAmount(type, amount) {
  if (type === 'income') return `+${formatCurrency(amount)}`;
  return `-${formatCurrency(amount)}`;
}
