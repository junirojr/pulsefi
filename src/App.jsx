import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  ArrowDownToLine,
  RotateCcw,
  Plus,
  ChevronsUpDown,
  ShieldCheck,
  X,
  SearchX,
  Edit3,
  Trash2,
  Check,
  CheckCircle2,
  Play,
  Terminal,
  Activity,
  BookOpen,
  CreditCard,
  LayoutDashboard,
  BarChart3,
  Settings,
  Calendar,
  TrendingUp,
  Briefcase,
  User,
  Layers,
  Upload,
  FileSpreadsheet,
  FileJson,
  DollarSign,
  RefreshCw
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip
} from 'recharts';
import {
  CATEGORIES,
  CATEGORY_META,
  WORKSPACES,
  CURRENCIES,
  DEFAULT_USD_RATE,
  getOffsetDate,
  advanceBillingDate,
  getDefaultSubscriptions
} from './data/mockSubscriptions';
import { PulseFiLogo } from './components/PulseFiLogo';

const STORAGE_KEY = 'subtrack_subscriptions_v2';
const USD_RATE_STORAGE_KEY = 'pulsefi_usd_rate_v1';

const formatCurrency = (val, currency = 'BRL') => {
  if (currency === 'USD') {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'USD',
    }).format(val || 0);
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(val || 0);
};

const getDaysDiff = (targetDateStr) => {
  if (!targetDateStr) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [yyyy, mm, dd] = targetDateStr.split('-').map(Number);
  const target = new Date(yyyy, mm - 1, dd);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
};

const formatDateClean = (dateStr) => {
  if (!dateStr) return '';
  const [, month, day] = dateStr.split('-');
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const monthIdx = parseInt(month, 10) - 1;
  return `${parseInt(day, 10)} ${months[monthIdx] || ''}`;
};

