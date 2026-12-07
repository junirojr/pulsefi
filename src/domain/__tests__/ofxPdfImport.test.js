import { describe, it, expect } from 'vitest';
import {
  buildImportPreviewRows,
  detectColumnMapping,
  parseOfxText,
  parsePdfStatementLines,
} from '../statementImport';

describe('OFX statement import parser', () => {
  it('parses SGML OFX 1.x statements with Brazilian bank tags and XML entities', () => {
    const sampleOfx = `OFXHEADER:100
DATA:OFXSGML
<OFX>
<BANKMSGSRSV1>
<STMTTRNRS>
<STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261103120000[-3:BRT]
<TRNAMT>-245.90
<MEMO>Supermercado Pao &amp; Acucar
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261105080000[-3:BRT]
<TRNAMT>5200.00
<NAME>Empresa Ltda
<MEMO>Salario Mensal
</STMTTRN>
</BANKTRANLIST>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>`;

    const parsed = parseOfxText(sampleOfx);
    expect(parsed.headers).toEqual(['Data', 'Descrição', 'Valor', 'Tipo']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual([
      '2026-11-03',
      'Supermercado Pao & Acucar',
      -245.9,
      'Saída',
    ]);
    expect(parsed.rows[1]).toEqual([
      '2026-11-05',
      'Empresa Ltda — Salario Mensal',
      5200,
      'Entrada',
    ]);

    const mapping = detectColumnMapping(parsed.headers);
    const preview = buildImportPreviewRows({
      rows: parsed.rows,
      mapping,
    });
    expect(preview.validCount).toBe(2);
    expect(preview.rows[0].transactionDraft.type).toBe('expense');
    expect(preview.rows[1].transactionDraft.type).toBe('income');
  });

  it('returns empty headers/rows for invalid OFX input', () => {
    expect(parseOfxText('not an ofx file')).toEqual({ headers: [], rows: [] });
  });
});

describe('PDF statement text-line parser', () => {
  it('extracts Brazilian bank and credit-card lines (DD/MM, DD MMM, D/C, R$) and skips summary lines', () => {
    const lines = [
      'BANCO EXEMPLO S.A. — EXTRATO NOVEMBRO 2026',
      'SALDO ANTERIOR 1.000,00',
      '03/11/2026 UBER *TRIP -23,50',
      '05/11 PIX RECEBIDO JOAO 450,00 C',
      '09 NOV PADARIA CENTRAL R$ 18,90 D',
      '12/11/2026 ALUGUEL IMOBILIARIA (1.800,00)',
      'TOTAL DA FATURA 1.842,40',
    ];

    const parsed = parsePdfStatementLines(lines, 2026);
    expect(parsed.headers).toEqual(['Data', 'Descrição', 'Valor']);
    expect(parsed.rows).toEqual([
      ['2026-11-03', 'UBER *TRIP', -23.5],
      ['2026-11-05', 'PIX RECEBIDO JOAO', 450],
      ['2026-11-09', 'PADARIA CENTRAL', -18.9],
      ['2026-11-12', 'ALUGUEL IMOBILIARIA', -1800],
    ]);
  });

  it('returns empty result when PDF contains no extractable transaction lines', () => {
    expect(parsePdfStatementLines(['Documento sem lancamentos'])).toEqual({
      headers: [],
      rows: [],
    });
  });
});
