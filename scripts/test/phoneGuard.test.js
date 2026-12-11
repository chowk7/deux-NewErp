/**
 * 고객(구매자) 핸드폰 번호 필수 검증 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/phoneGuard.test.js
 */
const path = require('path');
const assert = require('assert');
const P = require(path.resolve(__dirname, '../../js/modules/phoneGuard.js'));

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('빈값 → 필수 안내', () => {
    ['', '   ', null, undefined, '---'].forEach(v => {
        const r = P.normalize(v);
        assert.strictEqual(r.ok, false, String(v));
        assert.strictEqual(r.reason, 'empty');
        assert.strictEqual(r.message, '고객 핸드폰 번호를 입력해 주세요');
    });
});

test('정상값 → 숫자만 저장 (하이픈·공백·점 허용)', () => {
    assert.deepStrictEqual(P.normalize('010-1234-5678'), { ok: true, value: '01012345678' });
    assert.deepStrictEqual(P.normalize('01012345678'), { ok: true, value: '01012345678' });
    assert.deepStrictEqual(P.normalize(' 010 1234 5678 '), { ok: true, value: '01012345678' });
    assert.deepStrictEqual(P.normalize('010.1234.5678'), { ok: true, value: '01012345678' });
    assert.deepStrictEqual(P.normalize('010-123-4567'), { ok: true, value: '0101234567' }); // 10자리
});

test('형식 오류 → 형식 안내', () => {
    ['011-1234-5678', '02-123-4567', '1012345678', '010-123-456', '010-1234-56789', '경기도 고양시', '0'].forEach(v => {
        const r = P.normalize(v);
        assert.strictEqual(r.ok, false, v);
        assert.strictEqual(r.reason, 'format', v);
    });
});

test('validationError 는 silent 표시', () => {
    const e = P.validationError('x');
    assert.ok(e instanceof Error);
    assert.strictEqual(e.silent, true);
    assert.strictEqual(e.message, 'x');
});

test('CSV 헤더: 새 라벨과 예전 라벨(연락처) 모두 phone 으로 매핑', () => {
    global.window = {};
    const src = require('fs').readFileSync(path.resolve(__dirname, '../../js/utils.js'), 'utf8');
    // utils.js 는 window.Utils 객체 리터럴 — 브라우저 의존 없이 _mapCsvToObjects 만 꺼내 쓴다
    new Function('window', 'document', 'localStorage', src)(global.window, {}, {});
    const U = global.window.Utils;
    const fields = [
        { key: 'customerName', label: '고객명' },
        { key: 'phone', label: '고객(구매자) 핸드폰 번호', aliases: ['연락처'] },
    ];
    assert.deepStrictEqual(U._mapCsvToObjects(fields, ['고객명', '연락처'], [['홍길동', '01011112222']]),
        [{ customerName: '홍길동', phone: '01011112222' }]);
    assert.deepStrictEqual(U._mapCsvToObjects(fields, ['고객명', '고객(구매자) 핸드폰 번호'], [['홍길동', '01033334444']]),
        [{ customerName: '홍길동', phone: '01033334444' }]);
});

(async () => {
    for (const [name, fn] of tests) {
        try { await fn(); passed += 1; console.log('  ok  ', name); }
        catch (e) { console.error('  FAIL', name, '\n', e.message); process.exitCode = 1; }
    }
    console.log(`${passed}/${tests.length} passed`);
})();
