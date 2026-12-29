'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../app.js');

test('parseBRNumber parses Brazilian currency and decimals accurately', () => {
  assert.equal(api.parseBRNumber('R$ 12,50'), 12.5);
  assert.equal(api.parseBRNumber('1.234,56'), 1234.56);
  assert.equal(api.parseBRNumber('1,234.56'), 1234.56);
  assert.equal(api.parseBRNumber('8.9'), 8.9);
  assert.equal(api.parseBRNumber(''), null);
  assert.equal(api.parseBRNumber('abc'), null);
  assert.equal(api.parseBRNumber(42), 42);
});

test('computeShoppingTotals tracks normal, estimated-over, and over budget states', () => {
  const items = [
    { qty: 1, unitPrice: 40, checked: true },
    { qty: 2, unitPrice: 35, checked: false },
    { qty: 1, unitPrice: null, checked: false },
  ];

  // Budget 150 -> ok
  const ok = api.computeShoppingTotals(items, 150);
  assert.equal(ok.checkedTotal, 40);
  assert.equal(ok.estimatedTotal, 110);
  assert.equal(ok.isOverBudget, false);
  assert.equal(ok.isEstimatedOverBudget, false);
  assert.equal(ok.budgetPct, 27);
  assert.equal(ok.budgetEstimatedPct, 73);

  // Budget 100 -> checked 40 <= 100, estimated 110 > 100
  const warn = api.computeShoppingTotals(items, 100);
  assert.equal(warn.isOverBudget, false);
  assert.equal(warn.isEstimatedOverBudget, true);
  assert.equal(warn.budgetEstimatedRemaining, -10);

  // Budget 30 -> checked 40 > 30
  const over = api.computeShoppingTotals(items, 30);
  assert.equal(over.isOverBudget, true);
  assert.equal(over.isEstimatedOverBudget, false);
  assert.equal(over.budgetPct, 100);
});

test('findBestMarketHint matches accurate tokens and rejects false positives', () => {
  const markets = [
    { id: 'm1', name: 'Atacadão' },
    { id: 'm2', name: 'Assaí' },
  ];
  const products = [
    { id: 'p1', name: 'Leite Integral', packageLabel: '1 L', prices: { m1: 4.89, m2: 4.79 } },
    { id: 'p2', name: 'Leite', packageLabel: '1 L', prices: { m1: 5.0 } },
    { id: 'p3', name: 'Feijão Carioca', packageLabel: '1 kg', prices: { m1: 7.49, m2: 6.99 } },
    { id: 'p4', name: 'Sal Refinado', packageLabel: '1 kg', prices: { m1: 3.5 } },
    { id: 'p5', name: 'Sal', packageLabel: '1 kg', prices: { m1: 3.0 } },
  ];
  const comp = api.computeMarketComparison(markets, products);

  const exactLeite = api.findBestMarketHint('Leite Integral (1 L)', markets, products, comp);
  assert.ok(exactLeite);
  assert.equal(exactLeite.marketName, 'Assaí');
  assert.equal(exactLeite.price, 4.79);

  const exactFeijao = api.findBestMarketHint('Feijão Carioca (1 kg)', markets, products, comp);
  assert.ok(exactFeijao);
  assert.equal(exactFeijao.marketName, 'Assaí');
  assert.equal(exactFeijao.price, 6.99);

  // False positives MUST return null
  assert.equal(api.findBestMarketHint('Leite Condensado', markets, products, comp), null);
  assert.equal(api.findBestMarketHint('Creme de Leite', markets, products, comp), null);
  assert.equal(api.findBestMarketHint('Doce de Leite', markets, products, comp), null);
  assert.equal(api.findBestMarketHint('Feijão Preto', markets, products, comp), null);
  assert.equal(api.findBestMarketHint('Salsicha', markets, products, comp), null);
});

test('inferUnitFromPackage infers appropriate shopping units', () => {
  assert.equal(api.inferUnitFromPackage('5 kg'), 'pct');
  assert.equal(api.inferUnitFromPackage('500 g'), 'pct');
  assert.equal(api.inferUnitFromPackage('1 L'), 'L');
  assert.equal(api.inferUnitFromPackage('1 litro'), 'L');
  assert.equal(api.inferUnitFromPackage('350 ml'), 'un');
  assert.equal(api.inferUnitFromPackage(''), 'un');
});

test('parseBulkListText parses bullets, quantities, units, prices, and single-line CSV', () => {
  const multiline = `
    Mercado Fácil — Lista de Compras
    - 2 kg Arroz Tipo 1 R$ 24,90
    * 4L Leite Integral
    ⬜ 1,5 kg Banana Prata - 6,99
    [x] Detergente Neutro
    3x Ovos Brancos
  `;
  const parsed = api.parseBulkListText(multiline);
  assert.equal(parsed.length, 5);
  assert.deepEqual(parsed[0], {
    name: 'Arroz Tipo 1',
    qty: 2,
    unit: 'kg',
    unitPrice: 24.9,
    category: 'Mercearia',
  });
  assert.deepEqual(parsed[1], {
    name: 'Leite Integral',
    qty: 4,
    unit: 'L',
    unitPrice: null,
    category: 'Laticínios',
  });
  assert.deepEqual(parsed[2], {
    name: 'Banana Prata',
    qty: 1.5,
    unit: 'kg',
    unitPrice: 6.99,
    category: 'Hortifruti',
  });
  assert.equal(parsed[3].name, 'Detergente Neutro');
  assert.equal(parsed[3].category, 'Limpeza');
  assert.equal(parsed[4].qty, 3);
  assert.equal(parsed[4].name, 'Ovos Brancos');
  assert.equal(parsed[4].category, 'Carnes e Frios');

  // Comma-separated single line while preserving decimal commas
  const csv = api.parseBulkListText('arroz 2kg, feijão 1,5 kg, café R$ 19,90');
  assert.equal(csv.length, 3);
  assert.equal(csv[0].name, 'arroz 2kg');
  assert.equal(csv[1].name, 'feijão 1,5 kg');
  assert.equal(csv[2].unitPrice, 19.9);
  assert.equal(api.inferCategory('Suco de Uva'), 'Bebidas');
});

