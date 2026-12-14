/**
 * Firestore 읽기 캐시 (메뉴 이동 속도 개선 시안, 2026-12-14)
 *
 * 문제: 메뉴를 누를 때마다 각 모듈이 같은 컬렉션(주문 전체 등)을 서버에서 다시 받아온다.
 * 방법: 같은 쿼리를 두 번째 부를 때부터는 onSnapshot 실시간 구독이 유지하고 있는 최신 결과를 돌려준다.
 *   - 첫 호출은 지금처럼 서버에서 읽고, 동시에 그 쿼리를 구독한다.
 *   - 구독은 다른 사람·다른 기기·매장관리 앱이 바꾼 내용도 실시간으로 받는다 (변경된 문서만 전송).
 *   - 내가 저장한 내용은 구독에 즉시 반영된다 (Firestore 로컬 반영).
 *   - 구독이 아직 서버 결과를 못 받았거나 오류가 나면 원래대로 서버에서 읽는다.
 * 모듈 코드는 바꾸지 않는다. 대상 컬렉션 목록(WATCH)에 있는 쿼리만 캐시한다.
 * 끄기: localStorage.setItem('erpQueryCache', 'off') 후 새로고침.
 */
(function () {
    'use strict';
    const fs = window.firebase && window.firebase.firestore;
    if (!fs || !fs.Query || !fs.DocumentReference) return;
    try { if (localStorage.getItem('erpQueryCache') === 'off') return; } catch (e) { /* 저장소 막힘: 캐시 사용 */ }

    // 메뉴 이동 때 반복해서 읽는 컬렉션·문서
    const WATCH = new Set([
        'sales/orders/items', 'sales/customers/items', 'sales/adminExpenses/items',
        'prices/productRates/items', 'prices/diamondRates/items', 'prices/newProductPricing/items',
        'prices/optionCharges/items', 'promotions', 'popup_inventory_items', 'inventory_costs',
        'inventory/items/records', 'inventory/gold/items', 'popup_employees',
    ]);
    const WATCH_DOCS = new Set(['settings/requiredFields', 'prices/settings', 'adminSettings/discount']);
    const MAX_QUERIES = 30; // 구독 상한 (오래 안 쓴 것부터 해제)

    const Q = fs.Query.prototype;
    const D = fs.DocumentReference.prototype;
    const origQueryGet = Q.get;
    const origDocGet = D.get;

    // 쿼리 객체에 컬렉션 경로를 실어 보낸다 (where·orderBy·limit 결과에도 이어짐).
    // 그 밖의 메서드(startAfter 등)로 만든 쿼리는 경로가 없어 캐시하지 않는다.
    ['where', 'orderBy', 'limit'].forEach(name => {
        const orig = Q[name];
        if (typeof orig !== 'function') return;
        Q[name] = function (...args) {
            const next = orig.apply(this, args);
            const base = this.__qcPath || (this instanceof fs.CollectionReference ? this.path : null);
            if (base && next) next.__qcPath = base;
            return next;
        };
    });

    const entries = []; // { query?, path, unsub, snap, ready, lastUsed }
    const stats = { hit: 0, miss: 0, bypass: 0 };

    function pathOf(q) {
        if (q.__qcPath) return q.__qcPath;
        if (q instanceof fs.CollectionReference) return q.path;
        return null;
    }

    function evict() {
        while (entries.length > MAX_QUERIES) {
            entries.sort((a, b) => a.lastUsed - b.lastUsed);
            const old = entries.shift();
            try { old.unsub && old.unsub(); } catch (e) { /* noop */ }
        }
    }

    function subscribe(entry, target) {
        entry.unsub = target.onSnapshot(
            { includeMetadataChanges: false },
            snap => {
                // 서버 기준 결과만 쓴다 (메모리에만 있는 일부 결과로 빈 목록을 돌려주지 않도록)
                if (snap.metadata && snap.metadata.fromCache) return;
                entry.snap = snap; entry.ready = true;
                if (entry.resolve) { entry.resolve(snap); entry.resolve = entry.reject = null; }
            },
            err => {
                console.warn('[QueryCache] 구독 오류, 서버 직접 읽기로 전환:', entry.path, err && err.message);
                entry.ready = false; entry.snap = null;
                if (entry.reject) { entry.reject(err); entry.resolve = entry.reject = null; }
                const i = entries.indexOf(entry); if (i >= 0) entries.splice(i, 1);
            });
    }

    // 첫 조회: 구독을 걸고 그 첫 서버 결과를 돌려준다 (get 과 구독이 같은 문서를 두 번 읽지 않도록).
    // 구독이 실패하면 원래 get 으로 읽는다.
    function firstSnap(entry, target, fallback) {
        entry.first = new Promise((resolve, reject) => { entry.resolve = resolve; entry.reject = reject; });
        entries.push(entry);
        subscribe(entry, target);
        evict();
        return entry.first.catch(() => fallback());
    }

    Q.get = async function (options) {
        const path = pathOf(this);
        if (options || !path || !WATCH.has(path)) { stats.bypass++; return origQueryGet.call(this, options); }
        let entry = entries.find(e => e.query && e.path === path && e.query.isEqual(this));
        if (entry && entry.ready && entry.snap) { entry.lastUsed = Date.now(); stats.hit++; return entry.snap; }
        stats.miss++;
        if (entry && entry.first) return entry.first.catch(() => origQueryGet.call(this));
        entry = { query: this, path, snap: null, ready: false, lastUsed: Date.now() };
        return firstSnap(entry, this, () => origQueryGet.call(this));
    };

    D.get = async function (options) {
        const path = this.path;
        if (options || !WATCH_DOCS.has(path)) return origDocGet.call(this, options);
        let entry = entries.find(e => !e.query && e.path === path);
        if (entry && entry.ready && entry.snap) { entry.lastUsed = Date.now(); stats.hit++; return entry.snap; }
        stats.miss++;
        if (entry && entry.first) return entry.first.catch(() => origDocGet.call(this));
        entry = { query: null, path, snap: null, ready: false, lastUsed: Date.now() };
        return firstSnap(entry, this, () => origDocGet.call(this));
    };

    window.QueryCache = {
        stats,
        size: () => entries.length,
        // 전부 해제: 다음 읽기부터 다시 서버에서 받는다 (로그아웃·강제 새로고침용)
        clear() { entries.splice(0).forEach(e => { try { e.unsub && e.unsub(); } catch (x) { /* noop */ } }); },
    };
})();
