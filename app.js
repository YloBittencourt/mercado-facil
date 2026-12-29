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

  const STOPWORDS = new Set([
    'de', 'da', 'do', 'dos', 'das', 'com', 'sem', 'para', 'por', 'em', 'e', 'a', 'o', 'as', 'os',
    'tipo', 'un', 'kg', 'g', 'gr', 'l', 'lt', 'ml', 'pct', 'pacote', 'cx', 'caixa', 'unid',
    'lata', 'garrafa', 'fardo',
  ]);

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
    promo: {
      id: 'promo',
      label: 'Promoção',
      baseUnit: 'un',
      units: [{ id: 'un', label: 'un', factor: 1 }],
      defaultUnit: 'un',
      secondary: null,
    },
    uso: {
      id: 'uso',
      label: 'Rendimento',
      baseUnit: 'uso',
      units: [
        { id: 'uso', label: 'uso', factor: 1 },
        { id: 'lav', label: 'lav.', factor: 1 },
        { id: 'dose', label: 'dose', factor: 1 },
        { id: 'folha', label: 'folha', factor: 1 },
      ],
      defaultUnit: 'lav',
      secondary: { label: '10 usos', factor: 10 },
    },
  };

  const PROMO_TYPES = [
    { id: 'normal', label: 'Preço normal' },
    { id: 'leve_pague', label: 'Leve X Pague Y' },
    { id: 'desc_segunda', label: '% off na 2ª un.' },
    { id: 'desc_pct', label: 'Desconto (%)' },
  ];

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
    {
      id: 'promo-3x2',
      label: 'Leve 3 Pague 2 vs 50% na 2ª',
      mode: 'promo',
      options: [
        { id: 'opt-a', label: 'Leve 3 Pague 2', promoType: 'leve_pague', takeQty: '3', payQty: '2', discountPct: '', price: '10,00', packs: '1', qty: '1', unit: 'un' },
        { id: 'opt-b', label: '50% na 2ª un.', promoType: 'desc_segunda', takeQty: '2', payQty: '2', discountPct: '50', price: '10,00', packs: '1', qty: '1', unit: 'un' },
        { id: 'opt-c', label: 'Unidade normal', promoType: 'normal', takeQty: '1', payQty: '1', discountPct: '', price: '10,00', packs: '1', qty: '1', unit: 'un' },
      ],
    },
    {
      id: 'sabao-uso',
      label: 'Sabão 30 vs 50 lavagens',
      mode: 'uso',
      options: [
        { id: 'opt-a', label: 'Frasco 30 lav.', packs: '1', qty: '30', unit: 'lav', price: '29,90' },
        { id: 'opt-b', label: 'Refil 50 lav.', packs: '1', qty: '50', unit: 'lav', price: '44,90' },
      ],
    },
  ];

  const LIST_TEMPLATES = [
    {
      id: 'em_branco',
      label: 'Lista em branco',
      items: [],
    },
    {
      id: 'basico_mes',
      label: 'Básico do mês',
      items: [
        { name: 'Arroz Tipo 1 (5 kg)', category: 'Mercearia', qty: 1, unit: 'pct' },
        { name: 'Feijão Carioca (1 kg)', category: 'Mercearia', qty: 2, unit: 'pct' },
        { name: 'Óleo de Soja (900 ml)', category: 'Mercearia', qty: 2, unit: 'un' },
        { name: 'Açúcar Refinado (1 kg)', category: 'Mercearia', qty: 1, unit: 'pct' },
        { name: 'Café Torrado (500 g)', category: 'Mercearia', qty: 1, unit: 'pct' },
        { name: 'Macarrão Espaguete (500 g)', category: 'Mercearia', qty: 2, unit: 'pct' },
        { name: 'Leite Integral (1 L)', category: 'Laticínios', qty: 6, unit: 'L' },
        { name: 'Detergente Neutro', category: 'Limpeza', qty: 2, unit: 'un' },
        { name: 'Sabão em Pó', category: 'Limpeza', qty: 1, unit: 'pct' },
        { name: 'Papel Higiênico (12 rolos)', category: 'Higiene', qty: 1, unit: 'pct' },
      ],
    },
    {
      id: 'feira_hortifruti',
      label: 'Feira da semana',
      items: [
        { name: 'Banana Prata', category: 'Hortifruti', qty: 1.5, unit: 'kg' },
        { name: 'Tomate Italiano', category: 'Hortifruti', qty: 1, unit: 'kg' },
        { name: 'Cebola', category: 'Hortifruti', qty: 1, unit: 'kg' },
        { name: 'Alho', category: 'Hortifruti', qty: 200, unit: 'g' },
        { name: 'Batata Inglesa', category: 'Hortifruti', qty: 1.5, unit: 'kg' },
        { name: 'Alface Crespa', category: 'Hortifruti', qty: 1, unit: 'un' },
        { name: 'Limão Taiti', category: 'Hortifruti', qty: 0.5, unit: 'kg' },
        { name: 'Ovos Brancos (12 un)', category: 'Carnes e Frios', qty: 1, unit: 'un' },
      ],
    },
    {
      id: 'churrasco',
      label: 'Churrasco',
      items: [
        { name: 'Picanha ou Contra-filé', category: 'Carnes e Frios', qty: 2, unit: 'kg' },
        { name: 'Linguiça Toscana', category: 'Carnes e Frios', qty: 1, unit: 'kg' },
        { name: 'Coração de Frango', category: 'Carnes e Frios', qty: 1, unit: 'kg' },
        { name: 'Pão de Alho', category: 'Padaria', qty: 2, unit: 'pct' },
        { name: 'Queijo Coalho', category: 'Laticínios', qty: 1, unit: 'pct' },
        { name: 'Sal Grosso', category: 'Mercearia', qty: 1, unit: 'pct' },
        { name: 'Carvão Vegetal (4 kg)', category: 'Outros', qty: 1, unit: 'pct' },
        { name: 'Refrigerante (2 L)', category: 'Bebidas', qty: 2, unit: 'L' },
        { name: 'Gelo (5 kg)', category: 'Bebidas', qty: 1, unit: 'pct' },
      ],
    },
  ];

  // ---------- Pure Helpers (exported for Node tests) ----------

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

  function stripPackageSuffix(name) {
    return String(name || '').replace(/\([^)]*\)/g, ' ').trim();
  }

  function extractProductTokens(value) {
    const cleaned = normalizeText(stripPackageSuffix(value));
    if (!cleaned) return [];
    const seen = new Set();
    const tokens = [];
    for (const part of cleaned.split(' ')) {
      if (part.length < 2) continue;
      if (/^\d+$/.test(part)) continue;
      if (STOPWORDS.has(part)) continue;
      if (!seen.has(part)) {
        seen.add(part);
        tokens.push(part);
      }
    }
    return tokens;
  }

  function inferUnitFromPackage(packageLabel) {
    const pkg = String(packageLabel || '').trim();
    if (!pkg) return 'un';
    if (/^1\s*l(itro)?$/i.test(pkg)) return 'L';
    if (/(kg|g|gr|pct|pacote|fardo|saco)/i.test(pkg)) return 'pct';
    return 'un';
  }

  function inferCategory(name) {
    const n = normalizeText(name);
    if (!n) return 'Outros';
    if (/(agua|suco|refrigerante|refri|cerveja|vinho|energetico|cha|isotonic|gelo)/.test(n)) {
      return 'Bebidas';
    }
    if (/(banana|maca|tomate|cebola|alho|batata|cenoura|alface|laranja|limao|uva|mamao|abacate|fruta|legume|verdura|cheiro verde|brocolis|pepino)/.test(n)) {
      return 'Hortifruti';
    }
    if (/(leite|queijo|manteiga|margarina|iogurte|requeijao|creme de leite|leite condensado|nata)/.test(n)) {
      return 'Laticínios';
    }
    if (/(carne|frango|peixe|linguica|bacon|presunto|peito de peru|ovo|ovos|bife|moida|salsicha|picanha|contra file|coracao)/.test(n)) {
      return 'Carnes e Frios';
    }
    if (/(pao|bolo|biscoito|bolacha|torrada|croissant|broa|tapioca)/.test(n)) {
      return 'Padaria';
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
    const isEstimatedOverBudget = hasBudget && !isOverBudget && estimatedTotal > parsedBudget;
    const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
    const budgetPct = hasBudget ? Math.min(100, Math.round((checkedTotal / parsedBudget) * 100)) : 0;
    const budgetEstimatedPct = hasBudget ? Math.min(100, Math.round((estimatedTotal / parsedBudget) * 100)) : 0;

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
      isEstimatedOverBudget,
      budgetPct,
      budgetEstimatedPct,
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

  function matchTokenScore(itemName, candidateName, minRatio) {
    const normA = normalizeText(stripPackageSuffix(itemName));
    const normB = normalizeText(stripPackageSuffix(candidateName));
    if (!normA || !normB) return null;
    if (normA === normB) {
      return { exact: true, matchedCount: 999, ratio: 1 };
    }
    const iTokens = extractProductTokens(itemName);
    const pTokens = extractProductTokens(candidateName);
    if (iTokens.length === 0 || pTokens.length === 0) return null;

    const iSet = new Set(iTokens);
    const allPresent = pTokens.every((t) => iSet.has(t));
    if (!allPresent) return null;

    const ratio = pTokens.length / iTokens.length;
    if (ratio < minRatio) return null;
    return { exact: false, matchedCount: pTokens.length, ratio };
  }

  function findBestMarketHint(itemName, markets, comparedProducts, precomputedComparison) {
    const mList = Array.isArray(markets) ? markets : [];
    const pList = Array.isArray(comparedProducts) ? comparedProducts : [];
    if (!itemName || mList.length === 0 || pList.length === 0) return null;

    const comparison = precomputedComparison || computeMarketComparison(mList, pList);
    let bestProduct = null;
    let bestScore = null;

    for (const p of pList) {
      const score = matchTokenScore(itemName, p.name, 0.6);
      if (!score) continue;
      const detail = comparison.productDetails[p.id];
      if (!detail || detail.minPrice == null || detail.bestMarketIds.length === 0) continue;

      if (
        !bestScore ||
        (score.exact && !bestScore.exact) ||
        (score.exact === bestScore.exact && score.matchedCount > bestScore.matchedCount) ||
        (score.exact === bestScore.exact && score.matchedCount === bestScore.matchedCount && score.ratio > bestScore.ratio)
      ) {
        bestScore = score;
        bestProduct = { p, detail };
      }
    }

    if (!bestProduct) return null;
    const market = mList.find((m) => m.id === bestProduct.detail.bestMarketIds[0]);
    if (!market) return null;
    return {
      productId: bestProduct.p.id,
      productName: bestProduct.p.name,
      price: bestProduct.detail.minPrice,
      marketName: market.name,
      marketId: market.id,
    };
  }

  function findLastPaidPrice(itemName, purchaseHistory) {
    const history = Array.isArray(purchaseHistory) ? purchaseHistory : [];
    if (!itemName || history.length === 0) return null;

    const sorted = history.slice().sort((a, b) => {
      const ta = Date.parse(a.dateIso || '') || 0;
      const tb = Date.parse(b.dateIso || '') || 0;
      return tb - ta;
    });

    for (const entry of sorted) {
      const items = Array.isArray(entry.items) ? entry.items : [];
      for (const hItem of items) {
        const price = parseBRNumber(hItem.unitPrice);
        if (price == null || price <= 0) continue;
        if (matchTokenScore(itemName, hItem.name, 0.7)) {
          return {
            price,
            dateIso: entry.dateIso || '',
            marketName: entry.marketName || '',
          };
        }
      }
    }
    return null;
  }

  function parseBulkListText(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return [];

    let lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 1 && /;|,(?!\d)/.test(lines[0])) {
      lines = lines[0]
        .split(/;|,(?!\d)/)
        .map((l) => l.trim())
        .filter(Boolean);
    }

    const UNIT_MAP = {
      kg: 'kg',
      g: 'g',
      gr: 'g',
      l: 'L',
      lt: 'L',
      ml: 'ml',
      pct: 'pct',
      pacote: 'pct',
      un: 'un',
      unid: 'un',
      x: 'un',
      '×': 'un',
    };

    const parsed = [];
    for (let line of lines) {
      // Skip obvious header lines like "Mercado Fácil — Lista de Compras"
      if (/^mercado\s+f[aá]cil\b/i.test(line)) continue;

      // Strip leading bullets, checkboxes, emojis, numbering
      line = line.replace(/^(?:[-*•–+]|✅|☑️?|⬜|☐|\[\s*[xX]?\s*\]|\d+[.)](?!\d))\s*/u, '').trim();
      if (!line) continue;

      // Extract trailing price: "R$ 19,90", "- 19,90", "= 19.90", or standalone "19,90" at end
      let unitPrice = null;
      const priceMatch = line.match(/(?:[-–=:]\s*)?(?:R\$\s*)(\d+(?:[.,]\d{1,2})?)\s*$/i)
        || line.match(/(?:[-–=:]\s+)(\d+(?:[.,]\d{1,2})?)\s*$/)
        || line.match(/\s+(\d+[.,]\d{2})\s*$/);
      if (priceMatch) {
        const val = parseBRNumber(priceMatch[1]);
        if (val != null && val >= 0) {
          unitPrice = val;
          line = line.slice(0, priceMatch.index).trim();
        }
      }

      // Extract leading quantity + optional unit: "2 kg arroz", "4L leite", "1,5 kg banana", "3x ovos", "2 detergente"
      let qty = 1;
      let unit = 'un';
      const qtyUnitMatch = line.match(/^(\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l|ml|pct|pacote|unid|un|x|×)(?:\s+|$)(.+)$/i);
      if (qtyUnitMatch) {
        const q = parseBRNumber(qtyUnitMatch[1]);
        if (q != null && q > 0) qty = q;
        unit = UNIT_MAP[qtyUnitMatch[2].toLowerCase()] || 'un';
        line = qtyUnitMatch[3].trim();
      } else {
        const qtyOnlyMatch = line.match(/^(\d+(?:[.,]\d+)?)\s+(?!(?:kg|g|l|ml|pct)\b)(.+)$/i);
        if (qtyOnlyMatch) {
          const q = parseBRNumber(qtyOnlyMatch[1]);
          if (q != null && q > 0) {
            qty = q;
            line = qtyOnlyMatch[2].trim();
          }
        }
      }

      // Clean trailing punctuation
      line = line.replace(/[-–:,;]+$/, '').trim();
      if (!line) continue;

      parsed.push({
        name: line,
        qty,
        unit,
        unitPrice,
        category: inferCategory(line),
      });
    }

    return parsed;
  }

  function formatShoppingListForShare(listObj, totals) {
    const items = Array.isArray(listObj && listObj.items) ? listObj.items : [];
    const listName = (listObj && listObj.name) || 'Lista de Compras';
    const computedTotals = totals || computeShoppingTotals(items, listObj && listObj.budget);

    const lines = [`🛒 Mercado Fácil — ${listName}`, ''];

    if (items.length === 0) {
      lines.push('(Lista vazia)');
      return lines.join('\n');
    }

    for (const cat of CATEGORIES) {
      const catItems = items.filter((i) => i.category === cat);
      if (catItems.length === 0) continue;
      lines.push(`• ${cat.toUpperCase()}`);
      for (const item of catItems) {
        const check = item.checked ? '✅' : '⬜';
        const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
        const price = parseBRNumber(item.unitPrice);
        const priceText = price != null && price >= 0 ? ` — ${formatBRL(price)}` : '';
        lines.push(`${check} ${item.name} (${formatNumberBR(qty, 2)} ${item.unit || 'un'})${priceText}`);
      }
      lines.push('');
    }

    lines.push(`No carrinho: ${formatBRL(computedTotals.checkedTotal)} (${computedTotals.checkedCount}/${computedTotals.totalCount})`);
    lines.push(`Total estimado: ${formatBRL(computedTotals.estimatedTotal)}`);
    if (computedTotals.budget != null) {
      lines.push(`Orçamento: ${formatBRL(computedTotals.budget)}`);
    }

    return lines.join('\n').trim();
  }

  function computeCostBenefit(modeId, options) {
    const mode = CALC_MODES[modeId] || CALC_MODES.peso;
    const unitMap = {};
    for (const u of mode.units) unitMap[u.id] = u;

    const evaluated = [];
    for (let i = 0; i < (options || []).length; i++) {
      const opt = options[i];
      const label = (opt.label || '').trim() || 'Opção ' + String.fromCharCode(65 + i);
      const price = parseBRNumber(opt.price);
      if (price == null || price <= 0) continue;

      if (mode.id === 'promo') {
        const promoType = opt.promoType || 'normal';
        let totalUnits = 1;
        let effectiveTotalPrice = price;
        let promoSummary = 'Preço normal';

        if (promoType === 'leve_pague') {
          const takeRaw = parseBRNumber(opt.takeQty);
          const payRaw = parseBRNumber(opt.payQty);
          const takeQty = takeRaw != null && takeRaw >= 1 ? takeRaw : null;
          const payQty = payRaw != null && payRaw > 0 ? payRaw : null;
          if (!takeQty || !payQty || takeQty < payQty) continue;
          totalUnits = takeQty;
          effectiveTotalPrice = price * payQty;
          promoSummary = `Leve ${formatNumberBR(takeQty, 0)} pague ${formatNumberBR(payQty, 0)} (${formatBRL(effectiveTotalPrice)})`;
        } else if (promoType === 'desc_segunda') {
          const discRaw = parseBRNumber(opt.discountPct);
          const disc = discRaw != null ? Math.min(100, Math.max(0, discRaw)) : null;
          if (disc == null) continue;
          totalUnits = 2;
          effectiveTotalPrice = price + price * (1 - disc / 100);
          promoSummary = `${formatNumberBR(disc, 0)}% off na 2ª un. (${formatBRL(effectiveTotalPrice)})`;
        } else if (promoType === 'desc_pct') {
          const discRaw = parseBRNumber(opt.discountPct);
          const disc = discRaw != null ? Math.min(99.9, Math.max(0, discRaw)) : null;
          if (disc == null) continue;
          totalUnits = 1;
          effectiveTotalPrice = price * (1 - disc / 100);
          promoSummary = `${formatNumberBR(disc, 0)}% de desconto`;
        }

        const unitPrice = effectiveTotalPrice / totalUnits;
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) continue;

        evaluated.push({
          id: opt.id,
          label,
          promoType,
          promoSummary,
          packs: 1,
          qty: totalUnits,
          unit: 'un',
          price: effectiveTotalPrice,
          rawUnitPrice: price,
          totalBaseQty: totalUnits,
          baseUnit: mode.baseUnit,
          unitPrice,
          secondaryPrice: null,
          secondaryLabel: null,
        });
        continue;
      }

      const packsRaw = parseBRNumber(opt.packs);
      const packs = packsRaw != null && packsRaw > 0 ? packsRaw : 1;
      const qty = parseBRNumber(opt.qty);
      const unitObj = unitMap[opt.unit] || mode.units[0];

      if (qty == null || qty <= 0) continue;

      const totalBaseQty = packs * qty * unitObj.factor;
      if (!Number.isFinite(totalBaseQty) || totalBaseQty <= 0) continue;

      const unitPrice = price / totalBaseQty;
      const secondaryPrice = mode.secondary ? unitPrice * mode.secondary.factor : null;

      evaluated.push({
        id: opt.id,
        label,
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
    const defaultItems = [
      { id: 'i1', name: 'Arroz Tipo 1 (5 kg)', category: 'Mercearia', qty: 1, unit: 'pct', unitPrice: 24.9, checked: true },
      { id: 'i2', name: 'Leite Integral (1 L)', category: 'Laticínios', qty: 4, unit: 'L', unitPrice: 4.79, checked: true },
      { id: 'i3', name: 'Banana Prata', category: 'Hortifruti', qty: 1.5, unit: 'kg', unitPrice: 6.99, checked: true },
      { id: 'i4', name: 'Feijão Carioca (1 kg)', category: 'Mercearia', qty: 2, unit: 'pct', unitPrice: 6.99, checked: false },
      { id: 'i5', name: 'Café Torrado (500 g)', category: 'Mercearia', qty: 1, unit: 'pct', unitPrice: 19.9, checked: false },
      { id: 'i6', name: 'Tomate Italiano', category: 'Hortifruti', qty: 1, unit: 'kg', unitPrice: 8.5, checked: false },
      { id: 'i7', name: 'Peito de Frango', category: 'Carnes e Frios', qty: 1, unit: 'kg', unitPrice: 21.9, checked: false },
      { id: 'i8', name: 'Detergente Neutro', category: 'Limpeza', qty: 2, unit: 'un', unitPrice: null, checked: false },
    ];
    const defaultList = {
      id: 'list_default',
      name: 'Compra do mês',
      budget: 250,
      items: defaultItems,
    };
    return {
      activeTab: 'inicio',
      homeMigrated: true,
      theme: 'auto',
      listaSearch: '',
      listaFilter: 'all',
      checkedExpanded: true,
      marketsFilter: 'all',
      marketsSearch: '',
      activeListId: defaultList.id,
      lists: [defaultList],
      budget: defaultList.budget,
      shoppingList: defaultList.items,
      purchaseHistory: [],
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
      calc: {
        mode: 'peso',
        options: [
          { id: 'opt-a', label: 'Opção A', packs: '1', qty: '250', unit: 'g', price: '11,90' },
          { id: 'opt-b', label: 'Opção B', packs: '1', qty: '500', unit: 'g', price: '22,50' },
        ],
      },
    };
  }

  function migrateState(parsed) {
    const seed = createSeedState();
    if (!parsed || typeof parsed !== 'object') return seed;

    const merged = {
      ...seed,
      ...parsed,
      markets: Array.isArray(parsed.markets) ? parsed.markets : seed.markets,
      comparedProducts: Array.isArray(parsed.comparedProducts) ? parsed.comparedProducts : seed.comparedProducts,
      purchaseHistory: Array.isArray(parsed.purchaseHistory) ? parsed.purchaseHistory : [],
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'auto' ? parsed.theme : 'auto',
      listaSearch: typeof parsed.listaSearch === 'string' ? parsed.listaSearch : '',
      calc:
        parsed.calc && Array.isArray(parsed.calc.options) && parsed.calc.options.length >= 2
          ? {
              mode: CALC_MODES[parsed.calc.mode] ? parsed.calc.mode : 'peso',
              options: parsed.calc.options,
            }
          : seed.calc,
    };

    // Migrate legacy single shoppingList + budget into lists[]
    if (Array.isArray(parsed.lists) && parsed.lists.length > 0) {
      merged.lists = parsed.lists.map((l, idx) => ({
        id: l && l.id ? String(l.id) : 'list_' + idx,
        name: l && l.name ? String(l.name) : `Lista ${idx + 1}`,
        budget: l && l.budget !== undefined ? l.budget : null,
        items: l && Array.isArray(l.items) ? l.items : [],
      }));
    } else {
      const legacyItems = Array.isArray(parsed.shoppingList) ? parsed.shoppingList : seed.lists[0].items;
      const legacyBudget = parsed.budget !== undefined ? parsed.budget : seed.lists[0].budget;
      merged.lists = [
        {
          id: 'list_default',
          name: 'Compra do mês',
          budget: legacyBudget,
          items: legacyItems,
        },
      ];
      merged.activeListId = 'list_default';
    }

    const active = merged.lists.find((l) => l.id === merged.activeListId) || merged.lists[0];
    merged.activeListId = active.id;
    merged.shoppingList = active.items;
    merged.budget = active.budget;

    if (!parsed.homeMigrated) {
      merged.activeTab = 'inicio';
      merged.homeMigrated = true;
    }
    return merged;
  }

  const exportedApi = {
    STORAGE_KEY,
    CATEGORIES,
    SHOPPING_UNITS,
    CALC_MODES,
    PROMO_TYPES,
    CALC_PRESETS,
    LIST_TEMPLATES,
    escapeHtml,
    parseBRNumber,
    formatBRL,
    formatUnitPrice,
    formatNumberBR,
    formatPriceInput,
    normalizeText,
    extractProductTokens,
    inferUnitFromPackage,
    inferCategory,
    computeShoppingTotals,
    computeMarketComparison,
    findBestMarketHint,
    findLastPaidPrice,
    parseBulkListText,
    formatShoppingListForShare,
    computeCostBenefit,
    createSeedState,
    migrateState,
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
      return migrateState(JSON.parse(raw));
    } catch (_) {
      return createSeedState();
    }
  }

  function getActiveList() {
    if (!Array.isArray(state.lists) || state.lists.length === 0) {
      state.lists = [{ id: 'list_default', name: 'Compra do mês', budget: null, items: [] }];
      state.activeListId = 'list_default';
    }
    let active = state.lists.find((l) => l.id === state.activeListId);
    if (!active) {
      active = state.lists[0];
      state.activeListId = active.id;
    }
    return active;
  }

  function syncActiveListMirrors() {
    const active = getActiveList();
    state.shoppingList = active.items;
    state.budget = active.budget;
  }

  function setActiveList(listId) {
    const target = state.lists.find((l) => l.id === listId);
    if (!target) return;
    state.activeListId = target.id;
    state.listaFilter = 'all';
    syncActiveListMirrors();
    saveState();
    renderActiveTab();
  }

  function cloneStateSnapshot() {
    syncActiveListMirrors();
    return JSON.stringify(state);
  }

  function restoreSnapshot(snapJson) {
    try {
      state = migrateState(JSON.parse(snapJson));
      saveState();
      applyTheme(state.theme);
      setActiveTab(state.activeTab);
    } catch (_) {
      // Ignore malformed snapshot
    }
  }

  function saveState() {
    try {
      syncActiveListMirrors();
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota or sandbox restrictions
    }
  }

  let state = loadState();
  syncActiveListMirrors();
  let toastTimer = null;
  let lastFocusedEl = null;
  let wakeLockSentinel = null;
  let wakeLockDesired = false;

  const els = {
    appShell: document.getElementById('app-shell'),
    headerSubtitle: document.getElementById('header-subtitle'),
    btnWakeLock: document.getElementById('btn-wake-lock'),
    btnAppMenu: document.getElementById('btn-app-menu'),
    navTabs: Array.from(document.querySelectorAll('.nav-tab')),
    navListaBadge: document.getElementById('nav-lista-badge'),
    panelInicio: document.getElementById('panel-inicio'),
    homeQuickAddForm: document.getElementById('home-quick-add-form'),
    homeQuickAddInput: document.getElementById('home-quick-add-input'),
    homeSuggestions: document.getElementById('home-suggestions'),
    homeSummary: document.getElementById('home-summary'),
    homeMarketHighlight: document.getElementById('home-market-highlight'),
    homeShortcuts: document.getElementById('home-shortcuts'),
    homeAisles: document.getElementById('home-aisles'),
    homePendingPreview: document.getElementById('home-pending-preview'),
    panelLista: document.getElementById('panel-lista'),
    listaSwitcher: document.getElementById('lista-switcher'),
    listaSummary: document.getElementById('lista-summary'),
    quickAddForm: document.getElementById('quick-add-form'),
    quickAddInput: document.getElementById('quick-add-input'),
    btnNewItemSheet: document.getElementById('btn-new-item-sheet'),
    listaSearch: document.getElementById('lista-search'),
    btnListaSearchClear: document.getElementById('btn-lista-search-clear'),
    listaFilters: document.getElementById('lista-filters'),
    listaContent: document.getElementById('lista-content'),
    panelMercados: document.getElementById('panel-mercados'),
    marketsStrip: document.getElementById('markets-strip'),
    btnManageMarkets: document.getElementById('btn-manage-markets'),
    marketsSummary: document.getElementById('markets-summary'),
    marketsSearch: document.getElementById('markets-search'),
    btnAddProduct: document.getElementById('btn-add-product'),
    marketsFilterStrip: document.getElementById('markets-filter-strip'),
    marketsProducts: document.getElementById('markets-products'),
    panelCalc: document.getElementById('panel-calc'),
    calcModeSelector: document.getElementById('calc-mode-selector'),
    calcPresets: document.getElementById('calc-presets'),
    calcResults: document.getElementById('calc-results'),
    calcOptions: document.getElementById('calc-options'),
    btnAddCalcOption: document.getElementById('btn-add-calc-option'),
    sheetBackdrop: document.getElementById('sheet-backdrop'),
    sheetPanel: document.getElementById('sheet-panel'),
    sheetTitle: document.getElementById('sheet-title'),
    sheetBody: document.getElementById('sheet-body'),
    sheetClose: document.getElementById('sheet-close'),
    toast: document.getElementById('toast'),
  };

  // ---------- Theme & Wake Lock (Modo Mercado) ----------

  function applyTheme(theme) {
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.dataset.theme = theme;
    } else {
      delete document.documentElement.dataset.theme;
    }
  }

  applyTheme(state.theme);

  function updateWakeLockUI(active) {
    if (!els.btnWakeLock) return;
    els.btnWakeLock.classList.toggle('is-active', active);
    els.btnWakeLock.setAttribute('aria-pressed', active ? 'true' : 'false');
    els.btnWakeLock.title = active ? 'Modo Mercado ativo (tela acesa)' : 'Modo Mercado (tela acesa)';
  }

  async function toggleWakeLock() {
    if (!('wakeLock' in navigator)) {
      showToast('Tela sempre acesa não suportada neste navegador');
      return;
    }
    if (wakeLockSentinel) {
      wakeLockDesired = false;
      try {
        await wakeLockSentinel.release();
      } catch (_) {}
      wakeLockSentinel = null;
      updateWakeLockUI(false);
      showToast('Modo Mercado desativado');
      return;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockDesired = true;
      updateWakeLockUI(true);
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
        if (!wakeLockDesired) updateWakeLockUI(false);
      });
      showToast('Modo Mercado ativo: tela permanecerá acesa');
    } catch (_) {
      wakeLockDesired = false;
      updateWakeLockUI(false);
      showToast('Não foi possível manter a tela acesa');
    }
  }

  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && wakeLockDesired && !wakeLockSentinel && 'wakeLock' in navigator) {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        updateWakeLockUI(true);
      } catch (_) {}
    }
  });

  // ---------- Visual Metadata ----------

  const STORE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.6-4.5A2 2 0 0 1 6.5 3h11a2 2 0 0 1 1.9 1.5L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/></svg>';

  const CART_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 10.6a2 2 0 0 0 2 1.4h7.8a2 2 0 0 0 2-1.5L21 7H6.2"/></svg>';

  const CALC_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8"/><path d="M8 12h2M14 12h2M8 16h2M14 16h2"/></svg>';

  const LIST_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4.5"/></svg>';

  const GEAR_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';

  const CHECK_ICON_MINI =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  const ALERT_ICON_MINI =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>';

  const CATEGORY_META = {
    Hortifruti: {
      slug: 'hortifruti',
      shortLabel: 'Hortifruti',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    },
    Mercearia: {
      slug: 'mercearia',
      shortLabel: 'Mercearia',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    },
    'Laticínios': {
      slug: 'laticinios',
      shortLabel: 'Laticínios',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8"/><path d="M9 2v3l-3 4v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9l-3-4V2"/><path d="M6 13h12"/></svg>',
    },
    'Carnes e Frios': {
      slug: 'carnes',
      shortLabel: 'Carnes',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12.5" cy="8.5" r="2.5"/><path d="M12.5 2a6.5 6.5 0 0 0-6.22 4.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3A6.5 6.5 0 0 0 12.5 2Z"/><path d="m18.5 6 2.19 4.5a6.48 6.48 0 0 1 .31 2 6.49 6.49 0 0 1-2.6 5.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/></svg>',
    },
    Bebidas: {
      slug: 'bebidas',
      shortLabel: 'Bebidas',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8"/><path d="M5 8h14"/><path d="M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/><path d="m12 8 1-6h2"/></svg>',
    },
    Padaria: {
      slug: 'padaria',
      shortLabel: 'Padaria',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11a4 4 0 0 1-1-7.8A8 8 0 0 1 12 2a8 8 0 0 1 8 1.2A4 4 0 0 1 19 11v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7Z"/><path d="M9 7v2M15 7v2"/></svg>',
    },
    Limpeza: {
      slug: 'limpeza',
      shortLabel: 'Limpeza',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
    },
    Higiene: {
      slug: 'higiene',
      shortLabel: 'Higiene',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.7C12 2.7 6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11.3-6-11.3Z"/></svg>',
    },
    Outros: {
      slug: 'outros',
      shortLabel: 'Outros',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3 7l9 5 9-5-9-5Z"/><path d="m3 17 9 5 9-5"/><path d="m3 12 9 5 9-5"/></svg>',
    },
  };

  function getCategoryMeta(cat) {
    return CATEGORY_META[cat] || CATEGORY_META.Outros;
  }

  function showToast(msg, action) {
    if (!els.toast) return;
    els.toast.innerHTML = '';
    const textSpan = document.createElement('span');
    textSpan.className = 'toast-msg';
    textSpan.textContent = msg;
    els.toast.appendChild(textSpan);

    if (action && action.label && typeof action.onClick === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action-btn';
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        els.toast.classList.remove('is-visible');
        if (toastTimer) clearTimeout(toastTimer);
        action.onClick();
      });
      els.toast.appendChild(btn);
    }

    els.toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    const delay = action ? 5000 : 2500;
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, delay);
  }

  // ---------- Modal / Bottom Sheet with Focus Trap ----------

  function openSheet(title, bodyHtml, onReady) {
    lastFocusedEl = document.activeElement;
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
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      try {
        lastFocusedEl.focus();
      } catch (_) {}
    }
    lastFocusedEl = null;
  }

  function openConfirmSheet({ title, message, confirmLabel, onConfirm }) {
    openSheet(
      title || 'Confirmar ação',
      `
      <div class="form-stack">
        <div class="confirm-danger-box">${escapeHtml(message)}</div>
        <div class="sheet-actions">
          <button type="button" class="btn btn-secondary" id="confirm-cancel" style="flex:1;">Cancelar</button>
          <button type="button" class="btn btn-danger" id="confirm-accept" style="flex:1;">${escapeHtml(confirmLabel || 'Confirmar')}</button>
        </div>
      </div>
      `,
      (container) => {
        container.querySelector('#confirm-cancel').addEventListener('click', closeSheet);
        container.querySelector('#confirm-accept').addEventListener('click', () => {
          closeSheet();
          if (typeof onConfirm === 'function') onConfirm();
        });
      }
    );
  }

  function getBestMarketHint(itemName, precomputedComparison) {
    return findBestMarketHint(itemName, state.markets, state.comparedProducts, precomputedComparison);
  }

  // ---------- Navigation ----------

  const TAB_SUBTITLES = {
    inicio: 'Suas compras mais inteligentes',
    lista: 'Lista de compras',
    mercados: 'Comparador de mercados',
    calc: 'Calculadora de custo-benefício',
  };

  function renderActiveTab() {
    syncActiveListMirrors();
    updateNavBadge();
    if (state.activeTab === 'inicio') renderInicio();
    else if (state.activeTab === 'lista') renderLista();
    else if (state.activeTab === 'mercados') renderMercados();
    else if (state.activeTab === 'calc') {
      renderCalcChromeAndOptions();
      updateCalcLiveResults();
    }
  }

  function setActiveTab(tabId) {
    if (!TAB_SUBTITLES[tabId]) tabId = 'inicio';
    state.activeTab = tabId;
    saveState();

    els.headerSubtitle.textContent = TAB_SUBTITLES[tabId];
    els.appShell.classList.toggle('is-tab-inicio', tabId === 'inicio');
    els.panelInicio.classList.toggle('is-active', tabId === 'inicio');
    els.panelLista.classList.toggle('is-active', tabId === 'lista');
    els.panelMercados.classList.toggle('is-active', tabId === 'mercados');
    els.panelCalc.classList.toggle('is-active', tabId === 'calc');

    for (const btn of els.navTabs) {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    }

    hideHomeSuggestions();
    renderActiveTab();
  }

  function updateNavBadge() {
    const activeList = getActiveList();
    const pending = activeList.items.filter((item) => !item.checked).length;
    els.navListaBadge.textContent = pending > 99 ? '99+' : String(pending);
    els.navListaBadge.classList.toggle('is-hidden', pending === 0);
  }

  function renderBudgetMeterHtml(totals) {
    if (totals.budget == null) return '';
    const fillClass = totals.isOverBudget ? 'is-over' : totals.isEstimatedOverBudget ? 'is-warn' : '';
    const estClass = totals.estimatedTotal > totals.budget ? 'is-over' : '';
    const label = totals.isOverBudget
      ? `Carrinho passou ${formatBRL(Math.abs(totals.budgetRemaining))}`
      : totals.isEstimatedOverBudget
      ? `Estimado passa ${formatBRL(Math.abs(totals.budgetEstimatedRemaining))}`
      : `Orçamento: ${totals.budgetPct}% no carrinho`;

    return `
      <div class="budget-meter-wrap">
        <div class="budget-meter-meta">
          <span>${label}</span>
          <span class="tabular-nums">${formatBRL(totals.checkedTotal)} / ${formatBRL(totals.budget)}</span>
        </div>
        <div class="budget-meter-track">
          ${totals.budgetEstimatedPct > totals.budgetPct ? `<div class="budget-meter-est ${estClass}" style="width: ${totals.budgetEstimatedPct}%"></div>` : ''}
          <div class="budget-meter-fill ${fillClass}" style="width: ${totals.budgetPct}%"></div>
        </div>
      </div>
    `;
  }

  function renderBudgetPillHtml(totals) {
    if (totals.budget == null) {
      return '<span class="budget-pill is-empty">Definir orçamento</span>';
    }
    if (totals.isOverBudget) {
      return `<span class="budget-pill is-over tabular-nums">${ALERT_ICON_MINI}<span>Passou ${formatBRL(Math.abs(totals.budgetRemaining))} · ${formatBRL(totals.budget)}</span></span>`;
    }
    if (totals.isEstimatedOverBudget) {
      return `<span class="budget-pill is-warn tabular-nums">${ALERT_ICON_MINI}<span>Estimado passa ${formatBRL(Math.abs(totals.budgetEstimatedRemaining))} · ${formatBRL(totals.budget)}</span></span>`;
    }
    return `<span class="budget-pill is-ok tabular-nums">${CHECK_ICON_MINI}<span>Dentro do orçamento · ${formatBRL(totals.budget)}</span></span>`;
  }

  // ---------- TAB 0: INÍCIO ----------

  function renderInicio() {
    const activeList = getActiveList();
    const totals = computeShoppingTotals(activeList.items, activeList.budget);
    const comparison = computeMarketComparison(state.markets, state.comparedProducts);
    const pendingItems = activeList.items.filter((i) => !i.checked);

    const budgetBlock =
      totals.budget != null
        ? `<button type="button" class="text-right" data-action="edit-budget">
            <p class="summary-label">Orçamento</p>
            <p class="summary-value-md tabular-nums ${totals.isOverBudget ? 'text-error' : totals.isEstimatedOverBudget ? 'text-warning' : ''}">${formatBRL(totals.budget)}</p>
          </button>`
        : `<button type="button" class="text-right" data-action="edit-budget">
            <p class="summary-label">Orçamento</p>
            <p class="summary-value-md text-primary">Definir</p>
          </button>`;

    els.homeSummary.innerHTML = `
      <div class="section-row">
        <h2 class="home-summary-title">${CART_ICON_SVG}<span>Resumo da Compra</span></h2>
        <span class="active-list-chip" title="${escapeHtml(activeList.name)}">${escapeHtml(activeList.name)}</span>
      </div>
      <div class="summary-grid">
        <div>
          <p class="summary-label">No carrinho</p>
          <p class="summary-value-lg tabular-nums ${totals.isOverBudget ? 'text-error' : ''}">${formatBRL(totals.checkedTotal)}</p>
        </div>
        ${budgetBlock}
      </div>
      <div class="progress-wrap" style="margin-top:0;">
        <div class="progress-meta">
          <span>${totals.checkedCount} de ${totals.totalCount} itens no carrinho</span>
          <span class="tabular-nums">${totals.progressPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${totals.isOverBudget ? 'is-over' : ''}" style="width: ${totals.progressPct}%"></div>
        </div>
      </div>
      ${renderBudgetMeterHtml(totals)}
      <div class="home-summary-footer">
        <span class="home-summary-count tabular-nums">Estimado: ${formatBRL(totals.estimatedTotal)}</span>
        <button type="button" class="btn btn-primary btn-sm" data-go-tab="lista">Abrir lista →</button>
      </div>
    `;

    // 2. Cartaz de Oferta — Melhor mercado hoje
    if (comparison.bestSingleMarket != null) {
      const best = comparison.bestSingleMarket;
      const savingsSub =
        comparison.savingsVsHighest > 0
          ? `Total ${formatBRL(best.total)} · Economize ${formatBRL(comparison.savingsVsHighest)} (${formatNumberBR(comparison.savingsVsHighestPct, 0)}%)`
          : `Total ${formatBRL(best.total)} · ${best.pricedCount}/${comparison.totalProducts} itens comparados`;
      els.homeMarketHighlight.innerHTML = `
        <div class="home-promo-card">
          <span class="promo-sticker">Mais barato hoje</span>
          <p class="home-promo-title">${escapeHtml(best.name)} vence na sua cesta</p>
          <p class="home-promo-sub tabular-nums">${savingsSub}</p>
          <button type="button" class="btn-promo-white" data-go-tab="mercados">Comparar</button>
        </div>
      `;
    } else {
      els.homeMarketHighlight.innerHTML = `
        <div class="home-promo-card">
          <span class="promo-sticker">Compare preços</span>
          <p class="home-promo-title">Descubra onde sai mais barato</p>
          <p class="home-promo-sub">Cadastre os preços dos seus mercados para ver a economia real.</p>
          <button type="button" class="btn-promo-white" data-go-tab="mercados">Abrir mercados</button>
        </div>
      `;
    }

    // 3. Atalhos rápidos
    const pendingLabel =
      totals.pendingCount === 0
        ? 'Tudo pronto'
        : totals.pendingCount === 1
        ? '1 faltando'
        : `${totals.pendingCount} faltando`;
    const marketsLabel = state.markets.length === 1 ? '1 salvo' : `${state.markets.length} salvos`;

    els.homeShortcuts.innerHTML = `
      <button type="button" class="shortcut-tile is-orange" data-go-tab="lista">
        <span class="shortcut-icon">${LIST_ICON_SVG}</span>
        <span class="shortcut-title">Lista</span>
        <span class="shortcut-sub">${escapeHtml(pendingLabel)}</span>
      </button>
      <button type="button" class="shortcut-tile is-green" data-go-tab="mercados">
        <span class="shortcut-icon">${STORE_ICON_SVG}</span>
        <span class="shortcut-title">Mercados</span>
        <span class="shortcut-sub">${escapeHtml(marketsLabel)}</span>
      </button>
      <button type="button" class="shortcut-tile is-purple" data-go-tab="calc">
        <span class="shortcut-icon">${CALC_ICON_SVG}</span>
        <span class="shortcut-title">Calculadora</span>
        <span class="shortcut-sub">Rende mais</span>
      </button>
    `;

    // 4. Corredores
    const countByCat = {};
    for (const item of activeList.items) {
      if (!item.checked) {
        countByCat[item.category] = (countByCat[item.category] || 0) + 1;
      }
    }
    const orderedCats = [...CATEGORIES].sort((a, b) => {
      const hasA = activeList.items.some((i) => i.category === a) ? 1 : 0;
      const hasB = activeList.items.some((i) => i.category === b) ? 1 : 0;
      return hasB - hasA;
    });

    els.homeAisles.innerHTML = orderedCats
      .map((cat) => {
        const meta = getCategoryMeta(cat);
        const pendingCatCount = countByCat[cat] || 0;
        return `
          <button type="button" class="aisle-pill cat-${meta.slug}" data-go-aisle="${escapeHtml(cat)}">
            ${meta.iconSvg}
            <span>${escapeHtml(meta.shortLabel)}</span>
            ${pendingCatCount > 0 ? `<span class="aisle-pill-count tabular-nums">${pendingCatCount}</span>` : ''}
          </button>
        `;
      })
      .join('');

    // 5. Prévia — Faltam na lista (até 4 itens)
    if (pendingItems.length === 0) {
      els.homePendingPreview.innerHTML = `
        <div class="card card-tight empty-state">
          <p style="margin-bottom:8px;">${activeList.items.length === 0 ? 'Sua lista ainda está vazia. Use a barra acima para começar!' : 'Tudo no carrinho! Boas compras!'}</p>
          <button type="button" class="btn btn-soft-primary btn-sm" data-go-tab="lista">Abrir lista</button>
        </div>
      `;
    } else {
      const preview = pendingItems.slice(0, 4);
      els.homePendingPreview.innerHTML = `
        <div class="home-pending-card">
          ${preview
            .map((item) => {
              const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
              const price = parseBRNumber(item.unitPrice);
              const hasPrice = price != null && price >= 0;
              return `
                <div class="home-pending-row">
                  <button type="button" class="check-btn" role="checkbox" aria-checked="false" aria-label="Marcar ${escapeHtml(item.name)}" data-action="toggle-item" data-id="${escapeHtml(item.id)}">
                    <span class="check-box"></span>
                  </button>
                  <button type="button" class="home-pending-info" data-action="edit-item" data-id="${escapeHtml(item.id)}">
                    <span class="home-pending-name">${escapeHtml(item.name)}</span>
                    <span class="home-pending-meta tabular-nums">${formatNumberBR(qty, 2)} ${escapeHtml(item.unit || 'un')} · ${escapeHtml(item.category)}</span>
                  </button>
                  <button type="button" class="price-pill tabular-nums ${hasPrice ? '' : 'is-empty'}" data-action="edit-item-price" data-id="${escapeHtml(item.id)}">
                    ${hasPrice ? formatBRL(price) : '+ Preço'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }
  }

  // ---------- Smart Autocomplete on Início ----------

  let activeSuggestions = [];

  function hideHomeSuggestions() {
    activeSuggestions = [];
    if (els.homeSuggestions) {
      els.homeSuggestions.classList.add('is-hidden');
      els.homeSuggestions.innerHTML = '';
    }
    if (els.homeQuickAddInput) {
      els.homeQuickAddInput.setAttribute('aria-expanded', 'false');
    }
  }

  function buildHomeSuggestions(queryRaw) {
    const q = normalizeText(queryRaw);
    if (q.length < 2) return [];

    const activeList = getActiveList();
    const comparison = computeMarketComparison(state.markets, state.comparedProducts);
    const seenKeys = new Set();
    const results = [];

    // 1. Existing items in active list
    for (const item of activeList.items) {
      const norm = normalizeText(item.name);
      if (!norm.includes(q)) continue;
      seenKeys.add(norm);
      results.push({
        type: 'list',
        id: item.id,
        name: item.name,
        checked: item.checked,
        category: item.category,
        price: parseBRNumber(item.unitPrice),
        sourceLabel: item.checked ? 'No carrinho' : 'Já na lista',
        sourceClass: 'is-list',
        sub: item.checked ? 'Toque para voltar para Faltam' : 'Toque para +1 na quantidade',
      });
      if (results.length >= 3) break;
    }

    // 2. Compared products in Mercados
    for (const p of state.comparedProducts) {
      if (results.length >= 5) break;
      const fullName = p.packageLabel ? `${p.name} (${p.packageLabel})` : p.name;
      const norm = normalizeText(fullName);
      const normBase = normalizeText(p.name);
      if (!norm.includes(q) && !normBase.includes(q)) continue;
      if (seenKeys.has(norm) || seenKeys.has(normBase)) continue;
      seenKeys.add(norm);
      const detail = comparison.productDetails[p.id];
      const market =
        detail && detail.bestMarketIds.length > 0
          ? state.markets.find((m) => m.id === detail.bestMarketIds[0])
          : null;
      results.push({
        type: 'market',
        name: fullName,
        qty: 1,
        unit: inferUnitFromPackage(p.packageLabel),
        category: p.category || inferCategory(p.name),
        price: detail && detail.minPrice != null ? detail.minPrice : null,
        sourceLabel: 'Mercados',
        sourceClass: 'is-market',
        sub: market ? `Menor no ${market.name}` : 'Produto comparado',
      });
    }

    // 3. Past items from purchaseHistory
    for (const entry of state.purchaseHistory.slice().reverse()) {
      if (results.length >= 5) break;
      for (const hItem of entry.items || []) {
        if (results.length >= 5) break;
        const norm = normalizeText(hItem.name);
        if (!norm.includes(q) || seenKeys.has(norm)) continue;
        seenKeys.add(norm);
        results.push({
          type: 'history',
          name: hItem.name,
          qty: 1,
          unit: hItem.unit || 'un',
          category: hItem.category || inferCategory(hItem.name),
          price: parseBRNumber(hItem.unitPrice),
          sourceLabel: 'Histórico',
          sourceClass: 'is-history',
          sub: entry.marketName ? `Última vez: ${entry.marketName}` : 'Compra anterior',
        });
      }
    }

    return results.slice(0, 5);
  }

  function renderHomeSuggestions(queryRaw) {
    activeSuggestions = buildHomeSuggestions(queryRaw);
    if (activeSuggestions.length === 0) {
      hideHomeSuggestions();
      return;
    }

    els.homeSuggestions.innerHTML = activeSuggestions
      .map((s, idx) => {
        const priceHtml =
          s.price != null && s.price >= 0
            ? `<span class="price-pill tabular-nums" style="min-height:26px;padding:0 8px;font-size:11px;">${formatBRL(s.price)}</span>`
            : '';
        return `
          <button type="button" class="suggestion-row" role="option" data-suggestion-idx="${idx}">
            <span class="suggestion-main">
              <span class="suggestion-title">${escapeHtml(s.name)}</span>
              <span class="suggestion-sub">${escapeHtml(s.sub)}</span>
            </span>
            <span class="suggestion-right">
              <span class="suggestion-source ${s.sourceClass}">${escapeHtml(s.sourceLabel)}</span>
              ${priceHtml}
            </span>
          </button>
        `;
      })
      .join('');
    els.homeSuggestions.classList.remove('is-hidden');
    els.homeQuickAddInput.setAttribute('aria-expanded', 'true');
  }

  function addQuickItemAvoidingDuplicate(nameRaw, source) {
    const name = String(nameRaw || '').trim();
    if (!name) return;
    const activeList = getActiveList();
    const norm = normalizeText(name);
    const existing = activeList.items.find((i) => normalizeText(i.name) === norm);

    if (existing) {
      if (existing.checked) {
        existing.checked = false;
        showToast(`"${existing.name}" voltou para Faltam`);
      } else {
        const step = existing.unit === 'kg' || existing.unit === 'L' ? 0.5 : 1;
        existing.qty = Math.round((Number(existing.qty) + step) * 100) / 100;
        showToast(`Quantidade de "${existing.name}" aumentada (${formatNumberBR(existing.qty, 2)} ${existing.unit})`);
      }
      saveState();
      renderActiveTab();
      if (source === 'inicio' && els.homeQuickAddInput) els.homeQuickAddInput.value = '';
      if (source === 'lista' && els.quickAddInput) els.quickAddInput.value = '';
      return;
    }

    const hint = getBestMarketHint(name);
    activeList.items.unshift({
      id: makeId('item'),
      name,
      category: inferCategory(name),
      qty: 1,
      unit: 'un',
      unitPrice: hint ? hint.price : null,
      checked: false,
    });
    saveState();
    renderActiveTab();
    showToast(hint ? `Adicionado (menor preço: ${formatBRL(hint.price)} · ${hint.marketName})` : 'Item adicionado à lista');
    if (source === 'inicio' && els.homeQuickAddInput) els.homeQuickAddInput.value = '';
    if (source === 'lista' && els.quickAddInput) els.quickAddInput.value = '';
  }

  // ---------- TAB 1: LISTA ----------

  function renderLista() {
    const activeList = getActiveList();
    syncActiveListMirrors();
    updateNavBadge();
    const totals = computeShoppingTotals(activeList.items, activeList.budget);
    const marketComparison = computeMarketComparison(state.markets, state.comparedProducts);

    // Multi-list switcher
    els.listaSwitcher.innerHTML =
      state.lists
        .map((l) => {
          const isActive = l.id === activeList.id;
          return `
            <button type="button" class="list-pill ${isActive ? 'is-active' : ''}" data-select-list="${escapeHtml(l.id)}">
              <span>${escapeHtml(l.name)}</span>
              <span class="list-pill-count tabular-nums">(${l.items.length})</span>
            </button>
          `;
        })
        .join('') +
      `<button type="button" class="list-gear-btn" data-action="edit-active-list" aria-label="Configurar lista atual" title="Configurar lista">${GEAR_ICON_SVG}</button>` +
      `<button type="button" class="pill pill-add" data-action="new-list">+ Lista</button>`;

    els.listaSummary.innerHTML = `
      <div class="summary-grid">
        <div>
          <p class="summary-label">No carrinho</p>
          <p class="summary-value-lg tabular-nums ${totals.isOverBudget ? 'text-error' : ''}">${formatBRL(totals.checkedTotal)}</p>
        </div>
        <div class="text-right">
          <p class="summary-label">Total estimado</p>
          <p class="summary-value-md tabular-nums ${totals.isEstimatedOverBudget ? 'text-warning' : 'text-muted'}">${formatBRL(totals.estimatedTotal)}</p>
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
      ${renderBudgetMeterHtml(totals)}
      <button type="button" class="budget-row" data-action="edit-budget">
        ${renderBudgetPillHtml(totals)}
      </button>
      <div class="summary-quick-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-action="share-list">Compartilhar</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="bulk-paste">Colar lista</button>
        ${totals.checkedCount > 0 ? '<button type="button" class="btn btn-primary btn-sm" data-action="finish-purchase">Finalizar compra</button>' : ''}
      </div>
    `;

    // Sync search input value safely without stealing focus
    if (els.listaSearch && els.listaSearch.value !== (state.listaSearch || '')) {
      els.listaSearch.value = state.listaSearch || '';
    }
    if (els.btnListaSearchClear) {
      els.btnListaSearchClear.classList.toggle('is-hidden', !(state.listaSearch || '').trim());
    }

    // Filter pills
    const activeCats = [];
    for (const cat of CATEGORIES) {
      if (activeList.items.some((i) => i.category === cat)) {
        activeCats.push(cat);
      }
    }
    if (state.listaFilter.startsWith('cat:') && !activeCats.includes(state.listaFilter.slice(4))) {
      state.listaFilter = 'all';
    }

    const filterButtons = [
      { id: 'all', label: `Todos (${totals.totalCount})`, catSlug: null },
      { id: 'pending', label: `Faltam (${totals.pendingCount})`, catSlug: null },
      { id: 'checked', label: `No carrinho (${totals.checkedCount})`, catSlug: null },
      ...activeCats.map((cat) => ({ id: 'cat:' + cat, label: cat, catSlug: getCategoryMeta(cat).slug })),
    ];

    els.listaFilters.innerHTML = filterButtons
      .map(
        (f) =>
          `<button type="button" class="pill ${f.catSlug ? 'pill-cat cat-' + f.catSlug : ''} ${state.listaFilter === f.id ? 'is-active' : ''}" data-lista-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`
      )
      .join('');

    // Filtered items (status/category + live text search)
    const searchQuery = normalizeText(state.listaSearch || '');
    const filtered = activeList.items.filter((item) => {
      if (state.listaFilter === 'pending' && item.checked) return false;
      if (state.listaFilter === 'checked' && !item.checked) return false;
      if (state.listaFilter.startsWith('cat:') && item.category !== state.listaFilter.slice(4)) return false;
      if (searchQuery) {
        const hay = normalizeText(`${item.name} ${item.category}`);
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      els.listaContent.innerHTML = `
        <div class="card empty-state">
          <p>${
            activeList.items.length === 0
              ? 'Sua lista está vazia. Adicione um item acima ou use "Colar lista".'
              : 'Nenhum item encontrado com esse filtro ou busca.'
          }</p>
          ${
            state.listaFilter !== 'all' || searchQuery
              ? '<button type="button" class="btn btn-secondary" data-action="reset-lista-filters">Limpar filtros</button>'
              : ''
          }
        </div>
      `;
      return;
    }

    const pendingItems = filtered.filter((i) => !i.checked);
    const checkedItems = filtered.filter((i) => i.checked);

    let html = '';

    for (const cat of CATEGORIES) {
      const catItems = pendingItems.filter((i) => i.category === cat);
      if (catItems.length === 0) continue;
      const meta = getCategoryMeta(cat);
      html += `
        <div class="category-group">
          <div class="category-header cat-${meta.slug}">
            <span class="category-title-wrap">
              ${meta.iconSvg}
              <h2 class="category-title">${escapeHtml(cat)}</h2>
            </span>
            <span class="category-count tabular-nums">${catItems.length}</span>
          </div>
          <div class="item-list">
            ${catItems.map((i) => renderShoppingItemRow(i, marketComparison)).join('')}
          </div>
        </div>
      `;
    }

    if (checkedItems.length > 0) {
      const showItems = state.listaFilter === 'checked' || state.checkedExpanded || Boolean(searchQuery);
      html += `
        <div class="checked-wrap">
          <button type="button" class="checked-section-header" data-action="toggle-checked">
            <span>No carrinho (${checkedItems.length})</span>
            <span>${showItems ? 'Ocultar' : 'Mostrar'}</span>
          </button>
          ${
            showItems
              ? `
            <div class="category-group">
              <div class="item-list">
                ${checkedItems.map((i) => renderShoppingItemRow(i, marketComparison)).join('')}
              </div>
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

  function renderShoppingItemRow(item, marketComparison) {
    const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
    const price = parseBRNumber(item.unitPrice);
    const hasPrice = price != null && price >= 0;
    const hint = !item.checked ? getBestMarketHint(item.name, marketComparison) : null;
    const lastPaid = hasPrice ? findLastPaidPrice(item.name, state.purchaseHistory) : null;

    let deltaHtml = '';
    if (hasPrice && lastPaid && lastPaid.price > 0) {
      const diffPct = ((price - lastPaid.price) / lastPaid.price) * 100;
      if (diffPct <= -1) {
        deltaHtml = `<span class="item-delta-down tabular-nums">↓ ${formatNumberBR(Math.abs(diffPct), 0)}%</span>`;
      } else if (diffPct >= 1) {
        deltaHtml = `<span class="item-delta-up tabular-nums">↑ +${formatNumberBR(diffPct, 0)}%</span>`;
      }
    }

    const subtotalText =
      hasPrice && qty !== 1 ? `<span class="price-subtotal tabular-nums">${formatBRL(qty * price)}</span>` : '';

    return `
      <div class="item-row ${item.checked ? 'is-checked' : ''}" data-item-id="${escapeHtml(item.id)}">
        <button type="button" class="check-btn" role="checkbox" aria-checked="${item.checked ? 'true' : 'false'}" aria-label="Marcar ${escapeHtml(item.name)}" data-action="toggle-item" data-id="${escapeHtml(item.id)}">
          <span class="check-box">
            ${item.checked ? CHECK_ICON_MINI : ''}
          </span>
        </button>
        <div class="item-body">
          <div class="item-top">
            <button type="button" class="item-title-btn" data-action="edit-item" data-id="${escapeHtml(item.id)}">
              <span class="item-name">${escapeHtml(item.name)}</span>
              ${
                hint || deltaHtml
                  ? `<span class="item-price-deltas">
                      ${hint ? `<span class="item-hint tabular-nums">Menor: ${formatBRL(hint.price)} · ${escapeHtml(hint.marketName)}</span>` : ''}
                      ${deltaHtml}
                    </span>`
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

  // ---------- Multi-List Sheets ----------

  function openNewListSheet() {
    let selectedTpl = 'em_branco';
    openSheet(
      'Nova lista de compras',
      `
      <form id="new-list-form" class="form-stack">
        <div>
          <label class="field-label" for="new-list-name">Nome da lista</label>
          <input id="new-list-name" class="input-field" type="text" required placeholder="Ex.: Feira da semana, Churrasco" />
        </div>
        <div>
          <label class="field-label" for="new-list-budget">Orçamento (R$, opcional)</label>
          <input id="new-list-budget" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 150,00" />
        </div>
        <div>
          <span class="field-label">Começar com modelo</span>
          <div class="cat-picker" id="new-list-tpl-picker">
            ${LIST_TEMPLATES.map(
              (tpl) =>
                `<button type="button" class="pill ${tpl.id === selectedTpl ? 'is-active' : ''}" data-tpl-id="${tpl.id}">${escapeHtml(tpl.label)}${tpl.items.length ? ` (${tpl.items.length})` : ''}</button>`
            ).join('')}
          </div>
        </div>
        <div class="sheet-actions">
          <button type="submit" class="btn btn-primary" style="flex:1;">Criar lista</button>
        </div>
      </form>
      `,
      (container) => {
        const nameInput = container.querySelector('#new-list-name');
        setTimeout(() => nameInput && nameInput.focus(), 50);

        container.querySelector('#new-list-tpl-picker').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-tpl-id]');
          if (!btn) return;
          selectedTpl = btn.dataset.tplId;
          container.querySelectorAll('#new-list-tpl-picker .pill').forEach((p) => {
            p.classList.toggle('is-active', p.dataset.tplId === selectedTpl);
          });
          const tplObj = LIST_TEMPLATES.find((t) => t.id === selectedTpl);
          if (tplObj && tplObj.id !== 'em_branco' && !nameInput.value.trim()) {
            nameInput.value = tplObj.label;
          }
        });

        container.querySelector('#new-list-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          if (!name) return;
          const budgetRaw = container.querySelector('#new-list-budget').value.trim();
          const budgetParsed = budgetRaw ? parseBRNumber(budgetRaw) : null;
          const budget = budgetParsed != null && budgetParsed > 0 ? budgetParsed : null;
          const tplObj = LIST_TEMPLATES.find((t) => t.id === selectedTpl) || LIST_TEMPLATES[0];

          const items = tplObj.items.map((tItem) => {
            const hint = getBestMarketHint(tItem.name);
            return {
              id: makeId('item'),
              name: tItem.name,
              category: tItem.category || inferCategory(tItem.name),
              qty: tItem.qty || 1,
              unit: tItem.unit || 'un',
              unitPrice: hint ? hint.price : null,
              checked: false,
            };
          });

          const newList = {
            id: makeId('list'),
            name,
            budget,
            items,
          };
          state.lists.push(newList);
          closeSheet();
          setActiveList(newList.id);
          showToast(`Lista "${name}" criada`);
        });
      }
    );
  }

  function openListSettingsSheet() {
    const activeList = getActiveList();
    const canDelete = state.lists.length > 1;
    openSheet(
      'Configurar lista',
      `
      <form id="edit-list-form" class="form-stack">
        <div>
          <label class="field-label" for="edit-list-name">Nome da lista</label>
          <input id="edit-list-name" class="input-field" type="text" required value="${escapeHtml(activeList.name)}" />
        </div>
        <div class="sheet-actions">
          ${canDelete ? '<button type="button" class="btn btn-danger" id="btn-delete-list">Excluir lista</button>' : ''}
          <button type="submit" class="btn btn-primary" style="flex:1;">Salvar</button>
        </div>
      </form>
      `,
      (container) => {
        const nameInput = container.querySelector('#edit-list-name');
        setTimeout(() => nameInput && nameInput.focus(), 50);
        const delBtn = container.querySelector('#btn-delete-list');
        if (delBtn && canDelete) {
          delBtn.addEventListener('click', () => {
            const snap = cloneStateSnapshot();
            const removedName = activeList.name;
            state.lists = state.lists.filter((l) => l.id !== activeList.id);
            state.activeListId = state.lists[0].id;
            syncActiveListMirrors();
            saveState();
            closeSheet();
            renderActiveTab();
            showToast(`Lista "${removedName}" excluída`, {
              label: 'Desfazer',
              onClick: () => restoreSnapshot(snap),
            });
          });
        }
        container.querySelector('#edit-list-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = nameInput.value.trim();
          if (!name) return;
          activeList.name = name;
          saveState();
          closeSheet();
          renderActiveTab();
          showToast('Lista renomeada');
        });
      }
    );
  }

  // ---------- Share, Bulk Paste, Finish Purchase & History ----------

  async function shareActiveList() {
    const activeList = getActiveList();
    const totals = computeShoppingTotals(activeList.items, activeList.budget);
    const text = formatShoppingListForShare(activeList, totals);

    try {
      if (navigator.share) {
        await navigator.share({ title: `Mercado Fácil — ${activeList.name}`, text });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('Lista formatada copiada para colar no WhatsApp!');
      } else {
        showToast('Compartilhamento não suportado neste navegador');
      }
    } catch (_) {
      showToast('Não foi possível copiar a lista');
    }
  }

  function openBulkPasteSheet() {
    openSheet(
      'Colar lista em lote',
      `
      <form id="bulk-paste-form" class="form-stack">
        <p style="margin:0;font-size:13px;" class="text-muted">Cole itens do WhatsApp ou bloco de notas (um por linha ou separados por vírgula). Quantidades, unidades e preços são detectados automaticamente.</p>
        <textarea id="bulk-paste-input" class="textarea-field" placeholder="Ex.:&#10;- 2 kg Arroz Tipo 1 R$ 24,90&#10;4L Leite Integral&#10;Banana Prata 1,5 kg&#10;Detergente"></textarea>
        <p id="bulk-paste-preview" style="margin:0;font-size:12px;font-weight:700;" class="text-muted">0 itens detectados</p>
        <div class="sheet-actions">
          <button type="submit" class="btn btn-primary" style="flex:1;">Importar itens</button>
        </div>
      </form>
      `,
      (container) => {
        const textarea = container.querySelector('#bulk-paste-input');
        const preview = container.querySelector('#bulk-paste-preview');
        setTimeout(() => textarea && textarea.focus(), 50);

        const updateCount = () => {
          const items = parseBulkListText(textarea.value);
          preview.textContent = items.length === 1 ? '1 item detectado' : `${items.length} itens detectados`;
        };
        textarea.addEventListener('input', updateCount);

        container.querySelector('#bulk-paste-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const parsed = parseBulkListText(textarea.value);
          if (parsed.length === 0) {
            showToast('Cole pelo menos um item');
            return;
          }
          const snap = cloneStateSnapshot();
          const activeList = getActiveList();
          let added = 0;
          for (const item of parsed) {
            const hint = item.unitPrice == null ? getBestMarketHint(item.name) : null;
            activeList.items.unshift({
              id: makeId('item'),
              name: item.name,
              category: item.category,
              qty: item.qty,
              unit: item.unit,
              unitPrice: item.unitPrice != null ? item.unitPrice : hint ? hint.price : null,
              checked: false,
            });
            added += 1;
          }
          saveState();
          closeSheet();
          renderActiveTab();
          showToast(added === 1 ? '1 item importado' : `${added} itens importados`, {
            label: 'Desfazer',
            onClick: () => restoreSnapshot(snap),
          });
        });
      }
    );
  }

  function openFinishPurchaseSheet() {
    const activeList = getActiveList();
    const checkedItems = activeList.items.filter((i) => i.checked);
    if (checkedItems.length === 0) {
      showToast('Marque os itens colocados no carrinho primeiro');
      return;
    }
    const totals = computeShoppingTotals(activeList.items, activeList.budget);
    const marketOptions = state.markets
      .map((m) => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)}</option>`)
      .join('');

    openSheet(
      'Finalizar compra',
      `
      <form id="finish-purchase-form" class="form-stack">
        <div class="card card-tight" style="background-color:var(--success-soft);border-color:color-mix(in srgb, var(--success) 30%, transparent);">
          <p class="summary-label text-success">Total no carrinho</p>
          <p class="summary-value-lg tabular-nums text-success">${formatBRL(totals.checkedTotal)}</p>
          <p style="margin:2px 0 0;font-size:12px;" class="text-muted">${checkedItems.length} ${checkedItems.length === 1 ? 'item marcado' : 'itens marcados'}</p>
        </div>
        <div>
          <label class="field-label" for="finish-market-input">Supermercado</label>
          <input id="finish-market-input" class="input-field" list="finish-market-list" placeholder="Ex.: Atacadão, Assaí..." value="${state.markets[0] ? escapeHtml(state.markets[0].name) : ''}" />
          <datalist id="finish-market-list">${marketOptions}</datalist>
        </div>
        <label class="sheet-check-row">
          <input type="checkbox" id="finish-sync-markets" checked />
          <span>Atualizar preços correspondentes em Mercados</span>
        </label>
        <label class="sheet-check-row">
          <input type="checkbox" id="finish-clear-checked" checked />
          <span>Remover itens marcados da lista após salvar</span>
        </label>
        <div class="sheet-actions">
          <button type="submit" class="btn btn-primary" style="flex:1;">Salvar no histórico</button>
        </div>
      </form>
      `,
      (container) => {
        container.querySelector('#finish-purchase-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const snap = cloneStateSnapshot();
          const marketName = container.querySelector('#finish-market-input').value.trim() || 'Supermercado';
          const syncMarkets = container.querySelector('#finish-sync-markets').checked;
          const clearChecked = container.querySelector('#finish-clear-checked').checked;

          const entry = {
            id: makeId('hist'),
            dateIso: new Date().toISOString(),
            listName: activeList.name,
            marketName,
            total: totals.checkedTotal,
            itemCount: checkedItems.length,
            items: checkedItems.map((i) => ({
              name: i.name,
              category: i.category,
              qty: Number(i.qty) > 0 ? Number(i.qty) : 1,
              unit: i.unit || 'un',
              unitPrice: parseBRNumber(i.unitPrice),
            })),
          };

          state.purchaseHistory.push(entry);

          if (syncMarkets) {
            const mNorm = normalizeText(marketName);
            const targetMarket = state.markets.find((m) => normalizeText(m.name) === mNorm);
            if (targetMarket) {
              for (const ci of entry.items) {
                if (ci.unitPrice == null || ci.unitPrice <= 0) continue;
                for (const prod of state.comparedProducts) {
                  if (matchTokenScore(ci.name, prod.name, 0.7)) {
                    if (!prod.prices) prod.prices = {};
                    prod.prices[targetMarket.id] = ci.unitPrice;
                  }
                }
              }
            }
          }

          if (clearChecked) {
            activeList.items = activeList.items.filter((i) => !i.checked);
          }

          syncActiveListMirrors();
          saveState();
          closeSheet();
          renderActiveTab();
          showToast('Compra salva no histórico!', {
            label: 'Desfazer',
            onClick: () => restoreSnapshot(snap),
          });
        });
      }
    );
  }

  function formatDateBR(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  function openHistorySheet() {
    const history = state.purchaseHistory.slice().sort((a, b) => (Date.parse(b.dateIso || '') || 0) - (Date.parse(a.dateIso || '') || 0));
    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const recent = history.filter((h) => nowMs - (Date.parse(h.dateIso || '') || 0) <= thirtyDaysMs);
    const total30 = recent.reduce((acc, h) => acc + (Number(h.total) || 0), 0);
    const avgTicket = history.length > 0 ? history.reduce((acc, h) => acc + (Number(h.total) || 0), 0) / history.length : 0;

    openSheet(
      'Histórico de compras',
      `
      <div class="form-stack">
        <div class="history-stats-grid">
          <div class="history-stat-box">
            <span class="history-stat-label">Últimos 30 dias</span>
            <span class="history-stat-val tabular-nums">${formatBRL(total30)}</span>
          </div>
          <div class="history-stat-box">
            <span class="history-stat-label">Compras</span>
            <span class="history-stat-val tabular-nums">${history.length}</span>
          </div>
          <div class="history-stat-box">
            <span class="history-stat-label">Ticket médio</span>
            <span class="history-stat-val tabular-nums">${formatBRL(avgTicket)}</span>
          </div>
        </div>
        ${
          history.length === 0
            ? '<div class="empty-state" style="padding:18px 8px;"><p style="margin:0;">Nenhuma compra finalizada ainda. Marque itens na aba <strong>Lista</strong> e toque em <strong>Finalizar compra</strong>.</p></div>'
            : history
                .map((h) => {
                  const previewNames = (h.items || []).slice(0, 4).map((i) => i.name).join(', ');
                  const extra = (h.items || []).length > 4 ? ` +${h.items.length - 4}` : '';
                  const hCount = h.itemCount || (h.items || []).length;
                  const hCountLabel = hCount === 1 ? '1 item' : `${hCount} itens`;
                  return `
                    <div class="history-item-card">
                      <div class="history-item-head">
                        <div style="min-width:0;">
                          <strong style="font-size:14px;">${escapeHtml(h.marketName || 'Supermercado')}</strong>
                          <div class="text-muted" style="font-size:12px;">${formatDateBR(h.dateIso)} · ${escapeHtml(h.listName || 'Lista')} (${hCountLabel})</div>
                        </div>
                        <strong class="tabular-nums text-success" style="font-size:15px;">${formatBRL(h.total)}</strong>
                      </div>
                      ${previewNames ? `<div class="history-item-details">${escapeHtml(previewNames + extra)}</div>` : ''}
                      <div class="history-item-actions">
                        <button type="button" class="btn btn-soft-primary btn-sm" data-hist-repeat="${escapeHtml(h.id)}">Repetir na lista</button>
                        <button type="button" class="btn btn-ghost" data-hist-del="${escapeHtml(h.id)}">Excluir</button>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </div>
      `,
      (container) => {
        container.querySelectorAll('[data-hist-repeat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const entry = state.purchaseHistory.find((h) => h.id === btn.dataset.histRepeat);
            if (!entry) return;
            const activeList = getActiveList();
            let count = 0;
            for (const hItem of entry.items || []) {
              const norm = normalizeText(hItem.name);
              const existing = activeList.items.find((i) => normalizeText(i.name) === norm);
              if (existing) {
                existing.checked = false;
              } else {
                activeList.items.unshift({
                  id: makeId('item'),
                  name: hItem.name,
                  category: hItem.category || inferCategory(hItem.name),
                  qty: hItem.qty || 1,
                  unit: hItem.unit || 'un',
                  unitPrice: parseBRNumber(hItem.unitPrice),
                  checked: false,
                });
              }
              count += 1;
            }
            saveState();
            closeSheet();
            setActiveTab('lista');
            showToast(`${count} itens adicionados à lista atual`);
          });
        });

        container.querySelectorAll('[data-hist-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const snap = cloneStateSnapshot();
            state.purchaseHistory = state.purchaseHistory.filter((h) => h.id !== btn.dataset.histDel);
            saveState();
            openHistorySheet();
            showToast('Registro excluído', {
              label: 'Desfazer',
              onClick: () => restoreSnapshot(snap),
            });
          });
        });
      }
    );
  }

  // ---------- Standard Lista Sheets ----------

  function openBudgetSheet() {
    const activeList = getActiveList();
    openSheet(
      'Definir orçamento',
      `
      <form id="budget-form" class="form-stack">
        <div>
          <label class="field-label" for="budget-input">Limite para "${escapeHtml(activeList.name)}" (R$)</label>
          <input id="budget-input" class="input-field tabular-nums" type="text" inputmode="decimal" placeholder="Ex.: 250,00" value="${activeList.budget != null ? formatPriceInput(activeList.budget) : ''}" />
        </div>
        <div class="sheet-actions">
          ${activeList.budget != null ? '<button type="button" class="btn btn-danger" id="btn-clear-budget">Remover</button>' : ''}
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
            activeList.budget = null;
            saveState();
            closeSheet();
            renderActiveTab();
            showToast('Orçamento removido');
          });
        }
        container.querySelector('#budget-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const val = parseBRNumber(input.value);
          if (val == null || val <= 0) {
            activeList.budget = null;
            showToast('Orçamento removido');
          } else {
            activeList.budget = val;
            showToast('Orçamento salvo');
          }
          saveState();
          closeSheet();
          renderActiveTab();
        });
      }
    );
  }

  function openQuickPriceSheet(itemId) {
    const activeList = getActiveList();
    const item = activeList.items.find((i) => i.id === itemId);
    if (!item) return;
    const hint = getBestMarketHint(item.name);

    openSheet(
      'Preço unitário',
      `
      <form id="item-price-form" class="form-stack">
        <p style="margin:0;font-weight:700;">${escapeHtml(item.name)}</p>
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
            renderActiveTab();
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
          renderActiveTab();
          showToast('Preço atualizado');
        });
      }
    );
  }

  function openItemSheet(existingItem, defaultCategory) {
    const activeList = getActiveList();
    const isEdit = Boolean(existingItem);
    let selectedCat = existingItem ? existingItem.category : defaultCategory || 'Mercearia';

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
                `<button type="button" class="pill pill-cat cat-${getCategoryMeta(cat).slug} ${selectedCat === cat ? 'is-active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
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
            const snap = cloneStateSnapshot();
            activeList.items = activeList.items.filter((i) => i.id !== existingItem.id);
            syncActiveListMirrors();
            saveState();
            closeSheet();
            renderActiveTab();
            showToast(`"${existingItem.name}" removido`, {
              label: 'Desfazer',
              onClick: () => restoreSnapshot(snap),
            });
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
            activeList.items.unshift({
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
          renderActiveTab();
        });
      }
    );
  }

  function addOrUpdateShoppingItemFromExternal({ name, qty, unit, unitPrice, category }) {
    const activeList = getActiveList();
    const norm = normalizeText(name);
    const existing = activeList.items.find((i) => normalizeText(i.name) === norm);
    if (existing) {
      if (unitPrice != null && Number.isFinite(unitPrice)) existing.unitPrice = unitPrice;
      if (qty != null && qty > 0) existing.qty = qty;
      if (unit) existing.unit = unit;
      existing.checked = false;
      showToast(`Atualizado na Lista: ${existing.name}`);
    } else {
      activeList.items.unshift({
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

    els.marketsStrip.innerHTML =
      state.markets
        .map(
          (m, idx) =>
            `<button type="button" class="pill mkt-tone-${idx % 5}" data-action="edit-market" data-id="${escapeHtml(m.id)}">${STORE_ICON_SVG}<span>${escapeHtml(m.name)}</span></button>`
        )
        .join('') +
      `<button type="button" class="pill pill-add" data-action="add-market">+ Mercado</button>`;

    if (state.markets.length === 0) {
      els.marketsSummary.innerHTML = `
        <div class="card empty-state">
          <p>Adicione pelo menos um mercado para comparar preços.</p>
          <button type="button" class="btn btn-primary" data-action="add-market">+ Adicionar mercado</button>
        </div>
      `;
    } else if (comparison.bestSingleMarket == null) {
      els.marketsSummary.innerHTML = `
        <div class="card">
          <p class="summary-label">Resumo da cesta</p>
          <p style="margin:4px 0 0;font-size:13px;" class="text-muted">Preencha preços nos produtos abaixo para descobrir qual mercado sai mais barato.</p>
        </div>
      `;
    } else {
      const best = comparison.bestSingleMarket;
      const savingsText =
        comparison.savingsVsHighest > 0
          ? `Economia de ${formatBRL(comparison.savingsVsHighest)} (${formatNumberBR(comparison.savingsVsHighestPct, 0)}%) vs ${escapeHtml(comparison.highestComparable.name)}`
          : best.isFullCoverage
          ? 'Cesta completa com o menor valor total'
          : `Maior cobertura (${best.pricedCount}/${comparison.totalProducts} itens com preço)`;

      const sortedStats = comparison.marketStats.slice().sort((a, b) => {
        if (a.pricedCount === 0 && b.pricedCount === 0) return 0;
        if (a.pricedCount === 0) return 1;
        if (b.pricedCount === 0) return -1;
        if (a.isFullCoverage !== b.isFullCoverage) return a.isFullCoverage ? -1 : 1;
        return a.total - b.total;
      });

      const barsHtml = sortedStats
        .map((stat, idx) => {
          const width =
            comparison.maxTotal > 0 && stat.pricedCount > 0
              ? Math.max(10, Math.round((stat.total / comparison.maxTotal) * 100))
              : 0;
          const isBest = stat.marketId === best.marketId;
          const rankClass =
            stat.pricedCount === 0
              ? ''
              : isBest
              ? 'is-rank-1'
              : idx === 1
              ? 'is-rank-2'
              : 'is-rank-3';
          const totalColorClass =
            stat.pricedCount === 0 ? 'text-muted' : isBest ? 'text-success' : idx === 1 ? 'text-warning' : 'text-error';
          return `
            <div class="market-bar-row">
              <div class="market-bar-meta">
                <span class="market-bar-name">
                  ${escapeHtml(stat.name)}
                  <span class="text-muted tabular-nums" style="font-weight:600;">(${stat.pricedCount}/${comparison.totalProducts})</span>
                </span>
                <strong class="tabular-nums ${totalColorClass}">${stat.pricedCount > 0 ? formatBRL(stat.total) : '—'}</strong>
              </div>
              <div class="market-bar-track">
                <div class="market-bar-fill ${rankClass}" style="width: ${width}%"></div>
              </div>
            </div>
          `;
        })
        .join('');

      els.marketsSummary.innerHTML = `
        <div class="winner-card">
          <span class="promo-ribbon">Melhor mercado único</span>
          <div class="winner-title-row">
            <strong class="winner-name">${escapeHtml(best.name)}</strong>
            <span class="winner-total tabular-nums">${formatBRL(best.total)}</span>
          </div>
          <span class="savings-pill tabular-nums">${savingsText}</span>
          <div class="market-bar-list">${barsHtml}</div>
          ${
            comparison.mixedPricedCount > 0
              ? `
            <div class="mixed-basket-box">
              <div>
                <div style="font-weight:800;">Cesta mista (menor de cada)</div>
                <div class="tabular-nums" style="opacity:0.86;">
                  ${comparison.mixedPricedCount}/${comparison.totalProducts} itens${comparison.mixedExtraSavings > 0.01 ? ` · economia extra ${formatBRL(comparison.mixedExtraSavings)}` : ''}
                </div>
              </div>
              <strong class="tabular-nums" style="font-size:15px;">${formatBRL(comparison.mixedTotal)}</strong>
            </div>
          `
              : ''
          }
        </div>
      `;
    }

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
        const cat = p.category || inferCategory(p.name);
        const meta = getCategoryMeta(cat);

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
                ${isBest ? '<span class="tile-best-ribbon">Menor</span>' : ''}
                <span class="tile-market">${escapeHtml(m.name)}</span>
                <span class="tile-price tabular-nums ${isBest ? 'text-success' : ''}">${formatBRL(val)}</span>
                ${isBest ? '' : `<span class="tile-delta tabular-nums">+${formatNumberBR(deltaPct, 0)}%</span>`}
              </button>
            `;
          })
          .join('');

        return `
          <article class="card">
            <div class="product-card-head">
              <div style="min-width:0;">
                <span class="cat-badge cat-${meta.slug}">${meta.iconSvg}<span>${escapeHtml(cat)}</span></span>
                <h3 class="product-title">${escapeHtml(p.name)}${p.packageLabel ? ` · ${escapeHtml(p.packageLabel)}` : ''}</h3>
                <p class="product-sub tabular-nums">${formatNumberBR(qty, 0)}x na cesta</p>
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
              <button type="button" class="btn btn-primary btn-sm" data-action="send-to-list" data-id="${escapeHtml(p.id)}">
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
            const snap = cloneStateSnapshot();
            state.markets = state.markets.filter((m) => m.id !== existingMarket.id);
            for (const p of state.comparedProducts) {
              if (p.prices) delete p.prices[existingMarket.id];
            }
            saveState();
            closeSheet();
            renderMercados();
            showToast(`Mercado "${existingMarket.name}" removido`, {
              label: 'Desfazer',
              onClick: () => restoreSnapshot(snap),
            });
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
        <p style="margin:0;font-weight:700;">${escapeHtml(product.name)} ${product.packageLabel ? `<span class="text-muted">(${escapeHtml(product.packageLabel)})</span>` : ''}</p>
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
                  <label for="prod-price-${escapeHtml(m.id)}" style="font-size:13px;font-weight:700;">${escapeHtml(m.name)}</label>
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
            const snap = cloneStateSnapshot();
            state.comparedProducts = state.comparedProducts.filter((p) => p.id !== existingProduct.id);
            saveState();
            closeSheet();
            renderMercados();
            showToast(`Produto "${existingProduct.name}" removido`, {
              label: 'Desfazer',
              onClick: () => restoreSnapshot(snap),
            });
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

    els.calcModeSelector.innerHTML = Object.values(CALC_MODES)
      .map(
        (m) =>
          `<button type="button" role="tab" aria-selected="${m.id === mode.id ? 'true' : 'false'}" class="seg-btn ${m.id === mode.id ? 'is-active' : ''}" data-calc-mode="${m.id}">${escapeHtml(m.label)}</button>`
      )
      .join('');

    els.calcPresets.innerHTML =
      CALC_PRESETS.map(
        (preset) => `<button type="button" class="pill" data-calc-preset="${preset.id}">${escapeHtml(preset.label)}</button>`
      ).join('') +
      `<button type="button" class="pill" data-action="calc-clear">Limpar</button>`;

    const canRemove = state.calc.options.length > 2;
    els.calcOptions.innerHTML = state.calc.options
      .map((opt, idx) => {
        if (mode.id === 'promo') {
          const promoType = opt.promoType || (idx === 0 ? 'leve_pague' : 'desc_segunda');
          opt.promoType = promoType;
          const promoTypeOptions = PROMO_TYPES.map(
            (pt) => `<option value="${pt.id}" ${promoType === pt.id ? 'selected' : ''}>${escapeHtml(pt.label)}</option>`
          ).join('');

          let extraFields = '';
          if (promoType === 'leve_pague') {
            extraFields = `
              <div class="promo-fields-grid">
                <div>
                  <label class="field-label" for="take-${escapeHtml(opt.id)}">Leve (un)</label>
                  <input id="take-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="numeric" data-calc-field="takeQty" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.takeQty || '3')}" placeholder="3" />
                </div>
                <div>
                  <label class="field-label" for="pay-${escapeHtml(opt.id)}">Pague (un)</label>
                  <input id="pay-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="numeric" data-calc-field="payQty" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.payQty || '2')}" placeholder="2" />
                </div>
              </div>
            `;
          } else if (promoType === 'desc_segunda' || promoType === 'desc_pct') {
            extraFields = `
              <div class="calc-price-row">
                <label class="field-label" for="disc-${escapeHtml(opt.id)}">Desconto (%)</label>
                <input id="disc-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" data-calc-field="discountPct" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.discountPct || (promoType === 'desc_segunda' ? '50' : '20'))}" placeholder="Ex.: 50" />
              </div>
            `;
          }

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
              <div>
                <label class="field-label" for="promo-type-${escapeHtml(opt.id)}">Tipo de oferta</label>
                <select id="promo-type-${escapeHtml(opt.id)}" class="select-field input-sm" data-calc-field="promoType" data-opt-id="${escapeHtml(opt.id)}">${promoTypeOptions}</select>
              </div>
              ${extraFields}
              <div class="calc-price-row">
                <label class="field-label" for="price-${escapeHtml(opt.id)}">Preço unitário normal (R$)</label>
                <input id="price-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" data-calc-field="price" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.price)}" placeholder="Ex.: 10,00" />
              </div>
            </div>
          `;
        }

        const unitOptions = mode.units
          .map((u) => `<option value="${u.id}" ${opt.unit === u.id ? 'selected' : ''}>${u.label}</option>`)
          .join('');
        const qtyLabel = mode.id === 'uso' ? 'Rendimento (usos)' : 'Quantidade';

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
                <input id="packs-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="numeric" data-calc-field="packs" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.packs || '1')}" placeholder="1" />
              </div>
              <div>
                <label class="field-label" for="qty-${escapeHtml(opt.id)}">${qtyLabel}</label>
                <input id="qty-${escapeHtml(opt.id)}" class="input-field input-sm tabular-nums" type="text" inputmode="decimal" data-calc-field="qty" data-opt-id="${escapeHtml(opt.id)}" value="${escapeHtml(opt.qty)}" placeholder="${mode.id === 'uso' ? 'Ex.: 30' : 'Ex.: 500'}" />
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

    for (const opt of state.calc.options) {
      const badge = els.calcOptions.querySelector(`[data-calc-badge="${opt.id}"]`);
      if (!badge) continue;
      const found = result.ranked.find((r) => r.id === opt.id);
      if (!found) {
        badge.textContent = '—';
        badge.className = 'badge badge-neutral tabular-nums';
      } else if (found.isWinner && result.status === 'winner') {
        badge.textContent = `${formatUnitPrice(found.unitPrice)}/${found.baseUnit}`;
        badge.className = 'badge badge-yellow tabular-nums';
      } else {
        badge.textContent = `${formatUnitPrice(found.unitPrice)}/${found.baseUnit}`;
        badge.className = 'badge badge-neutral tabular-nums';
      }
    }

    if (result.status === 'incomplete') {
      els.calcResults.innerHTML = `
        <div class="card card-tight" style="text-align:center;">
          <p style="margin:0;font-size:13px;" class="text-muted">Preencha os campos em pelo menos 2 opções para comparar.</p>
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
          <p style="margin:2px 0 0;font-size:17px;font-weight:800;">Empate no custo-benefício</p>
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
      ? `Economia de ${formatNumberBR(result.savingsVsRunnerUpPct, 1)}% vs ${escapeHtml(result.runnerUp.label)} (${formatUnitPrice(result.savingsVsRunnerUpPerBase)}/${result.mode.baseUnit})`
      : 'Melhor rendimento por quantidade';

    const rankedRows = result.ranked
      .map((item, idx) => {
        const barPct = maxUnitPrice > 0 ? Math.max(12, Math.round((item.unitPrice / maxUnitPrice) * 100)) : 100;
        const totalLabel =
          result.mode.id === 'promo'
            ? item.promoSummary
            : item.packs > 1
            ? `${formatNumberBR(item.packs, 0)}×${formatNumberBR(item.qty, 2)} ${item.unit} = ${formatNumberBR(item.totalBaseQty, 2)} ${item.baseUnit}`
            : `${formatNumberBR(item.totalBaseQty, 2)} ${item.baseUnit} total`;
        const secondaryText =
          item.secondaryPrice != null
            ? ` · ${formatUnitPrice(item.secondaryPrice)}/${item.secondaryLabel}`
            : '';
        const rankClass = item.isWinner ? 'is-rank-1' : idx === 1 ? 'is-rank-2' : 'is-rank-3';

        return `
          <div class="calc-rank-item">
            <div class="calc-rank-top">
              <span style="font-weight:700;">${escapeHtml(item.label)} ${item.isWinner ? '<span class="badge badge-yellow">Melhor</span>' : ''}</span>
              <strong class="tabular-nums ${item.isWinner ? 'text-success' : ''}">${formatUnitPrice(item.unitPrice)} / ${item.baseUnit}</strong>
            </div>
            <div class="market-bar-track">
              <div class="market-bar-fill ${rankClass}" style="width: ${barPct}%"></div>
            </div>
            <div class="calc-rank-sub tabular-nums">
              <span>${escapeHtml(totalLabel)}${secondaryText}</span>
              <span>${item.isWinner ? 'Mais econômica' : `+${formatNumberBR(item.extraCostPct, 1)}% mais caro`}</span>
            </div>
          </div>
        `;
      })
      .join('');

    els.calcResults.innerHTML = `
      <div class="winner-card">
        <span class="promo-ribbon">Melhor custo-benefício</span>
        <div class="winner-title-row">
          <strong class="winner-name">${escapeHtml(winnerLabel)}</strong>
          <span class="winner-total tabular-nums">${formatUnitPrice(winner.unitPrice)}<span style="font-size:13px;font-weight:700;">/${winner.baseUnit}</span></span>
        </div>
        <span class="savings-pill tabular-nums">${savingsLine}</span>
        <div class="calc-rank-list">${rankedRows}</div>
        <button type="button" class="btn btn-primary btn-block" style="margin-top:12px;" data-action="calc-add-winner">
          Adicionar vencedor à Lista
        </button>
      </div>
    `;
  }

  // ---------- App Menu (Theme, History, Backup JSON, Safe Reset) ----------

  function exportBackupJson() {
    syncActiveListMirrors();
    const dateStr = new Date().toISOString().slice(0, 10);
    const payload = JSON.stringify(state, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mercado-facil-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup JSON baixado!');
  }

  function openAppMenuSheet() {
    const activeList = getActiveList();
    const totals = computeShoppingTotals(activeList.items, activeList.budget);
    const currentTheme = state.theme || 'auto';

    openSheet(
      'Opções',
      `
      <div class="form-stack">
        <div class="card card-tight" style="background-color:var(--content);">
          <p class="summary-label">Resumo atual</p>
          <p style="margin:2px 0 0;font-size:13px;" class="tabular-nums">
            ${state.lists.length} ${state.lists.length === 1 ? 'lista' : 'listas'} · ${totals.totalCount} itens · ${state.markets.length} mercados · ${state.purchaseHistory.length} compras salvas
          </p>
        </div>

        <div>
          <span class="field-label">Aparência</span>
          <div class="theme-segmented" id="theme-picker">
            <button type="button" class="theme-btn ${currentTheme === 'auto' ? 'is-active' : ''}" data-theme-opt="auto">Automático</button>
            <button type="button" class="theme-btn ${currentTheme === 'light' ? 'is-active' : ''}" data-theme-opt="light">Claro</button>
            <button type="button" class="theme-btn ${currentTheme === 'dark' ? 'is-active' : ''}" data-theme-opt="dark">Escuro</button>
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-block" id="menu-open-history">Histórico de compras</button>
        <button type="button" class="btn btn-secondary btn-block" id="menu-toggle-wake">${wakeLockSentinel ? 'Desativar Modo Mercado (tela acesa)' : 'Ativar Modo Mercado (tela acesa)'}</button>
        <button type="button" class="btn btn-secondary btn-block" id="menu-copy-list">Compartilhar / copiar lista</button>

        <div class="form-row-2">
          <button type="button" class="btn btn-secondary" id="menu-export-json">Exportar JSON</button>
          <button type="button" class="btn btn-secondary" id="menu-import-json">Importar JSON</button>
        </div>
        <input type="file" id="menu-import-file" accept=".json,application/json" class="sr-only" />

        <button type="button" class="btn btn-secondary btn-block" id="menu-reset-demo">Restaurar dados de exemplo</button>
        <button type="button" class="btn btn-danger btn-block" id="menu-clear-list">Esvaziar lista atual</button>
      </div>
      `,
      (container) => {
        container.querySelector('#theme-picker').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-theme-opt]');
          if (!btn) return;
          state.theme = btn.dataset.themeOpt;
          applyTheme(state.theme);
          saveState();
          container.querySelectorAll('.theme-btn').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.themeOpt === state.theme);
          });
          showToast(
            state.theme === 'auto'
              ? 'Tema automático ativado'
              : state.theme === 'light'
              ? 'Tema claro ativado'
              : 'Tema escuro ativado'
          );
        });

        container.querySelector('#menu-open-history').addEventListener('click', () => {
          openHistorySheet();
        });

        container.querySelector('#menu-toggle-wake').addEventListener('click', async () => {
          closeSheet();
          await toggleWakeLock();
        });

        container.querySelector('#menu-copy-list').addEventListener('click', async () => {
          closeSheet();
          await shareActiveList();
        });

        container.querySelector('#menu-export-json').addEventListener('click', () => {
          exportBackupJson();
        });

        const fileInput = container.querySelector('#menu-import-file');
        container.querySelector('#menu-import-json').addEventListener('click', () => {
          fileInput.click();
        });
        fileInput.addEventListener('change', () => {
          const file = fileInput.files && fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || ''));
              if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
              const snap = cloneStateSnapshot();
              state = migrateState(parsed);
              applyTheme(state.theme);
              saveState();
              closeSheet();
              setActiveTab(state.activeTab);
              showToast('Backup restaurado com sucesso!', {
                label: 'Desfazer',
                onClick: () => restoreSnapshot(snap),
              });
            } catch (_) {
              showToast('Arquivo de backup inválido');
            }
          };
          reader.readAsText(file);
        });

        container.querySelector('#menu-reset-demo').addEventListener('click', () => {
          openConfirmSheet({
            title: 'Restaurar dados de exemplo?',
            message: 'Isso substituirá suas listas, mercados, preços e histórico pelos dados de demonstração.',
            confirmLabel: 'Restaurar exemplos',
            onConfirm: () => {
              const snap = cloneStateSnapshot();
              state = createSeedState();
              applyTheme(state.theme);
              saveState();
              setActiveTab(state.activeTab);
              showToast('Exemplos restaurados', {
                label: 'Desfazer',
                onClick: () => restoreSnapshot(snap),
              });
            },
          });
        });

        container.querySelector('#menu-clear-list').addEventListener('click', () => {
          openConfirmSheet({
            title: 'Esvaziar lista atual?',
            message: `Todos os itens da lista "${activeList.name}" serão removidos.`,
            confirmLabel: 'Esvaziar lista',
            onConfirm: () => {
              const snap = cloneStateSnapshot();
              activeList.items = [];
              syncActiveListMirrors();
              saveState();
              renderActiveTab();
              showToast('Lista esvaziada', {
                label: 'Desfazer',
                onClick: () => restoreSnapshot(snap),
              });
            },
          });
        });
      }
    );
  }

  // ---------- Event Wiring ----------

  els.navTabs.forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  if (els.btnWakeLock) {
    els.btnWakeLock.addEventListener('click', toggleWakeLock);
  }
  els.btnAppMenu.addEventListener('click', openAppMenuSheet);
  els.sheetClose.addEventListener('click', closeSheet);
  els.sheetBackdrop.addEventListener('click', (e) => {
    if (e.target === els.sheetBackdrop) closeSheet();
  });

  document.addEventListener('keydown', (e) => {
    if (els.sheetBackdrop.classList.contains('is-open')) {
      if (e.key === 'Escape') {
        closeSheet();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = els.sheetPanel.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
      return;
    }

    if (e.key === 'Escape') {
      hideHomeSuggestions();
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.home-quick-add-wrap')) {
      hideHomeSuggestions();
    }
  });

  // Início events
  els.homeQuickAddInput.addEventListener('input', () => {
    renderHomeSuggestions(els.homeQuickAddInput.value);
  });

  els.homeSuggestions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-suggestion-idx]');
    if (!btn) return;
    const s = activeSuggestions[Number(btn.dataset.suggestionIdx)];
    if (!s) return;

    const activeList = getActiveList();
    if (s.type === 'list') {
      const existing = activeList.items.find((i) => i.id === s.id);
      if (existing) {
        if (existing.checked) {
          existing.checked = false;
          showToast(`"${existing.name}" voltou para Faltam`);
        } else {
          const step = existing.unit === 'kg' || existing.unit === 'L' ? 0.5 : 1;
          existing.qty = Math.round((Number(existing.qty) + step) * 100) / 100;
          showToast(`"${existing.name}": ${formatNumberBR(existing.qty, 2)} ${existing.unit}`);
        }
        saveState();
        renderInicio();
        updateNavBadge();
      }
    } else {
      addOrUpdateShoppingItemFromExternal({
        name: s.name,
        qty: s.qty || 1,
        unit: s.unit || 'un',
        unitPrice: s.price,
        category: s.category,
      });
      renderInicio();
    }

    els.homeQuickAddInput.value = '';
    hideHomeSuggestions();
  });

  els.homeQuickAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.homeQuickAddInput.value.trim();
    if (!name) return;
    addQuickItemAvoidingDuplicate(name, 'inicio');
    hideHomeSuggestions();
  });

  els.panelInicio.addEventListener('click', (e) => {
    const goTabBtn = e.target.closest('[data-go-tab]');
    if (goTabBtn) {
      setActiveTab(goTabBtn.dataset.goTab);
      return;
    }

    const aisleBtn = e.target.closest('[data-go-aisle]');
    if (aisleBtn) {
      const cat = aisleBtn.dataset.goAisle;
      const activeList = getActiveList();
      const hasItemsInCat = activeList.items.some((i) => i.category === cat);
      if (hasItemsInCat) {
        state.listaFilter = 'cat:' + cat;
        setActiveTab('lista');
      } else {
        openItemSheet(null, cat);
      }
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === 'edit-budget') return openBudgetSheet();
    if (action === 'open-history') return openHistorySheet();

    const activeList = getActiveList();
    const item = activeList.items.find((i) => i.id === actionEl.dataset.id);
    if (!item) return;

    if (action === 'toggle-item') {
      item.checked = !item.checked;
      saveState();
      renderInicio();
      updateNavBadge();
      if (item.checked && (item.unitPrice == null || item.unitPrice === '')) {
        showToast(`"${item.name}" no carrinho`, {
          label: 'Informar preço',
          onClick: () => openQuickPriceSheet(item.id),
        });
      }
    } else if (action === 'edit-item-price') {
      openQuickPriceSheet(item.id);
    } else if (action === 'edit-item') {
      openItemSheet(item);
    }
  });

  // Lista events
  els.quickAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.quickAddInput.value.trim();
    if (!name) return;
    addQuickItemAvoidingDuplicate(name, 'lista');
  });

  els.btnNewItemSheet.addEventListener('click', () => openItemSheet(null));

  if (els.listaSearch) {
    els.listaSearch.addEventListener('input', () => {
      state.listaSearch = els.listaSearch.value;
      saveState();
      renderLista();
    });
  }
  if (els.btnListaSearchClear) {
    els.btnListaSearchClear.addEventListener('click', () => {
      state.listaSearch = '';
      if (els.listaSearch) els.listaSearch.value = '';
      saveState();
      renderLista();
    });
  }

  els.panelLista.addEventListener('click', (e) => {
    const selectListBtn = e.target.closest('[data-select-list]');
    if (selectListBtn) {
      setActiveList(selectListBtn.dataset.selectList);
      return;
    }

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

    if (action === 'new-list') return openNewListSheet();
    if (action === 'edit-active-list') return openListSettingsSheet();
    if (action === 'share-list') return shareActiveList();
    if (action === 'bulk-paste') return openBulkPasteSheet();
    if (action === 'finish-purchase') return openFinishPurchaseSheet();
    if (action === 'edit-budget') return openBudgetSheet();
    if (action === 'reset-lista-filters') {
      state.listaFilter = 'all';
      state.listaSearch = '';
      if (els.listaSearch) els.listaSearch.value = '';
      saveState();
      renderLista();
      return;
    }
    if (action === 'toggle-checked') {
      state.checkedExpanded = !state.checkedExpanded;
      saveState();
      renderLista();
      return;
    }

    const activeList = getActiveList();
    if (action === 'uncheck-all') {
      activeList.items.forEach((i) => (i.checked = false));
      saveState();
      renderLista();
      showToast('Todos os itens desmarcados');
      return;
    }
    if (action === 'clear-checked') {
      const snap = cloneStateSnapshot();
      const count = activeList.items.filter((i) => i.checked).length;
      activeList.items = activeList.items.filter((i) => !i.checked);
      syncActiveListMirrors();
      saveState();
      renderLista();
      showToast(`${count} ${count === 1 ? 'item removido' : 'itens removidos'}`, {
        label: 'Desfazer',
        onClick: () => restoreSnapshot(snap),
      });
      return;
    }

    const item = activeList.items.find((i) => i.id === id);
    if (!item) return;

    if (action === 'toggle-item') {
      item.checked = !item.checked;
      saveState();
      renderLista();
      if (item.checked && (item.unitPrice == null || item.unitPrice === '')) {
        showToast(`"${item.name}" no carrinho`, {
          label: 'Informar preço',
          onClick: () => openQuickPriceSheet(item.id),
        });
      }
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
        unit: inferUnitFromPackage(product.packageLabel),
        unitPrice: detail ? detail.minPrice : null,
        category: product.category || inferCategory(product.name),
      });
    }
  });

  // Calculator events (DOM-stable on text/numeric input!)
  els.panelCalc.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-calc-mode]');
    if (modeBtn) {
      const newModeId = modeBtn.dataset.calcMode;
      if (CALC_MODES[newModeId] && state.calc.mode !== newModeId) {
        state.calc.mode = newModeId;
        const defaultUnit = CALC_MODES[newModeId].defaultUnit;
        state.calc.options.forEach((opt, idx) => {
          opt.unit = defaultUnit;
          if (newModeId === 'promo' && !opt.promoType) {
            opt.promoType = idx === 0 ? 'leve_pague' : 'desc_segunda';
            opt.takeQty = opt.takeQty || (idx === 0 ? '3' : '2');
            opt.payQty = opt.payQty || '2';
            opt.discountPct = opt.discountPct || '50';
          }
          if (newModeId === 'uso' && (!opt.qty || Number(parseBRNumber(opt.qty)) > 200)) {
            opt.qty = idx === 0 ? '30' : '50';
          }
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
        { id: makeId('opt'), label: 'Opção A', packs: '1', qty: '', unit: defaultUnit, price: '', promoType: 'leve_pague', takeQty: '3', payQty: '2', discountPct: '' },
        { id: makeId('opt'), label: 'Opção B', packs: '1', qty: '', unit: defaultUnit, price: '', promoType: 'desc_segunda', takeQty: '2', payQty: '2', discountPct: '50' },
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
        latestCalcResult.mode.id === 'promo'
          ? w.promoSummary
          : w.packs > 1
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
      promoType: 'normal',
      takeQty: '3',
      payQty: '2',
      discountPct: '20',
    });
    saveState();
    renderCalcChromeAndOptions();
    updateCalcLiveResults();
  });

  function handleCalcFieldChange(e) {
    const fieldEl = e.target.closest('[data-calc-field]');
    if (!fieldEl) return;
    const opt = state.calc.options.find((o) => o.id === fieldEl.dataset.optId);
    if (!opt) return;
    const fieldName = fieldEl.dataset.calcField;
    opt[fieldName] = fieldEl.value;
    saveState();
    if (fieldName === 'promoType') {
      renderCalcChromeAndOptions();
    }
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