test('formatShoppingListForShare groups by category with emojis and totals', () => {
  const listObj = {
    name: 'Feira',
    budget: 50,
    items: [
      { name: 'Banana Prata', category: 'Hortifruti', qty: 1, unit: 'kg', unitPrice: 7, checked: true },
      { name: 'Café Torrado', category: 'Mercearia', qty: 1, unit: 'pct', unitPrice: 20, checked: false },
    ],
  };
  const out = api.formatShoppingListForShare(listObj);
  assert.match(out, /Mercado Fácil — Feira/);
  assert.match(out, /• HORTIFRUTI/);
  assert.match(out, /✅ Banana Prata/);
  assert.match(out, /⬜ Café Torrado/);
  assert.match(out, /No carrinho:/);
  assert.match(out, /Total estimado:/);
  assert.match(out, /Orçamento:/);
});

test('computeCostBenefit handles promo and uso modes accurately', () => {
  const promoRes = api.computeCostBenefit('promo', [
    { id: 'a', label: 'Leve 3 Pague 2', promoType: 'leve_pague', takeQty: '3', payQty: '2', price: '10,00' },
    { id: 'b', label: '50% na 2ª', promoType: 'desc_segunda', discountPct: '50', price: '10,00' },
    { id: 'c', label: '20% off', promoType: 'desc_pct', discountPct: '20', price: '10,00' },
    { id: 'd', label: 'Normal', promoType: 'normal', price: '10,00' },
  ]);
  assert.equal(promoRes.status, 'winner');
  assert.equal(promoRes.winners[0].id, 'a');
  assert.ok(Math.abs(promoRes.winners[0].unitPrice - 20 / 3) < 0.001);
  assert.equal(promoRes.ranked.find((r) => r.id === 'b').unitPrice, 7.5);
  assert.equal(promoRes.ranked.find((r) => r.id === 'c').unitPrice, 8.0);
  assert.equal(promoRes.ranked.find((r) => r.id === 'd').unitPrice, 10.0);

  const usoRes = api.computeCostBenefit('uso', [
    { id: 'u1', label: 'Frasco 30 lav.', packs: '1', qty: '30', unit: 'lav', price: '29,90' },
    { id: 'u2', label: 'Refil 50 lav.', packs: '1', qty: '50', unit: 'lav', price: '44,90' },
  ]);
  assert.equal(usoRes.status, 'winner');
  assert.equal(usoRes.winners[0].id, 'u2');
  assert.ok(Math.abs(usoRes.winners[0].unitPrice - 44.9 / 50) < 0.001);

  // Verify existing peso mode remains intact
  const pesoRes = api.computeCostBenefit('peso', [
    { id: 'p1', label: '250g', packs: '1', qty: '250', unit: 'g', price: '11,90' },
    { id: 'p2', label: '500g', packs: '1', qty: '500', unit: 'g', price: '22,50' },
  ]);
  assert.equal(pesoRes.winners[0].id, 'p2');
});

test('findLastPaidPrice returns most recent matching purchase price', () => {
  const history = [
    {
      dateIso: '2026-11-01T12:00:00.000Z',
      marketName: 'Assaí',
      items: [{ name: 'Café Torrado (500 g)', unitPrice: 18.5 }],
    },
    {
      dateIso: '2026-12-15T12:00:00.000Z',
      marketName: 'Atacadão',
      items: [{ name: 'Café Torrado (500 g)', unitPrice: 20.0 }],
    },
  ];
  const hit = api.findLastPaidPrice('Café Torrado', history);
  assert.ok(hit);
  assert.equal(hit.price, 20.0);
  assert.equal(hit.marketName, 'Atacadão');
  assert.equal(api.findLastPaidPrice('Café Solúvel', history), null);
});

test('migrateState converts legacy v1 state without data loss', () => {
  const legacy = {
    activeTab: 'lista',
    budget: 320,
    shoppingList: [
      { id: 'x1', name: 'Pão Francês', category: 'Padaria', qty: 6, unit: 'un', unitPrice: 0.9, checked: false },
    ],
    markets: [{ id: 'mk1', name: 'Mercado Local' }],
    comparedProducts: [],
  };
  const migrated = api.migrateState(legacy);
  assert.equal(migrated.lists.length, 1);
  assert.equal(migrated.lists[0].name, 'Compra do mês');
  assert.equal(migrated.lists[0].budget, 320);
  assert.equal(migrated.lists[0].items.length, 1);
  assert.equal(migrated.lists[0].items[0].name, 'Pão Francês');
  assert.equal(migrated.shoppingList, migrated.lists[0].items);
  assert.equal(migrated.budget, 320);
  assert.equal(migrated.markets[0].name, 'Mercado Local');
  assert.deepEqual(migrated.purchaseHistory, []);
  assert.equal(migrated.theme, 'auto');
  assert.equal(migrated.activeTab, 'inicio');
  assert.equal(migrated.homeMigrated, true);
});
