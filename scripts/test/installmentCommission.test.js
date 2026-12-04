/**
 * 자사몰 할부 개월수별 수수료율 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/installmentCommission.test.js
 */
const path = require('path');
const assert = require('assert');
const IC = require(path.resolve(__dirname, '../../js/modules/installmentCommission.js'));

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const OWN = '공식 온라인 스토어';

// 설정표 예: 0~2개월 3%, 3~12개월 8%, 13~24개월 14%
const rates = IC.normalizeRates(Object.fromEntries(IC.MONTHS.map(m => [m, m <= 2 ? 3 : m <= 12 ? 8 : 14])), 13);

test('자사몰 판정은 구매경로상세 공식 온라인 스토어만', () => {
    assert.strictEqual(IC.isOwnMall({ purchasePathDetail: OWN }), true);
    assert.strictEqual(IC.isOwnMall(' 공식 온라인 스토어 '), true);
    ['신세계V', 'SSG', '더현대하이', '쇼룸', '', undefined].forEach(d =>
        assert.strictEqual(IC.isOwnMall({ purchasePathDetail: d }), false, String(d)));
});

test('개월수 정규화 0~24 정수만', () => {
    assert.strictEqual(IC.normalizeMonths(24), 24);
    assert.strictEqual(IC.normalizeMonths('0'), 0);
    assert.strictEqual(IC.normalizeMonths('12개월'), 12);
    assert.strictEqual(IC.normalizeMonths('일시불'), 0);
    [undefined, null, '', '기타', 25, -1, 3.5, 'abc', '100'].forEach(v =>
        assert.strictEqual(IC.normalizeMonths(v), null, String(v)));
});

test('기본표는 모든 개월수 같은 값, 빠진 칸은 기본값', () => {
    const d = IC.defaultRates(13);
    assert.strictEqual(Object.keys(d).length, 25);
    assert.ok(Object.values(d).every(v => v === 13));
    const n = IC.normalizeRates({ 24: '14.5', 3: 'x', 0: -1 }, 13);
    assert.strictEqual(n['24'], 14.5);
    assert.strictEqual(n['3'], 13);
    assert.strictEqual(n['0'], 13);
});

test('표시: 자사몰 개월수 없음 → 기타, 자사몰 아님 → 빈값', () => {
    assert.strictEqual(IC.displayLabel({ purchasePathDetail: OWN }), '기타');
    assert.strictEqual(IC.displayLabel({ purchasePathDetail: OWN, installmentMonths: 24 }), '24개월');
    assert.strictEqual(IC.displayLabel({ purchasePathDetail: OWN, installmentMonths: 0 }), '0개월(일시불)');
    assert.strictEqual(IC.displayLabel({ purchasePathDetail: '신세계V', installmentMonths: 24 }), '');
});

test('신규 자사몰: 미선택 → 24개월 + 24개월 수수료율', () => {
    const out = IC.applyToNewOrder({ purchasePathDetail: OWN, commissionRate: 0 }, rates);
    assert.strictEqual(out.installmentMonths, 24);
    assert.strictEqual(out.commissionRate, 14);
    const out2 = IC.applyToNewOrder({ purchasePathDetail: OWN, installmentMonths: '', commissionRate: '' }, rates, { keepRate: true });
    assert.strictEqual(out2.installmentMonths, 24);
    assert.strictEqual(out2.commissionRate, 14, '빈 수수료율은 표 값');
});

test('신규 자사몰: 개월수별 수수료율 차등', () => {
    assert.strictEqual(IC.applyToNewOrder({ purchasePathDetail: OWN, installmentMonths: '0' }, rates).commissionRate, 3);
    assert.strictEqual(IC.applyToNewOrder({ purchasePathDetail: OWN, installmentMonths: '6' }, rates).commissionRate, 8);
    assert.strictEqual(IC.applyToNewOrder({ purchasePathDetail: OWN, installmentMonths: 24 }, rates).commissionRate, 14);
});

test('신규 자사몰: 사용자가 직접 바꾼 수수료율은 유지', () => {
    const out = IC.applyToNewOrder({ purchasePathDetail: OWN, installmentMonths: '6', commissionRate: 9.5 }, rates, { keepRate: true });
    assert.strictEqual(out.installmentMonths, 6);
    assert.strictEqual(out.commissionRate, 9.5);
});

test('신규 자사몰 아님: 할부 필드 제거, 수수료율 그대로', () => {
    const out = IC.applyToNewOrder({ purchasePathDetail: '현대백화점 무역점', installmentMonths: '24', commissionRate: 25 }, rates);
    assert.ok(!('installmentMonths' in out));
    assert.strictEqual(out.commissionRate, 25);
});

test('수정: 기타(빈값) 선택이면 기존 주문 필드를 만들지 않음', () => {
    const original = { purchasePathDetail: OWN, commissionRate: 7 };
    const out = IC.applyToEditedOrder({ purchasePathDetail: OWN, installmentMonths: '', commissionRate: 7 }, original, 'DEL');
    assert.ok(!('installmentMonths' in out));
    assert.strictEqual(out.commissionRate, 7);
});

