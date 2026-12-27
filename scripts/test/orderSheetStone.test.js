/**
 * 주문서 출력 나석정보 표시 형식 테스트 — 운영 DB 접속 없음
 * 실행: node scripts/test/orderSheetStone.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null };
vm.runInThisContext(fs.readFileSync(path.resolve(__dirname, '../../js/modules/salesManagement.js'), 'utf8'));
const f = v => window.SalesManagementModule.formatOrderSheetStoneInfo(v);

const changed = [
    ['14 × 1.7mm, 2 × 1.5mm, 16 × 0.9mm', '1.7mm x 14개, 1.5mm x 2개, 0.9mm x 16개'], // 대표님 예시
    ['18 × 3mm(1부)', '3mm(1부) x 18개'],
    ['2 × 1.5캐럿, 1 × 3부', '1.5캐럿 x 2개, 3부 x 1개'],
    ['2 × 페어컷 5.8x3.8mm', '페어컷 5.8x3.8mm x 2개'],
    ['1 × 랩사파이어 오벌컷(8×6mm)', '랩사파이어 오벌컷(8×6mm) x 1개'],
    ['1 × 오벌컷 2캐럿(9.9x7mm/h4.3mm)', '오벌컷 2캐럿(9.9x7mm/h4.3mm) x 1개'],
    ['4 × 마퀴즈컷(7x3.5mm, 3부), 2 × 1.5mm', '마퀴즈컷(7x3.5mm, 3부) x 4개, 1.5mm x 2개'],
    ['1 × 사각 사파이어', '사각 사파이어 x 1개'],
    ['2 × 5x3mm', '5x3mm x 2개'],
    ['2 x 페어 5x3mm', '페어 5x3mm x 2개'],
    ['1 X 0.5ct', '0.5ct x 1개'],
    ['1*0.5ct', '0.5ct x 1개'],
    ['14 × 1.7mm\n2 × 1.5mm', '1.7mm x 14개\n1.5mm x 2개'],
    ['1.5mm x 43', '1.5mm x 43개'], // 예전 형식
    ['쿠션컷 1캐럿 x 1', '쿠션컷 1캐럿 x 1개'],
    ['마퀴즈컷(4.5x2.5mm) x 5, 7부 x 1', '마퀴즈컷(4.5x2.5mm) x 5개, 7부 x 1개'],
    ['페어컷 2캐럿(11x6.8mm/h4.3mm) x 1', '페어컷 2캐럿(11x6.8mm/h4.3mm) x 1개'],
    ['14 × 1.7mm, 확인 필요', '1.7mm x 14개, 확인 필요'],
];
const same = ['', '1.7mm x 14개', '1.7mm x 14개, 1.5mm x 2개', '0.9 x 16', '페어컷 5 x 3', '1.5mm x 0', '1.5mm x 2.5', '1.5mmx43', '2 × 1.5mm x 3', '고객 확인 x 2',
    '5x3mm', '5 x 3mm', '8×6mm', '14.35x9.26x5.98mm', '5 × 3 × 2mm', '16 × 0.9', '1.7mm', '3ct 오벌컷 (VVS)', '0 × 1.7mm',
    '1.5 × 2mm', '2 x 고객 확인', '1 × 5개', '메인 다이아 2 × 1.5mm', 3, undefined];

changed.forEach(([a, b]) => { assert.strictEqual(f(a), b); assert.strictEqual(f(b), b, '두 번 적용해도 같음'); });
same.forEach(v => assert.strictEqual(f(v), v));
console.log(`${changed.length + same.length}/${changed.length + same.length} passed`);
