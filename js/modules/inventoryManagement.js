/**
 * Inventory Management Module (매장관리 기준)
 *
 * 원본 데이터: 매장관리 프로그램(DI_store_mangement)의 재고 컬렉션을 그대로 사용한다.
 *   - popup_inventory_items : 재고 1문서 = 실물 1개 (id, productName, category, color, size, status, notes,
 *                             createdAt, updatedAt, updatedBy) — 매장관리 app.js와 같은 형식으로만 쓴다.
 *     productWeight (2026-12-04, ERP 추가): 제품중량 g, 숫자(소수 2자리). 선택 입력 — 없으면 빈칸 표시.
 *       매장관리 앱은 이 필드를 읽지 않으며, 수정은 update()라 매장관리에서 고쳐도 지워지지 않는다.
 *     숨김·삭제 필드 (2026-11-08, 매장관리도 같은 규칙):
 *       hiddenAt       : 숨김 상태(재작업·재판매·삭제)로 바뀐 일시. 숨김끼리 이동할 때는 유지, 숨김 해제 시 제거
 *       hiddenAtManual : 숨김일을 사람이 직접 고친 경우 true
 *       deletedAt / deletedBy / prevStatus : 소프트 삭제(status='삭제') 일시·처리자 이메일·삭제 직전 상태.
 *                        문서는 지우지 않으며, 복원하면 prevStatus로 되돌리고 세 필드를 제거한다.
 *   - popup_inventory_logs  : 등록·상태변경 이력 (매장관리와 같은 형식). 삭제·복원·숨김일수정도 같은 형식으로 남긴다.
 * ERP 전용 데이터:
 *   - inventory_costs/{itemId} : 제조가격 (manufacturingPrice, updatedAt, updatedBy, source ...)
 *     → 제조가격은 매장관리 문서에 넣지 않는다. 삭제해도 지우지 않는다(복원 대비, 집계에서만 제외).
 *     구매취소 재입고(2026-11-20): 매출표에서 '제작 후 취소·반품'으로 취소하면 orderCancel.js 가 재고 1개를 만들고
 *     inventory_costs 에 source='order_cancel', sourceOrderId(주문 문서 ID), sourceOrderNumber 를 남긴다.
 *     → 제조가격을 고치거나 다시 불러와도 sourceOrderId·sourceOrderNumber 연결은 유지한다 (linkFieldsFor).
 *     재판매(2026-12-05): 상태 변경에서 '재판매' + 판매 주문 선택 시 그 주문 제조원가를 자동 입력하고
 *     resoldOrderId·resoldOrderNumber·resoldAt 를 남긴다 (inventoryResale.js). 원가를 채운 주문은 입력 완료도 자동 체크(2026-12-28).
 *     원가 상세(2026-12-06): 'detail' 객체에 제조원가표 항목(금중량·금시세·금값·물림비·공임·도금·나석·기타)을 저장하고
 *     manufacturingPrice 에 계산된 제조가격을 넣는다 (source='detail', inventoryCostDetail.js).
 *     빠른 수정(✎)·수정 폼에서 숫자만 바꾸면 차액(÷1.1)을 상세의 기타비용에 더해 상세값과 맞춘다.
 * 보관 데이터:
 *   - inventory/items/records : 구 ERP 재고. 읽기 전용(참고 비교·보관 보기)으로만 사용한다.
 */

