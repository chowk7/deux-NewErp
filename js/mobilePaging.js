/**
 * 휴대폰 목록 10건씩 (2026-12-18 CFO)
 *
 * - 휴대폰·태블릿 화면(<html class="is-mobile">)에서만 동작한다. PC 화면은 기존 페이지 넘김 그대로.
 * - 목록은 처음 10건만 보여 주고, 아래 [더 보기]를 누를 때마다 10건씩 늘린다.
 * - 매출표·원가표는 Firestore 조회 자체도 10건씩(limit + startAfter 커서) 받는다.
 *   검색·필터·정렬·연도·구매취소 보기를 쓰는 순간에는 전체를 한 번 받아 기존 방식대로 정확히 계산한다.
 * 끄기: localStorage.setItem('erpMobilePaging', 'off') 후 새로고침 → 예전 페이지 넘김.
 */
(function () {
    'use strict';
    const SIZE = 10;

    function active() {
        try { if (localStorage.getItem('erpMobilePaging') === 'off') return false; } catch (e) { /* 저장소 막힘 */ }
        return document.documentElement.classList.contains('is-mobile');
    }

    /**
     * 정렬된 쿼리에서 다음 묶음을 받는다. size+1 건을 읽어 다음 묶음이 있는지 판단한다.
     * @returns {{docs: firebase.firestore.QueryDocumentSnapshot[], last: any, hasMore: boolean}}
     */
    async function fetchPage(query, after, size = SIZE) {
        const q = after ? query.startAfter(after) : query;
        // 커서 다음 묶음은 읽기 캐시(js/queryCache.js)를 거치지 않고 서버에서 받는다 (첫 묶음만 캐시·실시간 구독)
        const snap = after ? await q.limit(size + 1).get({ source: 'default' }) : await q.limit(size + 1).get();
        const docs = snap.docs.slice(0, size);
        return { docs, last: docs.length ? docs[docs.length - 1] : after, hasMore: snap.docs.length > size };
    }

    /**
     * [더 보기] 막대. container 안을 채운다.
     * opts: { shown, total (모르면 null), hasMore, loading, note, onMore }
     */
    function renderMore(container, { shown, total = null, hasMore, loading = false, note = '', onMore }) {
        if (!container) return;
        const count = total == null
            ? `${shown.toLocaleString('ko-KR')}건 표시`
            : `${shown.toLocaleString('ko-KR')} / 총 ${total.toLocaleString('ko-KR')}건`;
        const btn = hasMore
            ? `<button type="button" class="btn btn-sm erp-more-btn" ${loading ? 'disabled' : ''} style="width:100%;max-width:320px;">${loading ? '불러오는 중…' : `더 보기 (${SIZE}건)`}</button>`
            : '';
        container.innerHTML = `
            <div class="erp-more" style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 8px;background:#f9fafb;border-radius:6px;margin-top:8px;">
                ${btn}
                <div style="color:#6b7280;font-size:0.85rem;">${count}${note ? ` · ${note}` : ''}</div>
            </div>`;
        const b = container.querySelector('.erp-more-btn');
        if (b && onMore) b.addEventListener('click', () => { b.disabled = true; b.textContent = '불러오는 중…'; onMore(); });
    }

    window.MobilePaging = { SIZE, active, fetchPage, renderMore };
})();
