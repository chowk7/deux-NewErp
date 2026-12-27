/**
 * 백화점 나석 분리 수수료 "한 알이 1캐럿 이상일 때만" 규칙 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/deptStoneCommission.test.js
 */
const path = require('path');
const assert = require('assert');
const DSC = require(path.resolve(__dirname, '../../js/modules/deptStoneCommission.js'));

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const settings = DSC.settingsFromDoc({ departmentStoneMargin: 15, stoneCommissionEffectiveDate: '2026-11-12' });
const P = settings.stonePrices;
const order = (stones, extra = {}) => ({
    purchasePath: '오프라인', purchasePathDetail: '현대백화점 목동점', category: 'R(반지)', orderDate: '2026-12-27',
    orderAmount: 2000000, salesAmount: 2000000, commissionRate: 25, manufacturingCost: 800000, inputCompleted: true,
    stoneArray: JSON.stringify(stones.map(([stoneType, stoneQty]) => ({ stoneType, stoneQty }))), ...extra
});
const calc = (stones, extra) => DSC.calcStonePaymentAuto(order(stones, extra), settings, []);
const ETERNITY = [['오벌컷 (5x3.5mm) 0.17ct', 7]];

test('0.17ct × 7 = 1.19ct → 미적용, 안내 문구', () => {
    const r = calc(ETERNITY);
    assert.strictEqual(r.amount, 0);
    assert.strictEqual(r.basis, '총 1.19ct · 한 알 최대 0.17ct (1ct 미만)');
    assert.strictEqual(DSC.buildOrderFields(order(ETERNITY), settings, {}), null); // 적용 이력 없으면 손대지 않음
    assert.match(DSC.renderOrderBreakdownHtml(order(ETERNITY), null, settings), /한 알이 1ct 이상인 나석 없음/);
});

test('한 알 0.99ct × 3 → 미적용, 정확히 1ct → 적용', () => {
    assert.strictEqual(calc([['0.99ct', 3]]).amount, 0);
    assert.strictEqual(calc([['1캐럿', 1]]).amount, P.generalRound['1']);
});

test('1ct 1개 + 멜리(mm) → 1ct 구간 적용', () => {
    const r = calc([['1캐럿', 1], ['1.5mm', 20]]);
    assert.strictEqual(r.amount, P.generalRound['1']);
    assert.strictEqual(r.totalCarat, 1);
});

test('여러 알 중 하나가 1ct 이상 → 금액 구간은 합계 캐럿', () => {
    const r = calc([['1캐럿', 1], ['0.5ct', 2]]);
    assert.strictEqual(r.totalCarat, 2);
    assert.strictEqual(r.amount, P.generalRound['2']);
    assert.strictEqual(calc([['오벌컷 1.5ct', 1], ['0.17ct', 4]]).amount, P.generalFancy['2']); // 2.18ct
});

test('귀걸이는 기존과 같음: 한 알 기준 × 수량', () => {
    const E = { category: 'E(귀걸이)' };
    assert.strictEqual(calc([['1캐럿', 2]], E).amount, P.earringRound['1'] * 2);
    assert.strictEqual(calc([['페어컷 1.5캐럿', 2], ['0.5ct', 2]], E).amount, P.earringFancy['1.5'] * 2);
    const small = calc([['0.7ct', 2]], E);
    assert.strictEqual(small.amount, 0);
    assert.strictEqual(small.basis, '1ct 미만');
});

test('나석 목록 없이 나석중량만 있는 주문의 대체 판단은 그대로', () => {
    const r = calc([], { stoneWeight: 1.19 });
    assert.strictEqual(r.source, 'costTableStoneWeight');
    assert.strictEqual(r.amount, P.generalRound['1']);
});

test('수동 나석결제액은 한 알 1ct 미만이어도 유지', () => {
    const o = order(ETERNITY, { deptStoneApplied: true, deptStonePaymentAuto: 1100000, deptStonePaymentManual: 500000, deptStoneCommissionRate: 15 });
    const p = DSC.buildOrderFields(o, settings, {});
    assert.strictEqual(p.deptStoneApplied, true);
    assert.strictEqual(p.deptStonePaymentManual, 500000);
    assert.strictEqual(p.deptStonePayment, 500000);
    assert.strictEqual(p.deptCommissionTotal, 500000 * 0.15 + 1500000 * 0.25);
});

const applied = () => order(ETERNITY, {
    deptStoneApplied: true, deptStonePaymentAuto: 1100000, deptStonePaymentManual: null, deptStonePayment: 1100000,
    deptStoneCommissionRate: 15, deptStoneCommission: 165000, deptGeneralCommission: 225000, deptCommissionTotal: 390000,
    salesProfit: 810000, salesProfitRate: 40.5
});

test('이미 적용된 주문 수정·저장 → 해제, 수수료·매출이익 갱신', () => {
    const o = applied();
    const p = DSC.buildOrderFields(o, settings, { manual: '' });
    assert.strictEqual(p.deptStoneApplied, false);
    assert.strictEqual(p.deptStonePayment, 0);
    assert.strictEqual(p.deptStonePaymentAuto, 0);
    assert.strictEqual(p.deptStoneCommission, 0);
    assert.strictEqual(p.deptGeneralCommission, 500000);
    assert.strictEqual(p.deptCommissionTotal, 500000);
    const merged = { ...o, ...p };
    assert.strictEqual(DSC.getOrderCommission(merged).total, 500000);
    assert.deepStrictEqual(DSC.buildProfitPatch(merged), { salesProfit: 700000, salesProfitRate: 35 });
});

test('applyToSavedOrder(주문관리·제조원가 저장 경로) → 문서에 해제 결과 기록', async () => {
    let saved = null;
    const ref = { get: async () => ({ exists: true, data: applied }), update: async d => { saved = d; } };
    const node = { collection: () => node, doc: () => ref };
    ref.collection = () => node;
    globalThis.window = { firebaseDb: node, SalesManagementModule: { productRates: [{ id: 'x' }] } };
    DSC._settingsCache = settings;
    DSC._settingsCachedAt = Date.now();
    await DSC.applyToSavedOrder('doc1');
    assert.strictEqual(saved.deptStoneApplied, false);
    assert.strictEqual(saved.deptCommissionTotal, 500000);
    assert.strictEqual(saved.salesProfit, 700000);
});

(async () => {
    for (const [name, fn] of tests) {
        try { await fn(); passed++; } catch (e) { console.error(`FAIL ${name}\n  ${e.message}`); process.exitCode = 1; }
    }
    console.log(`${passed}/${tests.length} passed`);
})();
