/**
 * 재고 원가 상세 + 다시 불러오기(미입력만·체크 선택) 테스트 — 운영 DB 접속 없음 (메모리 가짜 Firestore)
 * 실행: node scripts/test/inventoryCostDetail.test.js
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { MockDb, FieldValue } = require('./mockFirestore.js');

function load(db) {
    const window = {
        firebaseDb: db,
        app: { currentUserProfile: { role: 'admin', email: 'a@example.com', displayName: '관리자' } },
        Utils: {},
    };
    const ctx = vm.createContext({ window, console, firebase: { firestore: { FieldValue } }, Date, Math, Number, String, Object, Array, JSON, isNaN, parseFloat });
    ['manufacturingCosts.js', 'inventoryResale.js', 'inventoryCostDetail.js', 'inventoryManagement.js']
        .forEach(f => vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules', f), 'utf8'), ctx));
    return window;
}
const W0 = load(new MockDb());
const D = W0.InventoryCostDetail, M = W0.ManufacturingCostsModule, R = W0.InventoryResale;
const calc = d => M.calculate(d);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1, `${msg}: ${a} vs ${b}`);
const tests = []; const test = (n, f) => tests.push([n, f]);

const sample = () => D.normalize({ goldWeightPure: '2', goldMarketPrice: '200000', settingCost: '50000', laborCost: '80000',
    platingCost: '10000', otherCost: '5000', stoneArray: JSON.stringify([{ stoneType: '1부', stoneQty: 10, stonePrice: 30000, totalPrice: 300000 }]),
    stoneMemo: '메모', productWeight: '3.25' }).detail;
// 기대값: 400000 + (50000+80000+10000+300000+5000) × 1.1 = 889500
const EXPECT = 400000 + 445000 * 1.1;

test('계산은 ManufacturingCostsModule.calculate 와 동일 (금값 VAT포함 + 나머지 ×1.1)', () => {
    const d = sample();
    const r = D.compute(d, calc);
    near(r.manufacturingCost, EXPECT, '제조가격');
    near(r.goldValue_auto, 400000, '금값 자동');
    near(r.stoneCostRef, 300000, '나석 참고');
    const direct = calc({ ...d });
    near(r.manufacturingCost, direct.manufacturingCost, 'calculate 직접 호출과 같음');
    // 금값(입력) 우선, 나석 수동입력 우선
    const r2 = D.compute({ ...d, goldValue: 500000, stoneCostManual: 100000 }, calc);
    near(r2.manufacturingCost, 500000 + 245000 * 1.1, '수동값 우선');
});

test('normalize: 빈값 null, 음수·문자 오류, 나석 목록 정리', () => {
    const { detail, errors } = D.normalize({ goldWeightPure: '', laborCost: '-5', settingCost: 'abc', otherCost: '1,000' });
    assert.strictEqual(detail.goldWeightPure, null);
    assert.strictEqual(detail.otherCost, 1000);
    assert.strictEqual(JSON.stringify([...errors].sort()), JSON.stringify(['공임(VAT별도)', '물림비(VAT별도)'].sort()));
    assert.strictEqual(detail.stoneArray, '');
});

test('원래 주문으로 미리 채우기: 원가 항목·나석 목록 복사, 구형식 나석은 참고값을 수동입력으로', () => {
    const order = { goldWeightPure: 2, goldMarketPrice: 200000, goldValue: 0, settingCost: 50000, laborCost: 80000, platingCost: 10000,
        otherCost: 5000, stoneCostManual: 0, stoneArray: JSON.stringify([{ stoneType: '1부', stoneQty: 10, totalPrice: 300000 }]), manufacturingCost: EXPECT };
    const d = D.fromOrder(order);
    assert.strictEqual(d.goldValue, null);
    assert.strictEqual(d.stoneCostManual, null);
    near(D.compute(d, calc).manufacturingCost, EXPECT, '원래 주문과 같은 제조가격');
    const legacy = D.fromOrder({ goldValue: 300000, stoneCostRef: 120000, stonePrice1: 120000, stoneType1: 'x' });
    assert.strictEqual(legacy.stoneCostManual, 120000);
    assert.ok(legacy.stoneMemo);
});

test('빠른 수정 일관성: 차액 ÷1.1 을 기타비용에 더해 목표 제조가격과 정확히 일치', () => {
    const d = sample();
    const a = D.adjustToPrice(d, 1000000, calc);
    assert.ok(a.ok);
    assert.strictEqual(a.price, 1000000);
    near(a.adjusted, (1000000 - EXPECT) / 1.1, '조정액');
    const b = D.adjustToPrice(d, 100000, calc);
    assert.strictEqual(b.ok, false);   // 기타비용 음수 → 거부
});

test('상세 저장: inventory_costs 에 detail·manufacturingPrice·source=detail, 연결 필드 보존, 재고 문서는 그대로', async () => {
    const db = new MockDb();
    const W = load(db);
    const INV = W.InventoryManagementModule;
    INV.costs = { inv1: { itemId: 'inv1', manufacturingPrice: 700000, source: 'order_cancel', sourceOrderId: 'src1', sourceOrderNumber: 'N-1',
        resoldOrderId: 'o2', resoldOrderNumber: 'N-2', resoldAt: null } };
    const doc = INV.detailDoc('inv1', sample());
    assert.strictEqual(doc.source, 'detail');
    near(doc.manufacturingPrice, EXPECT, '제조가격');
    assert.strictEqual(doc.sourceOrderId, 'src1');
    assert.strictEqual(doc.resoldOrderId, 'o2');
    assert.strictEqual(doc.detail.goldWeightPure, 2);
    assert.ok(doc.detail.stoneArray.includes('1부'));
    assert.strictEqual(INV.sourceLabel('detail'), '원가 상세');
});

test('saveCost: 상세 있는 재고에서 숫자만 바꾸면 기타비용 조정 후 상세 유지', async () => {
    const db = new MockDb();
    const W = load(db);
    const INV = W.InventoryManagementModule;
    INV.employees = [];
    const base = INV.detailDoc('inv1', sample());
    INV.costs = { inv1: { ...base, sourceOrderId: 'src1', sourceOrderNumber: 'N-1' } };
    const res = await INV.saveCost('inv1', 900000);
    const saved = db.store.get('inventory_costs/inv1');
    assert.strictEqual(saved.manufacturingPrice, 900000);
    assert.strictEqual(saved.source, 'detail');
    assert.strictEqual(saved.sourceOrderId, 'src1');
    near(saved.detail.otherCost, 5000 + (900000 - EXPECT) / 1.1, '기타비용');
    near(res.adjusted, (900000 - EXPECT) / 1.1, '조정액');
    // 너무 낮추면 저장 거부
    INV.costs = { inv1: saved };
    await assert.rejects(() => INV.saveCost('inv1', 1000));
    // 상세 없는 재고는 기존처럼 manual
    INV.costs = {};
    await INV.saveCost('inv9', 5000);
    assert.strictEqual(db.store.get('inventory_costs/inv9').source, 'manual');
});

test('재판매: 재고 상세 > 원래 주문 > 제조가격만', () => {
    const det = D.asOrderLike(sample(), calc);
    const source = { manufacturingCost: 500000, goldValue: 500000 };
    const b = R.buildCostFields({ salesAmount: 2000000, commissionRate: 10 }, source, Math.round(EXPECT), calc, det);
    assert.strictEqual(b.mode, 'detail');
    assert.strictEqual(b.fields.goldWeightPure, 2);
    assert.strictEqual(b.fields.goldValue, null);
    assert.strictEqual(b.fields.stoneCostManual, 300000);
    near(b.result.manufacturingCost, EXPECT, '제조가격');
    // 상세 없으면 기존 동작(원래 주문)
    assert.strictEqual(R.buildCostFields({}, source, null, calc).mode, 'source');
    assert.strictEqual(R.buildCostFields({}, null, 550000, calc, null).mode, 'price');
});

test('다시 불러오기: 미입력 재고만 목록, 체크한 행만 저장(연결 필드 보존)', async () => {
    const db = new MockDb();
    const W = load(db);
    const INV = W.InventoryManagementModule;
    INV.employees = [];
    INV.allItems = [
        { id: 'a', productName: 'P', color: '14K화이트' },          // 미입력 → 목록
        { id: 'b', productName: 'P', color: '18K옐로우' },          // 미입력(연결만 있음) → 목록
        { id: 'c', productName: 'P', color: '14K화이트' },          // 이미 입력 → 제외
        { id: 'd', productName: 'Q', color: '' },                   // 매칭 안 됨
    ];
    INV.rates = [{ productName: 'P', productCost: 1000, goldValue: 300, goldValue18k: 400 }];
    INV.costs = { b: { itemId: 'b', source: 'order_cancel', sourceOrderId: 'o1', sourceOrderNumber: 'N1' }, c: { itemId: 'c', manufacturingPrice: 50, source: 'manual' } };
    const plan = INV.buildReloadPlan();
    assert.strictEqual(plan.rows.map(r => r.item.id).join(','), 'a,b');
    assert.strictEqual(plan.priced, 1);
    assert.strictEqual(plan.unmatched, 1);
    assert.strictEqual(plan.rows[1].price, 1100);
    await INV.applyReloadRows([plan.rows[1]]);
    assert.ok(!db.store.has('inventory_costs/a'));
    const b = db.store.get('inventory_costs/b');
    assert.strictEqual(b.manufacturingPrice, 1100);
    assert.strictEqual(b.source, 'priceTable');
    assert.strictEqual(b.sourceOrderId, 'o1');
});

(async () => {
    let passed = 0;
    for (const [n, f] of tests) {
        try { await f(); passed++; console.log('PASS', n); } catch (e) { console.log('FAIL', n, '\n   ', e.stack); }
    }
    console.log(`\n${passed}/${tests.length} passed`);
    process.exit(passed === tests.length ? 0 : 1);
})();
