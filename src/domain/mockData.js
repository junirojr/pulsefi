import { getOffsetDate } from './subscriptions';

/**
 * Gera 5 assinaturas realistas com datas dinâmicas próximas para primeira carga e reset demo.
 */
export function getDefaultSubscriptions() {
  return [
    {
      id: 'sub_1',
      name: 'Spotify Premium',
      price: 21.90,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Streaming',
      workspace: 'Pessoal',
      cardMeta: 'Mastercard •• 4242',
      dueDate: getOffsetDate(2),
    },
    {
      id: 'sub_2',
      name: 'GitHub Copilot Pro',
      price: 10.00,
      currency: 'USD',
      cycle: 'monthly',
      category: 'Software & Nuvem',
      workspace: 'Trabalho',
      cardMeta: 'Visa •• 8819',
      dueDate: getOffsetDate(5),
    },
    {
      id: 'sub_3',
      name: 'Academia SmartFit',
      price: 139.90,
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Saúde & Fitness',
      workspace: 'Pessoal',
      cardMeta: 'Débito automático',
      dueDate: getOffsetDate(12),
    },
    {
      id: 'sub_4',
      name: 'Amazon Prime Brasil',
      price: 166.80,
      currency: 'BRL',
      cycle: 'annual',
      category: 'Streaming',
      workspace: 'Pessoal',
      cardMeta: 'Mastercard •• 4242',
      dueDate: getOffsetDate(21),
    },
    {
      id: 'sub_5',
      name: 'Plataforma Alura Plus',
      price: 1200.00,
      currency: 'BRL',
      cycle: 'annual',
      category: 'Educação',
      workspace: 'Trabalho',
      cardMeta: 'Visa •• 1042',
      dueDate: getOffsetDate(4),
    },
  ];
}