test('수정: 개월수 선택하면 저장, 자사몰에서 빠지면 삭제', () => {
    const original = { purchasePathDetail: OWN, installmentMonths: 24, commissionRate: 14 };
    assert.strictEqual(IC.applyToEditedOrder({ purchasePathDetail: OWN, installmentMonths: '3' }, original, 'DEL').installmentMonths, 3);
    assert.strictEqual(IC.applyToEditedOrder({ purchasePathDetail: 'SSG' }, original, 'DEL').installmentMonths, 'DEL');
    assert.ok(!('installmentMonths' in IC.applyToEditedOrder({ purchasePathDetail: 'SSG' }, { purchasePathDetail: OWN }, 'DEL')));
});

test('CSV: 빈값·기타는 필드 없음(24 기본 적용 안 함), 숫자는 저장', () => {
    const a = IC.applyToCsvRow({ purchasePathDetail: OWN, installmentMonths: '', commissionRate: '7' }, rates);
    assert.ok(!('installmentMonths' in a));
    const b = IC.applyToCsvRow({ purchasePathDetail: OWN, installmentMonths: '기타', commissionRate: '7' }, rates);
    assert.ok(!('installmentMonths' in b));
    const c = IC.applyToCsvRow({ purchasePathDetail: OWN, installmentMonths: '12', commissionRate: '' }, rates);
    assert.strictEqual(c.installmentMonths, 12);
    assert.strictEqual(c.commissionRate, 8);
    const d = IC.applyToCsvRow({ purchasePathDetail: OWN, installmentMonths: '12', commissionRate: '10' }, rates);
    assert.strictEqual(d.commissionRate, '10', '수수료율 칸이 있으면 그대로');
    assert.strictEqual(IC.csvValue({ purchasePathDetail: OWN }), '기타');
    assert.strictEqual(IC.csvValue({ purchasePathDetail: OWN, installmentMonths: 6 }), 6);
});

test('소급 계획: 개월수 있는 자사몰 주문 중 수수료율이 다른 건만', () => {
    const orders = [
        { id: 'a', purchasePathDetail: OWN, installmentMonths: 24, commissionRate: 13 }, // 14로
        { id: 'b', purchasePathDetail: OWN, installmentMonths: 24, commissionRate: 14 }, // 같음
        { id: 'c', purchasePathDetail: OWN, commissionRate: 7 },                         // 기타 — 제외
        { id: 'd', purchasePathDetail: 'SSG', installmentMonths: 24, commissionRate: 13 } // 자사몰 아님
    ];
    assert.deepStrictEqual(IC.planReapply(orders, rates), [{ id: 'a', months: 24, from: 13, to: 14 }]);
});

test('계산 연결: 저장된 commissionRate 로 수수료·매출이익이 개월수별로 달라짐 (P&L 과 같은 식)', () => {
    // profitLoss.getOrderCommissionCost / DeptStoneCommission.getOrderCommission 은 salesAmount × commissionRate / 100
    const commission = (o) => (parseFloat(o.salesAmount) || 0) * (parseFloat(o.commissionRate) || 0) / 100;
    const base = { purchasePathDetail: OWN, salesAmount: 1000000, manufacturingCost: 400000 };
    const m0 = IC.applyToNewOrder({ ...base, installmentMonths: 0 }, rates);
    const m24 = IC.applyToNewOrder({ ...base }, rates);
    assert.strictEqual(commission(m0), 30000);
    assert.strictEqual(commission(m24), 140000);
    assert.strictEqual(base.salesAmount - commission(m0) - base.manufacturingCost, 570000);
    assert.strictEqual(base.salesAmount - commission(m24) - base.manufacturingCost, 460000);
    // 기존 '기타' 주문은 저장된 수수료율 그대로
    assert.strictEqual(commission({ ...base, commissionRate: 7 }), 70000);
});

test('드롭다운: 신규는 24 선택·기타 없음, 기존은 기타 선택', () => {
    const n = IC.optionsHtml(null);
    assert.ok(/value="24" selected/.test(n));
    assert.ok(!n.includes('기타'));
    assert.strictEqual((n.match(/<option/g) || []).length, 25);
    const e = IC.optionsHtml(undefined, { allowEtc: true });
    assert.ok(/value="" selected>기타/.test(e));
    assert.ok(/value="6" selected/.test(IC.optionsHtml(6, { allowEtc: false })));
});

let passed = 0;
for (const [name, fn] of tests) {
    try { fn(); passed++; console.log('PASS', name); }
    catch (e) { console.log('FAIL', name, '\n   ', e.message); }
}
console.log(`\n${passed}/${tests.length} passed`);
process.exit(passed === tests.length ? 0 : 1);
