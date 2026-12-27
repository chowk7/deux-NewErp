/**
 * 주문을 새로 만드는 경로가 delivered:false 를 저장하는지 (대시보드 표시 조건) — 운영 DB 접속 없음
 * 실행: node scripts/test/orderDelivered.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { MockDb, Timestamp } = require('./mockFirestore.js');

const read = f => fs.readFileSync(path.resolve(__dirname, '../../js', f), 'utf8');
const ORDERS = 'sales/orders/items/';
// app.js loadDashboard 의 실제 조회 값
const DASH = vm.runInNewContext(read('app.js').match(/where\('delivered', 'in', (\[.*?\])\)/)[1]);
const onDashboard = o => DASH.some(v => v === o.delivered);
const tests = []; const test = (n, f) => tests.push([n, f]);

function env(orders) {
    const db = new MockDb();
    const inputs = {}, csv = {};
    orders.forEach((o, i) => { inputs[`order_${i}_productName`] = { value: '테스트 반지', style: {} }; inputs[`order_${i}_phone`] = { value: '010-0000-0000' }; });
    // 가짜 Firestore 에 merge 저장 추가
    const Doc = Object.getPrototypeOf(db.collection('a').doc('b'));
    const state = { failSet: null };
    const plainSet = Doc.set;
    const patched = async function (d, opt) {
        if (state.failSet && state.failSet(this.path, d)) throw new Error('mock network error');
        if (opt?.merge && this.db.store.has(this.path)) return this.update(d);
        return plainSet.call(this, d);
    };
    Doc.set = patched;
    const window = {
        firebaseDb: db,
        Utils: { showNotification() {}, openCsvUploadModal: (f, cb) => { csv.run = cb; } },
        PhoneGuard: { normalize: v => ({ ok: true, value: v.replace(/\D/g, '') }), validationError: m => Object.assign(new Error(m), { silent: true }) },
    };
    const ctx = vm.createContext({ window, navigator: { onLine: true }, alert() {}, console: { ...console, error() {}, log() {} },
        firebase: { firestore: { Timestamp } }, setTimeout,
        document: { getElementById: () => null, querySelector: s => inputs[(s.match(/name="(.*?)"/) || [])[1]] || null } });
    vm.runInContext(read('modules/salesManagement.js'), ctx);
    const S = window.SalesManagementModule;
    S.loadOrders = async () => {};
    const saved = () => [...db.store.entries()].filter(([k]) => k.startsWith(ORDERS)).map(([k, v]) => ({ key: k, ...v }));
    const restore = () => { Doc.set = plainSet; };
    return { db, S, state, saved, csv, window, ctx, restore };
}
const popup = n => ({ id: `pop${n}`, orderNumber: `T-${n}`, orderDate: '2026-12-28', customerName: '테스트고객', productName: '테스트 반지', salesAmount: 1000, orderAmount: 1000 });

test('매장관리 싱크: 새 주문은 delivered false → 대시보드 조회에 걸림', async () => {
    const orders = [popup(1), { ...popup(2), photos: ['https://storage.googleapis.com/new_erp/o/a.jpg'] }, { ...popup(3), delivered: true }];
    const e = env(orders);
    try { await e.S.saveDetailedSyncOrders(orders, ['테스트 반지']); } finally { e.restore(); }
    assert.strictEqual(e.saved().length, 3);
    e.saved().forEach(o => { assert.strictEqual(o.delivered, false); assert.ok(onDashboard(o)); assert.strictEqual(o.importedFrom, 'popup_sales'); });
});

test('일부 실패 후 재저장: 배송완료로 바뀐 주문은 true 유지, 못 저장한 주문은 false', async () => {
    const orders = [popup(1), { ...popup(2), photos: ['https://storage.googleapis.com/new_erp/o/a.jpg'] }];
    const e = env(orders);
    const progress = { saved: new Set(), docIds: {} };
    try {
        e.state.failSet = (p, d) => d.orderNumber === 'T-2';   // 2번은 사진만 저장되고 본문 저장 실패
        await assert.rejects(e.S.saveDetailedSyncOrders(orders, ['테스트 반지'], progress));
        const first = ORDERS + progress.docIds[0], second = ORDERS + progress.docIds[1];
        assert.strictEqual(e.db.store.get(first).delivered, false);
        assert.ok(e.db.store.has(second) && !('delivered' in e.db.store.get(second)));
        await e.db.collection('sales').doc('orders').collection('items').doc(progress.docIds[0]).update({ delivered: true });
        e.state.failSet = null;
        await e.S.saveDetailedSyncOrders(orders, ['테스트 반지'], progress);
        assert.strictEqual(e.db.store.get(first).delivered, true);
        assert.strictEqual(e.db.store.get(second).delivered, false);
        assert.strictEqual(e.saved().length, 2);
    } finally { e.restore(); }
});

test('매출표 CSV: 열 없음·빈칸·N → false, Y → true', async () => {
    const e = env([]);
    e.restore();
    e.S.openOrderCsvUpload();
    await e.csv.run([{ orderNumber: 'a' }, { orderNumber: 'b', delivered: '' }, { orderNumber: 'c', delivered: 'N' }, { orderNumber: 'd', delivered: 'Y' }]);
    const by = Object.fromEntries(e.saved().map(o => [o.orderNumber, o.delivered]));
    assert.deepStrictEqual(by, { a: false, b: false, c: false, d: true });
});

test('제조원가표 CSV: 주문ID 없는 새 문서만 delivered 저장, 기존 주문은 유지', async () => {
    const e = env([popup(1)]);
    try {
        vm.runInContext(read('modules/manufacturingCosts.js'), e.ctx);
        const M = e.window.ManufacturingCostsModule;
        M.load = () => {};
        e.db.store.set(ORDERS + 'old', { delivered: true });
        const B = e.db.batch.bind(e.db);
        e.db.batch = () => { const b = B(); b.set = (r, d) => b.ops.push([r.path, { ...(e.db.store.get(r.path) || {}), ...d }, 'set']); return b; };
        M.openCsvUpload();
        await e.csv.run([{ orderId: 'old', laborCost: '1' }, { laborCost: '2' }]);
        assert.strictEqual(e.db.store.get(ORDERS + 'old').delivered, true);
        assert.strictEqual(e.saved().find(o => o.key !== ORDERS + 'old').delivered, false);
    } finally { e.restore(); }
});

(async () => {
    let fail = 0;
    for (const [n, f] of tests) { try { await f(); console.log('✓', n); } catch (e) { fail++; console.log('✗', n, '\n  ', e.stack.split('\n').slice(0, 4).join('\n')); } }
    console.log(`${tests.length - fail}/${tests.length} 통과`); process.exit(fail ? 1 : 0);
})();