const normalizeSubscription = (item) => ({
  id: item.id || `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  name: String(item.name || '').trim(),
  price: Number(item.price ?? item.amount ?? 0),
  currency: item.currency === 'USD' ? 'USD' : 'BRL',
  cycle:
    item.cycle === 'annual' || item.cycle === 'Anual' ? 'annual' : 'monthly',
  category: CATEGORY_META[item.category] ? item.category : 'Outros',
  workspace: item.workspace === 'Trabalho' ? 'Trabalho' : 'Pessoal',
  cardMeta: item.cardMeta || 'Mastercard •• 4242',
  dueDate: item.dueDate || item.nextBillingDate || getOffsetDate(7),
});

const CategoryIcon = ({ category, className = 'w-4 h-4' }) => {
  const meta = CATEGORY_META[category] || CATEGORY_META['Outros'];
  switch (meta.iconName) {
    case 'Play':
      return <Play className={className} />;
    case 'Terminal':
      return <Terminal className={className} />;
    case 'Activity':
      return <Activity className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    default:
      return <CreditCard className={className} />;
  }
};

const CustomDonutTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    return (
      <div className="bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 shadow-xl text-[11px]">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <span className="font-medium text-white">{item.name}</span>
        </div>
        <div className="font-mono text-neutral-300 mt-0.5">
          {formatCurrency(item.value)}/mês ({item.percent}%)
        </div>
      </div>
    );
  }
  return null;
};

export default function App() {
  const [subscriptions, setSubscriptions] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(normalizeSubscription);
        }
      }
    } catch (e) {
      console.error('Erro ao ler localStorage:', e);
    }
    const defaults = getDefaultSubscriptions();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    return defaults;
  });

  const [usdRate, setUsdRate] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem(USD_RATE_STORAGE_KEY));
      if (!isNaN(saved) && saved > 0) return saved;
    } catch {
      // ignore
    }
    return DEFAULT_USD_RATE;
  });
  const [isFetchingRate, setIsFetchingRate] = useState(false);

  const [activeWorkspace, setActiveWorkspace] = useState('ALL');
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isBackupMenuOpen, setIsBackupMenuOpen] = useState(false);
  const [isUsdPopoverOpen, setIsUsdPopoverOpen] = useState(false);
  const [usdRateInput, setUsdRateInput] = useState(String(usdRate.toFixed(2)));

  const [currentCategoryFilter, setCurrentCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [activeMobileTab, setActiveMobileTab] = useState('geral');

  const searchInputRef = useRef(null);
  const modalNameInputRef = useRef(null);
  const subsSectionRef = useRef(null);
  const chartSectionRef = useRef(null);
  const workspaceMenuRef = useRef(null);
  const backupMenuRef = useRef(null);
  const usdPopoverRef = useRef(null);
  const fileImportInputRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    price: '',
    currency: 'BRL',
    cycle: 'monthly',
    category: 'Streaming',
    workspace: 'Pessoal',
    dueDate: getOffsetDate(15),
    cardMeta: 'Mastercard •• 4242',
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions));
    } catch (e) {
      console.error('Erro ao salvar localStorage:', e);
    }
  }, [subscriptions]);

  useEffect(() => {
    try {
      localStorage.setItem(USD_RATE_STORAGE_KEY, String(usdRate));
    } catch {
      // ignore
    }
    setUsdRateInput(usdRate.toFixed(2));
  }, [usdRate]);

  // ⌘K / Ctrl+K shortcut & Escape to close dropdowns
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setIsWorkspaceMenuOpen(false);
        setIsBackupMenuOpen(false);
        setIsUsdPopoverOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (
        workspaceMenuRef.current &&
        !workspaceMenuRef.current.contains(e.target)
      ) {
        setIsWorkspaceMenuOpen(false);
      }
      if (backupMenuRef.current && !backupMenuRef.current.contains(e.target)) {
        setIsBackupMenuOpen(false);
      }
      if (usdPopoverRef.current && !usdPopoverRef.current.contains(e.target)) {
        setIsUsdPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2800);
  };

  // Convert any subscription price to BRL
  const toBRL = (price, currency) => {
    const numeric = parseFloat(price) || 0;
    return currency === 'USD' ? numeric * usdRate : numeric;
  };

  // Fetch live USD-BRL rate (AwesomeAPI)
  const handleFetchLiveUsdRate = async () => {
    setIsFetchingRate(true);
    try {
      const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL');
      if (!res.ok) throw new Error('Falha na API');
      const data = await res.json();
      const bid = parseFloat(data?.USDBRL?.bid);
      if (!isNaN(bid) && bid > 0) {
        const rounded = Math.round(bid * 100) / 100;
        setUsdRate(rounded);
        showToast(`Cotação atualizada: US$ 1 = R$ ${rounded.toFixed(2).replace('.', ',')}`);
      } else {
        throw new Error('Valor inválido');
      }
    } catch {
      showToast('Não foi possível buscar a cotação online. Edite manualmente.');
    } finally {
      setIsFetchingRate(false);
    }
  };

  const handleSaveManualUsdRate = (e) => {
    e.preventDefault();
    const parsed = parseFloat(String(usdRateInput).replace(',', '.'));
    if (!isNaN(parsed) && parsed > 0) {
      setUsdRate(parsed);
      setIsUsdPopoverOpen(false);
      showToast(`Cotação definida: US$ 1 = R$ ${parsed.toFixed(2).replace('.', ',')}`);
    }
  };

  // Workspace-scoped subscriptions (drives KPIs, Alerts, Chart & List)
  const workspaceSubscriptions = useMemo(() => {
    if (activeWorkspace === 'ALL') return subscriptions;
    return subscriptions.filter((sub) => sub.workspace === activeWorkspace);
  }, [subscriptions, activeWorkspace]);

  // Financial Metrics & KPIs (in BRL)
  const metrics = useMemo(() => {
    let monthlyTotal = 0;
    let usdCount = 0;
    workspaceSubscriptions.forEach((sub) => {
      if (sub.currency === 'USD') usdCount += 1;
      const brlVal = toBRL(sub.price, sub.currency);
      monthlyTotal += sub.cycle === 'annual' ? brlVal / 12 : brlVal;
    });

    const annualTotal = monthlyTotal * 12;
    const count = workspaceSubscriptions.length;
    const average = count > 0 ? monthlyTotal / count : 0;

    const upcoming = workspaceSubscriptions
      .map((sub) => ({
        ...sub,
        daysDiff: getDaysDiff(sub.dueDate),
        brlPrice: toBRL(sub.price, sub.currency),
      }))
      .filter((sub) => sub.daysDiff >= 0 && sub.daysDiff <= 7)
      .sort((a, b) => a.daysDiff - b.daysDiff);

    return {
      monthlyTotal,
      annualTotal,
      count,
      average,
      upcoming,
      usdCount,
    };
  }, [workspaceSubscriptions, usdRate]);

  // Category Distribution Data (in BRL)
  const categoryBreakdown = useMemo(() => {
    if (metrics.monthlyTotal <= 0 || workspaceSubscriptions.length === 0) return [];

    const catTotals = {};
    workspaceSubscriptions.forEach((s) => {
      const cat = s.category || 'Outros';
      const brlVal = toBRL(s.price, s.currency);
      const mCost = s.cycle === 'annual' ? brlVal / 12 : brlVal;
      catTotals[cat] = (catTotals[cat] || 0) + mCost;
    });

    return Object.keys(catTotals)
      .sort((a, b) => catTotals[b] - catTotals[a])
      .map((cat) => {
        const amount = catTotals[cat];
        const percent = Math.round((amount / metrics.monthlyTotal) * 100);
        const meta = CATEGORY_META[cat] || CATEGORY_META['Outros'];
        return {
          name: cat,
          value: Number(amount.toFixed(2)),
          percent,
          color: meta.color,
        };
      });
  }, [workspaceSubscriptions, metrics.monthlyTotal, usdRate]);

  // Filtered and Sorted Subscriptions
  const filteredSubscriptions = useMemo(() => {
    return workspaceSubscriptions
      .filter((sub) => {
        const matchCategory =
          currentCategoryFilter === 'ALL' || sub.category === currentCategoryFilter;
        const q = searchQuery.toLowerCase().trim();
        const matchSearch =
          !q ||
          sub.name.toLowerCase().includes(q) ||
          sub.category.toLowerCase().includes(q) ||
          sub.workspace.toLowerCase().includes(q) ||
          (sub.cardMeta && sub.cardMeta.toLowerCase().includes(q));
        return matchCategory && matchSearch;
      })
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  }, [workspaceSubscriptions, currentCategoryFilter, searchQuery]);

  // Modal Handlers
  const openAddModal = () => {
    setEditingSub(null);
    setFormData({
      name: '',
      price: '',
      currency: 'BRL',
      cycle: 'monthly',
      category: 'Streaming',
      workspace: activeWorkspace === 'Trabalho' ? 'Trabalho' : 'Pessoal',
      dueDate: getOffsetDate(15),
      cardMeta: 'Mastercard •• 4242',
    });
    setIsModalOpen(true);
    setTimeout(() => modalNameInputRef.current?.focus(), 80);
  };

  const openEditModal = (sub) => {
    setEditingSub(sub);
    setFormData({
      name: sub.name,
      price: String(sub.price),
      currency: sub.currency || 'BRL',
      cycle: sub.cycle,
      category: sub.category,
      workspace: sub.workspace || 'Pessoal',
      dueDate: sub.dueDate,
      cardMeta: sub.cardMeta || 'Mastercard •• 4242',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingSub(null);
  };

  const handleSaveSubscription = (e) => {
    e.preventDefault();
    const name = formData.name.trim();
    const price = parseFloat(String(formData.price).replace(',', '.'));
    if (!name || isNaN(price) || price <= 0 || !formData.dueDate) return;

    const payload = {
      id: editingSub ? editingSub.id : `sub_${Date.now()}`,
      name,
      price,
      currency: formData.currency === 'USD' ? 'USD' : 'BRL',
      cycle: formData.cycle,
      category: formData.category,
      workspace: formData.workspace === 'Trabalho' ? 'Trabalho' : 'Pessoal',
      dueDate: formData.dueDate,
      cardMeta: formData.cardMeta.trim() || 'Mastercard •• 4242',
    };

    if (editingSub) {
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === editingSub.id ? payload : s))
      );
      showToast(`"${name}" atualizado.`);
    } else {
      setSubscriptions((prev) => [...prev, payload]);
      showToast(`"${name}" adicionado com sucesso.`);
    }
    closeModal();
  };

  // Mark as Paid -> Advance next billing date (+1 month / +1 year)
  const handleMarkAsPaid = (sub) => {
    const nextDate = advanceBillingDate(sub.dueDate, sub.cycle);
    setSubscriptions((prev) =>
      prev.map((item) =>
        item.id === sub.id ? { ...item, dueDate: nextDate } : item
      )
    );
    showToast(
      `"${sub.name}" paga! Próxima cobrança: ${formatDateClean(nextDate)}.`
    );
  };

  const handleDeleteSubscription = (sub) => {
    setSubscriptions((prev) => prev.filter((s) => s.id !== sub.id));
    showToast(`"${sub.name}" removido.`);
  };

  const handleResetDemo = () => {
    const defaults = getDefaultSubscriptions();
    setSubscriptions(defaults);
    setActiveWorkspace('ALL');
    setCurrentCategoryFilter('ALL');
    setSearchQuery('');
    setUsdRate(DEFAULT_USD_RATE);
    showToast('Dados de demonstração restaurados.');
  };

  // Export CSV
  const handleExportCsv = () => {
    setIsBackupMenuOpen(false);
    if (workspaceSubscriptions.length === 0) {
      showToast('Nenhuma assinatura para exportar.');
      return;
    }

    const headers = [
      'Serviço',
      'Workspace',
      'Moeda',
      'Preço Original',
      'Preço em R$',
      'Frequência',
      'Categoria',
      'Forma de Pagamento',
      'Próxima Cobrança',
      'Equivalente Mensal (R$)',
    ];

    const rows = workspaceSubscriptions.map((sub) => {
      const brlPrice = toBRL(sub.price, sub.currency);
      const mCost =
        sub.cycle === 'annual' ? (brlPrice / 12).toFixed(2) : brlPrice.toFixed(2);
      return [
        `"${sub.name.replace(/"/g, '""')}"`,
        `"${sub.workspace}"`,
        `"${sub.currency}"`,
        sub.price.toFixed(2),
        brlPrice.toFixed(2),
        `"${sub.cycle === 'annual' ? 'Anual' : 'Mensal'}"`,
        `"${sub.category}"`,
        `"${(sub.cardMeta || 'Renovação automática').replace(/"/g, '""')}"`,
        `"${sub.dueDate}"`,
        mCost,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `pulsefi_relatorio_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Arquivo CSV baixado.');
  };

  // Export Backup JSON
  const handleExportJson = () => {
    setIsBackupMenuOpen(false);
    const backup = {
      app: 'PulseFi',
      version: 2,
      exportedAt: new Date().toISOString(),
      usdRate,
      subscriptions,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `pulsefi_backup_${new Date().toISOString().split('T')[0]}.json`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado com sucesso.');
  };

  // Import Backup JSON
  const handleImportJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.subscriptions)
          ? parsed.subscriptions
          : null;

        if (!rawList) {
          showToast('Arquivo inválido. Use um backup JSON do PulseFi.');
          return;
        }

        const normalized = rawList
          .filter((item) => item && item.name)
          .map(normalizeSubscription);

        if (normalized.length === 0) {
          showToast('Nenhuma assinatura válida encontrada no arquivo.');
          return;
        }

        setSubscriptions(normalized);
        if (parsed?.usdRate && !isNaN(Number(parsed.usdRate)) && Number(parsed.usdRate) > 0) {
          setUsdRate(Number(parsed.usdRate));
        }
        setActiveWorkspace('ALL');
        setCurrentCategoryFilter('ALL');
        showToast(`${normalized.length} assinatura(s) importada(s) com sucesso!`);
      } catch {
        showToast('Erro ao ler o arquivo JSON.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleMobileNav = (tab) => {
    setActiveMobileTab(tab);
    if (tab === 'geral') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (tab === 'planos') {
      subsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (tab === 'analise') {
      chartSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (tab === 'ajustes') {
      handleResetDemo();
    }
  };

  const activeWorkspaceLabel =
    WORKSPACES.find((w) => w.id === activeWorkspace)?.label ||
    'Pessoal & Trabalho';

  const workspaceCounts = useMemo(() => {
    return {
      ALL: subscriptions.length,
      Pessoal: subscriptions.filter((s) => s.workspace === 'Pessoal').length,
      Trabalho: subscriptions.filter((s) => s.workspace === 'Trabalho').length,
    };
  }, [subscriptions]);

  return (
    <div className="bg-neutral-950 text-neutral-200 min-h-screen flex flex-col antialiased selection:bg-neutral-700 selection:text-white">
      {/* Hidden File Input for JSON Import */}
      <input
        ref={fileImportInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonFile}
        className="hidden"
      />

      {/* Top Navigation Bar (Linear / Stripe Dashboard Style) */}
      <header className="sticky top-0 z-40 bg-neutral-950/85 backdrop-blur-md border-b border-white/[0.07] pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
          {/* Brand & Interactive Workspace Switcher */}
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <PulseFiLogo className="w-8 h-8 shrink-0" />
              <span className="font-semibold text-sm tracking-tight text-white font-display">
                Pulse<span className="text-emerald-400">Fi</span>
              </span>
            </div>

            <div className="h-4 w-px bg-white/10 hidden sm:block" />

            {/* Functional Workspace Dropdown */}
            <div ref={workspaceMenuRef} className="relative">
              <button
                onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 text-xs text-neutral-300 bg-neutral-900 hover:bg-neutral-850 border border-white/[0.08] hover:border-white/15 py-1.5 px-2.5 rounded-full sm:rounded-md transition-all"
                title="Filtrar por workspace"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeWorkspace === 'Trabalho'
                      ? 'bg-indigo-400'
                      : activeWorkspace === 'Pessoal'
                      ? 'bg-emerald-400'
                      : 'bg-emerald-500'
                  }`}
                />
                <span className="font-medium truncate max-w-[105px] sm:max-w-none">
                  {activeWorkspaceLabel}
                </span>
                <ChevronsUpDown className="w-3 h-3 text-neutral-500 ml-0.5 shrink-0" />
              </button>

              {isWorkspaceMenuOpen && (
                <div className="absolute left-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    Workspace
                  </div>
                  {WORKSPACES.map((ws) => {
                    const isActive = activeWorkspace === ws.id;
                    return (
                      <button
                        key={ws.id}
                        onClick={() => {
                          setActiveWorkspace(ws.id);
                          setIsWorkspaceMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                          isActive
                            ? 'bg-white/10 text-white font-medium'
                            : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {ws.id === 'ALL' && <Layers className="w-3.5 h-3.5 text-emerald-400" />}
                          {ws.id === 'Pessoal' && <User className="w-3.5 h-3.5 text-emerald-400" />}
                          {ws.id === 'Trabalho' && <Briefcase className="w-3.5 h-3.5 text-indigo-400" />}
                          <span>{ws.label}</span>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-500">
                          {workspaceCounts[ws.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Quick Search & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* ⌘K Search trigger */}
            <button
              onClick={() => searchInputRef.current?.focus()}
              className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-900/90 border border-white/[0.08] text-xs text-neutral-400 hover:text-neutral-200 hover:border-white/15 transition-all w-48 text-left"
            >
              <Search className="w-3.5 h-3.5 text-neutral-500" />
              <span className="truncate">Buscar serviço...</span>
              <kbd className="ml-auto font-mono text-[10px] bg-neutral-800 text-neutral-400 px-1.5 py-0.5 rounded border border-white/5">
                ⌘K
              </kbd>
            </button>

            {/* USD/BRL Exchange Rate Popover */}
            <div ref={usdPopoverRef} className="relative">
              <button
                onClick={() => setIsUsdPopoverOpen((prev) => !prev)}
                title="Cotação do Dólar (USD → BRL)"
                className="h-8 px-2 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 transition-all text-[11px] font-mono text-neutral-300 hover:text-white flex items-center gap-1"
              >
                <DollarSign className="w-3 h-3 text-emerald-400" />
                <span>{usdRate.toFixed(2).replace('.', ',')}</span>
              </button>

              {isUsdPopoverOpen && (
                <div className="absolute right-0 mt-1.5 w-60 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-3 z-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-white">
                      Câmbio USD → BRL
                    </span>
                    <button
                      type="button"
                      onClick={handleFetchLiveUsdRate}
                      disabled={isFetchingRate}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${isFetchingRate ? 'animate-spin' : ''}`}
                      />
                      Atualizar online
                    </button>
                  </div>
                  <form onSubmit={handleSaveManualUsdRate} className="flex gap-1.5">
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                        R$
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.1"
                        value={usdRateInput}
                        onChange={(e) => setUsdRateInput(e.target.value)}
                        className="w-full bg-neutral-950 border border-white/10 rounded-lg py-1.5 pl-8 pr-2 text-xs font-mono text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-medium hover:bg-neutral-200 transition-colors"
                    >
                      OK
                    </button>
                  </form>
                  <p className="text-[10px] text-neutral-500 leading-relaxed">
                    Usado para converter assinaturas em US$ nos KPIs e gráficos.
                  </p>
                </div>
              )}
            </div>

            {/* Export / Backup Dropdown */}
            <div ref={backupMenuRef} className="relative">
              <button
                onClick={() => setIsBackupMenuOpen((prev) => !prev)}
                title="Exportar CSV ou Backup JSON"
                className="h-8 px-2.5 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5"
              >
                <ArrowDownToLine className="w-3.5 h-3.5 text-neutral-400" />
                <span className="hidden sm:inline">Dados</span>
              </button>

              {isBackupMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    Exportar &amp; Backup
                  </div>
                  <button
                    onClick={handleExportCsv}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Exportar Planilha (.csv)</span>
                  </button>
                  <button
                    onClick={handleExportJson}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <FileJson className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Exportar Backup (.json)</span>
                  </button>
                  <div className="my-1 border-t border-white/[0.06]" />
                  <button
                    onClick={() => {
                      setIsBackupMenuOpen(false);
                      fileImportInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Importar Backup (.json)</span>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={handleResetDemo}
              title="Restaurar dados demo"
              className="h-8 w-8 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-neutral-400 hover:text-neutral-200 flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={openAddModal}
              className="h-8 px-2.5 sm:px-3 rounded-lg bg-white hover:bg-neutral-100 active:scale-[0.98] text-neutral-950 font-medium text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-neutral-950 stroke-[2.5]" />
              <span className="hidden sm:inline">Nova Assinatura</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Desktop 2-Column Balanced Dashboard & Mobile Adaptive Feed */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN: Key Financial Summary & Breakdowns (4 cols) */}
          <aside className="lg:col-span-4 space-y-5 sm:space-y-6">
            {/* Summary Cards Group */}
            <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring">
              <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.06]">
                <div>
                  <p className="text-[11px] sm:text-xs font-medium uppercase sm:normal-case tracking-wider sm:tracking-normal text-neutral-400">
                    Total Mensal Projetado
                  </p>
                  <div className="flex items-baseline gap-1 mt-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white tabular-nums font-display">
                      {formatCurrency(metrics.monthlyTotal)}
                    </h2>
                    <span className="text-xs text-neutral-500">/mês</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full sm:rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {activeWorkspace === 'ALL' ? 'Ativo' : activeWorkspace}
                  </span>
                  <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
                    {metrics.count}{' '}
                    {metrics.count === 1 ? 'assinatura' : 'assinaturas'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-3.5">
                <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
                  <span className="text-[11px] text-neutral-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-neutral-500 sm:hidden" />
                    Compromisso Anual
                  </span>
                  <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
                    {formatCurrency(metrics.annualTotal)}
                  </span>
                  <span className="text-[10px] text-neutral-500 sm:hidden">
                    12 meses projetados
                  </span>
                </div>
                <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
                  <span className="text-[11px] text-neutral-500 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-neutral-500 sm:hidden" />
                    Ticket Médio
                  </span>
                  <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
                    {formatCurrency(metrics.average)}
                  </span>
                  <span className="text-[10px] text-neutral-500 sm:hidden">
                    por serviço ativo
                  </span>
                </div>
              </div>

              {metrics.usdCount > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
                  <span>
                    {metrics.usdCount} em dólar (US$ 1 = R${' '}
                    {usdRate.toFixed(2).replace('.', ',')})
                  </span>
                  <button
                    onClick={() => setIsUsdPopoverOpen(true)}
                    className="text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    Ajustar
                  </button>
                </div>
              )}
            </div>

            {/* Upcoming Bills Discreet Alert Card (7 days) */}
            <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    {metrics.upcoming.length > 0 && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60" />
                    )}
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        metrics.upcoming.length > 0
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                    />
                  </span>
                  <span className="text-xs font-medium text-neutral-200">
                    Cobranças em 7 dias
                  </span>
                </div>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  {metrics.upcoming.length}{' '}
                  <span className="hidden xs:inline">
                    {metrics.upcoming.length === 1 ? 'pendente' : 'pendentes'}
                  </span>
                </span>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/[0.05]">
                {metrics.upcoming.length > 0 ? (
                  <div className="space-y-2">
                    {metrics.upcoming.map((sub) => {
                      const meta =
                        CATEGORY_META[sub.category] || CATEGORY_META['Outros'];
                      return (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-neutral-950/70 border border-white/[0.04] hover:border-white/[0.08] transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-7 h-7 rounded-md bg-neutral-800/90 flex items-center justify-center shrink-0"
                              style={{ color: meta.color }}
                            >
                              <CategoryIcon
                                category={sub.category}
                                className="w-3.5 h-3.5"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-neutral-200 truncate">
                                {sub.name}
                              </p>
                              <p className="text-[10px] text-neutral-500 truncate">
                                {sub.cardMeta || 'Renovação automática'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 pl-2">
                            <div className="text-right">
                              <p className="text-xs font-mono font-medium text-white tabular-nums">
                                {formatCurrency(sub.brlPrice)}
                              </p>
                              <p className="text-[10px] font-medium text-amber-400">
                                {sub.daysDiff === 0
                                  ? 'Vence hoje'
                                  : `em ${sub.daysDiff} dias`}
                              </p>
                            </div>
                            <button
                              onClick={() => handleMarkAsPaid(sub)}
                              title="Marcar como paga (avança para o próximo ciclo)"
                              className="p-1.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-neutral-400 leading-relaxed font-normal">
                    Nenhum débito programado para os próximos 7 dias.
                  </p>
                )}
              </div>
            </div>

            {/* Category Breakdown (Donut + Progress Legend) */}
            <div
              ref={chartSectionRef}
              className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    Distribuição
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Alocação de capital por vertical
                  </p>
                </div>
                <span className="text-xs font-mono text-neutral-400 tabular-nums">
                  {formatCurrency(metrics.monthlyTotal)}/mês
                </span>
              </div>

              {categoryBreakdown.length > 0 ? (
                <div className="flex items-center gap-5 my-2">
                  <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryBreakdown}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={44}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                        >
                          {categoryBreakdown.map((entry, idx) => (
                            <Cell key={`cell-${idx}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomDonutTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-xs font-semibold text-white leading-none">
                        {categoryBreakdown.length}
                      </span>
                      <span className="text-[9px] uppercase tracking-wider text-neutral-500 mt-0.5">
                        {categoryBreakdown.length === 1 ? 'Grupo' : 'Grupos'}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2.5 text-xs min-w-0">
                    {categoryBreakdown.map((item) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-1.5 truncate">
                            <span
                              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="text-neutral-300 truncate">
                              {item.name}
                            </span>
                          </div>
                          <span className="font-mono text-neutral-400 tabular-nums ml-2">
                            {item.percent}%
                          </span>
                        </div>
                        <div className="w-full h-1 bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${item.percent}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-neutral-500">
                  Sem registros ativos para cálculo de distribuição.
                </div>
              )}
            </div>

            {/* Local Sync Assurance Badge */}
            <div className="p-3.5 rounded-xl border border-white/[0.05] bg-neutral-950 flex items-center gap-3 text-xs text-neutral-400">
              <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-white/5 flex items-center justify-center text-neutral-300 shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-neutral-300 font-medium text-[11px]">
                  Sincronização Local + Backup JSON
                </p>
                <p className="text-[10px] text-neutral-500">
                  Exporte ou importe seu backup a qualquer momento no menu Dados.
                </p>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: Professional Subscription Management (8 cols) */}
          <section ref={subsSectionRef} className="lg:col-span-8 space-y-4">
            {/* Controls Bar: Search & Category Pills */}
            <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-3 subtle-ring space-y-3">
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar por serviço, categoria, workspace ou cartão..."
                    type="text"
                    className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg py-1.5 pl-8 pr-7 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 transition-all font-sans"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 text-xs text-neutral-400 px-1">
                  <span className="text-[11px] text-neutral-500">
                    Ordenado por vencimento • Exibindo:
                  </span>
                  <span className="font-medium text-neutral-300 tabular-nums">
                    {filteredSubscriptions.length}{' '}
                    {filteredSubscriptions.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>
              </div>

              {/* Segmented Filter Control */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar text-xs">
                <button
                  onClick={() => setCurrentCategoryFilter('ALL')}
                  className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition-all ${
                    currentCategoryFilter === 'ALL'
                      ? 'bg-white text-neutral-950 shadow-sm'
                      : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
                  }`}
                >
                  Todos
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCurrentCategoryFilter(cat.id)}
                    className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition-all ${
                      currentCategoryFilter === cat.id
                        ? 'bg-white text-neutral-950 shadow-sm'
                        : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subscriptions Container (SaaS Row List) */}
            {filteredSubscriptions.length > 0 ? (
              <div className="space-y-2">
                {filteredSubscriptions.map((sub) => {
                  const days = getDaysDiff(sub.dueDate);
                  const isUpcoming = days >= 0 && days <= 7;
                  const isOverdue = days < 0;
                  const meta =
                    CATEGORY_META[sub.category] || CATEGORY_META['Outros'];
                  const brlPrice = toBRL(sub.price, sub.currency);
                  const monthlyBrlEq =
                    sub.cycle === 'annual' ? brlPrice / 12 : brlPrice;
                  const paymentMeta = sub.cardMeta || 'Renovação automática';

                  const renderStatusBadge = () => {
                    if (isOverdue) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] font-medium text-rose-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          Vencida há {Math.abs(days)}d
                        </span>
                      );
                    }
                    if (isUpcoming) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-[11px] font-medium text-amber-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          {days === 0 ? 'Vence hoje' : `Vence em ${days}d`}
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] text-[11px] text-neutral-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-neutral-500" />
                        {formatDateClean(sub.dueDate)}
                      </span>
                    );
                  };

                  return (
                    <div
                      key={sub.id}
                      className={`group bg-neutral-900/60 hover:bg-neutral-900 border rounded-xl px-4 py-3.5 transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isUpcoming
                          ? 'border-amber-500/30 hover:border-amber-500/50'
                          : isOverdue
                          ? 'border-rose-500/30 hover:border-rose-500/50'
                          : 'border-white/[0.06] hover:border-white/[0.12]'
                      }`}
                    >
                      {/* Left: Identity, Workspace & Category */}
                      <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-neutral-800/80 border border-white/5 flex items-center justify-center flex-shrink-0"
                            style={{ color: meta.color }}
                          >
                            <CategoryIcon
                              category={sub.category}
                              className="w-4 h-4"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-white tracking-tight truncate">
                                {sub.name}
                              </span>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-300 uppercase">
                                {sub.cycle === 'annual' ? 'Anual' : 'Mensal'}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                                  sub.workspace === 'Trabalho'
                                    ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
                                    : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                                }`}
                              >
                                {sub.workspace}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500">
                              <span className="truncate">{sub.category}</span>
                              <span>•</span>
                              <span className="text-neutral-400 truncate">
                                {paymentMeta}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Mobile Only Price display top-right */}
                        <div className="flex flex-col items-end shrink-0 sm:hidden">
                          <div className="text-xs font-semibold font-mono text-white tabular-nums">
                            {formatCurrency(sub.price, sub.currency)}
                          </div>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            {sub.currency === 'USD' || sub.cycle === 'annual'
                              ? `≈ ${formatCurrency(monthlyBrlEq)}/mês`
                              : '/mês'}
                          </span>
                        </div>
                      </div>

                      {/* Right: Value, Due Date & Actions */}
                      <div className="flex items-center justify-between sm:justify-end gap-3.5 pt-2 sm:pt-0 border-t border-white/[0.05] sm:border-t-0">
                        {/* Desktop Price */}
                        <div className="hidden sm:block text-right">
                          <div className="text-xs font-semibold font-mono text-white tabular-nums">
                            {formatCurrency(sub.price, sub.currency)}
                            <span className="text-[10px] font-normal text-neutral-400 font-sans">
                              /{sub.cycle === 'annual' ? 'ano' : 'mês'}
                            </span>
                          </div>
                          {(sub.currency === 'USD' || sub.cycle === 'annual') && (
                            <div className="mt-0.5">
                              <span className="text-[10px] font-mono text-neutral-500">
                                ≈ {formatCurrency(monthlyBrlEq)}/mês
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Due date pill */}
                        <div className="sm:w-28 sm:text-right">
                          {renderStatusBadge()}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleMarkAsPaid(sub)}
                            className="px-2 py-1 sm:p-1.5 rounded-md bg-emerald-500/10 sm:bg-transparent text-emerald-400 sm:text-neutral-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors flex items-center gap-1 text-[11px]"
                            title="Marcar como paga (avança 1 ciclo)"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span className="sm:hidden">Pagar</span>
                          </button>
                          <button
                            onClick={() => openEditModal(sub)}
                            className="px-2 py-1 sm:p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-300 sm:text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors flex items-center gap-1 text-[11px]"
                            title="Editar"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span className="sm:hidden">Editar</span>
                          </button>
                          <button
                            onClick={() => handleDeleteSubscription(sub)}
                            className="p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Empty State */
              <div className="text-center py-12 px-4 bg-neutral-900/40 rounded-xl border border-dashed border-white/10">
                <div className="w-10 h-10 mx-auto rounded-lg bg-neutral-800/80 flex items-center justify-center text-neutral-400 mb-3">
                  <SearchX className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-semibold text-neutral-200">
                  Nenhuma assinatura encontrada
                </h4>
                <p className="text-[11px] text-neutral-500 mt-1 max-w-xs mx-auto">
                  Nenhum resultado corresponde aos filtros ou workspace selecionado.
                </p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  {activeWorkspace !== 'ALL' && (
                    <button
                      onClick={() => setActiveWorkspace('ALL')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline font-medium"
                    >
                      Ver todos os workspaces
                    </button>
                  )}
                  <button
                    onClick={handleResetDemo}
                    className="text-xs text-neutral-300 hover:text-white underline font-medium"
                  >
                    Recarregar demo
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Mobile Floating Action Button */}
      <div className="fixed bottom-20 right-4 z-40 lg:hidden">
        <button
          onClick={openAddModal}
          className="min-h-[46px] px-4 rounded-full bg-white text-neutral-950 font-semibold text-xs flex items-center gap-2 shadow-[0_4px_20px_rgba(0,0,0,0.7)] active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Nova Assinatura
        </button>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 w-full z-40 pb-safe bg-neutral-950/90 backdrop-blur-xl border-t border-white/[0.08] lg:hidden">
        <div className="h-16 px-3 flex items-center justify-around">
          <button
            onClick={() => handleMobileNav('geral')}
            className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeMobileTab === 'geral'
                ? 'text-white font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] tracking-wider uppercase">Geral</span>
          </button>
          <button
            onClick={() => handleMobileNav('planos')}
            className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeMobileTab === 'planos'
                ? 'text-white font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <CreditCard className="w-5 h-5" />
            <span className="text-[10px] tracking-wider uppercase">Planos</span>
          </button>
          <button
            onClick={() => handleMobileNav('analise')}
            className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              activeMobileTab === 'analise'
                ? 'text-white font-semibold'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] tracking-wider uppercase">Análise</span>
          </button>
          <button
            onClick={() => handleMobileNav('ajustes')}
            className="min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 text-neutral-400 hover:text-neutral-200 transition-colors"
            title="Restaurar dados de demonstração"
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] tracking-wider uppercase">Reset</span>
          </button>
        </div>
      </nav>

      {/* Modal / Mobile Bottom Sheet: Add / Edit Subscription */}
      {isModalOpen && (
        <div
          onClick={closeModal}
          className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 overflow-hidden transform transition-all max-h-[90vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 sm:hidden" />
                  <h3 className="text-sm font-semibold text-white tracking-tight">
                    {editingSub ? 'Editar Assinatura' : 'Nova Assinatura'}
                  </h3>
                </div>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Cadastre o serviço, moeda, workspace e ciclo de cobrança
                </p>
              </div>
              <button
                onClick={closeModal}
                className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveSubscription} className="space-y-3.5 mt-4">
              {/* Name */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                  Nome do Serviço
                </label>
                <input
                  ref={modalNameInputRef}
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="ex: Spotify, GitHub Copilot, Figma..."
                  className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                />
              </div>

              {/* Value, Currency & Cycle */}
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-5">
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Valor
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                      {formData.currency === 'USD' ? 'US$' : 'R$'}
                    </span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={formData.price}
                      onChange={(e) =>
                        setFormData({ ...formData, price: e.target.value })
                      }
                      placeholder="34,90"
                      className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 pl-9 pr-2.5 text-xs text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                    />
                  </div>
                </div>

                <div className="col-span-3">
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Moeda
                  </label>
                  <select
                    value={formData.currency}
                    onChange={(e) =>
                      setFormData({ ...formData, currency: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-4">
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Frequência
                  </label>
                  <select
                    value={formData.cycle}
                    onChange={(e) =>
                      setFormData({ ...formData, cycle: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2.5 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
                  >
                    <option value="monthly">Mensal</option>
                    <option value="annual">Anual</option>
                  </select>
                </div>
              </div>

              {/* Conversion Preview when USD */}
              {formData.currency === 'USD' && Number(formData.price) > 0 && (
                <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-300">
                    Conversão estimada (R$ {usdRate.toFixed(2).replace('.', ',')})
                  </span>
                  <span className="font-mono font-semibold text-white">
                    {formatCurrency(Number(formData.price) * usdRate)}
                  </span>
                </div>
              )}

              {/* Workspace & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Workspace
                  </label>
                  <select
                    value={formData.workspace}
                    onChange={(e) =>
                      setFormData({ ...formData, workspace: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
                  >
                    <option value="Pessoal">Pessoal</option>
                    <option value="Trabalho">Trabalho</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Categoria
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Next Billing Date & Payment Method */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Próxima Cobrança
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) =>
                      setFormData({ ...formData, dueDate: e.target.value })
                    }
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                    Forma de Pagamento
                  </label>
                  <input
                    type="text"
                    value={formData.cardMeta}
                    onChange={(e) =>
                      setFormData({ ...formData, cardMeta: e.target.value })
                    }
                    placeholder="ex: Mastercard •• 4242"
                    className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-white bg-transparent hover:bg-neutral-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-950 bg-white hover:bg-neutral-200 active:scale-[0.98] transition-all shadow-sm"
                >
                  Salvar Plano
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <div
        className={`fixed bottom-20 lg:bottom-5 right-5 z-50 pointer-events-none transition-all duration-300 transform ${
          toastMsg
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-3'
        }`}
      >
        <div className="bg-neutral-900 border border-white/10 text-neutral-200 text-xs px-3.5 py-2.5 rounded-lg shadow-xl flex items-center gap-2.5">
          <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
          <span>{toastMsg}</span>
        </div>
      </div>
    </div>
  );
}
