/**
 * 매출표 첨부이미지 보기 테스트 — 운영 DB·저장소 접속 없음
 * 실행: node scripts/test/orderImages.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null };
const src = fs.readFileSync(path.resolve(__dirname, '../../js/modules/salesManagement.js'), 'utf8');
vm.runInThisContext(src);
const S = window.SalesManagementModule;
const GCS = S.GCS_IMAGE_PREFIX;
const FB = 'https://firebasestorage.googleapis.com/v0/b/test/o/a.jpg?alt=media';
const tests = []; const test = (n, f) => tests.push([n, f]);

/** broken: 열리지 않는 주소에 들어 있는 글자, fb: path → {size} (없으면 object-not-found) */
function env({ broken = [], fb = {}, status = 200, offline = false, user = true, fbError = null } = {}) {
    const calls = { signed: [], fb: [] };
    window.firebaseAuth = { currentUser: user ? { getIdToken: async () => 'tok' } : null };
    window.fetch = async (u, o) => {
        if (offline) throw new TypeError('Failed to fetch');
        assert.strictEqual(o.headers.Authorization, 'Bearer tok');
        const p = decodeURIComponent(u.split('path=')[1]);
        assert.ok(u.startsWith('/api/signed-url?'));
        calls.signed.push(p);
        return { status, ok: status === 200, json: async () => ({ url: `${GCS}${p}?sig=1` }) };
    };
    const need = p => { if (fbError || !fb[p]) throw Object.assign(new Error('x'), { code: fbError || 'storage/object-not-found' }); return fb[p]; };
    window.firebaseStorage = { ref: p => ({ getDownloadURL: async () => { calls.fb.push(p); need(p); return `https://firebasestorage.googleapis.com/${p}`; }, getMetadata: async () => need(p) }) };
    const img = { set src(u) { this.shown = u; setTimeout(() => (broken.some(b => u.includes(b)) ? this.onerror() : this.onload())); } };
    return { calls, img };
}
const entry = v => S._orderImageEntries({ images: { t: v } }, 't');

test('저장 형식 정리: 배열 전부, 객체·문자열·단일 값, 빈 값 제외', () => {
    assert.deepStrictEqual(entry([{ path: 'a', url: GCS + 'a' }, 'b', { path: 'c', url: FB }, null, '']),
        [{ path: 'a', url: GCS + 'a' }, { path: 'b', url: '' }, { path: 'c', url: FB }]);
    assert.deepStrictEqual(entry('one.jpg'), [{ path: 'one.jpg', url: '' }]);
    assert.deepStrictEqual(entry([{ url: GCS + 'x/y.jpg' }]), [{ path: 'x/y.jpg', url: GCS + 'x/y.jpg' }]);
    assert.deepStrictEqual(entry([{ path: 'p', url: 'javascript:1' }]), [{ path: 'p', url: '' }]);
    assert.deepStrictEqual(entry(undefined), []);
});

test('비공개 GCS url → 저장된 주소 대신 서명 주소', async () => {
    const e = env();
    assert.strictEqual(await S._loadOrderImage(entry([{ path: 'o/1.jpg', url: GCS + 'o/1.jpg' }])[0], e.img), `${GCS}o/1.jpg?sig=1`);
    assert.deepStrictEqual(e.calls, { signed: ['o/1.jpg'], fb: [] });
});

test('Firebase url → 그대로 사용', async () => {
    const e = env();
    assert.strictEqual(await S._loadOrderImage({ path: 'a', url: FB }, e.img), FB);
    assert.deepStrictEqual(e.calls, { signed: [], fb: [] });
});

test('문자열 path: GCS 에 있으면 서명 주소, 없으면 Firebase Storage', async () => {
    let e = env();
    assert.match(await S._loadOrderImage({ path: 'a.jpg', url: '' }, e.img), /new_erp\/a\.jpg\?sig/);
    assert.deepStrictEqual(e.calls.fb, []);
    e = env({ broken: ['new_erp'], fb: { 'a.jpg': { size: 10 } } });
    assert.strictEqual(await S._loadOrderImage({ path: 'a.jpg', url: '' }, e.img), 'https://firebasestorage.googleapis.com/a.jpg');
});

test('실패 이유 안내: 파일 없음·0바이트·권한·로그인·서버·네트워크', async () => {
    const str = { path: 'a.jpg', url: '' };
    const fail = (opt, en, re) => assert.rejects(S._loadOrderImage(en, env(opt).img), re);
    await fail({ broken: ['new_erp'] }, str, /파일이 없거나/);
    await fail({ broken: ['new_erp'] }, { path: 'a.jpg', url: GCS + 'a.jpg' }, /파일이 없거나/);
    await fail({ broken: ['firebasestorage'], fb: { 'a.jpg': { size: 0 } } }, { path: 'a.jpg', url: FB }, /0바이트/);
    await fail({ broken: ['new_erp', 'firebasestorage'], fb: { 'a.jpg': { size: 0 } } }, str, /0바이트/);
    await fail({ broken: ['new_erp'], fbError: 'storage/unauthorized' }, str, /storage\/unauthorized/);
    await fail({ user: false }, str, /로그인/);
    await fail({ status: 401 }, str, /로그인/);
    await fail({ status: 500 }, str, /500/);
    await fail({ offline: true }, str, /네트워크/);
});

test('이미지 없음·주문 없음 → 안내 (조용히 끝나지 않음)', () => {
    const notes = [];
    window.Utils = { showNotification: m => notes.push(m) };
    S.orders = []; S.allOrders = [{ id: 'x', images: {} }];
    S.viewOrderImage('x', 'salesReceipt'); S.viewOrderImage('none', 'salesReceipt');
    assert.strictEqual(notes.length, 2);
});

test('비로그인 /api/image 를 새 코드에서 쓰지 않음, 서버 이미지 정책에 두 저장소 허용', () => {
    const part = src.slice(src.indexOf('// ===== 첨부이미지 보기'), src.indexOf('* 주문서 출력용 나석정보 표시'));
    assert.ok(part.length > 1000 && !part.includes('/api/image'));
    const csp = fs.readFileSync(path.resolve(__dirname, '../../api/server.js'), 'utf8').match(/imgSrc: \[(.*)\]/)[1];
    assert.ok(csp.includes('https://storage.googleapis.com') && csp.includes('https://firebasestorage.googleapis.com'));
});

(async () => {
    let fail = 0;
    for (const [n, f] of tests) { try { await f(); console.log('✓', n); } catch (e) { fail++; console.log('✗', n, '\n  ', e.message); } }
    console.log(`${tests.length - fail}/${tests.length} 통과`); process.exit(fail ? 1 : 0);
})();
