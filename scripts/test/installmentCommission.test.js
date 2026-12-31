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
const rates = IC.normalizeRates(Object.fromEntries(IC.MONTHS.map(m => [m, m <= 2 ? 3 : m <= 12 ? 8 : 14])));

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

test('기본표: (카드사 수수료 + 1.8) × 1.1 을 0~24 전부 손계산 값과 대조', () => {
    const expected = {
        0: 1.98, 1: 1.98, 2: 3.12, 3: 3.83, 4: 4.37, 5: 5.10, 6: 5.37, 7: 5.85, 8: 6.34, 9: 6.82, 10: 7.45, 11: 7.95, 12: 8.45,
        13: 8.94, 14: 9.44, 15: 9.94, 16: 10.44, 17: 10.93, 18: 11.43, 19: 11.58, 20: 12.07, 21: 12.54, 22: 13.02, 23: 13.51, 24: 14.07
    };
    assert.deepStrictEqual(IC.defaultRates(), Object.fromEntries(Object.entries(expected)));
    assert.strictEqual(IC.rateFor(24), 14.07);
});

test('설정표: 빠진 칸·잘못된 값은 계산식 값', () => {
    const n = IC.normalizeRates({ 24: '14.5', 3: 'x', 0: -1 });
    assert.strictEqual(n['24'], 14.5);
    assert.strictEqual(n['3'], 3.83);
    assert.strictEqual(n['0'], 1.98);
});

test('채널 기본 수수료율: 백화점 25 · 신세계V 27 · SSG 28 · 더현대닷컴 25 · 더현대하이 25, 나머지는 없음', () => {
    const r = (purchasePath, purchasePathDetail) => IC.channelRate({ purchasePath, purchasePathDetail });
    ['압구정본점', '무역점', '킨텍스점', '목동점'].forEach(b => assert.strictEqual(r('오프라인', `현대백화점 ${b}`), 25, b));
    assert.strictEqual(r('온라인', '신세계V'), 27);
    assert.strictEqual(r('온라인', 'SSG'), 28);
    assert.strictEqual(r('온라인', '더현대닷컴'), 25);
    assert.strictEqual(r('온라인', '더현대하이'), 25);
    ['공식 온라인 스토어', '쇼룸', '지인', '공구', '반품', '핸드아티', '주얼리쇼', '', undefined]
        .forEach(d => assert.strictEqual(r('온라인', d), null, String(d)));
    // 백화점 판정은 나석 분리 수수료와 같은 기준
    const DSC = require(path.resolve(__dirname, '../../js/modules/deptStoneCommission.js'));
    [['오프라인', '현대백화점 무역점'], ['온라인', '현대백화점 무역점'], ['오프라인', '쇼룸'], ['', '현대백화점 목동점']].forEach(([p, d]) => {
        const o = { purchasePath: p, purchasePathDetail: d };
        assert.strictEqual(IC.channelRate(o) === 25, DSC.isDepartmentOrder(o), `${p}/${d}`);
    });
});

test('신규 저장: 빈 수수료율만 채널 기본값, 0·직접 입력은 유지', () => {
    const save = (detail, commissionRate) => IC.applyToNewOrder(
        { purchasePath: '오프라인', purchasePathDetail: detail, commissionRate }, rates, { keepRate: true }).commissionRate;
    assert.strictEqual(save('현대백화점 무역점', ''), 25);
    assert.strictEqual(save('현대백화점 무역점', null), 25);
    assert.strictEqual(save('현대백화점 무역점', '0'), '0');
    assert.strictEqual(save('현대백화점 무역점', 20), 20);
    assert.strictEqual(save('쇼룸', ''), '', '기본값 없는 채널은 그대로');
    assert.strictEqual(IC.applyToNewOrder({ purchasePathDetail: OWN, commissionRate: '0' }, rates, { keepRate: true }).commissionRate, 0);
});

test('CSV: 빈 수수료율만 채널 기본값, 자사몰 신규 행은 24개월', () => {
    const row = (o) => IC.applyToCsvRow({ purchasePath: '온라인', ...o }, rates);
    assert.strictEqual(row({ purchasePathDetail: 'SSG', commissionRate: '' }).commissionRate, 28);
    assert.strictEqual(row({ purchasePathDetail: 'SSG', commissionRate: '0' }).commissionRate, '0');
    assert.strictEqual(row({ purchasePathDetail: 'SSG', commissionRate: '13' }).commissionRate, '13');
    assert.strictEqual(row({ purchasePathDetail: '더현대하이', commissionRate: '' }).commissionRate, 25);
    assert.strictEqual(row({ purchasePathDetail: '더현대하이', commissionRate: '0' }).commissionRate, '0', '기존 0% 재업로드 유지');
    assert.strictEqual(row({ purchasePathDetail: '쇼룸', commissionRate: '' }).commissionRate, '');
    const own = row({ purchasePathDetail: OWN, commissionRate: '', installmentMonths: '' });
    assert.strictEqual(own.installmentMonths, 24);
    assert.strictEqual(own.commissionRate, 14);
    const etc = row({ purchasePathDetail: OWN, commissionRate: '0', installmentMonths: '기타' });
    assert.ok(!('installmentMonths' in etc));
    assert.strictEqual(etc.commissionRate, '0');
});

