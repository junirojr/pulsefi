import { describe, it, expect } from 'vitest';
import {
  analyzeStatementIntelligence,
  cleanBankDescription,
  enrichStatementDescription,
  recognizeMerchantOrSubscription,
} from '../statementIntelligence';

describe('Smart Statement Intelligence', () => {
  it('cleans noisy Brazilian bank OFX/PDF descriptions into readable names', () => {
    expect(
      cleanBankDescription(
        'Cookie Factory Santo Asanto Andre Bra — Compra no debito: "No estabelecimento COOKIE F"'
      )
    ).toBe('Cookie Factory');

    expect(
      cleanBankDescription(
        'Pagamento Fatura - MANOEL OSMI DE SOUSA JUNIOR — Pagamento efetuado: "Debito Auto"'
      )
    ).toBe('Pagamento de Fatura');

    expect(
      cleanBankDescription('Pix enviado: "Cp :10573521-Conrado Pereira Ribeiro"')
    ).toBe('Pix — Conrado Pereira Ribeiro');

    expect(
      cleanBankDescription('Pix enviado: "Cp :10573521-PLAY55 TECNOLOGIAS"')
    ).toBe('Pix — Play55 Tecnologias');

    expect(
      cleanBankDescription('Pix recebido: "Cp :10573521-MARIA DA SILVA"')
    ).toBe('Pix Recebido — Maria da Silva');

    // Idempotency: running cleanup again or repairing repeated em-dashes produces identical output
    const cleanedOnce = cleanBankDescription(
      'Pix Recebido — — — — — — — Exemplo Ltda'
    );
    expect(cleanedOnce).toBe('Pix Recebido — Exemplo Ltda');
    expect(cleanBankDescription(cleanedOnce)).toBe(cleanedOnce);
  });

  it('recognizes known subscriptions and merchants from noisy descriptors', () => {
    const netflix = recognizeMerchantOrSubscription('NETFLIX.COM SAO PAULO BRA');
    expect(netflix).toMatchObject({
      canonicalName: 'Netflix',
      category: 'Streaming',
      isSubscription: true,
    });

    const chatgpt = recognizeMerchantOrSubscription('OPENAI *CHATGPT SUBSCR');
    expect(chatgpt).toMatchObject({
      canonicalName: 'ChatGPT Plus',
      category: 'Software & Nuvem',
      isSubscription: true,
    });

    const uber = enrichStatementDescription('UBER *TRIP HELP.UBER.COM', 'Outros');
    expect(uber).toMatchObject({
      cleanDescription: 'Uber / 99',
      suggestedCategory: 'Transporte',
      isKnownSubscription: false,
    });

    expect(
      enrichStatementDescription('Cookie Factory Santo Andre', 'Outros')
        .suggestedCategory
    ).toBe('Alimentação');
    expect(
      enrichStatementDescription('AUTO POSTO SHELL IPIRANGA', 'Outros')
        .suggestedCategory
    ).toBe('Transporte');
    expect(
      enrichStatementDescription('ENEL DISTRIBUICAO SP', 'Outros')
        .suggestedCategory
    ).toBe('Moradia');
    expect(
      enrichStatementDescription('MENSALIDADE FMU FACULDADE', 'Outros')
        .suggestedCategory
    ).toBe('Educação');
    expect(
      enrichStatementDescription('CINEMARK SHOPPING', 'Outros').suggestedCategory
    ).toBe('Lazer');
    expect(
      enrichStatementDescription('Pagamento Fatura - JOAO', 'Outros')
    ).toMatchObject({
      cleanDescription: 'Pagamento de Fatura',
      suggestedCategory: 'Cartão de Crédito',
    });
    expect(
      enrichStatementDescription('ZUL+ ESTACIONAMENTO', 'Outros').suggestedCategory
    ).toBe('Transporte');
    expect(
      enrichStatementDescription('CONNECT CAR PEDAGIO', 'Outros').suggestedCategory
    ).toBe('Transporte');
    expect(
      enrichStatementDescription('APLICACAO CDB INTER INVEST', 'Outros')
        .suggestedCategory
    ).toBe('Investimentos');
    expect(
      enrichStatementDescription('Aplicacao RDB Nubank', 'Outros')
        .suggestedCategory
    ).toBe('Investimentos');
  });

  it('detects unregistered subscriptions and rename suggestions while respecting existing & dismissed items', () => {
    const result = analyzeStatementIntelligence({
      selectedMonth: '2026-12',
      subscriptions: [{ id: 's1', name: 'Netflix' }],
      dismissedIds: ['sub_spotify premium'],
      transactions: [
        {
          id: 't1',
          type: 'expense',
          description: 'NETFLIX.COM SAO PAULO BRA',
          amount: 44.9,
          occurredDate: '2026-12-05',
          category: 'Outros',
        },
        {
          id: 't2',
          type: 'expense',
          description: 'OPENAI *CHATGPT SUBSCR',
          amount: 114.0,
          occurredDate: '2026-12-10',
          category: 'Outros',
        },
        {
          id: 't3',
          type: 'expense',
          description: 'SPOTIFY P998877',
          amount: 21.9,
          occurredDate: '2026-12-12',
          category: 'Outros',
        },
        {
          id: 't4',
          type: 'expense',
          description: 'Pix enviado: "Cp :10573521-PLAY55 TECNOLOGIAS"',
          amount: 9.95,
          occurredDate: '2026-12-14',
          category: 'Outros',
        },
      ],
    });

    // Netflix is already subscribed; Spotify is dismissed -> only ChatGPT Plus is suggested
    expect(result.detectedSubscriptions).toHaveLength(1);
    expect(result.detectedSubscriptions[0]).toMatchObject({
      name: 'ChatGPT Plus',
      category: 'Software & Nuvem',
      amount: 114.0,
      dueDate: '2026-12-10',
    });

    // All 4 messy bank descriptions are flagged for 1-click standardization
    expect(result.renameSuggestions).toHaveLength(4);
    expect(result.renameSuggestions[3]).toMatchObject({
      id: 't4',
      cleanDescription: 'Pix — Play55 Tecnologias',
    });
  });
});
