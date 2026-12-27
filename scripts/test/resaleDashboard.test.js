/**
 * 재판매 원가 자동 입력 + 대시보드 상태 체크 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/resaleDashboard.test.js
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

function load(files) {
    const window = { Utils: {} };
    const ctx = vm.createContext({ window, console, Date, Math, Number, String, Object, Array, JSON, isNaN, parseFloat });
    files.forEach(f => vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules', f), 'utf8'), ctx));
    return window;
}
const W = load(['manufacturingCosts.js', 'inventoryResale.js', 'dashboardStatus.js']);
const M = W.ManufacturingCostsModule, R = W.InventoryResale, D = W.DashboardStatus;
const calc = d => M.calculate(d);
const tests = []; const test = (n, f) => tests.push([n, f]);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1, `${msg}: ${a} vs ${b}`);

const source = calc({ salesAmount: 3000000, commissionRate: 10, goldWeightPure: 2, goldMarketPrice: 200000,
    settingCost: 50000, laborCost: 80000, platingCost: 10000, stoneCostManual: 0, stoneArray: JSON.stringify([{ totalPrice: 300000 }]), otherCost: 5000 });

test('제조가격 계산식: 금값(VAT포함) + 나머지×1.1 (2026-12-05)', () => {
    const r = calc({ goldWeightPure: 1, goldMarketPrice: 220000, laborCost: 100000, salesAmount: 1000000, commissionRate: 10 });
    near(r.manufacturingCost, 220000 + 110000, '제조가격');
    near(r.salesProfit, 900000 - 330000, '매출이익');
    const r2 = calc({ goldValue: 300000, settingCost: 10000 });
    near(r2.manufacturingCost, 311000, '금값 수동입력');
});

test('원래 주문 복사: 제조가격 동일, 나석은 수동값으로', () => {
    const target = { salesAmount: 2800000, commissionRate: 10, stoneArray: '[]' };
    const b = R.buildCostFields(target, source, null, calc);
    assert.strictEqual(b.mode, 'source');
    near(b.result.manufacturingCost, source.manufacturingCost, '제조가격');
    assert.strictEqual(b.fields.stoneCostManual, 300000);
    assert.strictEqual(b.fields.goldWeightPure, 2);
    assert.strictEqual(b.adjusted, 0);
    near(b.result.salesProfit, 2800000 * 0.9 - source.manufacturingCost, '매출이익');
});

test('재고 제조가격이 원래 주문과 다르면 기타비용으로 차액 보정', () => {
    const b = R.buildCostFields({ salesAmount: 2800000, commissionRate: 10 }, source, source.manufacturingCost + 110000, calc);
    near(b.result.manufacturingCost, source.manufacturingCost + 110000, '제조가격');
    near(b.adjusted, 100000, '보정액');
});

test('원래 주문 없음: 제조가격 ÷1.1 → 기타비용', () => {
    const b = R.buildCostFields({ salesAmount: 1000000, commissionRate: 0, goldValue: 99999, laborCost: 5 }, null, 550000, calc);
    assert.strictEqual(b.mode, 'price');
    assert.strictEqual(b.fields.otherCost, 500000);
    assert.strictEqual(b.fields.goldValue, null);
    near(b.result.manufacturingCost, 550000, '제조가격');
});

test('새 주문에 나석 목록 가격이 있어도 목표 제조가격으로 맞춤', () => {
    const b = R.buildCostFields({ salesAmount: 1000000, stoneArray: JSON.stringify([{ totalPrice: 200000 }]) }, null, 550000, calc);
    near(b.result.manufacturingCost, 550000, '제조가격');
});

test('원가 자료 없으면 fields null', () => {
    const b = R.buildCostFields({}, null, null, calc);
    assert.strictEqual(b.fields, null);
});

test('주문 update: 계산 필드·연결 포함, 원가를 채우면 입력완료 true (2026-12-28)', () => {
    const b = R.buildCostFields({ salesAmount: 1000000 }, null, 550000, calc);
    const u = R.buildOrderUpdate(b, { inventoryId: 'inv1', sourceOrderId: null }, new Date(0));
    assert.strictEqual(u.resoldInventoryId, 'inv1');
    assert.strictEqual(u.inputCompleted, true);
    near(u.manufacturingCost, 550000, '제조가격');
});

test('후보 주문: 제품 무관, 제작완료·취소·원래주문 제외, 최신순', () => {
    const orders = [
        { id: 'a', productName: '오벌 이터니티 링', orderDate: '2026-12-04' },
        { id: 'b', productName: '라운드 이터니티 2mm 링 [풀파베]', orderDate: '2026-11-01', inputCompleted: true },
        { id: 'c', productName: 'x', canceled: true },
        { id: 'd', productName: 'y', productionComplete: true },
        { id: 'f', productName: 'z', orderDate: '2026-12-01' },
    ];
    assert.deepStrictEqual(R.candidates(orders, { productName: '아무거나' }, 'f').map(o => o.id), ['a', 'b']);
});

test('대시보드 체크: 날짜 비어 있으면 오늘, 있으면 유지', () => {
    const now = new Date('2026-12-05T05:00:00Z');
    const u0 = D.buildUpdate({}, 'workshopRequested', true, now);
    assert.strictEqual(u0.workshopRequested, true); assert.strictEqual(u0.workshopRequestDate, '2026-12-05');
    const u = D.buildUpdate({ completionDate: '2026-12-01' }, 'productionComplete', true, now);
    assert.ok(!('completionDate' in u));
});

test('대시보드 해제: 날짜도 지움, 배송완료는 날짜 없음', () => {
    const now = new Date();
    assert.strictEqual(D.buildUpdate({ shippingReadyDate: '2026-12-01' }, 'shippingReady', false, now).shippingReadyDate, null);
    assert.deepStrictEqual(Object.keys(D.buildUpdate({}, 'delivered', true, now)).sort(), ['delivered', 'updatedAt']);
    assert.throws(() => D.buildUpdate({}, 'xxx', true, now));
});

test('대시보드 한국 날짜: UTC 15시 이후는 다음 날', () => {
    assert.strictEqual(D.todayStr(new Date('2026-12-05T15:30:00Z')), '2026-12-06');
});

test('셀: 권한 없으면 표시만, 있으면 체크박스·나석 목록 안내', () => {
    assert.ok(!D.cellHtml({ id: 'x', stoneRequested: true }, 'stoneRequested', false).includes('checkbox'));
    const h = D.cellHtml({ id: 'x', stoneRequested: true, stoneArray: '[{"a":1}]' }, 'stoneRequested', true);
    assert.ok(h.includes('checked') && h.includes('나석 목록 기준'));
});

let fail = 0;
for (const [n, f] of tests) { try { f(); console.log('✓', n); } catch (e) { fail++; console.log('✗', n, '\n  ', e.message); } }
console.log(`${tests.length - fail}/${tests.length} 통과`); process.exit(fail ? 1 : 0);
