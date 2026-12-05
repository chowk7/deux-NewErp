/**
 * 대시보드 작업 상태 체크 (2026-12-05 CFO)
 *
 * 대시보드 표의 나석신청·공방신청·제작완료·배송준비·배송완료를 체크박스로 바로 바꾼다.
 *   - 주문관리(orderManagement.js STATUS_FIELDS)와 같은 필드를 쓴다 → 양쪽 화면에 같은 값이 보인다.
 *   - 체크: 여부 필드 true + 날짜 필드가 비어 있으면 오늘 날짜(YYYY-MM-DD)를 넣는다. 이미 있으면 그대로 둔다.
 *   - 해제: 여부 필드 false + 날짜 필드도 지운다(null). (CFO 확정)
 *   - 배송완료는 날짜 필드가 없다. 체크하면 주문이 대시보드 목록에서 빠진다.
 *   - 나석신청: 주문관리에 나석 목록(stoneArray)이 있으면 저장할 때 목록 기준으로 다시 계산된다 → 안내만 띄운다.
 *   - 수정 권한: 매출표(orders) 메뉴에 접근할 수 있는 사용자만. 나머지는 표시만.
 */
(function (root) {
    const STEPS = [
        { key: 'stoneRequested',     dateKey: 'stoneRequestDate',    label: '나석신청' },
        { key: 'workshopRequested',  dateKey: 'workshopRequestDate', label: '공방신청' },
        { key: 'productionComplete', dateKey: 'completionDate',      label: '제작완료' },
        { key: 'shippingReady',      dateKey: 'shippingReadyDate',   label: '배송준비' },
        { key: 'delivered',          dateKey: null,                  label: '배송완료' },
    ];

    function todayStr(now = new Date()) {
        // 한국 시간 기준 날짜
        const k = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
        return `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, '0')}-${String(k.getDate()).padStart(2, '0')}`;
    }

    function stepOf(key) {
        return STEPS.find(s => s.key === key) || null;
    }

    /** 체크 변경 → Firestore update 데이터 (순수 함수) */
    function buildUpdate(order, key, checked, now = new Date()) {
        const step = stepOf(key);
        if (!step) throw new Error(`알 수 없는 상태 항목: ${key}`);
        const upd = { [key]: !!checked, updatedAt: now };
        if (step.dateKey) {
            if (checked) {
                const cur = order && order[step.dateKey];
                if (!cur) upd[step.dateKey] = todayStr(now);
            } else {
                upd[step.dateKey] = null;
            }
        }
        return upd;
    }

    function hasStoneList(order) {
        const raw = order && order.stoneArray;
        if (!raw) return false;
        try {
            const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return Array.isArray(arr) && arr.length > 0;
        } catch (e) { return false; }
    }

    function esc(v) {
        return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    /** 셀 HTML. editable=false 면 기존처럼 ✓/○ 표시만 */
    function cellHtml(order, key, editable) {
        const v = !!(order && order[key]);
        if (!editable) {
            return v ? '<span style="color:#10b981;font-weight:600;">✓</span>' : '<span style="color:#d1d5db;">○</span>';
        }
        const step = stepOf(key);
        const date = step && step.dateKey ? (order[step.dateKey] || '') : '';
        let title = step ? step.label : '';
        if (date) title += ` · ${date}`;
        if (key === 'stoneRequested' && hasStoneList(order)) title += ' · 나석 목록 기준 자동값(주문관리에서 저장하면 목록 기준으로 다시 계산됨)';
        return `<input type="checkbox" class="dash-status-cb" data-id="${esc(order.id)}" data-key="${esc(key)}" ${v ? 'checked' : ''} title="${esc(title)}" style="width:18px;height:18px;cursor:pointer;">`;
    }

    const api = { STEPS, todayStr, stepOf, buildUpdate, hasStoneList, cellHtml };
    root.DashboardStatus = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
