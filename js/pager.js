/**
 * 표 페이지 나눔 (판관비·고객목록표, 2026-12-14) — 매출표 페이지 버튼과 같은 모양
 * ErpPager.render(container, { page, pageSize, total, onChange(page, pageSize) })
 */
(function () {
    'use strict';
    const SIZES = [10, 50, 100, 200];

    function render(container, { page, pageSize, total, onChange }) {
        if (!container) return;
        // 휴대폰: 페이지 넘김 대신 처음 10건 + [더 보기] (2026-12-18). 데이터 조회·검색·합계는 모듈 그대로(전체 기준).
        const MP = window.MobilePaging;
        if (MP && MP.active()) {
            if (container.dataset.mMore !== '1') {
                container.dataset.mMore = '1';
                if (pageSize !== MP.SIZE || page !== 1) { onChange(1, MP.SIZE); return; }
            }
            const shown = Math.min(page * pageSize, total);
            MP.renderMore(container, {
                shown, total, hasMore: shown < total,
                onMore: () => onChange(1, shown + MP.SIZE)
            });
            return;
        }
        delete container.dataset.mMore;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const current = Math.min(Math.max(1, page), totalPages);
        if (total <= SIZES[0] && pageSize >= total) { container.innerHTML = ''; return; }
        const maxButtons = 5;
        let start = Math.max(1, current - Math.floor(maxButtons / 2));
        const end = Math.min(totalPages, start + maxButtons - 1);
        if (end - start + 1 < maxButtons) start = Math.max(1, end - maxButtons + 1);

        let pages = '';
        for (let i = start; i <= end; i++) {
            pages += `<button type="button" class="btn btn-sm erp-page-btn" data-page="${i}" style="min-width:36px;${i === current ? 'background:#3b82f6;color:white;' : ''}">${i}</button>`;
        }
        const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
        container.innerHTML = `
            <div class="erp-pager" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px 16px;padding:16px;background:#f9fafb;border-radius:6px;margin-top:8px;">
                <label style="display:flex;align-items:center;gap:8px;margin:0;">페이지당 행:
                    <select class="erp-page-size" style="padding:6px 12px;border:1px solid #d1d5db;border-radius:4px;">
                        ${SIZES.map(n => `<option value="${n}" ${n === pageSize ? 'selected' : ''}>${n}개</option>`).join('')}
                    </select>
                </label>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm erp-page-btn" data-page="${current - 1}" ${current <= 1 ? 'disabled' : ''}>이전</button>
                    ${pages}
                    <button type="button" class="btn btn-sm erp-page-btn" data-page="${current + 1}" ${current >= totalPages ? 'disabled' : ''}>다음</button>
                </div>
                <div style="color:#6b7280;font-size:0.875rem;">${from} - ${Math.min(current * pageSize, total)} / 총 ${total.toLocaleString('ko-KR')}개</div>
            </div>`;
        container.querySelectorAll('.erp-page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const p = Number(btn.dataset.page);
                if (p >= 1 && p <= totalPages && p !== current) onChange(p, pageSize);
            });
        });
        container.querySelector('.erp-page-size')?.addEventListener('change', (e) => onChange(1, parseInt(e.target.value, 10) || 50));
    }

    window.ErpPager = { render };
})();