// ── 폼 연결 (가짜 입력 요소) ──
function fakeEl(value = '') {
    const handlers = {};
    return {
        value: String(value), style: {}, disabled: false,
        ownerDocument: { createElement: () => ({ style: {}, textContent: '' }) },
        insertAdjacentElement(_, el) { this.hint = el; },
        addEventListener(t, fn) { (handlers[t] ||= []).push(fn); },
        set(v, type) { this.value = String(v); (handlers[type] || []).forEach(fn => fn()); }
    };
}
function form({ path: p = '', detail = '', months = '', rate = '' }, opts) {
    const f = { pathSelect: fakeEl(p), detailSelect: fakeEl(detail), monthsSelect: fakeEl(months), rateInput: fakeEl(rate), wrap: fakeEl() };
    f.binding = IC.bindForm(f, opts);
    f.channel = (path2, d) => { f.pathSelect.value = path2; f.detailSelect.set(d, 'change'); };
    f.months = (m) => f.monthsSelect.set(m, 'change');
    f.type = (v) => f.rateInput.set(v, 'input');
    return f;
}

test('신규 폼: 채널을 바꾸면 기본값도 바뀌고, 기본값 없는 채널은 자동값을 지운다', () => {
    IC._state.rates = null;
    const f = form({ months: 24 }, { isNew: true });
    assert.strictEqual(f.rateInput.value, '');
    f.channel('온라인', OWN); assert.strictEqual(String(f.rateInput.value), '14.07');
    assert.strictEqual(f.wrap.style.display, '');
    f.months(6); assert.strictEqual(String(f.rateInput.value), '5.37');
    f.channel('오프라인', '현대백화점 무역점'); assert.strictEqual(String(f.rateInput.value), '25');
    assert.strictEqual(f.wrap.style.display, 'none');
    f.channel('온라인', 'SSG'); assert.strictEqual(String(f.rateInput.value), '28');
    f.channel('온라인', '더현대하이'); assert.strictEqual(String(f.rateInput.value), '25');
    f.channel('온라인', '쇼룸'); assert.strictEqual(String(f.rateInput.value), '');
});

test('신규 폼: 직접 고친 값(0 포함)은 채널을 바꿔도 유지, 비우면 다시 자동', () => {
    const f = form({ months: 24 }, { isNew: true });
    f.channel('온라인', 'SSG'); f.type('0');
    f.channel('오프라인', '현대백화점 무역점'); assert.strictEqual(f.rateInput.value, '0');
    f.type(''); f.channel('온라인', '신세계V'); assert.strictEqual(String(f.rateInput.value), '27');
});

test('신규 폼: 자사몰은 직접 고친 뒤 개월수를 바꾸면 다시 계산, 이후 또 수정 가능', () => {
    const f = form({ path: '온라인', detail: OWN, months: 24 }, { isNew: true });
    assert.strictEqual(String(f.rateInput.value), '14.07');
    f.type('9'); f.months(12); assert.strictEqual(String(f.rateInput.value), '8.45');
    f.type('9.9'); assert.strictEqual(f.binding.isRateTouched(), true);
});

test('다시 연 입력값(restored): 직접 고친 0 을 덮지 않고, 빈값은 기본값', () => {
    const f = form({ path: '온라인', detail: OWN, months: 24, rate: 0 }, { isNew: true, restored: true });
    assert.strictEqual(f.rateInput.value, '0');
    f.channel('온라인', 'SSG'); assert.strictEqual(f.rateInput.value, '0');
    const g = form({ path: '온라인', detail: OWN, months: 24 }, { isNew: true, restored: true });
    assert.strictEqual(String(g.rateInput.value), '14.07');
});

test('기존 주문 폼: 열기만 하면 그대로, 채널을 바꾸면 기본값, 되돌리면 저장된 값', () => {
    const f = form({ path: '온라인', detail: OWN, months: 24, rate: 14 });
    assert.strictEqual(f.rateInput.value, '14');
    f.channel('온라인', 'SSG'); assert.strictEqual(String(f.rateInput.value), '28');
    f.channel('온라인', OWN); assert.strictEqual(String(f.rateInput.value), '14');
    f.months(12); assert.strictEqual(String(f.rateInput.value), '8.45');
    // 개월수 없는 '기타' 주문
    const e = form({ path: '온라인', detail: OWN, months: '', rate: '7.000000000000001' });
    assert.strictEqual(e.rateInput.value, '7.000000000000001');
    e.months(3); assert.strictEqual(String(e.rateInput.value), '3.83');
    e.months(''); assert.strictEqual(e.rateInput.value, '7.000000000000001');
    // 백화점 20% 로 저장된 주문을 다른 백화점 지점으로
    const d = form({ path: '오프라인', detail: '현대백화점 무역점', months: '', rate: 20 });
    d.channel('오프라인', '현대백화점 목동점'); assert.strictEqual(d.rateInput.value, '20');
    d.channel('오프라인', '지인'); assert.strictEqual(d.rateInput.value, '20', '기본값 없는 채널은 기존 값 유지');
    d.channel('온라인', OWN); assert.strictEqual(d.monthsSelect.value, '24'); assert.strictEqual(String(d.rateInput.value), '14.07');
});

test('기존 더현대하이 0% 주문: 열어서 다른 칸만 고쳐 저장해도 0% 유지', () => {
    const original = { purchasePath: '온라인', purchasePathDetail: '더현대하이', commissionRate: 0 };
    const f = form({ path: '온라인', detail: '더현대하이', rate: 0 });
    assert.strictEqual(f.rateInput.value, '0');
    const out = IC.applyToEditedOrder({ ...original, commissionRate: f.rateInput.value, remark: '메모' }, original, 'DEL');
    assert.strictEqual(parseFloat(out.commissionRate), 0);
    assert.ok(!('installmentMonths' in out));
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
