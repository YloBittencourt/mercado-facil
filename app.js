(function (root) {
  'use strict';

  const STORAGE_KEY = 'mercado_facil_v1';

  const CATEGORIES = [
    'Hortifruti',
    'Mercearia',
    'Laticínios',
    'Carnes e Frios',
    'Bebidas',
    'Padaria',
    'Limpeza',
    'Higiene',
    'Outros',
  ];

  const SHOPPING_UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct'];

  const CALC_MODES = {
    peso: {
      id: 'peso',
      label: 'Peso',
      baseUnit: 'kg',
      units: [
        { id: 'g', label: 'g', factor: 0.001 },
        { id: 'kg', label: 'kg', factor: 1 },
      ],
      defaultUnit: 'g',
      secondary: { label: '100 g', factor: 0.1 },
    },
    volume: {
      id: 'volume',
      label: 'Volume',
      baseUnit: 'L',
      units: [
        { id: 'ml', label: 'ml', factor: 0.001 },
        { id: 'L', label: 'L', factor: 1 },
      ],
      defaultUnit: 'ml',
      secondary: { label: '100 ml', factor: 0.1 },
    },
    unidade: {
      id: 'unidade',
      label: 'Unidade',
      baseUnit: 'un',
      units: [{ id: 'un', label: 'un', factor: 1 }],
      defaultUnit: 'un',
      secondary: null,
    },
    metros: {
      id: 'metros',
      label: 'Metros',
      baseUnit: 'm',
      units: [
        { id: 'cm', label: 'cm', factor: 0.01 },
        { id: 'm', label: 'm', factor: 1 },
      ],
      defaultUnit: 'm',
      secondary: { label: '10 m', factor: 10 },
    },
  };

  const CALC_PRESETS = [
    {
      id: 'cafe',
      label: 'Café 250g vs 500g',
      mode: 'peso',
      options: [
        { id: 'opt-a', label: 'Opção A (250 g)', packs: '1', qty: '250', unit: 'g', price: '11,90' },
        { id: 'opt-b', label: 'Opção B (500 g)', packs: '1', qty: '500', unit: 'g', price: '22,50' },
      ],
    },
    {
      id: 'refri',
      label: 'Refri 2L vs 6×350ml',
      mode: 'volume',
      options: [
        { id: 'opt-a', label: 'Garrafa 2 L', packs: '1', qty: '2', unit: 'L', price: '10,49' },
        { id: 'opt-b', label: 'Pack 6 latas', packs: '6', qty: '350', unit: 'ml', price: '11,99' },
      ],
    },
    {
      id: 'papel',
      label: 'Papel Hig. 12×30m vs 16×20m',
      mode: 'metros',
      options: [
        { id: 'opt-a', label: 'Fardo 12 rolos', packs: '12', qty: '30', unit: 'm', price: '21,90' },
        { id: 'opt-b', label: 'Fardo 16 rolos', packs: '16', qty: '20', unit: 'm', price: '20,90' },
      ],
    },
    {
      id: 'ovos',
      label: 'Ovos 12 vs 30 un',
      mode: 'unidade',
      options: [
        { id: 'opt-a', label: 'Dúzia (12 un)', packs: '1', qty: '12', unit: 'un', price: '11,90' },
        { id: 'opt-b', label: 'Cartela (30 un)', packs: '1', qty: '30', unit: 'un', price: '24,90' },
      ],
    },
  ];

  // ---------- Pure Helpers (also exported for Node tests) ----------

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseBRNumber(raw) {
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : null;
    }
    if (raw == null) return null;
    let s = String(raw).trim();
    if (!s) return null;
    s = s.replace(/R\$/gi, '').replace(/\s+/g, '');
    if (!s) return null;

    const lastComma = s.lastIndexOf(',');
    const lastDot = s.lastIndexOf('.');

    if (lastComma !== -1 && lastDot !== -1) {
      if (lastComma > lastDot) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (lastComma !== -1) {
      s = s.replace(',', '.');
    }

    if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function formatBRL(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    try {
      return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num);
    } catch (_) {
      const fixed = num.toFixed(2).replace('.', ',');
      return 'R$ ' + fixed;
    }
  }

  function formatUnitPrice(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    const digits = num > 0 && num < 0.1 ? 3 : 2;
    try {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(num);
    } catch (_) {
      return 'R$ ' + num.toFixed(digits).replace('.', ',');
    }
  }

  function formatNumberBR(value, maxDigits) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const digits = maxDigits == null ? 2 : maxDigits;
    try {
      return new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits,
      }).format(num);
    } catch (_) {
      return String(Number(num.toFixed(digits))).replace('.', ',');
    }
  }

  function formatPriceInput(value) {
    if (value == null || !Number.isFinite(Number(value))) return '';
    return Number(value).toFixed(2).replace('.', ',');
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function inferCategory(name) {
    const n = normalizeText(name);
    if (!n) return 'Outros';
    if (/(banana|maca|tomate|cebola|alho|batata|cenoura|alface|laranja|limao|uva|mamao|abacate|fruta|legume|verdura|cheiro verde|brocolis|pepino)/.test(n)) {
      return 'Hortifruti';
    }
    if (/(leite|queijo|manteiga|margarina|iogurte|requeijao|creme de leite|leite condensado|nata)/.test(n)) {
      return 'Laticínios';
    }
    if (/(carne|frango|peixe|linguica|bacon|presunto|peito de peru|ovo|ovos|bife|moida|salsicha)/.test(n)) {
      return 'Carnes e Frios';
    }
    if (/(pao|bolo|biscoito|bolacha|torrada|croissant|broa|tapioca)/.test(n)) {
      return 'Padaria';
    }
    if (/(agua|suco|refrigerante|refri|cerveja|vinho|energetico|cha|isotonic)/.test(n)) {
      return 'Bebidas';
    }
    if (/(detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja|alvejante|limpador|saco de lixo|papel toalha)/.test(n)) {
      return 'Limpeza';
    }
    if (/(shampoo|condicionador|sabonete|pasta de dente|creme dental|escova|desodorante|papel higienico|absorvente|fio dental)/.test(n)) {
      return 'Higiene';
    }
    if (/(arroz|feijao|macarrao|oleo|azeite|cafe|acucar|sal|farinha|molho|extrato|aveia|milho|ervilha|atum|sardinha)/.test(n)) {
      return 'Mercearia';
    }
    return 'Outros';
  }

  function computeShoppingTotals(items, budget) {
    const list = Array.isArray(items) ? items : [];
    let checkedTotal = 0;
    let estimatedTotal = 0;
    let checkedCount = 0;
    let pricedCount = 0;
    const totalCount = list.length;

    for (const item of list) {
      const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
      const price = parseBRNumber(item.unitPrice);
      const hasPrice = price != null && price >= 0;
      if (hasPrice) {
        estimatedTotal += qty * price;
        pricedCount += 1;
      }
      if (item.checked) {
        checkedCount += 1;
        if (hasPrice) checkedTotal += qty * price;
      }
    }

    const parsedBudget = budget != null && budget !== '' ? parseBRNumber(budget) : null;
    const hasBudget = parsedBudget != null && parsedBudget > 0;
    const budgetRemaining = hasBudget ? parsedBudget - checkedTotal : null;
    const budgetEstimatedRemaining = hasBudget ? parsedBudget - estimatedTotal : null;
    const isOverBudget = hasBudget && checkedTotal > parsedBudget;
    const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

    return {
      checkedTotal,
      estimatedTotal,
      checkedCount,
      pendingCount: totalCount - checkedCount,
      totalCount,
      pricedCount,
      progressPct,
      budget: hasBudget ? parsedBudget : null,
      budgetRemaining,
      budgetEstimatedRemaining,
      isOverBudget,
    };
  }

  function computeMarketComparison(markets, products) {
    const marketList = Array.isArray(markets) ? markets : [];
    const productList = Array.isArray(products) ? products : [];
    const totalProducts = productList.length;

    const marketTotalsMap = {};
    for (const m of marketList) {
      marketTotalsMap[m.id] = {
        marketId: m.id,
        name: m.name,
        total: 0,
        pricedCount: 0,
        totalProducts,
        cheapestWins: 0,
        isFullCoverage: false,
      };
    }

    let mixedTotal = 0;
    let mixedPricedCount = 0;
    const productDetails = {};

    for (const p of productList) {
      const qty = Number(p.qty) > 0 ? Number(p.qty) : 1;
      const prices = p.prices || {};
      let minPrice = Infinity;
      const validEntries = [];

      for (const m of marketList) {
        const val = parseBRNumber(prices[m.id]);
        if (val != null && val > 0) {
          validEntries.push({ marketId: m.id, price: val });
          marketTotalsMap[m.id].total += val * qty;
          marketTotalsMap[m.id].pricedCount += 1;
          if (val < minPrice) minPrice = val;
        }
      }

      const bestMarketIds = [];
      if (validEntries.length > 0) {
        mixedTotal += minPrice * qty;
        mixedPricedCount += 1;
        for (const entry of validEntries) {
          if (Math.abs(entry.price - minPrice) <= minPrice * 0.0001 + 1e-9) {
            bestMarketIds.push(entry.marketId);
            marketTotalsMap[entry.marketId].cheapestWins += 1;
          }
        }
      }

      productDetails[p.id] = {
        minPrice: Number.isFinite(minPrice) ? minPrice : null,
        bestMarketIds,
        validCount: validEntries.length,
      };
    }

    const marketStats = marketList.map((m) => {
      const stat = marketTotalsMap[m.id];
      stat.isFullCoverage = totalProducts > 0 && stat.pricedCount === totalProducts;
      return stat;
    });

    const withPrices = marketStats.filter((s) => s.pricedCount > 0);
    let bestSingleMarket = null;
    let highestComparable = null;

    if (withPrices.length > 0) {
      const fullCoverage = withPrices.filter((s) => s.isFullCoverage);
      let pool = fullCoverage;
      if (pool.length === 0) {
        const maxCoverage = Math.max(...withPrices.map((s) => s.pricedCount));
        pool = withPrices.filter((s) => s.pricedCount === maxCoverage);
      }
      const sorted = [...pool].sort((a, b) => a.total - b.total);
      bestSingleMarket = sorted[0];
      highestComparable = sorted[sorted.length - 1];
    }

    const savingsVsHighest =
      bestSingleMarket && highestComparable && highestComparable.marketId !== bestSingleMarket.marketId
        ? highestComparable.total - bestSingleMarket.total
        : 0;
    const savingsVsHighestPct =
      savingsVsHighest > 0 && highestComparable && highestComparable.total > 0
        ? (savingsVsHighest / highestComparable.total) * 100
        : 0;

    const mixedExtraSavings =
      bestSingleMarket && bestSingleMarket.isFullCoverage && mixedPricedCount === totalProducts && bestSingleMarket.total > mixedTotal
        ? bestSingleMarket.total - mixedTotal
        : 0;

    const maxTotal = withPrices.length > 0 ? Math.max(...withPrices.map((s) => s.total)) : 0;

    return {
      marketStats,
      bestSingleMarket,
      highestComparable,
      savingsVsHighest,
      savingsVsHighestPct,
      mixedTotal,
      mixedPricedCount,
      mixedExtraSavings,
      maxTotal,
      totalProducts,
      productDetails,
    };
  }

  function computeCostBenefit(modeId, options) {
    const mode = CALC_MODES[modeId] || CALC_MODES.peso;
    const unitMap = {};
    for (const u of mode.units) unitMap[u.id] = u;

    const evaluated = [];
    for (let i = 0; i < (options || []).length; i++) {
      const opt = options[i];
      const packsRaw = parseBRNumber(opt.packs);
      const packs = packsRaw != null && packsRaw > 0 ? packsRaw : 1;
      const qty = parseBRNumber(opt.qty);
      const price = parseBRNumber(opt.price);
      const unitObj = unitMap[opt.unit] || mode.units[0];

      if (qty == null || qty <= 0 || price == null || price <= 0) {
        continue;
      }

      const totalBaseQty = packs * qty * unitObj.factor;
      if (!Number.isFinite(totalBaseQty) || totalBaseQty <= 0) continue;

      const unitPrice = price / totalBaseQty;
      const secondaryPrice = mode.secondary ? unitPrice * mode.secondary.factor : null;

      evaluated.push({
        id: opt.id,
        label: (opt.label || '').trim() || 'Opção ' + String.fromCharCode(65 + i),
        packs,
        qty,
        unit: unitObj.id,
        price,
        totalBaseQty,
        baseUnit: mode.baseUnit,
        unitPrice,
        secondaryPrice,
        secondaryLabel: mode.secondary ? mode.secondary.label : null,
      });
    }

    if (evaluated.length < 2) {
      return {
        mode,
        status: 'incomplete',
        ranked: evaluated,
        winners: [],
        runnerUp: null,
        priciest: null,
      };
    }

    const ranked = [...evaluated].sort((a, b) => a.unitPrice - b.unitPrice);
    const minPrice = ranked[0].unitPrice;
    const maxPrice = ranked[ranked.length - 1].unitPrice;
    const tieTolerance = minPrice * 0.0001; // 0.01%

    const isAllTie = maxPrice - minPrice <= tieTolerance;
    for (const item of ranked) {
      item.isWinner = item.unitPrice - minPrice <= tieTolerance;
      item.extraCostPct = minPrice > 0 ? ((item.unitPrice - minPrice) / minPrice) * 100 : 0;
      item.savingsPctVsThis = item.unitPrice > 0 ? ((item.unitPrice - minPrice) / item.unitPrice) * 100 : 0;
      item.diffPerBase = item.unitPrice - minPrice;
    }

    const winners = ranked.filter((item) => item.isWinner);
    const nonWinners = ranked.filter((item) => !item.isWinner);
    const runnerUp = nonWinners.length > 0 ? nonWinners[0] : null;
    const priciest = ranked[ranked.length - 1];

    return {
      mode,
      status: isAllTie ? 'tie' : 'winner',
      ranked,
      winners,
      runnerUp,
      priciest,
      savingsVsRunnerUpPct: runnerUp ? runnerUp.savingsPctVsThis : 0,
      savingsVsRunnerUpPerBase: runnerUp ? runnerUp.diffPerBase : 0,
      savingsVsPriciestPct: priciest && !priciest.isWinner ? priciest.savingsPctVsThis : 0,
      savingsVsPriciestPerBase: priciest && !priciest.isWinner ? priciest.diffPerBase : 0,
    };
  }

  function createSeedState() {
    return {
      activeTab: 'lista',
      budget: 250,
      listaFilter: 'all',
      checkedExpanded: true,
      marketsFilter: 'all',
      marketsSearch: '',
      markets: [
        { id: 'm1', name: 'Atacadão' },
        { id: 'm2', name: 'Assaí' },
        { id: 'm3', name: 'Carrefour' },
      ],
      comparedProducts: [
        {
          id: 'p1',
          name: 'Arroz Tipo 1',
          packageLabel: '5 kg',
          category: 'Mercearia',
          qty: 1,
          prices: { m1: 24.9, m2: 26.5, m3: 28.9 },
        },
        {
          id: 'p2',
          name: 'Feijão Carioca',
          packageLabel: '1 kg',
          category: 'Mercearia',
          qty: 2,
          prices: { m1: 7.49, m2: 6.99, m3: 8.2 },
        },
        {
          id: 'p3',
          name: 'Leite Integral',
          packageLabel: '1 L',
          category: 'Laticínios',
          qty: 4,
          prices: { m1: 4.89, m2: 4.79, m3: 5.49 },
        },
        {
          id: 'p4',
          name: 'Café Torrado',
          packageLabel: '500 g',
          category: 'Mercearia',
          qty: 1,
          prices: { m1: 19.9, m2: 21.5, m3: 22.9 },
        },
        {
          id: 'p5',
          name: 'Óleo de Soja',
          packageLabel: '900 ml',
          category: 'Mercearia',
          qty: 2,
          prices: { m1: 6.79, m2: 6.49, m3: 7.19 },
        },
        {
          id: 'p6',
          name: 'Azeite Extra Virgem',
          packageLabel: '500 ml',
          category: 'Mercearia',
          qty: 1,
          prices: { m1: 38.9, m2: 39.9, m3: 42.5 },
        },
      ],
      shoppingList: [
        { id: 'i1', name: 'Arroz Tipo 1 (5 kg)', category: 'Mercearia', qty: 1, unit: 'pct', unitPrice: 24.9, checked: true },
        { id: 'i2', name: 'Leite Integral (1 L)', category: 'Laticínios', qty: 4, unit: 'L', unitPrice: 4.79, checked: true },
        { id: 'i3', name: 'Banana Prata', category: 'Hortifruti', qty: 1.5, unit: 'kg', unitPrice: 6.99, checked: true },
        { id: 'i4', name: 'Feijão Carioca (1 kg)', category: 'Mercearia', qty: 2, unit: 'pct', unitPrice: 6.99, checked: false },
        { id: 'i5', name: 'Café Torrado (500 g)', category: 'Mercearia', qty: 1, unit: 'pct', unitPrice: 19.9, checked: false },
        { id: 'i6', name: 'Tomate Italiano', category: 'Hortifruti', qty: 1, unit: 'kg', unitPrice: 8.5, checked: false },
        { id: 'i7', name: 'Peito de Frango', category: 'Carnes e Frios', qty: 1, unit: 'kg', unitPrice: 21.9, checked: false },
        { id: 'i8', name: 'Detergente Neutro', category: 'Limpeza', qty: 2, unit: 'un', unitPrice: null, checked: false },
      ],
      calc: {
        mode: 'peso',
        options: [
          { id: 'opt-a', label: 'Opção A', packs: '1', qty: '250', unit: 'g', price: '11,90' },
          { id: 'opt-b', label: 'Opção B', packs: '1', qty: '500', unit: 'g', price: '22,50' },
        ],
      },
    };
  }

  const exportedApi = {
    STORAGE_KEY,
    CATEGORIES,
    SHOPPING_UNITS,
    CALC_MODES,
    CALC_PRESETS,
    escapeHtml,
    parseBRNumber,
    formatBRL,
    formatUnitPrice,
    formatNumberBR,
    normalizeText,
    inferCategory,
    computeShoppingTotals,
    computeMarketComparison,
    computeCostBenefit,
    createSeedState,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportedApi;
  }

  if (typeof document === 'undefined') {
    return;
  }

  // ---------- Browser Application ----------

  let uidCounter = 100;
  function makeId(prefix) {
    uidCounter += 1;
    return prefix + '_' + Date.now().toString(36) + '_' + uidCounter;
  }

  function loadState() {
    try {
      const raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createSeedState();
      const seed = createSeedState();
      return {
        ...seed,
        ...parsed,
        markets: Array.isArray(parsed.markets) ? parsed.markets : seed.markets,
        comparedProducts: Array.isArray(parsed.comparedProducts) ? parsed.comparedProducts : seed.comparedProducts,
        shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : seed.shoppingList,
        calc:
          parsed.calc && Array.isArray(parsed.calc.options) && parsed.calc.options.length >= 2
            ? parsed.calc
            : seed.calc,
      };
    } catch (_) {
      return createSeedState();
    }
  }

  function saveState() {
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota or sandbox restrictions
    }
  }

  let state = loadState();
  let toastTimer = null;

  const els = {
    headerSubtitle: document.getElementById('header-subtitle'),
    navTabs: Array.from(document.querySelectorAll('.nav-tab')),
    navListaBadge: document.getElementById('nav-lista-badge'),
    panelLista: document.getElementById('panel-lista'),
    panelMercados: document.getElementById('panel-mercados'),
    panelCalc: document.getElementById('panel-calc'),
    listaSummary: document.getElementById('lista-summary'),
    quickAddForm: document.getElementById('quick-add-form'),
    quickAddInput: document.getElementById('quick-add-input'),
    btnNewItemSheet: document.getElementById('btn-new-item-sheet'),
    listaFilters: document.getElementById('lista-filters'),
    listaContent: document.getElementById('lista-content'),
    marketsStrip: document.getElementById('markets-strip'),
    btnManageMarkets: document.getElementById('btn-manage-markets'),
    marketsSummary: document.getElementById('markets-summary'),
    marketsSearch: document.getElementById('markets-search'),
    btnAddProduct: document.getElementById('btn-add-product'),
    marketsFilterStrip: document.getElementById('markets-filter-strip'),
    marketsProducts: document.getElementById('markets-products'),
    calcModeSelector: document.getElementById('calc-mode-selector'),
    calcPresets: document.getElementById('calc-presets'),
    calcResults: document.getElementById('calc-results'),
    calcOptions: document.getElementById('calc-options'),
    btnAddCalcOption: document.getElementById('btn-add-calc-option'),
    btnAppMenu: document.getElementById('btn-app-menu'),
    sheetBackdrop: document.getElementById('sheet-backdrop'),
    sheetTitle: document.getElementById('sheet-title'),
    sheetBody: document.getElementById('sheet-body'),
    sheetClose: document.getElementById('sheet-close'),
    toast: document.getElementById('toast'),
  };

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2400);
  }

  function openSheet(title, bodyHtml, onReady) {
    els.sheetTitle.textContent = title;
    els.sheetBody.innerHTML = bodyHtml;
    els.sheetBackdrop.classList.add('is-open');
    if (typeof onReady === 'function') {
      onReady(els.sheetBody);
    }
  }

  function closeSheet() {
    els.sheetBackdrop.classList.remove('is-open');
    els.sheetBody.innerHTML = '';
  }

  // ---------- Cross-linking best market hint for shopping list ----------

  function findBestMarketHint(itemName) {
    const target = normalizeText(itemName);
    if (!target || state.markets.length === 0 || state.comparedProducts.length === 0) return null;

    const comparison = computeMarketComparison(state.markets, state.comparedProducts);
    for (const p of state.comparedProducts) {
      const pNorm = normalizeText(p.name);
      if (!pNorm) continue;
      if (target === pNorm || target.includes(pNorm) || pNorm.includes(target)) {
        const detail = comparison.productDetails[p.id];
        if (detail && detail.minPrice != null && detail.bestMarketIds.length > 0) {
          const market = state.markets.find((m) => m.id === detail.bestMarketIds[0]);
          if (market) {
            return {
              productId: p.id,
              price: detail.minPrice,
              marketName: market.name,
            };
          }
        }
      }
    }
    return null;
  }

  // ---------- Navigation ----------

  const TAB_SUBTITLES = {
    lista: 'Lista de compras',
    mercados: 'Comparar preços entre mercados',
    calc: 'Calculadora de custo-benefício',
  };

  function setActiveTab(tabId) {
    if (!TAB_SUBTITLES[tabId]) tabId = 'lista';
    state.activeTab = tabId;
    saveState();

    els.headerSubtitle.textContent = TAB_SUBTITLES[tabId];
    els.panelLista.classList.toggle('is-active', tabId === 'lista');
    els.panelMercados.classList.toggle('is-active', tabId === 'mercados');
    els.panelCalc.classList.toggle('is-active', tabId === 'calc');

    for (const btn of els.navTabs) {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    }

    if (tabId === 'lista') renderLista();
    if (tabId === 'mercados') renderMercados();
    if (tabId === 'calc') {
      renderCalcChromeAndOptions();
      updateCalcLiveResults();
    }
  }

  function updateNavBadge() {
    const pending = state.shoppingList.filter((item) => !item.checked).length;
    els.navListaBadge.textContent = pending > 99 ? '99+' : String(pending);
    els.navListaBadge.classList.toggle('is-hidden', pending === 0);
  }

  // ---------- TAB 1: LISTA ----------

  function renderLista() {
    updateNavBadge();
    const totals = computeShoppingTotals(state.shoppingList, state.budget);

    let budgetStatusHtml = '';
    if (totals.budget != null) {
      if (totals.isOverBudget) {
        budgetStatusHtml = `<span class="budget-row-status text-error tabular-nums">Passou ${formatBRL(Math.abs(totals.budgetRemaining))}</span>`;
      } else {
        budgetStatusHtml = `<span class="budget-row-status text-success tabular-nums">Restam ${formatBRL(totals.budgetRemaining)}</span>`;
      }
    } else {
      budgetStatusHtml = `<span class="budget-row-status text-muted">Definir limite</span>`;
    }

    els.listaSummary.innerHTML = `
      <div class="summary-grid">
        <div>
          <p class="summary-label">No carrinho</p>
          <p class="summary-value-lg tabular-nums ${totals.isOverBudget ? 'text-error' : ''}">${formatBRL(totals.checkedTotal)}</p>
        </div>
        <div class="text-right">
          <p class="summary-label">Total estimado</p>
          <p class="summary-value-md tabular-nums text-muted">${formatBRL(totals.estimatedTotal)}</p>
        </div>
      </div>
      <div class="progress-wrap">
        <div class="progress-meta">
          <span>${totals.checkedCount} de ${totals.totalCount} itens no carrinho</span>
          <span class="tabular-nums">${totals.progressPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${totals.isOverBudget ? 'is-over' : ''}" style="width: ${totals.progressPct}%"></div>
        </div>
      </div>
      <button type="button" class="budget-row" data-action="edit-budget">
        <span class="budget-row-label">
          <span>Orçamento:</span>
          <strong class="tabular-nums">${totals.budget != null ? formatBRL(totals.budget) : 'não definido'}</strong>
        </span>
        ${budgetStatusHtml}
      </button>
    `;

    // Filter pills
    const activeCats = [];
    for (const cat of CATEGORIES) {
      if (state.shoppingList.some((i) => i.category === cat)) {
        activeCats.push(cat);
      }
    }
    if (state.listaFilter.startsWith('cat:') && !activeCats.includes(state.listaFilter.slice(4))) {
      state.listaFilter = 'all';
    }

    const filterButtons = [
      { id: 'all', label: `Todos (${totals.totalCount})` },
      { id: 'pending', label: `Faltam (${totals.pendingCount})` },
      { id: 'checked', label: `No carrinho (${totals.checkedCount})` },
      ...activeCats.map((cat) => ({ id: 'cat:' + cat, label: cat })),
    ];

    els.listaFilters.innerHTML = filterButtons
      .map(
        (f) =>
          `<button type="button" class="pill ${state.listaFilter === f.id ? 'is-active' : ''}" data-lista-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`
      )
      .join('');

    // Filtered items
    const filtered = state.shoppingList.filter((item) => {
      if (state.listaFilter === 'pending') return !item.checked;
      if (state.listaFilter === 'checked') return item.checked;
      if (state.listaFilter.startsWith('cat:')) return item.category === state.listaFilter.slice(4);
      return true;
    });

    if (filtered.length === 0) {
      els.listaContent.innerHTML = `
        <div class="card empty-state">
          <p>${state.shoppingList.length === 0 ? 'Sua lista está vazia. Adicione o primeiro item acima.' : 'Nenhum item neste filtro.'}</p>
          ${state.listaFilter !== 'all' ? '<button type="button" class="btn btn-secondary" data-lista-filter="all">Ver todos os itens</button>' : ''}
        </div>
      `;
      return;
    }

    const pendingItems = filtered.filter((i) => !i.checked);
    const checkedItems = filtered.filter((i) => i.checked);

    let html = '';

    // Group pending by category
    for (const cat of CATEGORIES) {
      const catItems = pendingItems.filter((i) => i.category === cat);
      if (catItems.length === 0) continue;
      html += `
        <div class="category-group">
          <div class="category-header">
            <h2 class="category-title">${escapeHtml(cat)}</h2>
            <span class="category-count tabular-nums">${catItems.length}</span>
          </div>
          <div class="item-list">
            ${catItems.map(renderShoppingItemRow).join('')}
          </div>
        </div>
      `;
    }

    // Collapsible checked section
    if (checkedItems.length > 0) {
      const showItems = state.listaFilter === 'checked' || state.checkedExpanded;
      html += `
        <div class="category-group">
          <button type="button" class="checked-section-header" data-action="toggle-checked">
            <span>No carrinho (${checkedItems.length})</span>
            <span>${showItems ? 'Ocultar' : 'Mostrar'}</span>
          </button>
          ${
            showItems
              ? `
            <div class="item-list">
              ${checkedItems.map(renderShoppingItemRow).join('')}
            </div>
            <div class="checked-actions">
              <button type="button" class="btn btn-secondary" data-action="uncheck-all">Desmarcar todos</button>
              <button type="button" class="btn btn-danger" data-action="clear-checked">Limpar marcados</button>
            </div>
          `
              : ''
          }
        </div>
      `;
    }

    els.listaContent.innerHTML = html;
  }

  function renderShoppingItemRow(item) {
    const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
    const price = parseBRNumber(item.unitPrice);
    const hasPrice = price != null && price >= 0;
    const hint = !item.checked ? findBestMarketHint(item.name) : null;
    const subtotalText = hasPrice && qty !== 1 ? `<span class="price-subtotal tabular-nums">${formatBRL(qty * price)}</span>` : '';

    return `
      <div class="item-row ${item.checked ? 'is-checked' : ''}" data-item-id="${escapeHtml(item.id)}">
        <button type="button" class="check-btn" role="checkbox" aria-checked="${item.checked ? 'true' : 'false'}" aria-label="Marcar ${escapeHtml(item.name)}" data-action="toggle-item" data-id="${escapeHtml(item.id)}">
          <span class="check-box">
            ${
              item.checked
                ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
                : ''
            }
          </span>
        </button>
        <div class="item-body">
          <div class="item-top">
            <button type="button" class="item-title-btn" data-action="edit-item" data-id="${escapeHtml(item.id)}">
              <span class="item-name">${escapeHtml(item.name)}</span>
              ${
                hint
                  ? `<span class="item-hint tabular-nums">Menor: ${formatBRL(hint.price)} · ${escapeHtml(hint.marketName)}</span>`
                  : ''
              }
            </button>
          </div>
          <div class="item-controls">
            <div class="stepper" aria-label="Quantidade">
              <button type="button" class="stepper-btn" data-action="qty-dec" data-id="${escapeHtml(item.id)}" aria-label="Diminuir quantidade">−</button>
              <span class="stepper-val tabular-nums">${formatNumberBR(qty, 2)} ${escapeHtml(item.unit || 'un')}</span>
              <button type="button" class="stepper-btn" data-action="qty-inc" data-id="${escapeHtml(item.id)}" aria-label="Aumentar quantidade">+</button>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${subtotalText}
              <button type="button" class="price-pill tabular-nums ${hasPrice ? '' : 'is-empty'}" data-action="edit-item-price" data-id="${escapeHtml(item.id)}">
                ${hasPrice ? formatBRL(price) : '+ Preço'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function openBudgetSheet() {
    openSheet(
      'Definir orçamento',
      `
      <form id="budget-form" class="form-stack">
        <div>
          <label class="field-label" for="budget-input">Limite para esta compra (R$)</label>
          <input id="budget-input" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 250,00" value="${state.budget != null ? formatPriceInput(state.budget) : ''}" />
        </div>
        <div class="sheet-actions">
          ${state.budget != null ? '<button type="button" class="btn btn-danger" id="btn-clear-budget">Remover</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">Salvar</button>
        </div>
      </form>
      `,
      (container) => {
        const input = container.querySelector('#budget-input');
        setTimeout(() => input && input.focus(), 50);
        const clearBtn = container.querySelector('#btn-clear-budget');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            state.budget = null;
            saveState();
            closeSheet();
            renderLista();
            showToast('Orçamento removido');
          });
        }
        container.querySelector('#budget-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = parseBRNumber(input.value);
          if (val == null || val <= 0) {
            state.budget = null;
            showToast('Orçamento removido');
          } else {
            state.budget = val;
            showToast('Orçamento salvo');
          }
          saveState();
          closeSheet();
          renderLista();
        });
      }
    );
  }

  function openQuickPriceSheet(itemId) {
    const item = state.shoppingList.find((i) => i.id === itemId);
    if (!item) return;
    const hint = findBestMarketHint(item.name);

    openSheet(
      'Preço unitário',
      `
      <form id="item-price-form" class="form-stack">
        <p style="margin:0;font-weight:600;">${escapeHtml(item.name)}</p>
        ${
          hint
            ? `<button type="button" class="btn btn-secondary" id="btn-use-hint">Usar menor preço: ${formatBRL(hint.price)} (${escapeHtml(hint.marketName)})</button>`
            : ''
        }
        <div>
          <label class="field-label" for="item-price-input">Valor por ${escapeHtml(item.unit || 'un')} (R$)</label>
          <input id="item-price-input" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 8,90" value="${item.unitPrice != null ? formatPriceInput(item.unitPrice) : ''}" />
        </div>
        <div class="sheet-actions">
          ${item.unitPrice != null ? '<button type="button" class="btn btn-ghost" id="btn-clear-item-price">Limpar</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">Salvar preço</button>
        </div>
      </form>
      `,
      (container) => {
        const input = container.querySelector('#item-price-input');
        setTimeout(() => {
          if (input) {
            input.focus();
            input.select();
          }
        }, 50);

        const hintBtn = container.querySelector('#btn-use-hint');
        if (hintBtn && hint) {
          hintBtn.addEventListener('click', () => {
            input.value = formatPriceInput(hint.price);
          });
        }
        const clearBtn = container.querySelector('#btn-clear-item-price');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            item.unitPrice = null;
            saveState();
            closeSheet();
            renderLista();
          });
        }
        container.querySelector('#item-price-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const raw = input.value.trim();
          if (!raw) {
            item.unitPrice = null;
          } else {
            const parsed = parseBRNumber(raw);
            if (parsed == null || parsed < 0) {
              showToast('Digite um preço válido');
              return;
            }
            item.unitPrice = parsed;
          }
          saveState();
          closeSheet();
          renderLista();
          showToast('Preço atualizado');
        });
      }
    );
  }

  function openItemSheet(existingItem) {
    const isEdit = Boolean(existingItem);
    let selectedCat = existingItem ? existingItem.category : 'Mercearia';

    openSheet(
      isEdit ? 'Editar item' : 'Novo item na lista',
      `
      <form id="item-form" class="form-stack">
        <div>
          <label class="field-label" for="item-name-input">Nome do produto</label>
          <input id="item-name-input" class="input-field" type="text" required placeholder="Ex.: Sabão em pó 1,6 kg" value="${existingItem ? escapeHtml(existingItem.name) : ''}" />
        </div>
        <div>
          <span class="field-label">Categoria</span>
          <div class="cat-picker" id="item-cat-picker">
            ${CATEGORIES.map(
              (cat) =>
                `<button type="button" class="pill ${selectedCat === cat ? 'is-active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
            ).join('')}
          </div>
        </div>
        <div class="form-row-2">
          <div>
            <label class="field-label" for="item-qty-input">Quantidade</label>
            <input id="item-qty-input" class="input-field tabular-nums" type="text" inputmode="decimal" value="${existingItem ? formatNumberBR(existingItem.qty, 2) : '1'}" />
          </div>
          <div>
            <label class="field-label" for="item-unit-select">Unidade</label>
            <select id="item-unit-select" class="select-field">
              ${SHOPPING_UNITS.map(
                (u) => `<option value="${u}" ${(existingItem ? existingItem.unit : 'un') === u ? 'selected' : ''}>${u}</option>`
              ).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="field-label" for="item-price-field">Preço unitário (R$, opcional)</label>
          <input id="item-price-field" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 12,90" value="${existingItem && existingItem.unitPrice != null ? formatPriceInput(existingItem.unitPrice) : ''}" />
        </div>
        <div class="sheet-actions">
          ${isEdit ? '<button type="button" class="btn btn-danger" id="btn-delete-item">Excluir</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">${isEdit ? 'Salvar alterações' : 'Adicionar à lista'}</button>
        </div>
      </form>
      `,
      (container) => {
        const nameInput = container.querySelector('#item-name-input');
        setTimeout(() => nameInput && nameInput.focus(), 50);

        container.querySelector('#item-cat-picker').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-cat]');
          if (!btn) return;
          selectedCat = btn.dataset.cat;
          container.querySelectorAll('#item-cat-picker .pill').forEach((p) => {
            p.classList.toggle('is-active', p.dataset.cat === selectedCat);
          });
        });

        const delBtn = container.querySelector('#btn-delete-item');
        if (delBtn && isEdit) {
          delBtn.addEventListener('click', () => {
            state.shoppingList = state.shoppingList.filter((i) => i.id !== existingItem.id);
            saveState();
            closeSheet();
            renderLista();
            showToast('Item removido');
          });
        }

        container.querySelector('#item-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          if (!name) return;
          const qtyParsed = parseBRNumber(container.querySelector('#item-qty-input').value);
          const qty = qtyParsed != null && qtyParsed > 0 ? qtyParsed : 1;
          const unit = container.querySelector('#item-unit-select').value;
          const rawPrice = container.querySelector('#item-price-field').value.trim();
          let unitPrice = null;
          if (rawPrice) {
            const p = parseBRNumber(rawPrice);
            if (p == null || p < 0) {
              showToast('Preço inválido');
              return;
            }
            unitPrice = p;
          }

          if (isEdit) {
            existingItem.name = name;
            existingItem.category = selectedCat;
            existingItem.qty = qty;
            existingItem.unit = unit;
            existingItem.unitPrice = unitPrice;
            showToast('Item atualizado');
          } else {
            state.shoppingList.unshift({
              id: makeId('item'),
              name,
              category: selectedCat,
              qty,
              unit,
              unitPrice,
              checked: false,
            });
            showToast('Item adicionado');
          }
          saveState();
          closeSheet();
          renderLista();
        });
      }
    );
  }

  function addOrUpdateShoppingItemFromExternal({ name, qty, unit, unitPrice, category }) {
    const norm = normalizeText(name);
    const existing = state.shoppingList.find((i) => normalizeText(i.name) === norm);
    if (existing) {
      if (unitPrice != null && Number.isFinite(unitPrice)) existing.unitPrice = unitPrice;
      if (qty != null && qty > 0) existing.qty = qty;
      existing.checked = false;
      showToast(`Atualizado na Lista: ${existing.name}`);
    } else {
      state.shoppingList.unshift({
        id: makeId('item'),
        name,
        category: category || inferCategory(name),
        qty: qty != null && qty > 0 ? qty : 1,
        unit: unit || 'un',
        unitPrice: unitPrice != null && Number.isFinite(unitPrice) ? unitPrice : null,
        checked: false,
      });
      showToast(`Adicionado à Lista: ${name}`);
    }
    saveState();
    updateNavBadge();
  }

  // ---------- TAB 2: MERCADOS ----------

  function renderMercados() {
    const comparison = computeMarketComparison(state.markets, state.comparedProducts);

    // Market strip
    els.marketsStrip.innerHTML =
      state.markets
        .map(
          (m) =>
            `<button type="button" class="pill" data-action="edit-market" data-id="${escapeHtml(m.id)}">${escapeHtml(m.name)}</button>`
        )
        .join('') +
      `<button type="button" class="pill pill-add" data-action="add-market">+ Mercado</button>`;

    // Smart basket summary
    if (state.markets.length === 0) {
      els.marketsSummary.innerHTML = `
        <div class="empty-state">
          <p>Adicione pelo menos um mercado para comparar preços.</p>
          <button type="button" class="btn btn-primary" data-action="add-market">+ Adicionar mercado</button>
        </div>
      `;
    } else if (comparison.bestSingleMarket == null) {
      els.marketsSummary.innerHTML = `
        <p class="summary-label">Resumo da cesta</p>
        <p style="margin:4px 0 0;font-size:13px;" class="text-muted">Preencha preços nos produtos abaixo para descobrir qual mercado sai mais barato.</p>
      `;
    } else {
      const best = comparison.bestSingleMarket;
      const savingsText =
        comparison.savingsVsHighest > 0
          ? `Economia de <strong class="tabular-nums">${formatBRL(comparison.savingsVsHighest)}</strong> (${formatNumberBR(comparison.savingsVsHighestPct, 1)}%) vs ${escapeHtml(comparison.highestComparable.name)}`
          : best.isFullCoverage
          ? 'Cesta completa com o menor valor total'
          : `Maior cobertura (${best.pricedCount}/${comparison.totalProducts} itens com preço)`;

      const barsHtml = comparison.marketStats
        .slice()
        .sort((a, b) => {
          if (a.pricedCount === 0 && b.pricedCount === 0) return 0;
          if (a.pricedCount === 0) return 1;
          if (b.pricedCount === 0) return -1;
          if (a.isFullCoverage !== b.isFullCoverage) return a.isFullCoverage ? -1 : 1;
          return a.total - b.total;
        })
        .map((stat) => {
          const width = comparison.maxTotal > 0 && stat.pricedCount > 0 ? Math.max(8, Math.round((stat.total / comparison.maxTotal) * 100)) : 0;
          const isBest = stat.marketId === best.marketId;
          return `
            <div class="market-bar-row">
              <div class="market-bar-meta">
                <span class="market-bar-name">
                  ${escapeHtml(stat.name)}
                  <span class="text-muted tabular-nums">(${stat.pricedCount}/${comparison.totalProducts})</span>
                  ${isBest ? '<span class="badge badge-success">Melhor</span>' : ''}
                </span>
                <strong class="tabular-nums">${stat.pricedCount > 0 ? formatBRL(stat.total) : '—'}</strong>
              </div>
              <div class="market-bar-track">
                <div class="market-bar-fill ${isBest ? 'is-best' : ''}" style="width: ${width}%"></div>
              </div>
            </div>
          `;
        })
        .join('');

      els.marketsSummary.innerHTML = `
        <div class="card-accent-success" style="padding:12px;border-radius:12px;border:1px solid color-mix(in srgb, var(--success) 30%, transparent);">
          <p class="summary-label text-success">Melhor mercado único</p>
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:18px;">${escapeHtml(best.name)}</strong>
            <span class="summary-value-lg tabular-nums text-success">${formatBRL(best.total)}</span>
          </div>
          <p style="margin:4px 0 0;font-size:12px;">${savingsText}</p>
        </div>
        <div class="market-bar-list">${barsHtml}</div>
        ${
          comparison.mixedPricedCount > 0
            ? `
          <div class="mixed-basket-box">
            <div>
              <div style="font-weight:600;">Menor preço de cada item</div>
              <div class="text-muted tabular-nums">
                ${comparison.mixedPricedCount}/${comparison.totalProducts} itens
                ${comparison.mixedExtraSavings > 0.01 ? ` · economia extra de ${formatBRL(comparison.mixedExtraSavings)}` : ''}
              </div>
            </div>
            <strong class="tabular-nums" style="font-size:15px;">${formatBRL(comparison.mixedTotal)}</strong>
          </div>
        `
            : ''
        }
      `;
    }

    // Filter strip by cheapest market
    if (
      state.marketsFilter !== 'all' &&
      !state.markets.some((m) => 'cheapest:' + m.id === state.marketsFilter)
    ) {
      state.marketsFilter = 'all';
    }

    const marketFilterPills = [
      { id: 'all', label: 'Todos' },
      ...state.markets.map((m) => {
        const stat = comparison.marketStats.find((s) => s.marketId === m.id);
        return {
          id: 'cheapest:' + m.id,
          label: `Mais barato: ${m.name} (${stat ? stat.cheapestWins : 0})`,
        };
      }),
    ];

    els.marketsFilterStrip.innerHTML = marketFilterPills
      .map(
        (p) =>
          `<button type="button" class="pill ${state.marketsFilter === p.id ? 'is-active' : ''}" data-markets-filter="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
      )
      .join('');

    // Filter & search products
    const query = normalizeText(state.marketsSearch);
    const filteredProducts = state.comparedProducts.filter((p) => {
      if (query && !normalizeText(p.name + ' ' + (p.packageLabel || '')).includes(query)) return false;
      if (state.marketsFilter.startsWith('cheapest:')) {
        const mId = state.marketsFilter.slice('cheapest:'.length);
        const detail = comparison.productDetails[p.id];
        return detail && detail.bestMarketIds.includes(mId);
      }
      return true;
    });

    if (filteredProducts.length === 0) {
      els.marketsProducts.innerHTML = `
        <div class="card empty-state">
          <p>${state.comparedProducts.length === 0 ? 'Nenhum produto cadastrado para comparação.' : 'Nenhum produto encontrado com esse filtro.'}</p>
          ${state.marketsFilter !== 'all' ? '<button type="button" class="btn btn-secondary" data-markets-filter="all">Limpar filtro</button>' : ''}
        </div>
      `;
      return;
    }

    els.marketsProducts.innerHTML = filteredProducts
      .map((p) => {
        const detail = comparison.productDetails[p.id] || { minPrice: null, bestMarketIds: [] };
        const qty = Number(p.qty) > 0 ? Number(p.qty) : 1;

        const tiles = state.markets
          .map((m) => {
            const val = parseBRNumber((p.prices || {})[m.id]);
            if (val == null || val <= 0) {
              return `
                <button type="button" class="market-price-tile is-missing" data-action="edit-market-price" data-product-id="${escapeHtml(p.id)}" data-market-id="${escapeHtml(m.id)}">
                  <span class="tile-market">${escapeHtml(m.name)}</span>
                  <span class="tile-price text-muted">+ Preço</span>
                </button>
              `;
            }
            const isBest = detail.bestMarketIds.includes(m.id);
            const delta = detail.minPrice != null ? val - detail.minPrice : 0;
            const deltaPct = detail.minPrice > 0 ? (delta / detail.minPrice) * 100 : 0;
            return `
              <button type="button" class="market-price-tile ${isBest ? 'is-best' : ''}" data-action="edit-market-price" data-product-id="${escapeHtml(p.id)}" data-market-id="${escapeHtml(m.id)}">
                <span class="tile-market">${escapeHtml(m.name)}</span>
                <span class="tile-price tabular-nums ${isBest ? 'text-success' : ''}">${formatBRL(val)}</span>
                ${
                  isBest
                    ? '<span class="tile-best-label">Menor preço</span>'
                    : `<span class="tile-delta tabular-nums">+${formatBRL(delta)} · +${formatNumberBR(deltaPct, 0)}%</span>`
                }
              </button>
            `;
          })
          .join('');

        return `
          <article class="card">
            <div class="product-card-head">
              <div style="min-width:0;">
                <h3 class="product-title">${escapeHtml(p.name)}</h3>
                <p class="product-sub">${escapeHtml(p.packageLabel || p.category || 'Comparação')} · ${formatNumberBR(qty, 0)}x na cesta</p>
              </div>
              <button type="button" class="btn btn-ghost" data-action="edit-product" data-id="${escapeHtml(p.id)}">Editar</button>
            </div>
            <div class="product-prices-grid">${tiles}</div>
            <div class="product-card-footer">
              <div class="stepper" aria-label="Quantidade na cesta">
                <button type="button" class="stepper-btn" data-action="prod-qty-dec" data-id="${escapeHtml(p.id)}" aria-label="Diminuir quantidade">−</button>
                <span class="stepper-val tabular-nums">${formatNumberBR(qty, 0)}x</span>
                <button type="button" class="stepper-btn" data-action="prod-qty-inc" data-id="${escapeHtml(p.id)}" aria-label="Aumentar quantidade">+</button>
              </div>
              <button type="button" class="btn btn-secondary" data-action="send-to-list" data-id="${escapeHtml(p.id)}">
                <span>Enviar p/ Lista</span>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function openMarketSheet(existingMarket) {
    const isEdit = Boolean(existingMarket);
    openSheet(
      isEdit ? 'Editar mercado' : 'Novo mercado',
      `
      <form id="market-form" class="form-stack">
        <div>
          <label class="field-label" for="market-name-input">Nome do supermercado</label>
          <input id="market-name-input" class="input-field" type="text" required placeholder="Ex.: Extra, Pão de Açúcar, Guanabara" value="${existingMarket ? escapeHtml(existingMarket.name) : ''}" />
        </div>
        <div class="sheet-actions">
          ${isEdit && state.markets.length > 1 ? '<button type="button" class="btn btn-danger" id="btn-delete-market">Remover</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">${isEdit ? 'Salvar nome' : 'Adicionar mercado'}</button>
        </div>
      </form>
      `,
      (container) => {
        const input = container.querySelector('#market-name-input');
        setTimeout(() => input && input.focus(), 50);

        const delBtn = container.querySelector('#btn-delete-market');
        if (delBtn && isEdit) {
          delBtn.addEventListener('click', () => {
            state.markets = state.markets.filter((m) => m.id !== existingMarket.id);
            for (const p of state.comparedProducts) {
              if (p.prices) delete p.prices[existingMarket.id];
            }
            saveState();
            closeSheet();
            renderMercados();
            showToast('Mercado removido');
          });
        }

        container.querySelector('#market-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = input.value.trim();
          if (!name) return;
          if (isEdit) {
            existingMarket.name = name;
            showToast('Mercado renomeado');
          } else {
            state.markets.push({ id: makeId('mkt'), name });
            showToast('Mercado adicionado');
          }
          saveState();
          closeSheet();
          renderMercados();
        });
      }
    );
  }

  function openManageMarketsSheet() {
    openSheet(
      'Gerenciar mercados',
      `
      <div class="form-stack">
        ${state.markets
          .map(
            (m) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border);border-radius:12px;">
            <strong>${escapeHtml(m.name)}</strong>
            <button type="button" class="btn btn-ghost" data-manage-edit="${escapeHtml(m.id)}">Editar</button>
          </div>
        `
          )
          .join('')}
        <button type="button" class="btn btn-primary btn-block" id="btn-sheet-add-market">+ Adicionar mercado</button>
      </div>
      `,
      (container) => {
        container.querySelectorAll('[data-manage-edit]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const m = state.markets.find((x) => x.id === btn.dataset.manageEdit);
            if (m) openMarketSheet(m);
          });
        });
        container.querySelector('#btn-sheet-add-market').addEventListener('click', () => {
          openMarketSheet(null);
        });
      }
    );
  }

  function openMarketPriceSheet(productId, marketId) {
    const product = state.comparedProducts.find((p) => p.id === productId);
    const market = state.markets.find((m) => m.id === marketId);
    if (!product || !market) return;
    const current = product.prices ? product.prices[market.id] : null;

    openSheet(
      `Preço em ${market.name}`,
      `
      <form id="mkt-price-form" class="form-stack">
        <p style="margin:0;font-weight:600;">${escapeHtml(product.name)} ${product.packageLabel ? `<span class="text-muted">(${escapeHtml(product.packageLabel)})</span>` : ''}</p>
        <div>
          <label class="field-label" for="mkt-price-input">Valor unitário (R$)</label>
          <input id="mkt-price-input" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 24,90" value="${current != null ? formatPriceInput(current) : ''}" />
        </div>
        <div class="sheet-actions">
          ${current != null ? '<button type="button" class="btn btn-ghost" id="btn-clear-mkt-price">Remover preço</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">Salvar</button>
        </div>
      </form>
      `,
      (container) => {
        const input = container.querySelector('#mkt-price-input');
        setTimeout(() => {
          if (input) {
            input.focus();
            input.select();
          }
        }, 50);

        const clearBtn = container.querySelector('#btn-clear-mkt-price');
        if (clearBtn) {
          clearBtn.addEventListener('click', () => {
            if (product.prices) delete product.prices[market.id];
            saveState();
            closeSheet();
            renderMercados();
          });
        }

        container.querySelector('#mkt-price-form').addEventListener('submit', (e) => {
          e.preventDefault();
          if (!product.prices) product.prices = {};
          const raw = input.value.trim();
          if (!raw) {
            delete product.prices[market.id];
          } else {
            const val = parseBRNumber(raw);
            if (val == null || val <= 0) {
              showToast('Digite um preço maior que zero');
              return;
            }
            product.prices[market.id] = val;
          }
          saveState();
          closeSheet();
          renderMercados();
          showToast('Preço salvo');
        });
      }
    );
  }

  function openProductSheet(existingProduct) {
    const isEdit = Boolean(existingProduct);
    openSheet(
      isEdit ? 'Editar produto' : 'Novo produto para comparar',
      `
      <form id="product-form" class="form-stack">
        <div>
          <label class="field-label" for="prod-name-input">Nome do produto</label>
          <input id="prod-name-input" class="input-field" type="text" required placeholder="Ex.: Sabão Líquido" value="${existingProduct ? escapeHtml(existingProduct.name) : ''}" />
        </div>
        <div class="form-row-2">
          <div>
            <label class="field-label" for="prod-pkg-input">Embalagem</label>
            <input id="prod-pkg-input" class="input-field" type="text" placeholder="Ex.: 3 L, 5 kg" value="${existingProduct ? escapeHtml(existingProduct.packageLabel || '') : ''}" />
          </div>
          <div>
            <label class="field-label" for="prod-qty-input">Qtd na cesta</label>
            <input id="prod-qty-input" class="input-field tabular-nums" type="text" inputmode="numeric" value="${existingProduct ? formatNumberBR(existingProduct.qty, 0) : '1'}" />
          </div>
        </div>
        <div class="form-stack" style="gap:8px;">
          <span class="field-label">Preços por mercado (R$)</span>
          ${state.markets
            .map((m) => {
              const val = existingProduct && existingProduct.prices ? existingProduct.prices[m.id] : null;
              return `
                <div style="display:grid;grid-template-columns:1fr 120px;align-items:center;gap:8px;">
                  <label for="prod-price-${escapeHtml(m.id)}" style="font-size:13px;font-weight:600;">${escapeHtml(m.name)}</label>
                  <input id="prod-price-${escapeHtml(m.id)}" data-market-price="${escapeHtml(m.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" placeholder="0,00" value="${val != null ? formatPriceInput(val) : ''}" />
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="sheet-actions">
          ${isEdit ? '<button type="button" class="btn btn-danger" id="btn-delete-prod">Excluir</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">${isEdit ? 'Salvar produto' : 'Adicionar produto'}</button>
        </div>
      </form>
      `,
      (container) => {
        const nameInput = container.querySelector('#prod-name-input');
        setTimeout(() => nameInput && nameInput.focus(), 50);

        const delBtn = container.querySelector('#btn-delete-prod');
        if (delBtn && isEdit) {
          delBtn.addEventListener('click', () => {
            state.comparedProducts = state.comparedProducts.filter((p) => p.id !== existingProduct.id);
            saveState();
            closeSheet();
            renderMercados();
            showToast('Produto removido');
          });
        }

        container.querySelector('#product-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          if (!name) return;
          const packageLabel = container.querySelector('#prod-pkg-input').value.trim();
          const qtyParsed = parseBRNumber(container.querySelector('#prod-qty-input').value);
          const qty = qtyParsed != null && qtyParsed >= 1 ? Math.round(qtyParsed) : 1;
          const prices = {};
          container.querySelectorAll('[data-market-price]').forEach((input) => {
            const val = parseBRNumber(input.value);
            if (val != null && val > 0) {
              prices[input.dataset.marketPrice] = val;
            }
          });

          if (isEdit) {
            existingProduct.name = name;
            existingProduct.packageLabel = packageLabel;
            existingProduct.qty = qty;
            existingProduct.category = inferCategory(name);
            existingProduct.prices = prices;
            showToast('Produto atualizado');
          } else {
            state.comparedProducts.unshift({
              id: makeId('prod'),
              name,
              packageLabel,
              category: inferCategory(name),
              qty,
              prices,
            });
            showToast('Produto adicionado');
          }
          saveState();
          closeSheet();
          renderMercados();
        });
      }
    );
  }

  // ---------- TAB 3: CALCULADORA ----------

  let latestCalcResult = null;

  function renderCalcChromeAndOptions() {
    const mode = CALC_MODES[state.calc.mode] || CALC_MODES.peso;

    // Segmented mode selector
    els.calcModeSelector.innerHTML = Object.values(CALC_MODES)
      .map(
        (m) =>
          `<button type="button" role="tab" aria-selected="${m.id === mode.id ? 'true' : 'false'}" class="seg-btn ${m.id === mode.id ? 'is-active' : ''}" data-calc-mode="${m.id}">${escapeHtml(m.label)}</button>`
      )
      .join('');

    // Presets & clear
    els.calcPresets.innerHTML =
      CALC_PRESETS.map(
        (preset) => `<button type="button" class="pill" data-calc-preset="${preset.id}">${escapeHtml(preset.label)}</button>`
      ).join('') +
      `<button type="button" class="pill" data-action="calc-clear">Limpar</button>`;

    // Option cards — rebuilt ONLY on mode change, add/remove, preset, or clear
    const canRemove = state.calc.options.length > 2;
    els.calcOptions.innerHTML = state.calc.options
      .map((opt, idx) => {
        const unitOptions = mode.units
          .map((u) => `<option value="${u.id}" ${opt.unit === u.id ? 'selected' : ''}>${u.label}</option>`)
          .join('');

        return `
          <div class="card card-tight" data-calc-card="${escapeHtml(opt.id)}">
            <div class="calc-option-header">
              <input type="text" class="calc-label-input" data-calc-field="label" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.label)}" placeholder="Opção ${String.fromCharCode(65 + idx)}" aria-label="Nome da opção ${idx + 1}" />
              <span class="badge badge-neutral tabular-nums" data-calc-badge="${escapeHtml(opt.id)}">—</span>
              ${
                canRemove
                  ? `<button type="button" class="btn-ghost" data-action="calc-remove-opt" data-opt-id="${escapeHtml(opt.id)}" aria-label="Remover opção" style="min-height:32px;padding:0 8px;">×</button>`
                  : ''
              }
            </div>
            <div class="calc-fields-grid">
              <div>
                <label class="field-label" for="packs-${escapeHtml(opt.id)}">Emb. (×)</label>
                <input id="packs-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="numeric" data-calc-field="packs" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.packs)}" placeholder="1" />
              </div>
              <div>
                <label class="field-label" for="qty-${escapeHtml(opt.id)}">Quantidade</label>
                <input id="qty-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" data-calc-field="qty" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.qty)}" placeholder="Ex.: 500" />
              </div>
              <div>
                <label class="field-label" for="unit-${escapeHtml(opt.id)}">Unid.</label>
                <select id="unit-${escapeHtml(opt.id)}" class="select-field input-sm" data-calc-field="unit" data-opt-id="${escapeHtml(opt.id)}">${unitOptions}</select>
              </div>
            </div>
            <div class="calc-price-row">
              <label class="field-label" for="price-${escapeHtml(opt.id)}">Valor total da embalagem/pack (R$)</label>
              <input id="price-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" data-calc-field="price" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.price)}" placeholder="Ex.: 22,50" />
            </div>
          </div>
        `;
      })
      .join('');

    els.btnAddCalcOption.style.display = state.calc.options.length >= 5 ? 'none' : 'inline-flex';
  }

  function updateCalcLiveResults() {
    const result = computeCostBenefit(state.calc.mode, state.calc.options);
    latestCalcResult = result;

    // Update inline badges without touching any <input>
    for (const opt of state.calc.options) {
      const badge = els.calcOptions.querySelector(`[data-calc-badge="${opt.id}"]`);
      if (!badge) continue;
      const found = result.ranked.find((r) => r.id === opt.id);
      if (!found) {
        badge.textContent = '—';
        badge.className = 'badge badge-neutral tabular-nums';
      } else if (found.isWinner && result.status === 'winner') {
        badge.textContent = `${formatUnitPrice(found.unitPrice)}/${found.baseUnit}`;
        badge.className = 'badge badge-success tabular-nums';
      } else {
        badge.textContent = `${formatUnitPrice(found.unitPrice)}/${found.baseUnit}`;
        badge.className = 'badge badge-neutral tabular-nums';
      }
    }

    if (result.status === 'incomplete') {
      els.calcResults.innerHTML = `
        <div class="card card-tight" style="text-align:center;">
          <p style="margin:0;font-size:13px;" class="text-muted">Preencha <strong>quantidade</strong> e <strong>valor</strong> em pelo menos 2 opções para comparar.</p>
        </div>
      `;
      return;
    }

    const maxUnitPrice = result.priciest ? result.priciest.unitPrice : 0;

    if (result.status === 'tie') {
      const sample = result.ranked[0];
      els.calcResults.innerHTML = `
        <div class="card">
          <p class="summary-label">Resultado</p>
          <p style="margin:2px 0 0;font-size:17px;font-weight:700;">Empate no custo-benefício</p>
          <p style="margin:4px 0 0;font-size:13px;" class="text-muted tabular-nums">Todas as opções saem por ${formatUnitPrice(sample.unitPrice)} / ${sample.baseUnit}</p>
        </div>
      `;
      return;
    }

    const winner = result.winners[0];
    const winnerLabel =
      result.winners.length > 1
        ? result.winners.map((w) => w.label).join(' e ')
        : winner.label;

    const savingsLine = result.runnerUp
      ? `Economia de <strong>${formatNumberBR(result.savingsVsRunnerUpPct, 1)}%</strong> vs ${escapeHtml(result.runnerUp.label)} (${formatUnitPrice(result.savingsVsRunnerUpPerBase)} a menos por ${result.mode.baseUnit})`
      : '';

    const rankedRows = result.ranked
      .map((item) => {
        const barPct = maxUnitPrice > 0 ? Math.max(12, Math.round((item.unitPrice / maxUnitPrice) * 100)) : 100;
        const totalLabel =
          item.packs > 1
            ? `${formatNumberBR(item.packs, 0)}×${formatNumberBR(item.qty, 2)} ${item.unit} = ${formatNumberBR(item.totalBaseQty, 2)} ${item.baseUnit}`
            : `${formatNumberBR(item.totalBaseQty, 2)} ${item.baseUnit} total`;
        const secondaryText =
          item.secondaryPrice != null
            ? ` · ${formatUnitPrice(item.secondaryPrice)}/${item.secondaryLabel}`
            : '';

        return `
          <div class="calc-rank-item">
            <div class="calc-rank-top">
              <span style="font-weight:650;">${escapeHtml(item.label)} ${item.isWinner ? '<span class="badge badge-success">Melhor</span>' : ''}</span>
              <strong class="tabular-nums ${item.isWinner ? 'text-success' : ''}">${formatUnitPrice(item.unitPrice)} / ${item.baseUnit}</strong>
            </div>
            <div class="market-bar-track">
              <div class="market-bar-fill ${item.isWinner ? 'is-best' : ''}" style="width: ${barPct}%"></div>
            </div>
            <div class="calc-rank-sub tabular-nums">
              <span>${totalLabel}${secondaryText}</span>
              <span>${item.isWinner ? 'Mais econômica' : `+${formatNumberBR(item.extraCostPct, 1)}% mais caro`}</span>
            </div>
          </div>
        `;
      })
      .join('');

    els.calcResults.innerHTML = `
      <div class="card card-accent-success">
        <p class="summary-label text-success">Melhor custo-benefício</p>
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:18px;">${escapeHtml(winnerLabel)}</strong>
          <span class="summary-value-lg tabular-nums text-success">${formatUnitPrice(winner.unitPrice)}<span style="font-size:13px;font-weight:600;">/${winner.baseUnit}</span></span>
        </div>
        <p style="margin:4px 0 0;font-size:12px;" class="tabular-nums">${savingsLine}</p>
        <div class="calc-rank-list">${rankedRows}</div>
        <button type="button" class="btn btn-primary btn-block" style="margin-top:12px;" data-action="calc-add-winner">
          Adicionar vencedor à Lista
        </button>
      </div>
    `;
  }

  // ---------- App Menu ----------

  function openAppMenuSheet() {
    const totals = computeShoppingTotals(state.shoppingList, state.budget);
    openSheet(
      'Opções',
      `
      <div class="form-stack">
        <div class="card card-tight" style="background-color:var(--content);">
          <p class="summary-label">Resumo atual</p>
          <p style="margin:2px 0 0;font-size:13px;" class="tabular-nums">
            ${totals.totalCount} itens na lista · ${state.markets.length} mercados · ${state.comparedProducts.length} produtos comparados
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-block" id="menu-copy-list">Copiar lista de compras</button>
        <button type="button" class="btn btn-secondary btn-block" id="menu-reset-demo">Restaurar dados de exemplo</button>
        <button type="button" class="btn btn-danger btn-block" id="menu-clear-list">Esvaziar lista de compras</button>
      </div>
      `,
      (container) => {
        container.querySelector('#menu-copy-list').addEventListener('click', async () => {
          const lines = state.shoppingList.map((i) => {
            const check = i.checked ? '[x]' : '[ ]';
            const price = i.unitPrice != null ? ` - ${formatBRL(i.unitPrice)}` : '';
            return `${check} ${i.name} (${formatNumberBR(i.qty, 2)} ${i.unit})${price}`;
          });
          const text = 'Mercado Fácil — Lista de Compras\n' + lines.join('\n');
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              showToast('Lista copiada!');
            } else {
              showToast('Cópia não suportada neste navegador');
            }
          } catch (_) {
            showToast('Não foi possível copiar');
          }
          closeSheet();
        });

        container.querySelector('#menu-reset-demo').addEventListener('click', () => {
          state = createSeedState();
          saveState();
          closeSheet();
          setActiveTab(state.activeTab);
          showToast('Exemplos restaurados');
        });

        container.querySelector('#menu-clear-list').addEventListener('click', () => {
          state.shoppingList = [];
          saveState();
          closeSheet();
          renderLista();
          showToast('Lista esvaziada');
        });
      }
    );
  }

  // ---------- Event Wiring ----------

  els.navTabs.forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  els.btnAppMenu.addEventListener('click', openAppMenuSheet);
  els.sheetClose.addEventListener('click', closeSheet);
  els.sheetBackdrop.addEventListener('click', (e) => {
    if (e.target === els.sheetBackdrop) closeSheet();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.sheetBackdrop.classList.contains('is-open')) {
      closeSheet();
    }
  });

  // Lista events
  els.quickAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.quickAddInput.value.trim();
    if (!name) return;
    const hint = findBestMarketHint(name);
    state.shoppingList.unshift({
      id: makeId('item'),
      name,
      category: inferCategory(name),
      qty: 1,
      unit: 'un',
      unitPrice: hint ? hint.price : null,
      checked: false,
    });
    els.quickAddInput.value = '';
    saveState();
    renderLista();
    showToast(hint ? `Adicionado (menor preço: ${formatBRL(hint.price)})` : 'Item adicionado à lista');
  });

  els.btnNewItemSheet.addEventListener('click', () => openItemSheet(null));

  els.panelLista.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-lista-filter]');
    if (filterBtn) {
      state.listaFilter = filterBtn.dataset.listaFilter;
      saveState();
      renderLista();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;

    if (action === 'edit-budget') return openBudgetSheet();
    if (action === 'toggle-checked') {
      state.checkedExpanded = !state.checkedExpanded;
      saveState();
      renderLista();
      return;
    }
    if (action === 'uncheck-all') {
      state.shoppingList.forEach((i) => (i.checked = false));
      saveState();
      renderLista();
      showToast('Todos os itens desmarcados');
      return;
    }
    if (action === 'clear-checked') {
      state.shoppingList = state.shoppingList.filter((i) => !i.checked);
      saveState();
      renderLista();
      showToast('Itens marcados removidos');
      return;
    }

    const item = state.shoppingList.find((i) => i.id === id);
    if (!item) return;

    if (action === 'toggle-item') {
      item.checked = !item.checked;
      saveState();
      renderLista();
    } else if (action === 'qty-inc') {
      const step = item.unit === 'kg' || item.unit === 'L' ? 0.5 : 1;
      item.qty = Math.round((Number(item.qty) + step) * 100) / 100;
      saveState();
      renderLista();
    } else if (action === 'qty-dec') {
      const step = item.unit === 'kg' || item.unit === 'L' ? 0.5 : 1;
      const next = Math.round((Number(item.qty) - step) * 100) / 100;
      item.qty = Math.max(step, next);
      saveState();
      renderLista();
    } else if (action === 'edit-item-price') {
      openQuickPriceSheet(item.id);
    } else if (action === 'edit-item') {
      openItemSheet(item);
    }
  });

  // Mercados events
  els.btnManageMarkets.addEventListener('click', openManageMarketsSheet);
  els.btnAddProduct.addEventListener('click', () => openProductSheet(null));
  els.marketsSearch.value = state.marketsSearch || '';
  els.marketsSearch.addEventListener('input', () => {
    state.marketsSearch = els.marketsSearch.value;
    renderMercados();
  });

  els.panelMercados.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-markets-filter]');
    if (filterBtn) {
      state.marketsFilter = filterBtn.dataset.marketsFilter;
      renderMercados();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'add-market') return openMarketSheet(null);
    if (action === 'edit-market') {
      const market = state.markets.find((m) => m.id === actionEl.dataset.id);
      if (market) openMarketSheet(market);
      return;
    }
    if (action === 'edit-market-price') {
      openMarketPriceSheet(actionEl.dataset.productId, actionEl.dataset.marketId);
      return;
    }
    if (action === 'edit-product') {
      const product = state.comparedProducts.find((p) => p.id === actionEl.dataset.id);
      if (product) openProductSheet(product);
      return;
    }
    if (action === 'prod-qty-inc') {
      const product = state.comparedProducts.find((p) => p.id === actionEl.dataset.id);
      if (product) {
        product.qty = (Number(product.qty) || 1) + 1;
        saveState();
        renderMercados();
      }
      return;
    }
    if (action === 'prod-qty-dec') {
      const product = state.comparedProducts.find((p) => p.id === actionEl.dataset.id);
      if (product) {
        product.qty = Math.max(1, (Number(product.qty) || 1) - 1);
        saveState();
        renderMercados();
      }
      return;
    }
    if (action === 'send-to-list') {
      const product = state.comparedProducts.find((p) => p.id === actionEl.dataset.id);
      if (!product) return;
      const comparison = computeMarketComparison(state.markets, state.comparedProducts);
      const detail = comparison.productDetails[product.id];
      const fullName = product.packageLabel ? `${product.name} (${product.packageLabel})` : product.name;
      addOrUpdateShoppingItemFromExternal({
        name: fullName,
        qty: product.qty || 1,
        unit: 'un',
        unitPrice: detail ? detail.minPrice : null,
        category: product.category || inferCategory(product.name),
      });
    }
  });

  // Calculator events (DOM-stable on input!)
  els.panelCalc.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-calc-mode]');
    if (modeBtn) {
      const newModeId = modeBtn.dataset.calcMode;
      if (CALC_MODES[newModeId] && state.calc.mode !== newModeId) {
        state.calc.mode = newModeId;
        const defaultUnit = CALC_MODES[newModeId].defaultUnit;
        state.calc.options.forEach((opt) => {
          opt.unit = defaultUnit;
        });
        saveState();
        renderCalcChromeAndOptions();
        updateCalcLiveResults();
      }
      return;
    }

    const presetBtn = e.target.closest('[data-calc-preset]');
    if (presetBtn) {
      const preset = CALC_PRESETS.find((p) => p.id === presetBtn.dataset.calcPreset);
      if (preset) {
        state.calc.mode = preset.mode;
        state.calc.options = preset.options.map((o, idx) => ({
          ...o,
          id: 'opt_' + idx + '_' + Date.now().toString(36),
        }));
        saveState();
        renderCalcChromeAndOptions();
        updateCalcLiveResults();
        showToast('Exemplo carregado');
      }
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'calc-clear') {
      const defaultUnit = (CALC_MODES[state.calc.mode] || CALC_MODES.peso).defaultUnit;
      state.calc.options = [
        { id: makeId('opt'), label: 'Opção A', packs: '1', qty: '', unit: defaultUnit, price: '' },
        { id: makeId('opt'), label: 'Opção B', packs: '1', qty: '', unit: defaultUnit, price: '' },
      ];
      saveState();
      renderCalcChromeAndOptions();
      updateCalcLiveResults();
      return;
    }

    if (action === 'calc-remove-opt' && state.calc.options.length > 2) {
      const optId = actionEl.dataset.optId;
      state.calc.options = state.calc.options.filter((o) => o.id !== optId);
      saveState();
      renderCalcChromeAndOptions();
      updateCalcLiveResults();
      return;
    }

    if (action === 'calc-add-winner' && latestCalcResult && latestCalcResult.winners.length > 0) {
      const w = latestCalcResult.winners[0];
      const sizeText =
        w.packs > 1
          ? `${formatNumberBR(w.packs, 0)}×${formatNumberBR(w.qty, 2)} ${w.unit}`
          : `${formatNumberBR(w.qty, 2)} ${w.unit}`;
      addOrUpdateShoppingItemFromExternal({
        name: `${w.label} (${sizeText})`,
        qty: 1,
        unit: 'un',
        unitPrice: w.price,
        category: inferCategory(w.label),
      });
    }
  });

  els.btnAddCalcOption.addEventListener('click', () => {
    if (state.calc.options.length >= 5) return;
    const mode = CALC_MODES[state.calc.mode] || CALC_MODES.peso;
    const nextLetter = String.fromCharCode(65 + state.calc.options.length);
    state.calc.options.push({
      id: makeId('opt'),
      label: 'Opção ' + nextLetter,
      packs: '1',
      qty: '',
      unit: mode.defaultUnit,
      price: '',
    });
    saveState();
    renderCalcChromeAndOptions();
    updateCalcLiveResults();
  });

  // Update ONLY state + results/badges during input to preserve mobile keyboard focus
  function handleCalcFieldChange(e) {
    const fieldEl = e.target.closest('[data-calc-field]');
    if (!fieldEl) return;
    const opt = state.calc.options.find((o) => o.id === fieldEl.dataset.optId);
    if (!opt) return;
    opt[fieldEl.dataset.calcField] = fieldEl.value;
    saveState();
    updateCalcLiveResults();
  }

  els.calcOptions.addEventListener('input', handleCalcFieldChange);
  els.calcOptions.addEventListener('change', handleCalcFieldChange);

  // Register offline Service Worker on HTTP/HTTPS origins
  if ('serviceWorker' in navigator && /^https?:$/.test(root.location.protocol)) {
    root.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initial render
  setActiveTab(state.activeTab);
})(typeof window !== 'undefined' ? window : globalThis);