window.InventoryManagementModule = {

    // ===== 매장관리 app.js와 같은 값 (바꾸면 매장관리 화면과 어긋나므로 함께 맞출 것) =====
    COLOR_OPTIONS:    ['14K화이트', '14K옐로우', '14K로즈', '18K화이트', '18K옐로우', '18K로즈', '기타'],
    CATEGORY_OPTIONS: ['반지', '팔찌', '목걸이', '귀걸이', '기타'],
    STATUS_OPTIONS:   ['입고중', '출고중', '대표님 소유', '판매용재고', '재작업', '재판매'],   // 선택 가능한 상태 ('삭제'는 삭제 버튼으로만)
    DELETED_STATUS:   '삭제',
    HIDDEN_STATUSES:  ['재작업', '재판매', '삭제'],
    STATUS_STYLE: {
        '입고중':    { bg: '#dbeafe', color: '#1e40af' },
        '출고중':    { bg: '#fef3c7', color: '#92400e' },
        '대표님 소유': { bg: '#fce7f3', color: '#9d174d' },
        '판매용재고': { bg: '#dcfce7', color: '#166534' },
        '재작업':   { bg: '#f3f4f6', color: '#6b7280' },
        '재판매':   { bg: '#ede9fe', color: '#6d28d9' },
        '삭제':     { bg: '#fee2e2', color: '#b91c1c' },
    },

    COL_ITEMS: 'popup_inventory_items',
    COL_LOGS:  'popup_inventory_logs',
    COL_COSTS: 'inventory_costs',

    allItems: [],
    rates: [],          // 제조가격표 prices/productRates/items
    costs: {},          // itemId -> inventory_costs 문서
    legacyItems: [],    // 구 ERP 재고 (읽기 전용)
    legacyCostMap: {},  // 정규화 제품명|색상 -> Set(제조가격)
    productNames: [],
    employees: [],
    searchQuery: '',
    categoryFilter: '전체',
    showLegacy: false,
    hiddenOpen: false,

    // ===== 공통 도우미 =====

    db() { return window.firebaseDb; },

    esc(v) {
        return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    won(n) {
        const v = Number(n);
        return Number.isFinite(v) ? Math.round(v).toLocaleString('ko-KR') : '';
    },

    // 매장관리 generateId()와 같은 형식: inv_<base36 시각><랜덤 6자>
    generateId(prefix = '') {
        const ts = Date.now().toString(36);
        const rand = Math.random().toString(36).substring(2, 8);
        return prefix ? `${prefix}_${ts}${rand}` : `${ts}${rand}`;
    },

    // 매장관리 getNow()와 같은 형식: 한국시간 'YYYY-MM-DD' / 'HH:MM'
    getNow() {
        const kstIso = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString();
        return { date: kstIso.slice(0, 10), time: kstIso.slice(11, 16) };
    },

    isHidden(status) { return this.HIDDEN_STATUSES.includes(status); },

    toDate(v) {
        if (!v) return null;
        const d = v.toDate ? v.toDate() : new Date(v);
        return isNaN(d) ? null : d;
    },

    // 한국시간 'YYYY-MM-DD' (숨김일·삭제일 표시용)
    kstDate(v) {
        const d = this.toDate(v);
        return d ? new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10) : '';
    },

    fieldDelete() { return firebase.firestore.FieldValue.delete(); },

    // 상태가 바뀔 때 함께 쓸 숨김 필드: 보유 → 숨김이면 hiddenAt 기록, 숨김 → 보유면 숨김·삭제 필드 제거.
    // 숨김끼리 이동(재작업 → 재판매)은 처음 제외된 날짜를 유지한다.
    hiddenFieldsFor(fromStatus, toStatus, now = new Date()) {
        const wasHidden = this.isHidden(fromStatus);
        const willHide = this.isHidden(toStatus);
        if (!wasHidden && willHide) return { hiddenAt: now, hiddenAtManual: false };
        const del = this.fieldDelete();
        if (wasHidden && !willHide) {
            return { hiddenAt: del, hiddenAtManual: del, deletedAt: del, deletedBy: del, prevStatus: del };
        }
        // 삭제 → 다른 숨김 상태: 숨김일은 유지하고 삭제 표시만 제거
        if (fromStatus === this.DELETED_STATUS && toStatus !== this.DELETED_STATUS) {
            return { deletedAt: del, deletedBy: del, prevStatus: del };
        }
        return {};
    },

    myEmail() {
        return (this.profile().email || window.app?.currentUser?.email || '').toLowerCase();
    },

    normName(s)  { return String(s || '').replace(/\s+/g, '').toLowerCase(); },
    normColor(s) { return String(s || '').replace(/\s+/g, '').toUpperCase(); },

    profile() { return window.app?.currentUserProfile || {}; },

    // 매장관리 isAdmin()과 같은 기준: 관리자·매니저만 추가·수정 (상태변경은 전 직원)
    // 제조가격표 다시 불러오기: 관리자만
    isAdminRole() { return this.profile().role === 'admin'; },

    canManage() {
        const role = this.profile().role;
        return role === 'admin' || role === 'manager';
    },

    // 처리자 이름: 매장관리 직원 목록(popup_employees)에서 이메일로 찾고, 없으면 ERP 표시이름 → 이메일
    myName() {
        const p = this.profile();
        const email = (p.email || window.app?.currentUser?.email || '').toLowerCase();
        const emp = email ? this.employees.find(e => (e.email || '').toLowerCase() === email) : null;
        return emp?.name || p.displayName || email || 'ERP';
    },

    // 입력 오류: openModal은 콜백이 정상 종료되면 모달을 닫으므로, 오류는 throw해서 모달을 유지한다
    fail(msg) { throw new Error(msg); },

    // ===== 초기화 =====

    async init() {
        document.getElementById('invAddBtn')
            ?.addEventListener('click', () => this.showAddModal());
        document.getElementById('invRefreshBtn')
            ?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                btn.textContent = '⏳ 로딩중...';
                this.allItems = [];
                await this.load();
                btn.disabled = false;
                btn.textContent = '🔄 새로고침';
            });
        document.getElementById('invDownloadTemplateBtn')
            ?.addEventListener('click', () => window.Utils.downloadCsvTemplate(this.csvUploadFields(), '재고관리_양식.csv'));
        document.getElementById('invDownloadDataBtn')
            ?.addEventListener('click', () => this.downloadData());
        document.getElementById('invCsvUploadBtn')
            ?.addEventListener('click', () => this.openCsvUpload());
        document.getElementById('invReloadCostBtn')
            ?.addEventListener('click', () => this.showReloadModal());
        document.getElementById('invLegacyBtn')
            ?.addEventListener('click', () => { this.showLegacy = !this.showLegacy; this.render(); });
    },

    // ===== 로드 =====

    async load() {
        const content = document.getElementById('invContent');
        try {
            const db = this.db();
            const [itemSnap, costSnap, legacySnap, nameSnap, empSnap] = await Promise.all([
                db.collection(this.COL_ITEMS).orderBy('productName').get(),
                db.collection(this.COL_COSTS).get(),
                db.collection('inventory').doc('items').collection('records').get().catch(() => null),
                db.collection('prices').doc('productRates').collection('items').orderBy('productName').get().catch(() => null),
                db.collection('popup_employees').get().catch(() => null),
            ]);

            this.allItems = itemSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            this.allItems.sort((a, b) => (a.productName || '').localeCompare(b.productName || '', 'ko'));

            this.costs = {};
            costSnap.docs.forEach(d => { this.costs[d.id] = { id: d.id, ...d.data() }; });

            this.legacyItems = legacySnap ? legacySnap.docs.map(d => ({ id: d.id, ...d.data() })) : [];
            this.legacyCostMap = {};
            this.legacyItems.forEach(r => {
                const key = `${this.normName(r.productName)}|${this.normColor(r.color)}`;
                const v = Math.round(Number(r.manufacturingCost) || 0);
                (this.legacyCostMap[key] = this.legacyCostMap[key] || new Set()).add(v);
            });

            this.rates = nameSnap ? nameSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [];
            this.productNames = this.rates.map(r => r.productName).filter(Boolean);
            if (this.productNames.length === 0) {
                this.productNames = [...new Set(this.allItems.map(i => i.productName).filter(Boolean))].sort();
            }
            this.employees = empSnap ? empSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [];

            this.render();
        } catch (e) {
            console.error('[Inventory] 로드 실패:', e);
            window.Utils.showNotification(`재고관리 로드 실패: ${e.message}`, 'error');
            if (content) content.innerHTML = `<p style="color:#dc2626;padding:16px;">재고를 불러오지 못했습니다: ${this.esc(e.message)}</p>`;
        }
    },

    legacyCostFor(item) {
        const set = this.legacyCostMap[`${this.normName(item.productName)}|${this.normColor(item.color)}`];
        return set ? [...set].sort((a, b) => a - b) : [];
    },

    costFor(item) {
        const c = this.costs[item.id];
        const v = c ? Number(c.manufacturingPrice) : NaN;
        return Number.isFinite(v) ? v : null;
    },

    // ===== 화면 =====

    matches(item) {
        const catMatch = this.categoryFilter === '전체' || (item.category || '기타') === this.categoryFilter;
        const q = this.searchQuery.trim().toLowerCase();
        const textMatch = !q
            || (item.productName || '').toLowerCase().includes(q)
            || (item.color || '').toLowerCase().includes(q)
            || (item.size || '').toLowerCase().includes(q);
        return catMatch && textMatch;
    },

    render() {
        const content = document.getElementById('invContent');
        if (!content) return;
        const legacyBtn = document.getElementById('invLegacyBtn');
        if (legacyBtn) legacyBtn.textContent = this.showLegacy ? '↩ 재고 목록으로' : '🗄 구 ERP 재고(보관)';
        // 추가·업로드 버튼은 관리자·매니저에게만 표시 (매장관리와 같은 권한)
        ['invAddBtn', 'invCsvUploadBtn', 'invDownloadTemplateBtn'].forEach(id => {
            const b = document.getElementById(id);
            if (b) b.style.display = this.canManage() ? '' : 'none';
        });
        const reloadBtn = document.getElementById('invReloadCostBtn');
        if (reloadBtn) reloadBtn.style.display = this.isAdminRole() && !this.showLegacy ? '' : 'none';

        if (this.showLegacy) { this.renderLegacy(content); return; }

        const items = this.allItems;
        const visibleItems = items.filter(i => !this.isHidden(i.status) && this.matches(i));
        const hiddenItems  = items.filter(i =>  this.isHidden(i.status) && this.matches(i));
        const hiddenCounts = this.HIDDEN_STATUSES.map(st => [st, hiddenItems.filter(i => i.status === st).length])
            .filter(([, n]) => n > 0).map(([st, n]) => `${st} ${n}`).join(' · ');

        const allVisible = items.filter(i => !this.isHidden(i.status));
        const catCounts = { '전체': allVisible.length };
        this.CATEGORY_OPTIONS.forEach(c => { catCounts[c] = allVisible.filter(i => (i.category || '기타') === c).length; });

        const catTabs = ['전체', ...this.CATEGORY_OPTIONS].map(c => `
            <button type="button" class="btn btn-sm ${c === this.categoryFilter ? 'btn-primary' : 'btn-outline'} inv-cat-tab" data-cat="${this.esc(c)}" style="min-width:52px;">
                ${this.esc(c)}<span style="margin-left:4px;font-size:11px;opacity:0.75;">${catCounts[c] ?? 0}</span>
            </button>`).join('');

        const priced = visibleItems.filter(i => this.costFor(i) !== null);
        const costSum = priced.reduce((s, i) => s + this.costFor(i), 0);
        const missing = visibleItems.length - priced.length;

        const head = `
            <tr>
                <th>제품명</th><th>종류</th><th>색상</th><th>사이즈</th>
                <th style="text-align:right;">제품중량(g)</th>
                <th style="text-align:center;">상태</th><th>기타</th>
                <th style="text-align:right;">제조가격</th>
                <th style="text-align:right;color:#9ca3af;font-weight:500;">구 ERP 제조가격(참고)</th>
                <th style="text-align:center;">관리</th>
            </tr>`;

        content.innerHTML = `
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0;">${catTabs}</div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
                <input type="text" id="invSearchInput" placeholder="제품명·색상·사이즈 검색"
                    value="${this.esc(this.searchQuery)}"
                    style="padding:6px 10px;border:1px solid #d1d5db;border-radius:4px;font-size:0.875rem;width:240px;">
                <button type="button" class="btn btn-sm btn-primary" id="invSearchBtn">검색</button>
                ${this.searchQuery ? '<button type="button" class="btn btn-sm btn-outline" id="invClearBtn">초기화</button>' : ''}
            </div>
            <div id="invSummary" style="display:flex;gap:18px;flex-wrap:wrap;align-items:baseline;padding:10px 14px;margin-bottom:10px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;font-size:0.9rem;">
                <span>보유 재고 <b id="invVisibleCount">${visibleItems.length}</b>개</span>
                <span>제조가격 합계 <b id="invCostSum">${this.won(costSum)}</b>원</span>
                <span style="color:${missing ? '#b45309' : '#6b7280'};">제조가격 미입력 <b id="invCostMissing">${missing}</b>개</span>
                <span style="color:#9ca3af;font-size:0.8rem;">재작업·재판매·삭제 제외, 현재 탭·검색 기준</span>
            </div>
            <div style="overflow-x:auto;">
                <table id="inventoryTable" class="data-table">
                    <thead>${head}</thead>
                    <tbody>
                        ${visibleItems.length === 0
                            ? `<tr><td colspan="10" style="text-align:center;color:#9ca3af;padding:20px;">${this.searchQuery || this.categoryFilter !== '전체' ? '검색 결과가 없습니다.' : '등록된 재고가 없습니다.'}</td></tr>`
                            : visibleItems.map(i => this.renderRow(i)).join('')}
                    </tbody>
                </table>
            </div>
            ${hiddenItems.length > 0 ? `
            <div style="margin-top:18px;border:1px solid #e5e7eb;border-radius:8px;padding:12px;">
                <div id="invHiddenToggle" style="cursor:pointer;display:flex;align-items:center;gap:8px;">
                    <b>🗂 숨김 항목 (재작업·재판매·삭제)</b>
                    <span style="font-size:12px;color:#6b7280;">${hiddenItems.length}개 (${hiddenCounts}) · 클릭하여 펼치기</span>
                </div>
                <div id="invHiddenBody" style="display:${this.hiddenOpen ? 'block' : 'none'};margin-top:12px;overflow-x:auto;">
                    <table id="inventoryHiddenTable" class="data-table"><thead>
                        <tr>
                            <th>제품명</th><th>종류</th><th>색상</th><th>사이즈</th>
                            <th style="text-align:right;">제품중량(g)</th>
                            <th style="text-align:center;">상태</th>
                            <th style="text-align:center;">숨김일</th><th style="text-align:center;">삭제일</th>
                            <th>기타</th><th style="text-align:right;">제조가격</th>
                            <th style="text-align:center;">관리</th>
                        </tr></thead>
                        <tbody>${this.sortHidden(hiddenItems).map(i => this.renderHiddenRow(i)).join('')}</tbody>
                    </table>
                </div>
            </div>` : ''}
        `;

        this.bindListEvents(content);
    },

    renderRow(item) {
        const st = item.status || '입고중';
        const style = this.STATUS_STYLE[st] || { bg: '#f3f4f6', color: '#6b7280' };
        const cost = this.costFor(item);
        const legacy = this.legacyCostFor(item);
        const manage = this.canManage();
        return `
            <tr data-id="${this.esc(item.id)}">
                <td>${this.esc(item.productName || '-')}</td>
                <td style="font-size:12px;">${this.esc(item.category || '기타')}</td>
                <td style="font-size:12px;">${this.esc(item.color || '-')}</td>
                <td style="font-size:12px;">${this.esc(item.size || '-')}</td>
                <td class="inv-weight" style="text-align:right;font-size:12px;white-space:nowrap;">${this.esc(this.weightText(item))}</td>
                <td style="text-align:center;">
                    <span style="padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600;background:${style.bg};color:${style.color};white-space:nowrap;">${this.esc(st)}</span>
                </td>
                <td style="font-size:12px;color:#6b7280;">${this.esc(item.notes || '-')}</td>
                <td style="text-align:right;white-space:nowrap;">
                    ${cost !== null ? this.won(cost) : '<span style="color:#b45309;">미입력</span>'}
                    ${manage ? `<button type="button" class="btn btn-sm btn-outline inv-cost-btn" data-id="${this.esc(item.id)}" title="제조가격 입력" style="margin-left:4px;padding:1px 6px;">✎</button>` : ''}
                    ${manage ? `<button type="button" class="btn btn-sm btn-outline inv-detail-btn" data-id="${this.esc(item.id)}" title="원가 상세 입력 (금중량·나석 등)" style="margin-left:2px;padding:1px 6px;${this.hasDetail(item.id) ? 'background:#ede9fe;color:#6d28d9;border-color:#c4b5fd;' : ''}">상세</button>`
                        : (this.hasDetail(item.id) ? '<span title="원가 상세 입력됨" style="margin-left:4px;font-size:11px;color:#6d28d9;">상세</span>' : '')}
                </td>
                <td style="text-align:right;font-size:12px;color:#9ca3af;white-space:nowrap;">${legacy.length ? legacy.map(v => this.won(v)).join(' / ') : '-'}</td>
                <td style="text-align:center;">
                    <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">
                        <button type="button" class="btn btn-sm btn-secondary inv-status-btn" data-id="${this.esc(item.id)}">상태변경</button>
                        <button type="button" class="btn btn-sm btn-outline inv-log-btn" data-id="${this.esc(item.id)}">기록</button>
                        ${manage ? `<button type="button" class="btn btn-sm btn-outline inv-edit-btn" data-id="${this.esc(item.id)}">수정</button>` : ''}
                        ${manage ? `<button type="button" class="btn btn-sm btn-outline inv-delete-btn" data-id="${this.esc(item.id)}" style="color:#b91c1c;border-color:#fca5a5;">삭제</button>` : ''}
                    </div>
                </td>
            </tr>`;
    },

    // 숨김 목록: 최근 숨김일 순 (숨김일 미기록은 맨 뒤)
    sortHidden(items) {
        const t = i => this.toDate(i.hiddenAt)?.getTime() ?? -Infinity;
        return [...items].sort((a, b) => t(b) - t(a) || (a.productName || '').localeCompare(b.productName || '', 'ko'));
    },

    // 숨김 항목 행: 숨김일(수동 수정 가능)·삭제일 표시. 삭제 항목은 상태변경·수정 대신 복원만 제공
    renderHiddenRow(item) {
        const st = item.status || '입고중';
        const style = this.STATUS_STYLE[st] || { bg: '#f3f4f6', color: '#6b7280' };
        const cost = this.costFor(item);
        const manage = this.canManage();
        const isDeleted = st === this.DELETED_STATUS;
        const hiddenDate = this.kstDate(item.hiddenAt);
        const deletedDate = this.kstDate(item.deletedAt);
        const id = this.esc(item.id);
        return `
            <tr data-id="${id}">
                <td>${this.esc(item.productName || '-')}</td>
                <td style="font-size:12px;">${this.esc(item.category || '기타')}</td>
                <td style="font-size:12px;">${this.esc(item.color || '-')}</td>
                <td style="font-size:12px;">${this.esc(item.size || '-')}</td>
                <td class="inv-weight" style="text-align:right;font-size:12px;white-space:nowrap;">${this.esc(this.weightText(item))}</td>
                <td style="text-align:center;">
                    <span style="padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600;background:${style.bg};color:${style.color};white-space:nowrap;">${this.esc(st)}</span>
                    ${isDeleted && item.prevStatus ? `<div style="font-size:11px;color:#9ca3af;margin-top:2px;">이전: ${this.esc(item.prevStatus)}</div>` : ''}
                </td>
                <td class="inv-hidden-date" style="text-align:center;white-space:nowrap;font-size:12px;">
                    ${hiddenDate
                        ? `${this.esc(hiddenDate)}${item.hiddenAtManual ? ' <span title="직접 수정한 날짜" style="color:#9ca3af;">(수동)</span>' : ''}`
                        : '<span style="color:#b45309;">미기록</span>'}
                    ${manage ? `<button type="button" class="btn btn-sm btn-outline inv-hidden-date-btn" data-id="${id}" title="숨김일 수정" style="margin-left:4px;padding:1px 6px;">✎</button>` : ''}
                </td>
                <td class="inv-deleted-date" style="text-align:center;white-space:nowrap;font-size:12px;color:#b91c1c;">
                    ${isDeleted ? (this.esc(deletedDate) || '<span style="color:#b45309;">미기록</span>') : '<span style="color:#d1d5db;">-</span>'}
                </td>
                <td style="font-size:12px;color:#6b7280;">${this.esc(item.notes || '-')}</td>
                <td style="text-align:right;white-space:nowrap;font-size:12px;color:#6b7280;">${cost !== null ? this.won(cost) : '-'}</td>
                <td style="text-align:center;">
                    <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">
                        ${isDeleted
                            ? (manage ? `<button type="button" class="btn btn-sm btn-primary inv-restore-btn" data-id="${id}">복원</button>` : '')
                            : `<button type="button" class="btn btn-sm btn-secondary inv-status-btn" data-id="${id}">상태변경</button>`}
                        <button type="button" class="btn btn-sm btn-outline inv-log-btn" data-id="${id}">기록</button>
                        ${manage && !isDeleted ? `<button type="button" class="btn btn-sm btn-outline inv-edit-btn" data-id="${id}">수정</button>` : ''}
                        ${manage && !isDeleted ? `<button type="button" class="btn btn-sm btn-outline inv-delete-btn" data-id="${id}" style="color:#b91c1c;border-color:#fca5a5;">삭제</button>` : ''}
                    </div>
                </td>
            </tr>`;
    },

    bindListEvents(content) {
        content.querySelectorAll('.inv-cat-tab').forEach(btn => btn.addEventListener('click', () => {
            this.searchQuery = document.getElementById('invSearchInput')?.value?.trim() || '';
            this.categoryFilter = btn.dataset.cat;
            this.render();
        }));
        const doSearch = () => {
            this.searchQuery = document.getElementById('invSearchInput')?.value?.trim() || '';
            this.render();
        };
        document.getElementById('invSearchBtn')?.addEventListener('click', doSearch);
        document.getElementById('invSearchInput')?.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
        document.getElementById('invClearBtn')?.addEventListener('click', () => { this.searchQuery = ''; this.render(); });
        document.getElementById('invHiddenToggle')?.addEventListener('click', () => {
            const b = document.getElementById('invHiddenBody');
            if (!b) return;
            this.hiddenOpen = b.style.display === 'none';   // 다시 그려도 펼침 상태 유지
            b.style.display = this.hiddenOpen ? 'block' : 'none';
        });
        content.querySelectorAll('.inv-status-btn').forEach(b => b.addEventListener('click', () => this.showStatusModal(b.dataset.id)));
        content.querySelectorAll('.inv-log-btn').forEach(b => b.addEventListener('click', () => this.showLogsModal(b.dataset.id)));
        content.querySelectorAll('.inv-edit-btn').forEach(b => b.addEventListener('click', () => this.showEditModal(b.dataset.id)));
        content.querySelectorAll('.inv-cost-btn').forEach(b => b.addEventListener('click', () => this.showCostModal(b.dataset.id)));
        content.querySelectorAll('.inv-detail-btn').forEach(b => b.addEventListener('click', () => this.showCostDetailModal(b.dataset.id)));
        content.querySelectorAll('.inv-delete-btn').forEach(b => b.addEventListener('click', () => this.showDeleteModal(b.dataset.id)));
        content.querySelectorAll('.inv-restore-btn').forEach(b => b.addEventListener('click', () => this.showRestoreModal(b.dataset.id)));
        content.querySelectorAll('.inv-hidden-date-btn').forEach(b => b.addEventListener('click', () => this.showHiddenDateModal(b.dataset.id)));
    },

    // 구 ERP 재고 (읽기 전용 보관 보기)
    renderLegacy(content) {
        const rows = [...this.legacyItems].sort((a, b) => (a.productName || '').localeCompare(b.productName || '', 'ko'));
        const sum = rows.reduce((s, r) => s + (Number(r.manufacturingCost) || 0) * (Number(r.quantity) || 0), 0);
        content.innerHTML = `
            <div style="padding:10px 14px;margin:10px 0;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:0.875rem;">
                구 ERP 재고(inventory/items/records) 보관본입니다. <b>읽기 전용</b>이며 새 재고 화면과 연동되지 않습니다.
                ${rows.length}건 · 제조가격×수량 합계 ${this.won(sum)}원
            </div>
            <div style="overflow-x:auto;">
                <table class="data-table">
                    <thead><tr><th>상품명</th><th>종류</th><th>색상</th><th>사이즈</th><th style="text-align:right;">수량</th>
                        <th style="text-align:right;">제조가격</th><th>입고일</th><th>기타</th></tr></thead>
                    <tbody>${rows.map(r => `<tr>
                        <td>${this.esc(r.productName)}</td><td>${this.esc(r.category)}</td><td>${this.esc(r.color)}</td>
                        <td>${this.esc(r.size)}</td><td style="text-align:right;">${this.esc(r.quantity)}</td>
                        <td style="text-align:right;">${this.won(r.manufacturingCost)}</td>
                        <td>${this.esc(String(r.entryDate || '').slice(0, 10))}</td>
                        <td>${this.esc(r.remark || r.stockNote || '')}</td></tr>`).join('')}</tbody>
                </table>
            </div>`;
    },

    // ===== 폼 공통 =====

    selectHtml(name, options, current, placeholder = null) {
        const opts = [...options];
        // 매장관리 표준 옵션에 없는 기존 값(예: '14K 화이트')은 지워지지 않도록 그대로 보존
        if (current && !opts.includes(current)) opts.unshift(current);
        return `<select name="${name}" id="invForm_${name}">
            ${placeholder !== null ? `<option value="">${placeholder}</option>` : ''}
            ${opts.map(o => `<option value="${this.esc(o)}" ${o === current ? 'selected' : ''}>${this.esc(o)}</option>`).join('')}
        </select>`;
    },

    itemFormHtml(item = {}, { isNew = false } = {}) {
        const statuses = isNew ? this.STATUS_OPTIONS.filter(s => !this.HIDDEN_STATUSES.includes(s)) : this.STATUS_OPTIONS;
        const cost = item.id ? this.costFor(item) : null;
        return `
            <div class="form-group">
                <label>제품명 *</label>
                <input type="text" name="productName" id="invForm_productName" list="invProductNameList" autocomplete="off"
                    value="${this.esc(item.productName || '')}" placeholder="제품명 검색 또는 직접 입력">
                <datalist id="invProductNameList">${this.productNames.map(n => `<option value="${this.esc(n)}">`).join('')}</datalist>
            </div>
            <div class="form-group"><label>종류</label>${this.selectHtml('category', this.CATEGORY_OPTIONS, isNew ? '반지' : (item.category || '기타'))}</div>
            <div class="form-group"><label>색상</label>${this.selectHtml('color', this.COLOR_OPTIONS, item.color || '', '-- 색상 선택 --')}</div>
            <div class="form-group"><label>사이즈</label>
                <input type="text" name="size" id="invForm_size" value="${this.esc(item.size || '')}" placeholder="예: 14, 15.5, Free"></div>
            <div class="form-group"><label>제품중량 (g) <span style="font-size:11px;color:#6b7280;">선택 · 소수 2자리까지</span></label>
                <input type="number" name="productWeight" id="invForm_productWeight" min="0" step="0.01" inputmode="decimal"
                    value="${this.esc(item.productWeight ?? '')}" placeholder="예: 3.25"></div>
            <div class="form-group"><label>상태</label>${this.selectHtml('status', statuses, item.status || '입고중')}</div>
            <div class="form-group"><label>기타</label>
                <input type="text" name="notes" id="invForm_notes" value="${this.esc(item.notes || '')}" placeholder="비고"></div>
            <div class="form-group"><label>제조가격 (원, ERP 전용) <span style="font-size:11px;color:#6b7280;">비우면 미입력</span></label>
                <div style="display:flex;gap:6px;align-items:center;">
                    <input type="number" name="manufacturingPrice" id="invForm_manufacturingPrice" min="0" step="1" value="${cost !== null ? cost : ''}" style="flex:1;">
                    ${this.canManage() ? '<button type="button" class="btn btn-sm btn-outline" id="invFormDetailBtn" style="white-space:nowrap;">상세 입력</button>' : ''}
                </div>
                <input type="hidden" name="costDetail" id="invFormCostDetail" value="">
                <p id="invFormDetailNote" style="font-size:12px;color:#6d28d9;margin:4px 0 0;${item.id && this.hasDetail(item.id) ? '' : 'display:none;'}">${item.id && this.hasDetail(item.id) ? this.detailAdjustNote() : ''}</p></div>
            ${isNew ? `<div class="form-group"><label>추가 개수 <span style="font-size:11px;color:#6b7280;">(같은 제품 여러 개 동시 등록)</span></label>
                <input type="number" name="count" id="invForm_count" value="1" min="1" max="99"></div>` : ''}`;
    },

    // 제품중량(g): 빈값 → null, 0 이상 숫자 → 소수 2자리 반올림, 그 외 → NaN
    parseWeight(v) {
        if (v === undefined || v === null || String(v).trim() === '') return null;
        const n = Number(String(v).replace(/[,\sg]/gi, ''));
        if (!Number.isFinite(n) || n < 0) return NaN;
        return Math.round(n * 100) / 100;
    },

    weightText(item) {
        const w = this.parseWeight(item?.productWeight);
        return w === null || Number.isNaN(w) ? '' : `${w.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}g`;
    },

    parsePrice(v) {
        if (v === undefined || v === null || String(v).trim() === '') return null;
        const n = Number(String(v).replace(/[,\s원]/g, ''));
        return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
    },

    // source 값: 'priceTable'(제조가격표) / 'manual'(직접 입력). 예전 값('제조가격표','수동')도 읽기 호환
    sourceLabel(src) {
        if (src === 'priceTable' || src === '제조가격표') return '제조가격표';
        if (src === 'manual' || src === '수동') return '수동';
        if (src === 'order_cancel') return '구매취소 재입고';
        if (src === 'detail') return '원가 상세';
        return src || '';
    },
    isManualSource(src) { return src === 'manual' || src === '수동'; },

    // 제조가격표 매칭 (초기 이관과 같은 규칙): 공백 제거·대소문자 통일한 제품명이 1개와 정확히 일치,
    // 제품원가 > 0. 색상이 18K로 시작하면 18K 원가, 그 외(빈칸 포함)는 14K 원가.
    matchRate(item) {
        const key = this.normName(item.productName);
        if (!key) return null;
        const cands = this.rates.filter(r => this.normName(r.productName) === key);
        if (cands.length !== 1) return null;
        const r = cands[0];
        const pc = Number(r.productCost) || 0;
        if (pc <= 0) return null;
        const is18 = this.normColor(item.color).startsWith('18K');
        const price = is18 ? Math.round(pc - (Number(r.goldValue) || 0) + (Number(r.goldValue18k) || 0)) : Math.round(pc);
        return { price, karat: is18 ? '18K' : '14K', rateProductName: r.productName, rate: r };
    },

    // 다시 불러오기 대상 (2026-12-06 CFO): 제조가격이 '미입력'인 재고 중 제조가격표와 매칭되는 것만.
    // 이미 제조가격이 있는 재고(직접 입력·원가 상세·구매취소 재입고·제조가격표 값)는 목록에서 빼고 건수만 안내한다.
    hasPrice(itemId) {
        const c = this.costs[itemId];
        if (!c || c.manufacturingPrice === undefined || c.manufacturingPrice === null || c.manufacturingPrice === '') return false;
        return Number.isFinite(Number(c.manufacturingPrice));
    },

    buildReloadPlan() {
        const plan = { rows: [], priced: 0, unmatched: 0 };
        this.allItems.forEach(item => {
            if (this.hasPrice(item.id)) { plan.priced++; return; }
            const m = this.matchRate(item);
            if (!m) { plan.unmatched++; return; }
            plan.rows.push({ item, cur: null, ...m });
        });
        return plan;
    },

    // 다시 불러오기 행마다 제조가격표 → 원가 상세를 채우고 calculate() 로 제조가격 계산 (2026-12-06 CFO)
    //   금시세: 상세 창과 같은 규칙(금재고 평단가, 재고 등록일 → 최신). 없으면 비워 두고 미리보기에 표시.
    async attachReloadDetails(rows) {
        const D = window.InventoryCostDetail;
        const calc = this.calcFn();
        if (!D || !calc || !rows.length) return;
        let settings = {};
        try {
            const snap = await this.db().collection('prices').doc('settings').get();
            settings = snap.exists ? (snap.data() || {}) : {};
        } catch (e) { console.warn('[Inventory] 가격 설정 로드 실패:', e); }
        const diamondRates = await this.loadDiamondRates();
        const goldCache = {};
        for (const r of rows) {
            const key = this.kstDate(r.item.createdAt) || 'latest';
            if (!(key in goldCache)) goldCache[key] = await this.defaultGoldPrice(r.item);
            const { detail, missing } = D.fromRate(r.rate || {}, {
                karat: r.karat, weight18kRate: settings.weightAdjustment18K, diamondRates,
                goldMarketPrice: goldCache[key], productWeight: r.item.productWeight,
            });
            r.detail = detail;
            r.missing = missing;
            r.detailPrice = D.compute(detail, calc).manufacturingCost;
        }
    },

    // 선택한 행만 저장 (연결 필드 보존). 상세를 채운 행은 상세 + 상세 계산 제조가격, 아니면 기존처럼 제조가격표 값
    async applyReloadRows(rows) {
        const db = this.db();
        const by = this.myName();
        const D = window.InventoryCostDetail;
        for (let i = 0; i < rows.length; i += 400) {
            const batch = db.batch();
            rows.slice(i, i + 400).forEach(r => {
                const base = {
                    itemId: r.item.id, manufacturingPrice: r.price, source: 'priceTable',
                    rateProductName: r.rateProductName, karat: r.karat,
                    updatedAt: new Date(), updatedBy: by,
                    ...this.linkFieldsFor(r.item.id),
                };
                if (r.detail && r.detailPrice > 0 && D) {
                    const saved = D.detailForSave(r.detail, this.calcFn());
                    Object.assign(base, { manufacturingPrice: saved.manufacturingPrice, detail: saved.detail, priceTableValue: r.price });
                }
                batch.set(db.collection(this.COL_COSTS).doc(r.item.id), base);
            });
            await batch.commit();
        }
    },

    async showReloadModal() {
        if (!this.isAdminRole()) { window.Utils.showNotification('관리자만 사용할 수 있습니다.', 'error'); return; }
        const plan = this.buildReloadPlan();
        await this.attachReloadDetails(plan.rows);
        const td = 'padding:6px 8px;';
        const rowHtml = (r, i) => `
            <tr>
                <td style="${td}text-align:center;"><input type="checkbox" class="inv-reload-cb" data-idx="${i}"></td>
                <td style="${td}word-break:keep-all;">${this.esc(r.item.productName)}</td>
                <td style="${td}font-size:12px;white-space:nowrap;">${this.esc(r.item.color || '(빈칸)')}<br><span style="color:#6b7280;">${this.esc(r.item.size || '-')} · ${r.karat}</span></td>
                <td style="${td}text-align:right;white-space:nowrap;color:#6b7280;">${this.won(r.price)}</td>
                <td class="inv-reload-detail-price" style="${td}text-align:right;font-weight:600;white-space:nowrap;">${r.detailPrice > 0 ? this.won(r.detailPrice) : '<span style="color:#b45309;">계산 불가</span>'}
                    ${r.detailPrice > 0 && r.price ? `<div style="font-size:11px;font-weight:400;color:${r.detailPrice >= r.price ? '#b45309' : '#047857'};">${r.detailPrice >= r.price ? '+' : ''}${this.won(r.detailPrice - r.price)}</div>` : ''}</td>
                <td class="inv-reload-missing" style="${td}font-size:11px;color:#b45309;">${r.missing && r.missing.length ? this.esc(r.missing.join(', ')) : '<span style="color:#9ca3af;">-</span>'}</td>
            </tr>`;
        const body = `
            <div id="invReloadSummary" style="font-size:0.9rem;margin-bottom:10px;line-height:1.7;">
                제조가격 <b>미입력</b> 재고 중 제조가격표와 매칭된 <b id="invReloadTotal">${plan.rows.length}</b>건 · 선택 <b id="invReloadCount">0</b>건
                <div style="color:#6b7280;font-size:0.8rem;">체크한 제품만 저장합니다. (이미 제조가격이 있는 재고 ${plan.priced}건 · 제조가격표 매칭 안 됨 ${plan.unmatched}건은 목록에서 제외, 기존 값 유지)</div>
                <div style="color:#6b7280;font-size:0.8rem;">저장 값 = <b>상세 계산 값</b>: 제조가격표의 금중량(순금 환산)·공임·기타재료·나석 목록을 원가 상세로 채우고, 금시세는 금재고 평단가(VAT포함)로 제조원가표와 같이 계산합니다.
                    '제조가격표 값'은 제품원가(VAT별도, 금값은 제조가격표 금시세 기준)로 참고용입니다. 물림비·도금/각인은 제조가격표에 없어 비워 둡니다.</div>
            </div>
            <div style="max-height:55vh;overflow:auto;">
                <table class="data-table" id="invReloadTable" style="width:100%;table-layout:auto;min-width:0;">
                    <thead><tr>
                        <th style="${td}width:36px;text-align:center;"><input type="checkbox" id="invReloadAll" title="전체 선택/해제" ${plan.rows.length ? '' : 'disabled'}></th>
                        <th style="${td}">제품명</th><th style="${td}">색상·사이즈</th>
                        <th style="${td}text-align:right;">제조가격표 값</th><th style="${td}text-align:right;">상세 계산 값</th><th style="${td}">비어 있는 항목</th>
                    </tr></thead>
                    <tbody>
                        ${plan.rows.map(rowHtml).join('')}
                        ${plan.rows.length === 0 ? '<tr><td colspan="6" style="text-align:center;color:#9ca3af;padding:16px;">불러올 미입력 재고가 없습니다.</td></tr>' : ''}
                    </tbody>
                </table>
            </div>`;
        const w = window.Utils.openModal('제조가격표에서 다시 불러오기 (미리보기)', body, async (data, wrapper) => {
            const targets = [...wrapper.querySelectorAll('.inv-reload-cb:checked')].map(cb => plan.rows[Number(cb.dataset.idx)]).filter(Boolean);
            if (targets.length === 0) this.fail('적용할 제품을 체크해주세요.');
            await this.applyReloadRows(targets);
            wrapper.remove();
            window.Utils.showNotification(`제조가격 ${targets.length}건을 제조가격표 상세로 입력했습니다.`, 'success');
            await this.load();
        }, '확인 후 저장');
        const content = w.querySelector('.modal-content');
        if (content) content.style.maxWidth = 'min(860px, 96vw)';
        const all = w.querySelector('#invReloadAll');
        const cbs = [...w.querySelectorAll('.inv-reload-cb')];
        const sync = () => {
            const n = cbs.filter(cb => cb.checked).length;
            const cnt = w.querySelector('#invReloadCount');
            if (cnt) cnt.textContent = n;
            if (all) { all.checked = n > 0 && n === cbs.length; all.indeterminate = n > 0 && n < cbs.length; }
        };
        cbs.forEach(cb => cb.addEventListener('change', sync));
        all?.addEventListener('change', () => { cbs.forEach(cb => { cb.checked = all.checked; }); sync(); });
        sync();
        return w;
    },

    costDoc(itemId, price, source) {
        return { itemId, manufacturingPrice: price, source, updatedAt: new Date(), updatedBy: this.myName(), ...this.linkFieldsFor(itemId) };
    },

    // 구매취소 재입고 연결 필드 보존 (inventory_costs 를 set 으로 다시 쓸 때 사라지지 않게)
    // 재판매 연결(resoldOrderId·resoldOrderNumber·resoldAt, 2026-12-05)도 같이 보존한다
    linkFieldsFor(itemId) {
        const c = this.costs[itemId];
        if (!c) return {};
        const out = {};
        if (c.sourceOrderId) Object.assign(out, { sourceOrderId: c.sourceOrderId, sourceOrderNumber: c.sourceOrderNumber || '' });
        if (c.resoldOrderId) Object.assign(out, { resoldOrderId: c.resoldOrderId, resoldOrderNumber: c.resoldOrderNumber || '', resoldAt: c.resoldAt || null });
        return out;
    },

    // ===== 추가 (매장관리 doAddInventoryItem과 같은 문서·로그 형식) =====

    /**
     * 제품 추가·수정 폼의 [상세 입력] (2026-12-06 CFO): 같은 원가 상세 창을 열고, 적용하면
     * 제조가격 칸을 자동 계산값으로 채우고(읽기 전용) 상세는 숨은 칸(costDetail, JSON)에 담아 저장 시 함께 저장한다.
     * [직접 입력]을 누르면 상세를 빼고 다시 숫자 직접 입력.
     */
    bindFormDetail(w, item = {}) {
        const btn = w.querySelector('#invFormDetailBtn');
        const hidden = w.querySelector('#invFormCostDetail');
        const priceEl = w.querySelector('#invForm_manufacturingPrice');
        const note = w.querySelector('#invFormDetailNote');
        if (!btn || !hidden || !priceEl) return;
        const formItem = () => ({
            ...item,
            productName: w.querySelector('#invForm_productName')?.value?.trim() || item.productName || '',
            color: w.querySelector('[name="color"]')?.value || item.color || '',
            size: w.querySelector('#invForm_size')?.value || item.size || '',
            productWeight: w.querySelector('#invForm_productWeight')?.value || item.productWeight,
        });
        const apply = (detail, price) => {
            hidden.value = JSON.stringify(detail);
            priceEl.value = price;
            priceEl.readOnly = true;
            priceEl.style.background = '#f3f4f6';
            if (note) {
                note.style.display = '';
                note.innerHTML = `원가 상세로 자동 계산된 제조가격입니다 (저장 시 상세도 함께 저장). ` +
                    `<a href="#" id="invFormDetailManual" style="color:#b91c1c;">직접 입력으로 바꾸기</a>`;
                note.querySelector('#invFormDetailManual')?.addEventListener('click', e => {
                    e.preventDefault();
                    hidden.value = '';
                    priceEl.readOnly = false;
                    priceEl.style.background = '';
                    note.style.display = 'none';
                });
            }
        };
        btn.addEventListener('click', () => {
            let detail = null;
            try { detail = hidden.value ? JSON.parse(hidden.value) : null; } catch (e) { detail = null; }
            this.showCostDetailModal(item.id || null, { item: formItem(), detail, onApply: apply });
        });
    },

    // 폼의 costDetail(JSON) → 상세 객체 (없으면 null)
    parseFormDetail(v) {
        if (!v) return null;
        try {
            const raw = JSON.parse(v);
            const { detail, errors } = window.InventoryCostDetail.normalize(raw);
            return errors.length ? null : detail;
        } catch (e) { return null; }
    },

    showAddModal() {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 추가할 수 있습니다.', 'error'); return; }
        const w0 = window.Utils.openModal('+ 제품 추가', this.itemFormHtml({}, { isNew: true }), async (data, w) => {
            const productName = (data.productName || '').trim();
            if (!productName) this.fail('제품명을 입력해주세요.');
            const price = this.parsePrice(data.manufacturingPrice);
            if (Number.isNaN(price)) this.fail('제조가격은 0 이상의 숫자로 입력해주세요.');
            const weight = this.parseWeight(data.productWeight);
            if (Number.isNaN(weight)) this.fail('제품중량은 0 이상의 숫자(g)로 입력해주세요.');
            const count = Math.max(1, Math.min(99, parseInt(data.count, 10) || 1));
            const detail = this.parseFormDetail(data.costDetail);
            await this.createItems([{
                detail,
                productName,
                category: data.category || '기타',
                color: (data.color || '').trim(),
                size: (data.size || '').trim(),
                status: data.status || '입고중',
                notes: (data.notes || '').trim(),
                weight, price, count,
            }]);
            w.remove();
            window.Utils.showNotification(`${count}개 추가 완료`, 'success');
            await this.load();
        }, '추가');
        this.bindFormDetail(w0, {});
    },

    async createItems(entries) {
        const db = this.db();
        const { date, time } = this.getNow();
        const performer = this.myName();
        let batch = db.batch();
        let ops = 0;
        const flush = async () => { if (ops) { await batch.commit(); batch = db.batch(); ops = 0; } };
        for (const e of entries) {
            for (let i = 0; i < e.count; i++) {
                const id = this.generateId('inv');
                const now = new Date();
                batch.set(db.collection(this.COL_ITEMS).doc(id), {
                    id, productName: e.productName, category: e.category, color: e.color, size: e.size,
                    quantity: 1, status: e.status, notes: e.notes, createdAt: now, updatedAt: now, updatedBy: performer,
                    ...(e.weight !== null && e.weight !== undefined && !Number.isNaN(e.weight) ? { productWeight: e.weight } : {}),
                    ...(this.isHidden(e.status) ? { hiddenAt: now, hiddenAtManual: false } : {}),
                });
                batch.set(db.collection(this.COL_LOGS).doc(), {
                    inventoryId: id, productName: e.productName, color: e.color, size: e.size,
                    fromStatus: null, toStatus: e.status, type: '등록', notes: '신규 등록',
                    performer, date, time, createdAt: now,
                });
                ops += 2;
                if (e.detail) {
                    // 원가 상세로 입력: 상세 + 계산된 제조가격 (2026-12-06)
                    batch.set(db.collection(this.COL_COSTS).doc(id), this.detailDoc(id, e.detail));
                    ops += 1;
                } else if (e.price !== null && e.price !== undefined) {
                    batch.set(db.collection(this.COL_COSTS).doc(id), this.costDoc(id, e.price, 'manual'));
                    ops += 1;
                }
                if (ops >= 400) await flush();
            }
        }
        await flush();
    },

    // ===== 수정 (매장관리 doEditInventoryItem과 같은 필드 갱신. 상태가 바뀌면 숨김일 처리 + 상태변경 로그) =====

    async showEditModal(itemId) {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 수정할 수 있습니다.', 'error'); return; }
        let item;
        try {
            const doc = await this.db().collection(this.COL_ITEMS).doc(itemId).get();
            if (!doc.exists) { window.Utils.showNotification('항목을 찾을 수 없습니다.', 'error'); return; }
            item = { id: doc.id, ...doc.data() };
        } catch (e) {
            item = this.allItems.find(i => i.id === itemId);
            if (!item) { window.Utils.showNotification('데이터 로드 실패', 'error'); return; }
        }
        const wEdit = window.Utils.openModal('재고 수정', this.itemFormHtml(item), async (data, w) => {
            const formDetail = this.parseFormDetail(data.costDetail);
            const productName = (data.productName || '').trim();
            if (!productName) this.fail('제품명을 입력해주세요.');
            const price = this.parsePrice(data.manufacturingPrice);
            if (Number.isNaN(price)) this.fail('제조가격은 0 이상의 숫자로 입력해주세요.');
            const weight = this.parseWeight(data.productWeight);
            if (Number.isNaN(weight)) this.fail('제품중량은 0 이상의 숫자(g)로 입력해주세요.');
            // 제품중량: 입력하면 저장, 비우면 원래 값이 있을 때만 필드 삭제 (없던 문서는 건드리지 않음)
            const hadWeight = item.productWeight !== undefined && item.productWeight !== null && item.productWeight !== '';
            const weightPatch = weight !== null ? { productWeight: weight } : (hadWeight ? { productWeight: this.fieldDelete() } : {});
            if (!formDetail) this.checkDetailPrice(itemId, price);   // 원가 상세와 맞출 수 없으면 저장 전에 멈춤
            const newStatus = data.status || '입고중';
            const fromStatus = item.status || '입고중';
            const now = new Date();
            const performer = this.myName();
            const db = this.db();
            const batch = db.batch();
            batch.update(db.collection(this.COL_ITEMS).doc(itemId), {
                productName,
                category: data.category || '기타',
                color: (data.color || '').trim(),
                size: (data.size || '').trim(),
                status: newStatus,
                notes: (data.notes || '').trim(),
                ...weightPatch,
                updatedAt: now,
                updatedBy: performer,
                ...(newStatus !== fromStatus ? this.hiddenFieldsFor(fromStatus, newStatus, now) : {}),
            });
            if (newStatus !== fromStatus) {
                const { date, time } = this.getNow();
                batch.set(db.collection(this.COL_LOGS).doc(), {
                    inventoryId: itemId, productName, color: (data.color || '').trim(), size: (data.size || '').trim(),
                    type: '상태변경', fromStatus, toStatus: newStatus,
                    notes: '수정 화면에서 변경', performer, date, time, createdAt: now,
                });
            }
            await batch.commit();
            if (formDetail) await db.collection(this.COL_COSTS).doc(itemId).set(this.detailDoc(itemId, formDetail));
            else await this.saveCost(itemId, price);
            w.remove();
            window.Utils.showNotification('수정되었습니다.', 'success');
            await this.load();
        }, '저장');
        this.bindFormDetail(wEdit, item);
    },

    // 제조가격 저장: 값이 같으면 건너뜀, 비우면 문서 삭제(미입력 상태로) — inventory_costs만 건드린다
    async saveCost(itemId, price) {
        const prev = this.costs[itemId];
        const ref = this.db().collection(this.COL_COSTS).doc(itemId);
        if (price === null) {
            // 구매취소 재입고 문서는 연결(sourceOrderId)을 남기고 제조가격만 비운다
            if (prev && prev.sourceOrderId) {
                if (prev.manufacturingPrice !== undefined || prev.detail) {
                    // 원가 상세도 함께 비운다 (목록은 미입력인데 상세만 남지 않게)
                    await ref.update({ manufacturingPrice: this.fieldDelete(), ...(prev.detail ? { detail: this.fieldDelete() } : {}),
                        updatedAt: new Date(), updatedBy: this.myName() });
                }
            } else if (prev) {
                await ref.delete();
            }
            return;
        }
        if (prev && Number(prev.manufacturingPrice) === price) return;
        // 원가 상세가 있는 재고: 숫자만 바꾸면 차액(VAT 제외 = 차액 ÷ 1.1)을 상세의 기타비용에 더해 상세값과 맞춘다
        if (this.hasDetail(itemId)) {
            const adj = this.checkDetailPrice(itemId, price);
            await ref.set(this.detailDoc(itemId, adj.detail));
            return { adjusted: adj.adjusted };
        }
        await ref.set(this.costDoc(itemId, price, 'manual'));
    },

    // ===== 원가 상세 (2026-12-06 CFO: 제조원가표처럼 금중량·나석 등 항목별 입력) =====

    // 원가 상세가 있는 재고의 제조가격을 숫자로 바꿀 때: 기타비용 조정 결과 (음수가 되면 오류)
    checkDetailPrice(itemId, price) {
        const prev = this.costs[itemId];
        if (price === null || !this.hasDetail(itemId) || Number(prev.manufacturingPrice) === price) return null;
        const calc = this.calcFn();
        if (!calc) this.fail('제조원가 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.');
        const adj = window.InventoryCostDetail.adjustToPrice(prev.detail, price, calc);
        if (!adj.ok) {
            this.fail(`제조가격을 ${this.won(price)}원으로 낮추면 원가 상세의 기타비용이 0보다 작아집니다 (${this.won(adj.otherCost)}원). ` +
                `[상세]에서 항목을 직접 고쳐주세요.`);
        }
        return adj;
    },

    hasDetail(itemId) {
        return !!window.InventoryCostDetail?.hasDetail(this.costs[itemId]);
    },

    calcFn() {
        const M = window.ManufacturingCostsModule;
        return M && typeof M.calculate === 'function' ? d => M.calculate(d) : null;
    },

    detailAdjustNote() {
        return '원가 상세가 입력된 재고입니다. 여기서 숫자만 바꾸면 차액(VAT 제외 = 차액 ÷ 1.1)을 상세의 기타비용에 더해 맞춥니다. 항목별로 고치려면 [상세]를 쓰세요.';
    },

    // inventory_costs 에 쓸 상세 문서 (연결 필드 보존)
    detailDoc(itemId, detail) {
        const saved = window.InventoryCostDetail.detailForSave(detail, this.calcFn());
        return {
            itemId, manufacturingPrice: saved.manufacturingPrice, source: 'detail', detail: saved.detail,
            updatedAt: new Date(), updatedBy: this.myName(), ...this.linkFieldsFor(itemId),
        };
    },

    // 금시세 기본값: 금재고 평단가 (재고 등록일 시점, 없으면 최신)
    async defaultGoldPrice(item) {
        const G = window.GoldInventoryModule;
        try {
            if (G?.getAvgPriceAt) {
                const v = await G.getAvgPriceAt(item.createdAt || null);
                if (v) return Math.round(v);
            }
            if (G?.getLatestAvgPrice) {
                const v = await G.getLatestAvgPrice();
                if (v) return Math.round(v);
            }
        } catch (e) { console.warn('[Inventory] 금재고 평단가 조회 실패:', e); }
        return null;
    },

    async loadDiamondRates() {
        if (this.diamondRates && this.diamondRates.length) return this.diamondRates;
        const M = window.ManufacturingCostsModule;
        if (M?.diamondRates?.length) { this.diamondRates = M.diamondRates; return this.diamondRates; }
        try {
            const snap = await this.db().collection('prices').doc('diamondRates').collection('items').get();
            this.diamondRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (e) {
            console.error('[Inventory] 나석단가표 로드 실패:', e);
            this.diamondRates = [];
        }
        return this.diamondRates;
    },

    /**
     * 원가 상세 창.
     * opts.onApply(detail, price) 가 있으면 DB에 저장하지 않고 결과만 넘긴다 (제품 추가·수정 폼에서 사용, 2026-12-06).
     * opts.item: 폼에서 쓸 때 재고 정보(신규는 아직 id 없음), opts.detail: 폼에 이미 입력된 상세
     */
    async showCostDetailModal(itemId, opts = {}) {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 수정할 수 있습니다.', 'error'); return; }
        const D = window.InventoryCostDetail;
        const calc = this.calcFn();
        if (!D || !calc) { window.Utils.showNotification('제조원가 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.', 'error'); return; }
        const item = opts.item || this.allItems.find(i => i.id === itemId);
        if (!item) return;
        const c = (itemId && this.costs[itemId]) || null;

        // 초기값: 폼에서 입력한 상세 > 저장된 상세 > (구매취소 재입고) 원래 주문의 원가 항목 > 빈 값
        let detail = null;
        let origin = '';
        if (opts.detail) {
            detail = { ...opts.detail };
            origin = '폼에서 입력한 원가 상세';
        } else if (D.hasDetail(c)) {
            detail = { ...c.detail };
            origin = `저장된 원가 상세 (${this.esc(c.updatedBy || '')})`;
        } else if (c && c.sourceOrderId) {
            try {
                const snap = await this.db().collection('sales').doc('orders').collection('items').doc(c.sourceOrderId).get();
                if (snap.exists) {
                    const order = snap.data();
                    detail = D.fromOrder(order);
                    origin = `원래 주문 #${this.esc(c.sourceOrderNumber || c.sourceOrderId)} 의 원가 항목으로 미리 채웠습니다 ` +
                        `(원래 주문 제조가격 ${this.won(order.manufacturingCost)}원). 저장을 눌러야 반영됩니다.`;
                }
            } catch (e) {
                console.error('[Inventory] 원래 주문 로드 실패:', e);
                origin = '원래 주문을 불러오지 못했습니다 — 직접 입력해주세요.';
            }
        }
        if (!detail) {
            detail = {};
            D.DETAIL_KEYS.forEach(k => { detail[k] = null; });
            detail.stoneArray = '';
            detail.stoneMemo = '';
        }
        if ((detail.productWeight === null || detail.productWeight === undefined) && item.productWeight !== undefined && item.productWeight !== null && item.productWeight !== '') {
            detail.productWeight = Number(item.productWeight);
        }
        let goldHint = '';
        if (!(Number(detail.goldMarketPrice) > 0)) {
            const g = await this.defaultGoldPrice(item);
            if (g) { detail.goldMarketPrice = g; goldHint = ' (기본값: 금재고 평단가)'; }
        }

        const L = D.LABELS;
        const v = k => (detail[k] === null || detail[k] === undefined ? '' : detail[k]);
        const input = (k, extra = '') => `
            <div class="form-group"><label>${L[k]}${k === 'goldMarketPrice' ? `<span style="font-size:11px;color:#6b7280;">${goldHint}</span>` : ''}</label>
                <input type="number" name="${k}" min="0" step="0.01" inputmode="decimal" value="${this.esc(v(k))}" ${extra}></div>`;
        const calcBox = k => `
            <div class="form-group"><label>${L[k]} <span style="color:#9ca3af;font-size:0.75rem">(자동)</span></label>
                <input type="text" name="${k}" readonly tabindex="-1" style="background:#f3f4f6;${k === 'manufacturingCost' ? 'font-weight:700;color:#1d4ed8;' : ''}"></div>`;
        const meta = [item.color, item.size].filter(Boolean).join(' / ');
        const stoneText = D.stoneSummary(detail.stoneArray);
        const body = `
            <p style="font-size:13px;margin-bottom:4px;"><b>${this.esc(item.productName)}</b> ${meta ? `<span style="color:#6b7280;">${this.esc(meta)}</span>` : ''}</p>
            <p style="font-size:12px;color:#6b7280;margin-bottom:6px;">
                현재 제조가격: ${c && c.manufacturingPrice !== undefined && c.manufacturingPrice !== null ? `${this.won(c.manufacturingPrice)}원 (${this.esc(this.sourceLabel(c.source))})` : '미입력'}
                ${origin ? `<br><span id="invDetailOrigin" style="color:#6d28d9;">${origin}</span>` : ''}
            </p>
            <p style="font-size:12px;color:#6b7280;margin-bottom:10px;">제조가격(VAT포함) = 금값(VAT포함) + (물림비+공임+도금+나석+기타, VAT별도) × 1.1 — 제조원가표와 같은 계산입니다.</p>
            <div class="form-grid" id="invDetailGrid">
                ${input('productWeight')}${input('stoneWeight')}
                ${input('goldWeight14k')}${input('goldWeightPure')}
                ${input('goldMarketPrice')}${calcBox('goldValue_auto')}
                ${input('goldValue')}${input('settingCost')}
                ${input('laborCost')}${input('platingCost')}
                ${input('stoneCostManual')}${calcBox('stoneCostRef')}
                ${input('otherCost')}${calcBox('manufacturingCost')}
                <div style="grid-column:1/-1;border-top:1px solid #e5e7eb;padding-top:12px;margin-top:4px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap;">
                        <strong style="font-size:0.95rem;color:#1f2937;">나석 정보 <span style="font-size:11px;font-weight:400;color:#6b7280;">나석단가표 기준 · 수동입력이 있으면 수동값 우선</span></strong>
                        <span>
                            <button type="button" class="btn btn-sm btn-outline" id="invDetailStoneBtn">나석정보 입력</button>
                            <button type="button" class="btn btn-sm btn-outline" id="invDetailStoneClear" style="color:#b91c1c;">비우기</button>
                        </span>
                    </div>
                    <div id="invDetailStoneText" style="padding:10px;background:#f9fafb;border-radius:6px;border:1px solid #e5e7eb;min-height:36px;font-size:0.9rem;color:#374151;">${this.esc(stoneText || '나석정보가 입력되지 않았습니다')}</div>
                    <input type="hidden" name="stoneArray" id="invDetailStoneArray" value="${this.esc(detail.stoneArray || '')}">
                    <div class="form-group" style="margin-top:8px;"><label>나석 메모</label>
                        <input type="text" name="stoneMemo" value="${this.esc(detail.stoneMemo || '')}" placeholder="예: 1캐럿 랩다이아 1개 별도 매입"></div>
                </div>
            </div>`;

        const w = window.Utils.openModal(`원가 상세: ${this.esc(item.productName || '새 제품')}`, body, async (data, wrapper) => {
            const { detail: nd, errors } = D.normalize(data);
            if (errors.length) this.fail(`0 이상의 숫자로 입력해주세요: ${errors.join(', ')}`);
            if (opts.onApply) {
                opts.onApply(nd, D.compute(nd, calc).manufacturingCost);
                wrapper.remove();
                return;
            }
            const doc = this.detailDoc(itemId, nd);
            await this.db().collection(this.COL_COSTS).doc(itemId).set(doc);
            wrapper.remove();
            window.Utils.showNotification(`원가 상세 저장 · 제조가격 ${this.won(doc.manufacturingPrice)}원`, 'success');
            await this.load();
        }, opts.onApply ? '폼에 적용' : '저장');

        const form = w.querySelector('#modalForm');
        const refresh = () => {
            const { detail: cur } = D.normalize(Object.fromEntries(new FormData(form)));
            const r = D.compute(cur, calc);
            const set = (k, val) => { const el = form.querySelector(`[name="${k}"]`); if (el) el.value = this.won(val); };
            set('goldValue_auto', r.goldValue_auto);
            set('stoneCostRef', r.stoneCostRef);
            set('manufacturingCost', r.manufacturingCost);
        };
        form.addEventListener('input', refresh);
        refresh();
        if (window.VatInputGuard) window.VatInputGuard.attach(form, w);

        const arrInput = w.querySelector('#invDetailStoneArray');
        const textEl = w.querySelector('#invDetailStoneText');
        const setStones = arr => {
            arrInput.value = arr && arr.length ? JSON.stringify(arr) : '';
            textEl.textContent = D.stoneSummary(arrInput.value) || '나석정보가 입력되지 않았습니다';
            refresh();
        };
        w.querySelector('#invDetailStoneClear')?.addEventListener('click', () => setStones([]));
        w.querySelector('#invDetailStoneBtn')?.addEventListener('click', async () => {
            if (!window.StoneInputModalModule) { window.Utils.showNotification('나석 입력 모듈을 불러오지 못했습니다.', 'error'); return; }
            const rates = await this.loadDiamondRates();
            window.StoneInputModalModule.open(rates, D.parseStones(arrInput.value), arr => setStones(arr));
        });
        return w;
    },

    showCostModal(itemId) {
        if (!this.canManage()) return;
        const item = this.allItems.find(i => i.id === itemId);
        if (!item) return;
        const c = this.costs[itemId];
        const legacy = this.legacyCostFor(item);
        const meta = [item.color, item.size].filter(Boolean).join(' / ');
        const body = `
            <p style="font-size:13px;margin-bottom:6px;"><b>${this.esc(item.productName)}</b> ${meta ? `<span style="color:#6b7280;">${this.esc(meta)}</span>` : ''}</p>
            <p style="font-size:12px;color:#6b7280;margin-bottom:12px;">
                ${c ? `현재: ${this.won(c.manufacturingPrice)}원 (${this.esc(this.sourceLabel(c.source))}${c.rateProductName ? ' · ' + this.esc(c.rateProductName) : ''}${c.karat ? ' · ' + this.esc(c.karat) : ''})` : '현재: 미입력'}
                ${legacy.length ? `<br>구 ERP 제조가격(참고): ${legacy.map(v => this.won(v)).join(' / ')}원` : ''}
            </p>
            ${this.hasDetail(itemId) ? `<p id="invCostDetailNote" style="font-size:12px;color:#6d28d9;background:#faf5ff;border:1px solid #ede9fe;border-radius:6px;padding:8px 10px;margin-bottom:10px;">${this.detailAdjustNote()}<br>비우면 원가 상세도 함께 지워집니다.</p>` : ''}
            <div class="form-group"><label>제조가격 (원) <span style="font-size:11px;color:#6b7280;">비우면 미입력</span></label>
                <input type="number" name="manufacturingPrice" id="invCostInput" min="0" step="1" value="${c ? Number(c.manufacturingPrice) : ''}"></div>`;
        window.Utils.openModal('제조가격 입력', body, async (data, w) => {
            const price = this.parsePrice(data.manufacturingPrice);
            if (Number.isNaN(price)) this.fail('제조가격은 0 이상의 숫자로 입력해주세요.');
            const res = await this.saveCost(itemId, price);
            w.remove();
            window.Utils.showNotification(res && res.adjusted
                ? `제조가격이 저장되었습니다 · 원가 상세 기타비용 ${res.adjusted > 0 ? '+' : ''}${this.won(res.adjusted)}원 조정` : '제조가격이 저장되었습니다.', 'success');
            await this.load();
        }, '저장');
        setTimeout(() => document.getElementById('invCostInput')?.focus(), 50);
    },

    // ===== 상태변경 (매장관리 doStatusChange와 같은 형식) =====

    showStatusModal(itemId) {
        const item = this.allItems.find(i => i.id === itemId);
        if (!item) return;
        const me = this.myName();
        let performerField;
        if (this.canManage() && this.employees.length) {
            const names = [...new Set(this.employees.map(e => e.name).filter(Boolean))];
            if (!names.includes(me)) names.unshift(me);
            performerField = `<select name="performer" id="invStatusPerformer">${names.map(n => `<option value="${this.esc(n)}" ${n === me ? 'selected' : ''}>${this.esc(n)}</option>`).join('')}</select>`;
        } else {
            performerField = `<input type="text" name="performer" id="invStatusPerformer" value="${this.esc(me)}" readonly style="background:#f3f4f6;color:#6b7280;">`;
        }
        const meta = [item.color, item.size].filter(Boolean).join(' / ');
        const body = `
            ${meta ? `<p style="font-size:12px;color:#6b7280;margin-bottom:8px;">${this.esc(meta)}</p>` : ''}
            <p style="font-size:13px;margin-bottom:12px;">현재 상태: <strong>${this.esc(item.status || '입고중')}</strong></p>
            <div class="form-group"><label>변경할 상태 *</label>
                <select name="newStatus" id="invNewStatus">${this.STATUS_OPTIONS.map(s => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            <div class="form-group"><label>처리자</label>${performerField}</div>
            <div class="form-group"><label>기타</label><input type="text" name="notes" id="invStatusNotes" placeholder="비고"></div>
            ${this.resaleBoxHtml(item)}`;
        window.Utils.openModal(`상태 변경: ${this.esc(item.productName)}`, body, async (data, w) => {
            const newStatus = data.newStatus;
            if (!newStatus) this.fail('변경할 상태를 선택해주세요.');
            const performer = (data.performer || '').trim();
            let notes = (data.notes || '').trim();
            const { date, time } = this.getNow();
            const db = this.db();
            const now = new Date();
            const fromStatus = item.status || '입고중';
            // 재판매 + 판매 주문 선택 → 그 주문 제조원가 자동 입력 (2026-12-05)
            let resale = null;
            if (newStatus === '재판매') {
                resale = await this.applyResaleCost(item, data, now);
                if (resale && resale.cancelled) return;
                if (resale && resale.orderNumber) notes = [notes, `재판매 → 주문 #${resale.orderNumber}`].filter(Boolean).join(' / ');
            }
            await db.collection(this.COL_ITEMS).doc(itemId).update({
                status: newStatus, updatedAt: now, updatedBy: performer,
                ...(newStatus !== fromStatus ? this.hiddenFieldsFor(fromStatus, newStatus, now) : {}),
            });
            await db.collection(this.COL_LOGS).add({
                inventoryId: itemId,
                productName: item.productName, color: item.color || '', size: item.size || '',
                type: '상태변경', fromStatus: item.status || '', toStatus: newStatus,
                notes, performer, date, time, createdAt: now,
            });
            w.remove();
            window.Utils.showNotification(`상태 변경: ${item.status || '?'} → ${newStatus}` +
                (resale && resale.orderNumber ? ` · 주문 #${resale.orderNumber} 제조가격 ${this.won(resale.manufacturingCost)}원 입력${resale.inputCompleted ? ' · 입력 완료 자동 체크' : ''}` : ''), 'success');
            await this.load();
        }, '변경');
        this.bindResaleBox(item);
    },

    // ===== 재판매 → 판매 주문 제조원가 자동 입력 (2026-12-05 CFO) =====

    resaleBoxHtml(item) {
        const c = this.costs[item.id] || {};
        const price = Number(c.manufacturingPrice) > 0 ? Number(c.manufacturingPrice) : null;
        const src = this.hasDetail(item.id)
            ? `재고 원가 상세 → 상세 항목(금중량·금시세·물림비·공임·도금·나석·기타)을 복사`
            : c.sourceOrderId
            ? `구매취소 재입고 (원래 주문 #${this.esc(c.sourceOrderNumber || c.sourceOrderId)}) → 원래 주문의 원가 항목을 복사`
            : (price !== null ? `재고 제조가격 ${this.won(price)}원 → ÷1.1 을 '기타비용'에 입력` : '재고에 제조가격이 없어 원가는 입력되지 않습니다');
        const hasCost = this.hasDetail(item.id) || !!c.sourceOrderId || price !== null;
        const doneNote = hasCost
            ? `원가가 입력되면 제조원가표의 '입력 완료'도 자동으로 체크됩니다.`
            : `원가가 입력되지 않으므로 '입력 완료'도 체크되지 않습니다.`;
        const show = item.status === '재판매' ? '' : 'display:none;';
        return `
            <div id="invResaleBox" style="${show}border:1px solid #ede9fe;background:#faf5ff;border-radius:8px;padding:10px 12px;margin-top:4px;">
                <div style="font-size:13px;font-weight:600;color:#6d28d9;margin-bottom:6px;">판매된 주문 — 제작완료 전 주문 (선택 시 매출표 제조원가 자동 입력)</div>
                <div class="form-group" style="margin-bottom:6px;">
                    <select name="resaleOrderId" id="invResaleOrder"><option value="">불러오는 중...</option></select>
                </div>
                <div class="form-group" style="margin-bottom:6px;">
                    <input type="text" name="resaleOrderNumber" id="invResaleOrderNo" placeholder="목록에 없으면 주문번호 입력">
                </div>
                <p style="font-size:12px;color:#6b7280;margin:0;">원가 출처: ${src}<br>${doneNote}</p>
            </div>`;
    },

    async bindResaleBox(item) {
        const sel = document.getElementById('invNewStatus');
        const box = document.getElementById('invResaleBox');
        const orderSel = document.getElementById('invResaleOrder');
        if (!sel || !box || !orderSel) return;
        let loaded = false;
        const load = async () => {
            if (loaded) return;
            loaded = true;
            try {
                const snap = await this.db().collection('sales').doc('orders').collection('items').get();
                const orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                const c = this.costs[item.id] || {};
                const list = window.InventoryResale.candidates(orders, item, c.sourceOrderId);
                const fmtD = v => { const ms = window.InventoryResale.toMs(v); if (!ms) return '-'; const d = new Date(ms); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
                orderSel.innerHTML = `<option value="">선택 안 함 (상태만 변경)</option>` + list.map(o =>
                    `<option value="${this.esc(o.id)}">${this.esc(fmtD(o.orderDate))} · ${this.esc(o.customerName || '-')} · ${this.esc((o.productName || '').slice(0, 40))}${o.optionName ? ' (' + this.esc(o.optionName.slice(0, 30)) + ')' : ''}${Number(o.manufacturingCost) > 0 ? ' · 원가 있음' : ''}</option>`).join('');
                if (!list.length) orderSel.innerHTML = `<option value="">제작완료 전 주문이 없습니다</option>`;
            } catch (e) {
                console.error('[Inventory] 재판매 후보 주문 로드 실패:', e);
                orderSel.innerHTML = `<option value="">주문을 불러오지 못했습니다 — 주문번호로 입력</option>`;
            }
        };
        const toggle = () => {
            const on = sel.value === '재판매';
            box.style.display = on ? '' : 'none';
            if (on) load();
        };
        sel.addEventListener('change', toggle);
        toggle();
    },

    async applyResaleCost(item, data, now) {
        const R = window.InventoryResale;
        const M = window.ManufacturingCostsModule;
        const db = this.db();
        const col = db.collection('sales').doc('orders').collection('items');
        let orderId = (data.resaleOrderId || '').trim();
        const orderNo = (data.resaleOrderNumber || '').trim();
        if (orderNo) {
            const q = await col.where('orderNumber', '==', orderNo).get();
            const docs = q.docs.filter(d => d.data().canceled !== true);
            if (docs.length === 0) this.fail(`주문번호 ${orderNo} 주문을 찾지 못했습니다 (취소 주문 제외).`);
            if (docs.length > 1) {
                const key = R.normName(item.productName);
                const same = docs.filter(d => { const k = R.normName(d.data().productName); return k.includes(key) || key.includes(k); });
                if (same.length !== 1) this.fail(`주문번호 ${orderNo} 에 상품이 ${docs.length}개 있습니다. 위 목록에서 선택해주세요.`);
                orderId = same[0].id;
            } else {
                orderId = docs[0].id;
            }
        }
        if (!orderId) return null;   // 주문 선택 안 함 → 상태만 변경
        if (!R || !M) this.fail('제조원가 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.');

        const tSnap = await col.doc(orderId).get();
        if (!tSnap.exists) this.fail('선택한 주문이 없습니다.');
        const target = { id: tSnap.id, ...tSnap.data() };
        if (target.canceled === true) this.fail('취소된 주문에는 입력할 수 없습니다.');

        const c = this.costs[item.id] || {};
        let source = null;
        if (c.sourceOrderId) {
            if (c.sourceOrderId === orderId) this.fail('원래(구매취소) 주문이 아니라 새로 판매된 주문을 선택해주세요.');
            const sSnap = await col.doc(c.sourceOrderId).get();
            if (sSnap.exists) source = { id: sSnap.id, ...sSnap.data() };
        }
        const invPrice = Number(c.manufacturingPrice) > 0 ? Number(c.manufacturingPrice) : null;
        const calc = d => M.calculate(d);
        // 우선순위: 재고 원가 상세 > 원래 주문 > 제조가격만 (2026-12-06)
        const invDetail = this.hasDetail(item.id) ? window.InventoryCostDetail.asOrderLike(c.detail, calc) : null;
        const built = R.buildCostFields(target, source, invPrice, calc, invDetail);
        if (!built.fields) {
            window.Utils.showNotification('재고에 제조가격이 없어 원가와 입력 완료는 그대로 두고 상태만 변경합니다.', 'info');
            return { orderNumber: '' };
        }

        const existing = Number(target.manufacturingCost) > 0;
        if (existing || R.isDone(target.inputCompleted) || target.resoldInventoryId) {
            const msg = `주문 #${target.orderNumber || ''} (${target.customerName || ''})\n` +
                `이미 제조가격 ${this.won(target.manufacturingCost)}원${R.isDone(target.inputCompleted) ? ' · 입력 완료' : ''}${target.resoldInventoryId ? ' · 다른 재고와 연결됨' : ''}\n` +
                `재고 원가 ${this.won(built.expected)}원으로 덮어쓸까요?\n` +
                (R.isDone(target.inputCompleted) ? '(입력 완료 체크는 유지됩니다)' : '(입력 완료도 자동으로 체크됩니다)');
            if (!confirm(msg)) return { cancelled: true };
        }

        const upd = R.buildOrderUpdate(built, { inventoryId: item.id, sourceOrderId: source ? source.id : null }, now);
        await col.doc(orderId).update(upd);
        // 매출표·제조원가표가 화면에 캐시한 옛 주문값(원가·입력 완료) 대신 다시 읽게 한다
        if (window.SalesManagementModule) window.SalesManagementModule.allOrders = [];
        M.allCosts = [];
        await db.collection(this.COL_COSTS).doc(item.id).set({
            itemId: item.id, resoldOrderId: orderId, resoldOrderNumber: target.orderNumber || '', resoldAt: now,
        }, { merge: true });
        if (built.adjusted) console.info(`[Inventory] 재판매 원가 보정: 기타비용 ${built.adjusted}원 (목표 ${built.expected}원)`);
        return { orderNumber: target.orderNumber || orderId, manufacturingCost: upd.manufacturingCost, inputCompleted: upd.inputCompleted === true, mode: built.mode };
    },

    // ===== 삭제 · 복원 · 숨김일 수정 =====
    // 삭제는 소프트 삭제: 문서를 지우지 않고 status='삭제'로 숨긴다 (매장관리 화면에서도 숨김 목록으로 이동).

    itemLabel(item) {
        const meta = [item.color, item.size].filter(Boolean).join(' / ');
        return `<b>${this.esc(item.productName || '-')}</b>${meta ? ` <span style="color:#6b7280;">${this.esc(meta)}</span>` : ''}`;
    },

    showDeleteModal(itemId) {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 삭제할 수 있습니다.', 'error'); return; }
        const item = this.allItems.find(i => i.id === itemId);
        if (!item || item.status === this.DELETED_STATUS) return;
        const body = `
            <p style="font-size:13px;margin-bottom:8px;">${this.itemLabel(item)}</p>
            <p style="font-size:13px;margin-bottom:12px;">현재 상태: <strong>${this.esc(item.status || '입고중')}</strong></p>
            <div style="padding:10px 12px;margin-bottom:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;font-size:12px;color:#991b1b;line-height:1.6;">
                이 재고를 삭제하시겠습니까?<br>
                보유 재고·제조가격 합계에서 빠지고 <b>숨김 항목</b>에 삭제일과 함께 표시됩니다.<br>
                매장관리 프로그램에서도 같이 숨겨지며, 숨김 항목에서 <b>복원</b>할 수 있습니다.
            </div>
            <div class="form-group"><label>삭제 사유</label>
                <input type="text" name="notes" id="invDeleteNotes" placeholder="예: 중복 등록, 분실"></div>`;
        window.Utils.openModal(`재고 삭제: ${this.esc(item.productName)}`, body, async (data, w) => {
            const db = this.db();
            const now = new Date();
            const { date, time } = this.getNow();
            const performer = this.myName();
            const fromStatus = item.status || '입고중';
            const batch = db.batch();
            batch.update(db.collection(this.COL_ITEMS).doc(itemId), {
                status: this.DELETED_STATUS,
                prevStatus: fromStatus,
                deletedAt: now,
                deletedBy: this.myEmail() || performer,
                // 이미 숨김(재작업·재판매)이던 항목은 처음 숨긴 날짜를 유지
                ...(this.isHidden(fromStatus) ? {} : { hiddenAt: now, hiddenAtManual: false }),
                updatedAt: now,
                updatedBy: performer,
            });
            batch.set(db.collection(this.COL_LOGS).doc(), {
                inventoryId: itemId,
                productName: item.productName, color: item.color || '', size: item.size || '',
                type: '삭제', fromStatus, toStatus: this.DELETED_STATUS,
                notes: (data.notes || '').trim(), performer, date, time, createdAt: now,
            });
            await batch.commit();
            w.remove();
            window.Utils.showNotification('삭제되었습니다. 숨김 항목에서 복원할 수 있습니다.', 'success');
            await this.load();
        }, '삭제');
        setTimeout(() => document.getElementById('invDeleteNotes')?.focus(), 50);
    },

    showRestoreModal(itemId) {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 복원할 수 있습니다.', 'error'); return; }
        const item = this.allItems.find(i => i.id === itemId);
        if (!item || item.status !== this.DELETED_STATUS) return;
        const prev = item.prevStatus;
        const target = prev && prev !== this.DELETED_STATUS && this.STATUS_OPTIONS.includes(prev) ? prev : '입고중';
        const body = `
            <p style="font-size:13px;margin-bottom:8px;">${this.itemLabel(item)}</p>
            <p style="font-size:13px;margin-bottom:12px;">삭제일: <strong>${this.esc(this.kstDate(item.deletedAt) || '미기록')}</strong>
                ${item.deletedBy ? `<span style="color:#6b7280;">(${this.esc(item.deletedBy)})</span>` : ''}</p>
            <div class="form-group"><label>되돌릴 상태</label>
                <select name="newStatus" id="invRestoreStatus">${this.STATUS_OPTIONS.map(s => `<option value="${s}" ${s === target ? 'selected' : ''}>${s}${s === prev ? ' (삭제 전 상태)' : ''}</option>`).join('')}</select></div>
            <div class="form-group"><label>기타</label><input type="text" name="notes" id="invRestoreNotes" placeholder="비고"></div>`;
        window.Utils.openModal(`재고 복원: ${this.esc(item.productName)}`, body, async (data, w) => {
            const newStatus = data.newStatus || target;
            const db = this.db();
            const now = new Date();
            const { date, time } = this.getNow();
            const performer = this.myName();
            const batch = db.batch();
            batch.update(db.collection(this.COL_ITEMS).doc(itemId), {
                status: newStatus,
                ...this.hiddenFieldsFor(this.DELETED_STATUS, newStatus, now),
                updatedAt: now,
                updatedBy: performer,
            });
            batch.set(db.collection(this.COL_LOGS).doc(), {
                inventoryId: itemId,
                productName: item.productName, color: item.color || '', size: item.size || '',
                type: '복원', fromStatus: this.DELETED_STATUS, toStatus: newStatus,
                notes: (data.notes || '').trim() || `삭제일 ${this.kstDate(item.deletedAt) || '미기록'}`,
                performer, date, time, createdAt: now,
            });
            await batch.commit();
            w.remove();
            window.Utils.showNotification(`복원되었습니다: ${newStatus}`, 'success');
            await this.load();
        }, '복원');
    },

    // 숨김일 수동 수정: 날짜만 고르면 한국시간 그날 00:00으로 저장, hiddenAtManual=true + 로그
    showHiddenDateModal(itemId) {
        if (!this.canManage()) return;
        const item = this.allItems.find(i => i.id === itemId);
        if (!item || !this.isHidden(item.status)) return;
        const cur = this.kstDate(item.hiddenAt);
        const body = `
            <p style="font-size:13px;margin-bottom:8px;">${this.itemLabel(item)}</p>
            <p style="font-size:12px;color:#6b7280;margin-bottom:12px;">현재 숨김일: ${cur ? this.esc(cur) + (item.hiddenAtManual ? ' (수동)' : ' (자동)') : '미기록'} · 상태 ${this.esc(item.status)}</p>
            <div class="form-group"><label>숨김일 *</label>
                <input type="date" name="hiddenDate" id="invHiddenDateInput" value="${this.esc(cur)}" max="${this.getNow().date}"></div>`;
        window.Utils.openModal('숨김일 수정', body, async (data, w) => {
            const d = String(data.hiddenDate || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) this.fail('날짜를 선택해주세요.');
            if (d > this.getNow().date) this.fail('오늘 이후 날짜는 입력할 수 없습니다.');
            if (d === cur) { w.remove(); return; }
            const db = this.db();
            const now = new Date();
            const { date, time } = this.getNow();
            const performer = this.myName();
            const batch = db.batch();
            batch.update(db.collection(this.COL_ITEMS).doc(itemId), {
                hiddenAt: new Date(`${d}T00:00:00+09:00`),
                hiddenAtManual: true,
                updatedAt: now,
                updatedBy: performer,
            });
            batch.set(db.collection(this.COL_LOGS).doc(), {
                inventoryId: itemId,
                productName: item.productName, color: item.color || '', size: item.size || '',
                type: '숨김일수정', fromStatus: item.status, toStatus: item.status,
                notes: `숨김일 ${cur || '미기록'} → ${d}`, performer, date, time, createdAt: now,
            });
            await batch.commit();
            w.remove();
            window.Utils.showNotification(`숨김일이 ${d}(으)로 저장되었습니다.`, 'success');
            await this.load();
        }, '저장');
    },

    // ===== 이력 =====

    async showLogsModal(itemId) {
        const item = this.allItems.find(i => i.id === itemId);
        if (!item) return;
        let logs = [];
        try {
            const snap = await this.db().collection(this.COL_LOGS)
                .where('inventoryId', '==', itemId).orderBy('createdAt', 'desc').limit(100).get();
            logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (e) {
            // 복합 인덱스가 없을 때: 조건만으로 조회 후 정렬
            try {
                const snap = await this.db().collection(this.COL_LOGS).where('inventoryId', '==', itemId).get();
                const t = v => (v?.toDate ? v.toDate() : new Date(v || 0)).getTime();
                logs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => t(b.createdAt) - t(a.createdAt));
            } catch (e2) {
                window.Utils.showNotification(`기록 조회 실패: ${e2.message}`, 'error');
            }
        }
        const rows = logs.length === 0
            ? '<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:16px;">기록이 없습니다.</td></tr>'
            : logs.map(log => {
                const change = log.fromStatus && log.toStatus && log.fromStatus !== log.toStatus
                    ? `${log.fromStatus} → ${log.toStatus}` : (log.toStatus || log.type || '-');
                const st = log.type === '숨김일수정' ? { bg: '#e0f2fe', color: '#0369a1' }
                    : (this.STATUS_STYLE[log.toStatus] || { bg: '#e0f2fe', color: '#0369a1' });
                return `<tr>
                    <td style="font-size:12px;white-space:nowrap;">${this.esc(log.date || '')} ${this.esc(log.time || '')}</td>
                    <td style="text-align:center;"><span style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600;background:${st.bg};color:${st.color};">${this.esc(log.type || '-')}</span></td>
                    <td style="font-size:12px;">${this.esc(change)}</td>
                    <td style="font-size:12px;">${this.esc(log.performer || '-')}</td>
                    <td style="font-size:12px;color:#6b7280;">${this.esc(log.notes || '-')}</td></tr>`;
            }).join('');
        const title = `📋 이력: ${this.esc(item.productName)}${item.color ? ' · ' + this.esc(item.color) : ''}${item.size ? ' · ' + this.esc(item.size) : ''}`;
        window.Utils.openModal(title, `
            <div id="invLogsBody" style="overflow-x:auto;max-height:60vh;overflow-y:auto;">
                <table class="data-table"><thead><tr><th>날짜</th><th style="text-align:center;">구분</th><th>상태변경</th><th>처리자</th><th>기타</th></tr></thead>
                <tbody>${rows}</tbody></table>
            </div>`, null);
    },

    // ===== CSV =====

    csvUploadFields() {
        return [
            { key: 'productName', label: '제품명', type: 'text' },
            { key: 'category', label: '종류', type: 'text' },
            { key: 'color', label: '색상', type: 'text' },
            { key: 'size', label: '사이즈', type: 'text' },
            { key: 'productWeight', label: '제품중량(g)', type: 'text' },
            { key: 'status', label: '상태', type: 'text' },
            { key: 'notes', label: '기타', type: 'text' },
            { key: 'manufacturingPrice', label: '제조가격', type: 'text' },
            { key: 'count', label: '개수', type: 'text' },
        ];
    },

    downloadData() {
        const fields = [
            { key: 'productName', label: '제품명' }, { key: 'category', label: '종류' },
            { key: 'color', label: '색상' }, { key: 'size', label: '사이즈' },
            { key: 'productWeight', label: '제품중량(g)' },
            { key: 'status', label: '상태' }, { key: 'notes', label: '기타' },
            { key: 'hiddenDate', label: '숨김일' }, { key: 'deletedDate', label: '삭제일' },
            { key: 'manufacturingPrice', label: '제조가격' }, { key: 'costSource', label: '제조가격 출처' },
            { key: 'legacyCost', label: '구 ERP 제조가격(참고)' },
            { key: 'updatedAt', label: '수정일' }, { key: 'updatedBy', label: '수정자' }, { key: 'id', label: '재고ID' },
        ];
        const fmt = v => { const d = v?.toDate ? v.toDate() : (v ? new Date(v) : null); return d && !isNaN(d) ? d.toLocaleDateString('ko-KR') : ''; };
        // 현재 탭·검색 기준, 숨김(재작업·재판매·삭제)도 포함하고 상태·숨김일·삭제일 열로 구분
        const rows = this.allItems.filter(i => this.matches(i)).map(i => {
            const c = this.costs[i.id];
            return {
                productName: i.productName || '', category: i.category || '기타', color: i.color || '', size: i.size || '',
                productWeight: (() => { const w = this.parseWeight(i.productWeight); return w === null || Number.isNaN(w) ? '' : w; })(),
                status: i.status || '입고중', notes: i.notes || '',
                hiddenDate: this.kstDate(i.hiddenAt), deletedDate: this.kstDate(i.deletedAt),
                manufacturingPrice: c ? Math.round(Number(c.manufacturingPrice) || 0) : '',
                costSource: c ? this.sourceLabel(c.source) : '',
                legacyCost: this.legacyCostFor(i).join(' / '),
                updatedAt: fmt(i.updatedAt), updatedBy: i.updatedBy || '', id: i.id,
            };
        });
        window.Utils.downloadCsvData(fields, rows, '재고관리.csv');
    },

    // CSV 업로드는 "추가"만 지원 (전체 교체·삭제 없음 — 삭제는 행 단위 삭제 버튼으로만, '삭제' 상태 업로드 불가)
    openCsvUpload() {
        if (!this.canManage()) { window.Utils.showNotification('관리자·매니저만 업로드할 수 있습니다.', 'error'); return; }
        window.Utils.openCsvUploadModal(this.csvUploadFields(), async (rows) => {
            const entries = [];
            const errors = [];
            rows.forEach((r, idx) => {
                const productName = String(r.productName || '').trim();
                if (!productName) { errors.push(`${idx + 2}행: 제품명 없음`); return; }
                const status = String(r.status || '').trim() || '입고중';
                if (!this.STATUS_OPTIONS.includes(status)) { errors.push(`${idx + 2}행: 상태 값 오류(${status})`); return; }
                const category = String(r.category || '').trim() || '기타';
                const price = this.parsePrice(r.manufacturingPrice);
                if (Number.isNaN(price)) { errors.push(`${idx + 2}행: 제조가격 숫자 오류`); return; }
                const weight = this.parseWeight(r.productWeight);
                if (Number.isNaN(weight)) { errors.push(`${idx + 2}행: 제품중량 숫자 오류`); return; }
                const count = Math.max(1, Math.min(99, parseInt(r.count, 10) || 1));
                entries.push({
                    productName,
                    category: this.CATEGORY_OPTIONS.includes(category) ? category : '기타',
                    color: String(r.color || '').trim(), size: String(r.size || '').trim(),
                    status, notes: String(r.notes || '').trim(), weight, price, count,
                });
            });
            if (errors.length) throw new Error(errors.slice(0, 5).join(', ') + (errors.length > 5 ? ` 외 ${errors.length - 5}건` : ''));
            await this.createItems(entries);
            const total = entries.reduce((s, e) => s + e.count, 0);
            window.Utils.showNotification(`${total}개 항목이 추가되었습니다.`, 'success');
            await this.load();
        }, { importModeSelector: false });
    },
};
