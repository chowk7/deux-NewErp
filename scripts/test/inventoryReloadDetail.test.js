/**
 * 제조가격표 다시 불러오기 → 원가 상세 채움 + 제품 추가·수정 폼 상세 입력 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/inventoryReloadDetail.test.js
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { MockDb, FieldValue } = require('./mockFirestore.js');

function load(db, gold = 220000) {
    const window = {
        firebaseDb: db,
        app: { currentUserProfile: { role: 'admin', email: 'a@example.com', displayName: '관리자' } },
        Utils: {},
        GoldInventoryModule: { getAvgPriceAt: async () => gold, getLatestAvgPrice: async () => gold },
    };
    const ctx = vm.createContext({ window, console, firebase: { firestore: { FieldValue } }, Date, Math, Number, String, Object, Array, JSON, isNaN, parseFloat });
    ['manufacturingCosts.js', 'inventoryResale.js', 'inventoryCostDetail.js', 'inventoryManagement.js']
        .forEach(f => vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules', f), 'utf8'), ctx));
    return window;
}
const W0 = load(new MockDb());
const D = W0.InventoryCostDetail, M = W0.ManufacturingCostsModule;
const calc = d => M.calculate(d);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1, `${msg}: ${a} vs ${b}`);
const tests = []; const test = (n, f) => tests.push([n, f]);

const DIAMONDS = [
    { diamondType: '라운드 1부', costWithoutVat: 20000, vsWarrantyFee: 0, vvsWarrantyFee: 0 },
    { diamondType: '라운드 5부', costWithoutVat: 300000, vsWarrantyFee: 50000, vvsWarrantyFee: 80000 },
];
const RATE = { productName: 'P', goldWeight14k: 2.4, laborCost: 100000, otherMaterial: 10000, shipping: 15000,
    stones: [{ type: '라운드 1부', qty: 10 }, { type: '라운드 5부', qty: 1 }], stoneWarranty: 'VS', productCost: 999999 };

test('fromRate 14K: 순금 = 14K 중량 × 14/24, 공임·기타재료·나석 목록(보증서 포함)', () => {
    const { detail, missing } = D.fromRate(RATE, { karat: '14K', diamondRates: DIAMONDS, goldMarketPrice: 220000 });
    assert.strictEqual(detail.goldWeight14k, 2.4);
    assert.strictEqual(detail.goldWeightPure, 1.4);
    assert.strictEqual(detail.goldMarketPrice, 220000);
    assert.strictEqual(detail.laborCost, 100000);
    assert.strictEqual(detail.otherCost, 10000);
    assert.strictEqual(detail.settingCost, null);
    const st = JSON.parse(detail.stoneArray);
    assert.strictEqual(st.length, 2);
    assert.strictEqual(st[1].warrantyFee, 50000);
    assert.strictEqual(missing.length, 0);
    // 계산: 금 1.4×220000=308000 + (공임100000 + 나석 200000+300000 + 보증서 50000×0.8 + 기타 10000)×1.1
    near(D.compute(detail, calc).manufacturingCost, 308000 + (100000 + 500000 + 40000 + 10000) * 1.1, '제조가격');
});

test('fromRate 18K: 14K 중량 칸은 비우고 순금 = 중량 × 18K 보정 × 18/24', () => {
    const { detail } = D.fromRate(RATE, { karat: '18K', weight18kRate: 1.1, diamondRates: DIAMONDS, goldMarketPrice: 220000 });
    assert.strictEqual(detail.goldWeight14k, null);
    assert.strictEqual(detail.goldWeightPure, Math.round(2.4 * 1.1 * 0.75 * 100) / 100);
});

test('fromRate: 금중량 없음·금시세 없음·단가표에 없는 나석은 비우고 missing 에 표시', () => {
    const { detail, missing } = D.fromRate({ laborCost: 5000, stones: [{ type: '없는나석', qty: 2 }] }, { karat: '14K', diamondRates: DIAMONDS });
    assert.strictEqual(detail.goldWeightPure, null);
    assert.strictEqual(detail.stoneArray, '');
    assert.ok(missing.some(m => m.includes('금중량')));
    assert.ok(missing.some(m => m.includes('없는나석')));
    const g = D.fromRate({ goldWeight14k: 1 }, { karat: '14K' });
    assert.ok(g.missing.some(m => m.includes('금시세')));
});

test('다시 불러오기: 상세 채움 → 상세 계산 값 저장, 제조가격표 값은 priceTableValue, 연결 필드 보존', async () => {
    const db = new MockDb();
    db.store.set('prices/settings', { weightAdjustment18K: 1.1, goldPrice: 150000 });
    DIAMONDS.forEach((d, i) => db.store.set(`prices/diamondRates/items/d${i}`, d));
    const W = load(db);
    const INV = W.InventoryManagementModule;
    INV.employees = [];
    INV.allItems = [{ id: 'a', productName: 'P', color: '14K화이트' }, { id: 'b', productName: 'P', color: '18K옐로우' }];
    INV.rates = [{ ...RATE, productCost: 800000, goldValue: 200000, goldValue18k: 280000 }];
    INV.costs = { b: { itemId: 'b', source: 'order_cancel', sourceOrderId: 'o1', sourceOrderNumber: 'N1' } };
    const plan = INV.buildReloadPlan();
    await INV.attachReloadDetails(plan.rows);
    const ra = plan.rows.find(r => r.item.id === 'a');
    near(ra.detailPrice, 308000 + 650000 * 1.1, '상세 계산 값');
    assert.strictEqual(ra.price, 800000);
    await INV.applyReloadRows(plan.rows);
    const a = db.store.get('inventory_costs/a');
    assert.strictEqual(a.manufacturingPrice, ra.detailPrice);
    assert.strictEqual(a.priceTableValue, 800000);
    assert.strictEqual(a.source, 'priceTable');
    assert.strictEqual(a.detail.goldWeightPure, 1.4);
    const b = db.store.get('inventory_costs/b');
    assert.strictEqual(b.sourceOrderId, 'o1');
    assert.strictEqual(b.karat, '18K');
    assert.ok(b.detail && b.detail.goldWeight14k === null);
    // 저장 후 상세가 있으므로 빠른 수정은 기타비용 조정 규칙을 따른다
    INV.costs = { a };
    assert.ok(INV.hasDetail('a'));
});

test('제품 추가: 폼 상세 → detail + 계산 제조가격 저장, 매장관리 문서에는 원가 필드 없음', async () => {
    const db = new MockDb();
    const W = load(db);
    const INV = W.InventoryManagementModule;
    INV.employees = [];
    const detail = INV.parseFormDetail(JSON.stringify({ goldWeightPure: '1', goldMarketPrice: '200000', laborCost: '100000' }));
    assert.ok(detail);
    await INV.createItems([{ productName: 'N', category: '반지', color: '', size: '', status: '입고중', notes: '', weight: null, price: 1, count: 2, detail }]);
    const costs = [...db.store.entries()].filter(([k]) => k.startsWith('inventory_costs/')).map(([, v]) => v);
    assert.strictEqual(costs.length, 2);
    costs.forEach(c => { assert.strictEqual(c.manufacturingPrice, 310000); assert.strictEqual(c.source, 'detail'); });
    const items = [...db.store.entries()].filter(([k]) => k.startsWith('popup_inventory_items/')).map(([, v]) => v);
    items.forEach(i => { assert.ok(!('detail' in i) && !('manufacturingPrice' in i)); });
    assert.strictEqual(INV.parseFormDetail(''), null);
    assert.strictEqual(INV.parseFormDetail('{bad'), null);
});

(async () => {
    let passed = 0;
    for (const [n, f] of tests) {
        try { await f(); passed++; console.log('PASS', n); } catch (e) { console.log('FAIL', n, '\n   ', e.stack); }
    }
    console.log(`\n${passed}/${tests.length} passed`);
    process.exit(passed === tests.length ? 0 : 1);
})();
