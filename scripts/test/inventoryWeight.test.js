/**
 * 재고 제품중량(productWeight) 테스트 — 운영 DB 접속 없음 (메모리 가짜 Firestore)
 * 실행: node scripts/test/inventoryWeight.test.js
 */
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { MockDb, FieldValue } = require('./mockFirestore.js');

function loadModule(db) {
    const window = {
        firebaseDb: db,
        app: { currentUserProfile: { role: 'admin', email: 'a@example.com', displayName: '관리자' } },
        Utils: {},
    };
    const ctx = vm.createContext({ window, console, firebase: { firestore: { FieldValue } }, Date, Math, Number, String, Object, Array, isNaN });
    vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules/inventoryManagement.js'), 'utf8'), ctx);
    return window.InventoryManagementModule;
}

const tests = [];
const test = (n, f) => tests.push([n, f]);

test('parseWeight: 빈값 null, 숫자 소수 2자리, 잘못된 값 NaN', () => {
    const M = loadModule(new MockDb());
    assert.strictEqual(M.parseWeight(''), null);
    assert.strictEqual(M.parseWeight(undefined), null);
    assert.strictEqual(M.parseWeight('3.256'), 3.26);
    assert.strictEqual(M.parseWeight('12g'), 12);
    assert.strictEqual(M.parseWeight(0), 0);
    assert.ok(Number.isNaN(M.parseWeight('-1')));
    assert.ok(Number.isNaN(M.parseWeight('abc')));
});

test('표시: 없으면 빈칸, 있으면 g', () => {
    const M = loadModule(new MockDb());
    assert.strictEqual(M.weightText({}), '');
    assert.strictEqual(M.weightText({ productWeight: 3.5 }), '3.5g');
});

test('등록: 중량 입력 시 저장, 미입력 시 필드 없음', async () => {
    const db = new MockDb();
    const M = loadModule(db);
    M.employees = [];
    await M.createItems([
        { productName: 'A', category: '반지', color: '', size: '', status: '입고중', notes: '', weight: 3.25, price: null, count: 1 },
        { productName: 'B', category: '반지', color: '', size: '', status: '입고중', notes: '', weight: null, price: null, count: 1 },
    ]);
    const items = [...db.store.entries()].filter(([k]) => k.startsWith('popup_inventory_items/')).map(([, v]) => v);
    assert.strictEqual(items.find(i => i.productName === 'A').productWeight, 3.25);
    assert.ok(!('productWeight' in items.find(i => i.productName === 'B')));
});

test('폼: 기존 값 표시, 없으면 빈칸', () => {
    const M = loadModule(new MockDb());
    M.productNames = [];
    assert.ok(/name="productWeight"[^>]*value="2.75"/.test(M.itemFormHtml({ id: 'x', productWeight: 2.75 })));
    assert.ok(/name="productWeight"[^>]*value=""/.test(M.itemFormHtml({ id: 'y' })));
});

(async () => {
    let passed = 0;
    for (const [n, f] of tests) {
        try { await f(); passed++; console.log('PASS', n); } catch (e) { console.log('FAIL', n, '\n   ', e.message); }
    }
    console.log(`\n${passed}/${tests.length} passed`);
    process.exit(passed === tests.length ? 0 : 1);
})();
