/**
 * 재판매 원가 입력 시 '입력 완료' 자동 체크 테스트 (2026-12-28) — 운영 DB 접속 없음 (메모리 가짜 Firestore)
 * 실행: node scripts/test/resaleAutoComplete.test.js
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { MockDb, FieldValue } = require('./mockFirestore.js');

const ORDERS = 'sales/orders/items';
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1, `${msg}: ${a} vs ${b}`);
const tests = []; const test = (n, f) => tests.push([n, f]);

/** 재고 1개(inv1) + 주문을 넣고 재판매 처리를 실행한다 */
async function run({ order, cost = {}, source = null, confirmAnswer = true, failUpdate = false }) {
    const db = new MockDb();
    const notes = [], confirms = [];
    const window = {
        firebaseDb: db,
        app: { currentUserProfile: { role: 'admin', email: 'a@example.com', displayName: '관리자' } },
        Utils: { showNotification: m => notes.push(m) },
        SalesManagementModule: { allOrders: [{ id: 'old' }] },
    };
    const ctx = vm.createContext({ window, console: { ...console, info() {} }, firebase: { firestore: { FieldValue } }, confirm: m => { confirms.push(m); return confirmAnswer; },
        Date, Math, Number, String, Object, Array, JSON, isNaN, parseFloat });
    ['deptStoneCommission.js', 'manufacturingCosts.js', 'inventoryResale.js', 'inventoryCostDetail.js', 'inventoryManagement.js']
        .forEach(f => vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules', f), 'utf8'), ctx));
    assert.ok(window.DeptStoneCommission, '나석 수수료 모듈 로드');
    const base = { orderNumber: 'T-1', customerName: '테스트고객', productName: '테스트 반지', salesAmount: 2000000, orderAmount: 2000000, commissionRate: 10 };
    db.store.set(`${ORDERS}/new1`, { ...base, ...order });
    if (source) db.store.set(`${ORDERS}/src1`, source);
    window.ManufacturingCostsModule.allCosts = [{ id: 'old' }];
    const INV = window.InventoryManagementModule;
    INV.costs = { inv1: cost };
    const updates = [];
    const apply = db._apply.bind(db);
    db._apply = (p, d, m) => {
        if (failUpdate) throw new Error('mock network error');
        updates.push({ path: p, data: d }); return apply(p, d, m);
    };
    let res, error;
    try { res = await INV.applyResaleCost({ id: 'inv1', productName: '테스트 반지' }, { resaleOrderId: 'new1' }, new Date()); } catch (e) { error = e; }
    return { res, error, window, notes, confirms, saved: db.store.get(`${ORDERS}/new1`),
        orderWrites: updates.filter(u => u.path === `${ORDERS}/new1`) };
}

const SOURCE = { goldWeightPure: 2, goldMarketPrice: 200000, laborCost: 100000, stoneCostRef: 300000, manufacturingCost: 840000, inputCompleted: true };
const DETAIL = { goldWeightPure: 1, goldMarketPrice: 200000, laborCost: 100000 };   // 200000 + 100000×1.1 = 310000

/** 원가와 입력 완료가 주문 문서 한 번의 쓰기에 같이 들어갔는지 */
function assertCompleted(r, cost, mode) {
    assert.ifError(r.error);
    assert.strictEqual(r.res.mode, mode);
    assert.strictEqual(r.res.inputCompleted, true);
    assert.strictEqual(r.saved.inputCompleted, true);
    near(r.saved.manufacturingCost, cost, '제조가격');
    assert.strictEqual(r.orderWrites.length, 1);
    assert.strictEqual(r.orderWrites[0].data.inputCompleted, true);
    near(r.orderWrites[0].data.manufacturingCost, cost, '같은 쓰기의 제조가격');
}

test('재고 상세 원가 → 체크', async () => {
    const r = await run({ order: {}, cost: { manufacturingPrice: 310000, detail: DETAIL } });
    assertCompleted(r, 310000, 'detail');
    near(r.saved.salesProfit, 2000000 * 0.9 - 310000, '매출이익');
    assert.strictEqual(r.confirms.length, 0);
});

test('원래 주문 원가 → 체크', async () => {
    assertCompleted(await run({ order: { inputCompleted: false }, cost: { sourceOrderId: 'src1' }, source: SOURCE }), 840000, 'source');
});

test('제조가격만 → 체크', async () => {
    assertCompleted(await run({ order: {}, cost: { manufacturingPrice: 550000 } }), 550000, 'price');
});

test('원가 자료 없음 → 주문을 쓰지 않음 (미체크 유지)', async () => {
    for (const c of [{ order: {} }, { order: {}, cost: { sourceOrderId: 'src1' }, source: { manufacturingCost: 0 } }, { order: {}, cost: { sourceOrderId: '없는주문' } }]) {
        const r = await run(c);
        assert.ifError(r.error);
        assert.strictEqual(r.orderWrites.length, 0);
        assert.ok(!('inputCompleted' in r.saved));
        assert.match(r.notes[0], /입력 완료는 그대로/);
    }
});

test('원가 자료 없음 + 이미 체크된 주문 → 체크·원가 그대로', async () => {
    const r = await run({ order: { inputCompleted: true, manufacturingCost: 700000 } });
    assert.strictEqual(r.orderWrites.length, 0);
    assert.strictEqual(r.saved.inputCompleted, true);
    assert.strictEqual(r.saved.manufacturingCost, 700000);
});

test('이미 체크된 주문 덮어쓰기 → 체크 유지, 확인창 안내', async () => {
    const r = await run({ order: { inputCompleted: true, manufacturingCost: 700000 }, cost: { manufacturingPrice: 550000 } });
    assertCompleted(r, 550000, 'price');
    assert.match(r.confirms[0], /입력 완료 체크는 유지/);
});

test('원가만 있던 주문 덮어쓰기 → 확인창에 자동 체크 안내, 취소하면 그대로', async () => {
    const c = { order: { manufacturingCost: 700000 }, cost: { manufacturingPrice: 550000 } };
    const ok = await run(c);
    assertCompleted(ok, 550000, 'price');
    assert.match(ok.confirms[0], /입력 완료도 자동으로 체크/);
    const no = await run({ ...c, confirmAnswer: false });
    assert.strictEqual(no.res.cancelled, true);
    assert.strictEqual(no.orderWrites.length, 0);
    assert.ok(!('inputCompleted' in no.saved));
});

test('저장 실패 → 원가도 체크도 남지 않음', async () => {
    const r = await run({ order: {}, cost: { manufacturingPrice: 550000 }, failUpdate: true });
    assert.ok(r.error);
    assert.ok(!('inputCompleted' in r.saved) && !('manufacturingCost' in r.saved));
});

test('백화점 나석 15% 주문: 나석 15% + 나머지 25% 로 이익 계산, 수동 체크 결과와 동일', async () => {
    const r = await run({ cost: { manufacturingPrice: 1100000 }, order: {
        purchasePath: '오프라인', purchasePathDetail: '현대백화점 목동점', salesAmount: 5000000, orderAmount: 5000000, commissionRate: 25,
        deptStoneApplied: true, deptStonePaymentAuto: 2000000, deptStonePaymentManual: null, deptStoneCommissionRate: 15 } });
    assertCompleted(r, 1100000, 'price');
    // 수수료 = 2,000,000×15% + 3,000,000×25% = 1,050,000
    near(r.saved.salesProfit, 5000000 - 1050000 - 1100000, '매출이익');
    near(r.saved.salesProfitRate, 57, '이익률');
    const patch = r.window.DeptStoneCommission.buildProfitPatch(r.saved);
    near(patch.salesProfit, r.saved.salesProfit, 'buildProfitPatch 와 동일');
    assert.strictEqual(r.saved.deptStoneApplied, true);
});

test('저장 뒤 매출표·제조원가표 캐시를 비워 다시 읽게 함', async () => {
    const r = await run({ order: {}, cost: { manufacturingPrice: 550000 } });
    assert.strictEqual(r.window.SalesManagementModule.allOrders.length, 0);
    assert.strictEqual(r.window.ManufacturingCostsModule.allCosts.length, 0);
});

(async () => {
    let fail = 0;
    for (const [n, f] of tests) { try { await f(); console.log('✓', n); } catch (e) { fail++; console.log('✗', n, '\n  ', e.message); } }
    console.log(`${tests.length - fail}/${tests.length} 통과`); process.exit(fail ? 1 : 0);
})();
