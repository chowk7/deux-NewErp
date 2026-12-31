/**
 * Sales Management Module
 */

window.SalesManagementModule = {

    ORDER_FIELDS: [
        { key: 'orderDate',       label: '주문일',       type: 'date',   defaultRequired: true  },
        { key: 'orderNumber',     label: '주문번호',      type: 'text',   defaultRequired: true  },
        { key: 'customerName',    label: '고객명',        type: 'text',   defaultRequired: true  },
        { key: 'productName',     label: '상품명',        type: 'text',   defaultRequired: true  },
        { key: 'stoneInfo',       label: '나석정보',      type: 'text',   defaultRequired: false },
        { key: 'remark',          label: '기타',          type: 'text',   defaultRequired: false },
        { key: 'category',        label: '종류',          type: 'select', defaultRequired: false,
          options: ['R(반지)','N(목걸이)','B(팔찌)','E(귀걸이)','기타'] },
        { key: 'productCode',     label: '상품코드',      type: 'text',   defaultRequired: false },
        { key: 'length',          label: '길이(cm)',      type: 'number', defaultRequired: false },
        { key: 'color',           label: '색상',          type: 'select', defaultRequired: false,
          options: ['14K화이트','14K옐로우','14K로즈','18K화이트','18K옐로우','18K로즈'] },
        { key: 'size',            label: '사이즈',        type: 'text',   defaultRequired: false },
        { key: 'lockType',        label: '잠금장치',      type: 'select', defaultRequired: false,
          options: ['언더락','싱글고리형'] },
        { key: 'chainThickness',  label: '체인굵기',      type: 'text',   defaultRequired: false },
        { key: 'backSupport',     label: '뒷침',          type: 'select', defaultRequired: false,
          options: ['일반','프리미엄'] },
        { key: 'optionName',      label: '옵션명',        type: 'text',   defaultRequired: false },
        { key: 'warranty',        label: '보증서',        type: 'select', defaultRequired: false,
          options: ['없음','VS','VVS'] },
        { key: 'orderAmount',     label: '최종주문금액',  type: 'number', defaultRequired: true  },
        { key: 'salesAmount',     label: '매출금액',      type: 'number', defaultRequired: true  },
        { key: 'expectedProfit',  label: '예상 수익금',   type: 'computed', defaultRequired: false },
        { key: 'stonePaymentAmount', label: '나석결제액(백화점)', type: 'computed', defaultRequired: false },
        { key: 'commissionAmount',   label: '수수료(나석분리 반영)', type: 'computed', defaultRequired: false },
        { key: 'purchasePath',    label: '구매경로',      type: 'select', defaultRequired: false,
          options: ['온라인','오프라인'] },
        { key: 'purchasePathDetail', label: '구매경로상세', type: 'select', defaultRequired: false,
          options: [] },
        { key: 'salesman',        label: '판매직원',      type: 'text',   defaultRequired: false },
        // 자사몰(공식 온라인 스토어) 할부 개월수 0~24 — 없으면 '기타'(기존 주문). js/modules/installmentCommission.js
        { key: 'installmentMonths', label: '할부개월(자사몰)', type: 'installment', defaultRequired: false },
        // 채널·할부 개월수에 따라 자동 입력, 직접 수정 가능 (installmentCommission.js)
        { key: 'commissionRate',  label: '수수료율(%)',   type: 'number', defaultRequired: false },
        { key: 'recipient',       label: '수령인',        type: 'text',   defaultRequired: false },
        // 고객(구매자) 핸드폰 번호 — 수동 입력·수정 시 항상 필수 (2026-12-11, js/modules/phoneGuard.js). 예전 CSV 헤더 '연락처'도 읽음
        { key: 'phone',           label: '고객(구매자) 핸드폰 번호', type: 'text', defaultRequired: true, alwaysRequired: true, aliases: ['연락처'] },
        { key: 'address',         label: '주소',          type: 'text',   defaultRequired: false },
        { key: 'addressDetail',   label: '주소상세',      type: 'text',   defaultRequired: false },
        { key: 'postalCode',      label: '우편번호',      type: 'text',   defaultRequired: false },
        { key: 'stoneRequested',     label: '나석신청', type: 'status', defaultRequired: false },
        { key: 'workshopRequested',  label: '공방신청', type: 'status', defaultRequired: false },
        { key: 'productionComplete', label: '제작완료', type: 'status', defaultRequired: false },
        { key: 'shippingReady',      label: '배송준비', type: 'status', defaultRequired: false },
        { key: 'delivered',          label: '배송완료', type: 'status', defaultRequired: false },
    ],

    // 통합 CSV 필드 (매출 + 제조원가 + 주문관리)
    INTEGRATED_CSV_FIELDS: null, // init에서 동적 생성

    // 구매취소 필드 (2026-11-20) — CSV 내보내기·통합 CSV 왕복 시 취소 상태가 사라지지 않도록 포함
    CANCEL_CSV_FIELDS: [
        { key: 'canceled',          label: '구매취소(Y/N)',   type: 'text' },
        { key: 'cancelType',        label: '취소유형',        type: 'text' },
        { key: 'canceledAt',        label: '취소일',          type: 'date' },
        { key: 'refundAmount',      label: '환불액',          type: 'number' },
        { key: 'cancelLoss',        label: '취소손실',        type: 'number' },
        { key: 'canceledBy',        label: '취소처리자',      type: 'text' },
        { key: 'linkedInventoryId', label: '취소재입고_재고ID', type: 'text' },
        { key: 'cancelNote',        label: '취소메모',        type: 'text' },
        { key: 'penaltyAmount',     label: '위약금',          type: 'number' },
        { key: 'cancelSpentCost',   label: '취소_이미쓴비용', type: 'number' },
        { key: 'cancelRecoveredCost', label: '취소_회수재고원가', type: 'number' },
        { key: 'cancelRecoveredStones', label: '회수나석(JSON)', type: 'text' },
        { key: 'cancelRecoveredGoldG', label: '회수금중량(g)',  type: 'number' },
        { key: 'cancelRecoveredGoldValue', label: '회수금평가액', type: 'number' },
        { key: 'linkedStoneInventoryIds', label: '회수나석_재고ID', type: 'text' },
        { key: 'linkedRecoveredGoldId', label: '회수금_기록ID',  type: 'text' },
    ],

    orders: [],
    allOrders: [], // 필터링 전 전체 데이터
    filteredOrders: [], // 연도+검색 필터 적용 데이터
    productRates: [],
    customPurchasePathDetailOptions: {},
    orderRequired: [],
    pageSize: 50,
    currentPage: 1,
    selectedYear: 'all',
    searchQuery: '',
    columnFilters: {},
    columnFilterApplyTimer: null,
    isOrderFilterComposing: false,
    showUndeliveredOnly: false,
    cancelFilter: 'all', // 'all' 전체 | 'active' 정상 주문만 | 'canceled' 구매취소 내역
    orderSortState: { column: 'orderDate', direction: 'desc' },
    // 휴대폰 10건씩 (2026-12-18): partialOrders=true 이면 allOrders 에 주문일 최신순 앞부분만 있다 (js/mobilePaging.js)
    partialOrders: false,
    ordersCursor: null,
    ordersHasMore: false,
    ordersFullLoading: null,
    mobileShown: 0,
    PURCHASE_PATH_DETAIL_OPTIONS: {
        온라인: ['공식 온라인 스토어', '신세계V', 'SSG', '더현대닷컴', '더현대하이'],
        오프라인: ['현대백화점 압구정본점', '현대백화점 무역점', '현대백화점 킨텍스점', '현대백화점 목동점']
    },

    async init() {
        await this.loadPurchasePathDetailSettings();
        await window.InstallmentCommission?.loadRates();

        // 통합 CSV 필드 초기화 (매출 + 제조원가 + 주문관리)
        this.INTEGRATED_CSV_FIELDS = [
            // 매출 필드
            ...this.ORDER_FIELDS,
            { key: 'separator1', label: '--- 제조원가 ---', type: 'text' },
            // 제조원가 필드 (calc 필드 제외, 단 manufacturingCost는 입력용으로 포함)
            { key: 'productWeight',   label: '제품중량(참고g)', type: 'number' },
            { key: 'stoneWeight',     label: '나석중량(참고ct)',type: 'number' },
            { key: 'goldWeight14k',   label: '금중량14K(g)',    type: 'number' },
            { key: 'goldWeightPure',  label: '금중량순금해리(g)',type: 'number' },
            { key: 'goldMarketPrice', label: '금시세(순금1g)',  type: 'number' },
            { key: 'goldValue_auto',  label: '금값(자동)',       type: 'number' },
            { key: 'goldValue',       label: '금값(입력)',       type: 'number' },
            { key: 'settingCost',     label: '물림비',          type: 'number' },
            { key: 'laborCost',       label: '공임',            type: 'number' },
            { key: 'platingCost',     label: '도금/각인',       type: 'number' },
            { key: 'stoneCostManual', label: '나석가격(수동입력)',type: 'number' },
            { key: 'stoneCostRef',    label: '나석가격(참고)',   type: 'number' },
            { key: 'otherCost',       label: '기타비용',        type: 'number' },
            { key: 'manufacturingCost',label: '제조가격',       type: 'number' },
            { key: 'inputCompleted',  label: '입력 완료(Y/N)',  type: 'text' },
            { key: 'productionMonth', label: '제작월(YYYY-MM)', type: 'text' },
            // 나석 10개 필드
            ...Array.from({length: 10}, (_, i) => [
                { key: `stoneType${i+1}`,    label: `나석종류${i+1}`,   type: 'text'   },
                { key: `stoneQty${i+1}`,     label: `나석갯수${i+1}`,   type: 'number' },
                { key: `stoneCert${i+1}`,    label: `나석보증서${i+1}`,  type: 'text'   },
                { key: `stonePrice${i+1}`,   label: `나석가격${i+1}`,   type: 'number' },
            ]).flat(),
            { key: 'separator2', label: '--- 주문관리 ---', type: 'text' },
            // 주문관리 필드
            { key: 'stoneRequestDate',       label: '나석신청일',       type: 'date' },
            { key: 'stoneCertificationDate', label: '나석보증서발급일',  type: 'date' },
            { key: 'workshopRequestDate',    label: '공방신청일',        type: 'date' },
            { key: 'workshopDeliveryDate',   label: '공방납품일',        type: 'date' },
            { key: 'completionDate',         label: '제작완료일',        type: 'date' },
            { key: 'shippingReadyDate',      label: '배송준비일',        type: 'date' },
            { key: 'deliveryRemarks',        label: '배송비고',          type: 'text' },
            ...this.CANCEL_CSV_FIELDS,
        ];
        this.setupEventListeners();
    },

    setupEventListeners() {
        document.getElementById('addOrderBtn')
            ?.addEventListener('click', () => this.showOrderForm());

        // 아임웹 가져오기 버튼
        document.getElementById('importImwebBtn')
            ?.addEventListener('click', () => window.ImwebIntegrationModule?.fetchImwebOrders());

        // CSV 버튼 리스너
        document.getElementById('downloadOrdersTemplateBtn')
            ?.addEventListener('click', () => this.downloadOrderCsvTemplate());
        document.getElementById('downloadOrdersDataBtn')
            ?.addEventListener('click', () => this.downloadOrderCsvData());

        // 통합 CSV 버튼 리스너 (매출+제조원가+주문관리)
        document.getElementById('downloadIntegratedCsvTemplateBtn')
            ?.addEventListener('click', () => this.downloadIntegratedCsvTemplate());
        document.getElementById('downloadIntegratedCsvDataBtn')
            ?.addEventListener('click', () => this.downloadIntegratedCsvData());
        document.getElementById('csvUploadIntegratedBtn')
            ?.addEventListener('click', () => {
                const downloadDiv = document.getElementById('integratedDownloadBtns');
                if (downloadDiv) downloadDiv.style.display = downloadDiv.style.display === 'none' ? 'inline-block' : 'none';
                this.openIntegratedCsvUpload();
            });
        document.getElementById('ordersRequiredSettingsBtn')
            ?.addEventListener('click', () => this.openOrderRequiredSettings());

        // 표시항목 설정
        document.getElementById('ordersDisplaySettingsBtn')
            ?.addEventListener('click', () => this.openOrderDisplaySettings());

        // 매장관리 싱크 버튼
        document.getElementById('syncPopupOrdersBtn')
            ?.addEventListener('click', () => this.openPopupOrdersSync());

        // 새로고침 버튼
        document.getElementById('salesRefreshBtn')
            ?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                btn.textContent = '⏳ 로딩중...';
                this.allOrders = [];
                await this.loadOrders(1);
                btn.disabled = false;
                btn.textContent = '🔄 새로고침';
            });
    },

    // ─── 매장관리 싱크 ───
    POPUP_SYNC_PERIODS: [
        { key: '1w', label: '1주', days: 7 },
        { key: '2w', label: '2주', days: 14 },
        { key: '1m', label: '1개월', months: 1 },
    ],

    // 한국시간(KST) 기준 오늘에서 기간만큼 뺀 날짜 'YYYY-MM-DD'
    // toISOString()은 UTC 기준이라 KST 오전 9시 전에는 하루 밀리므로 +9h 보정 후 UTC 필드로 계산
    _kstStartDateStr(period, now = new Date()) {
        const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
        if (period.months) {
            const day = kst.getUTCDate();
            kst.setUTCDate(1);
            kst.setUTCMonth(kst.getUTCMonth() - period.months);
            const lastDay = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth() + 1, 0)).getUTCDate();
            kst.setUTCDate(Math.min(day, lastDay));
        } else {
            kst.setUTCDate(kst.getUTCDate() - (period.days || 7));
        }
        return kst.toISOString().split('T')[0];
    },

    // 기간별 popup_sales 조회 + 이미 ERP로 가져온 주문 표시
    async _fetchPopupSyncOrders(periodKey) {
        const period = this.POPUP_SYNC_PERIODS.find(p => p.key === periodKey) || this.POPUP_SYNC_PERIODS[0];
        const startDate = this._kstStartDateStr(period);

        const snap = await window.firebaseDb
            .collection('popup_sales').doc('items').collection('items')
            .where('orderDate', '>=', startDate)
            .orderBy('orderDate', 'desc')
            .get();
        const orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));

        // 중복 확인: 가져오기 저장 시 sales/orders/items 에 originalId = popup_sales 문서 id 로 저장됨
        let dupCheckFailed = false;
        try {
            const importedIds = await this._findImportedPopupIds(orders.map(o => o.id));
            orders.forEach(o => { o._alreadyImported = importedIds.has(o.id); });
        } catch (err) {
            console.error('[SalesManagement] 매장관리 싱크 중복 확인 실패:', err);
            dupCheckFailed = true;
        }

        return { period, startDate, orders, dupCheckFailed };
    },

    async _findImportedPopupIds(popupIds) {
        const imported = new Set();
        const ids = [...new Set(popupIds.filter(Boolean))];
        const col = window.firebaseDb.collection('sales').doc('orders').collection('items');
        const chunks = [];
        for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30)); // 'in' 최대 30개
        const snaps = await Promise.all(chunks.map(chunk => col.where('originalId', 'in', chunk).get()));
        snaps.forEach(snap => snap.docs.forEach(d => {
            const data = d.data();
            if (!data.importedFrom || data.importedFrom === 'popup_sales') imported.add(data.originalId);
        }));
        return imported;
    },

    async openPopupOrdersSync(periodKey = '1w') {
        // DI_store_mangement의 Firestore에서 주문 가져오기 (기본 1주)
        try {
            const result = await this._fetchPopupSyncOrders(periodKey);
            this.showPopupSyncModal(result);
        } catch (err) {
            console.error('[SalesManagement] 매장관리 싱크 실패:', err);
            window.Utils.showNotification('매장관리 데이터 가져오기 실패', 'error');
        }
    },

    _popupSyncFields: [
        { key: 'orderDate', label: '주문일' },
        { key: 'orderNumber', label: '주문번호' },
        { key: 'customerName', label: '고객명' },
        { key: 'productName', label: '상품명' },
        { key: 'orderAmount', label: '최종주문금액' },
        { key: 'salesAmount', label: '매출금액' },
    ],

    _renderPopupSyncPeriodBar(activeKey) {
        return this.POPUP_SYNC_PERIODS.map(p => `
            <button type="button" class="btn btn-sm ${p.key === activeKey ? 'btn-primary' : 'btn-outline'} popup-sync-period-btn"
                data-period="${p.key}">${p.label}</button>
        `).join('');
    },

    _renderPopupSyncInfo({ period, startDate, orders, dupCheckFailed }) {
        const importedCount = orders.filter(o => o._alreadyImported).length;
        const newCount = orders.length - importedCount;
        let text = `조회 기간: <b>${period.label}</b> (${startDate}~, 한국시간 기준) · 총 ${orders.length}건`;
        if (orders.length > 0) text += ` · 신규 ${newCount}건 · 이미 가져옴 ${importedCount}건`;
        if (dupCheckFailed) text += ` <span style="color:#dc2626;">(이미 가져온 주문 확인 실패 - 중복 여부를 직접 확인하세요)</span>`;
        return text;
    },

    _renderPopupSyncRows(orders) {
        const self = this;
        const fields = this._popupSyncFields;
        if (orders.length === 0) {
            return `<tr><td colspan="${fields.length + 1}" style="padding: 16px; border: 1px solid #ddd; text-align: center; color: #999;">해당 기간 데이터 없음 - 기간을 늘려 보세요.</td></tr>`;
        }
        return orders.map((o, i) => {
            const imported = !!o._alreadyImported;
            return `
            <tr style="${imported ? 'background: #f3f4f6; color: #9ca3af;' : ''}">
                <td style="padding: 6px; border: 1px solid #ddd; text-align: center; white-space: nowrap;">
                    <input type="checkbox" class="order-checkbox" data-idx="${i}" data-imported="${imported ? '1' : ''}" ${imported ? '' : 'checked'}>
                    ${imported ? '<div style="font-size: 11px; color: #6b7280; margin-top: 2px;">이미 가져옴</div>' : ''}
                </td>
                ${fields.map(f => `
                    <td style="padding: 6px; border: 1px solid #ddd;">
                        ${self._makeSyncEditField(o, f, i)}
                    </td>
                `).join('')}
            </tr>
        `;
        }).join('');
    },

    showPopupSyncModal(result) {
        const self = this;
        const fields = this._popupSyncFields;
        // 기간 변경 시 갱신되는 현재 조회 결과
        let current = result;
        // 기간을 바꿔 다시 조회해도 직접 고친 값이 사라지지 않게 주문 id 별로 보관
        const edits = new Map();
        const keepEdits = () => current.orders.forEach((o, i) => {
            const checkbox = document.querySelector(`.order-checkbox[data-idx="${i}"]`);
            if (!checkbox) return;
            const values = {};
            fields.forEach(f => {
                const input = document.getElementById(`sync_${i}_${f.key}`);
                if (input && input.value !== input.defaultValue) values[f.key] = input.value;
            });
            edits.set(o.id, { values, checked: checkbox.checked });
        });
        const restoreEdits = () => current.orders.forEach((o, i) => {
            const saved = edits.get(o.id);
            if (!saved) return;
            const checkbox = document.querySelector(`.order-checkbox[data-idx="${i}"]`);
            if (checkbox) checkbox.checked = saved.checked;
            Object.entries(saved.values).forEach(([key, value]) => {
                const input = document.getElementById(`sync_${i}_${key}`);
                if (input) input.value = value;
            });
        });

        const html = `
            <div style="padding: 16px; max-height: 70vh; overflow-y: auto;">
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px;">
                    <span style="color: #666; font-size: 13px;">가져오기 기간</span>
                    <span id="popupSyncPeriodBar" style="display: inline-flex; gap: 6px;">${self._renderPopupSyncPeriodBar(result.period.key)}</span>
                </div>
                <p id="popupSyncInfo" style="margin-bottom: 12px; color: #666; font-size: 13px;">${self._renderPopupSyncInfo(result)}</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                    <thead>
                        <tr style="background: #f5f5f5;">
                            <th style="padding: 8px; border: 1px solid #ddd;"><input type="checkbox" id="selectAllOrders" checked onchange="window.SalesManagementModule.toggleAllOrders(this)"></th>
                            ${fields.map(f => `<th style="padding: 8px; border: 1px solid #ddd;">${f.label}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody id="popupSyncTableBody">
                        ${self._renderPopupSyncRows(result.orders)}
                    </tbody>
                </table>
            </div>
        `;

        // Modal callback will filter selected orders
        const wrapper = window.Utils.openModal('🏪 매장관리 싱크', html, async () => {
            const orders = current.orders;
            // Get selected orders only (이미 가져온 주문 제외)
            const selectedOrders = orders
                .map((order, i) => {
                    const checkbox = document.querySelector(`.order-checkbox[data-idx="${i}"]`);
                    if (!checkbox?.checked) return null; // 이미 가져온 주문도 직접 체크하면 포함 (확인창은 submit 전 단계에서)

                    const updated = { ...order };
                    delete updated._alreadyImported;
                    fields.forEach((field) => {
                        const input = document.getElementById(`sync_${i}_${field.key}`);
                        if (!input) return;
                        updated[field.key] = field.key === 'orderAmount' || field.key === 'salesAmount'
                            ? (parseFloat(input.value) || 0)
                            : input.value;
                    });
                    return updated;
                })
                .filter(Boolean);
            if (selectedOrders.length === 0) {
                window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
                return;
            }
            self.openDetailedSyncModal(selectedOrders);
        }, '상세수정하기');

        // 이미 가져온 주문을 직접 체크한 채 진행하면 한 번 확인 (openModal 기본 submit 전에 capture 단계에서 가로챔)
        const form = wrapper?.querySelector('#modalForm');
        let dupConfirmed = false;
        wrapper?.addEventListener('submit', async (e) => {
            if (dupConfirmed || e.target !== form) return;
            const dupCount = [...wrapper.querySelectorAll('.order-checkbox[data-imported="1"]')].filter(cb => cb.checked).length;
            if (dupCount === 0) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            const ok = await window.Utils.confirm(`이미 가져온 주문 ${dupCount}건이 포함되어 있습니다. 중복으로 추가됩니다.`, '계속');
            if (!ok) return;
            dupConfirmed = true;
            form.requestSubmit();
        }, true);

        // 기간 버튼: 다시 조회 후 목록 갱신
        const periodBar = wrapper?.querySelector('#popupSyncPeriodBar');
        periodBar?.addEventListener('click', async (e) => {
            const btn = e.target.closest('.popup-sync-period-btn');
            if (!btn || btn.disabled) return;
            const key = btn.dataset.period;
            const buttons = periodBar.querySelectorAll('.popup-sync-period-btn');
            buttons.forEach(b => { b.disabled = true; });
            const origText = btn.textContent;
            btn.textContent = '⏳';
            try {
                const next = await self._fetchPopupSyncOrders(key);
                keepEdits();
                current = next;
                dupConfirmed = false;
                periodBar.innerHTML = self._renderPopupSyncPeriodBar(current.period.key);
                wrapper.querySelector('#popupSyncInfo').innerHTML = self._renderPopupSyncInfo(current);
                wrapper.querySelector('#popupSyncTableBody').innerHTML = self._renderPopupSyncRows(current.orders);
                const selectAll = wrapper.querySelector('#selectAllOrders');
                if (selectAll) selectAll.checked = true;
                restoreEdits();
            } catch (err) {
                console.error('[SalesManagement] 매장관리 싱크 기간 변경 실패:', err);
                window.Utils.showNotification('매장관리 데이터 가져오기 실패 - 입력한 값은 그대로 있습니다.', 'error', 5000);
                btn.textContent = origText;
                buttons.forEach(b => { b.disabled = false; });
            }
        });
    },

    // Toggle all order checkboxes
    toggleAllOrders(selectAllCheckbox) {
        const checkboxes = document.querySelectorAll('.order-checkbox');
        checkboxes.forEach(cb => {
            // 전체선택은 신규 주문만 체크 (이미 가져온 주문은 직접 체크해야 함)
            cb.checked = selectAllCheckbox.checked && cb.dataset.imported !== '1';
        });
    },

    async _fetchSyncProductNames() {
        const productSnap = await window.firebaseDb.collection('prices').doc('productRates').collection('items').get();
        return productSnap.docs.map(d => d.data().productName).filter(n => n).sort();
    },

    async openDetailedSyncModal(orders) {
        const self = this;
        
        // 제품단가표 로드 (상품명 드롭다운용)
        let productOptions = [];
        try {
            productOptions = await this._fetchSyncProductNames();
        } catch (e) {
            console.error('[SalesManagement] 제품단가표 로드 실패:', e);
        }
        
        const html = `
            <div style="padding: 16px; max-height: 75vh; overflow-y: auto;">
                <p style="margin-bottom: 16px; color: #666;">${orders.length}건 - 모든 항목을 수정 후 저장을 클릭하세요.</p>
                <div id="syncMismatchWarning" style="display: none; margin-bottom: 16px; padding: 10px 12px; background: #fffbeb; border: 1px solid #f59e0b; border-radius: 6px; color: #92400e; font-size: 13px; line-height: 1.6;"></div>
                <div style="display: flex; flex-direction: column; gap: 16px;">
                    ${orders.map((order, idx) => `
                        <div data-sync-order="${idx}" style="border: 1px solid #ddd; border-radius: 8px; padding: 16px; background: #fafafa;">
                            <div style="font-weight: bold; margin-bottom: 12px; color: #333;">주문 ${idx + 1}</div>
                            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px;">
                                ${self.ORDER_FIELDS.filter(f => f.type !== 'status' && f.type !== 'computed').map(f => {
                                    const val = order[f.key] || '';
                                    const isRequired = f.defaultRequired;
                                    if (f.key === 'phone') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label} *</label>
                                                <input type="tel" name="order_${idx}_phone" value="${String(val).replace(/"/g, '&quot;')}"
                                                    inputmode="tel" placeholder="예) 010-1234-5678"
                                                    style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                            </div>
                                        `;
                                    } else if (f.key === 'productName') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <input type="text" name="order_${idx}_${f.key}" value="${val}" 
                                                    list="productNameList_${idx}" 
                                                    placeholder="상품명 검색..."
                                                    style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                                <datalist id="productNameList_${idx}">
                                                    ${productOptions.map(p => `<option value="${p}">`).join('')}
                                                </datalist>
                                            </div>
                                        `;
                                    } else if (f.key === 'installmentMonths') {
                                        if (!window.InstallmentCommission) return '';
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;" class="sync-installment-wrap">
                                                <label style="font-size: 12px; color: #666;">${f.label}</label>
                                                <select name="order_${idx}_${f.key}" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                                    ${window.InstallmentCommission.optionsHtml(order.installmentMonths)}
                                                </select>
                                            </div>
                                        `;
                                    } else if (f.key === 'purchasePathDetail') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <select name="order_${idx}_${f.key}" data-order-idx="${idx}" class="sync-purchase-detail-select" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                                    ${self.buildPurchasePathDetailOptionsHtml(order.purchasePath, val)}
                                                </select>
                                            </div>
                                        `;
                                    } else if (f.type === 'select') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <select name="order_${idx}_${f.key}" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                                    <option value="">선택</option>
                                                    ${(f.options || []).map(opt => `<option value="${opt}" ${val === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                                                </select>
                                            </div>
                                        `;
                                    } else if (f.type === 'date') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <input type="date" name="order_${idx}_${f.key}" value="${val}" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                            </div>
                                        `;
                                    } else if (f.type === 'number') {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <input type="number" step="any" name="order_${idx}_${f.key}" value="${val}" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                            </div>
                                        `;
                                    } else {
                                        return `
                                            <div style="display: flex; flex-direction: column; gap: 2px;">
                                                <label style="font-size: 12px; color: #666;">${f.label}${isRequired ? ' *' : ''}</label>
                                                <input type="text" name="order_${idx}_${f.key}" value="${val}" style="padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                                            </div>
                                        `;
                                    }
                                }).join('')}
                            </div>
                            ${order.photos && order.photos.length > 0 ? `
                                <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed #ccc;">
                                    <p style="font-size: 12px; color: #666; margin-bottom: 8px;">📷 첨부된 이미지 (${order.photos.length}장)</p>
                                    <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                                        ${order.photos.map((url, imgIdx) => {
                                            const proxyUrl = url.includes('storage.googleapis.com') 
                                                ? `/api/image?path=${encodeURIComponent(url.replace('https://storage.googleapis.com/new_erp/', ''))}` 
                                                : url;
                                            return `
                                            <div style="position: relative; width: 70px; height: 70px; border-radius: 4px; overflow: hidden; border: 1px solid #ddd;">
                                                <img src="${proxyUrl}" style="width: 100%; height: 100%; object-fit: cover; cursor: pointer;" onclick="window.open('${url}', '_blank')">
                                            </div>`;
                                        }).join('')}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        // 저장 진행 상태: 일부만 저장되거나 저장이 실패해도 다시 저장할 때 중복되지 않게 한다
        const progress = { saved: new Set(), docIds: {} };
        const wrapper = window.Utils.openModal('📝 상세 수정 - 모든 필드', html, async () => {
            await self.saveDetailedSyncOrders(orders, productOptions, progress);
        }, '저장');

        // 모든 필드를 한 화면에 보도록 기본 모달(600px)보다 넓게 연다.
        const content = wrapper.querySelector('.modal-content');
        if (content) {
            content.style.maxWidth = '1400px';
            content.style.width = '96vw';
        }

        this.initDetailedSyncPurchasePathFields(wrapper, orders);

        // 채널·자사몰 할부 개월수 → 수수료율 자동 입력
        this._syncInstallmentBindings = [];
        if (window.InstallmentCommission) {
            await window.InstallmentCommission.loadRates(true);
            orders.forEach((order, idx) => {
                const monthsSelect = wrapper.querySelector(`[name="order_${idx}_installmentMonths"]`);
                const purchaseSelect = wrapper.querySelector(`[name="order_${idx}_purchasePath"]`);
                const binding = window.InstallmentCommission.bindForm({
                    pathSelect: purchaseSelect,
                    detailSelect: wrapper.querySelector(`[name="order_${idx}_purchasePathDetail"]`),
                    monthsSelect,
                    rateInput: wrapper.querySelector(`[name="order_${idx}_commissionRate"]`),
                    wrap: monthsSelect?.closest('.sync-installment-wrap')
                }, { isNew: true });
                purchaseSelect?.addEventListener('change', () => binding.sync(true));
                this._syncInstallmentBindings[idx] = binding;
            });
        }
    },

    // 제품명 불일치 안내: 해당 상품명 칸을 표시하고 창 위쪽에 이름을 적는다 (입력값은 건드리지 않음)
    _showSyncMismatch(originalOrders, mismatched, savedCount = 0) {
        originalOrders.forEach((_, idx) => {
            const input = document.querySelector(`[name="order_${idx}_productName"]`);
            if (input) input.style.borderColor = mismatched.some(m => m.idx === idx) ? '#ef4444' : '#ccc';
        });
        const names = mismatched.map(m => `주문 ${m.idx + 1} "${m.name}"`).join(', ');
        const text = mismatched.length === 0 ? ''
            : `${savedCount > 0 ? `${savedCount}건 반영, ` : ''}${mismatched.length}건 불일치: ${names} - 제품단가표에 없는 상품명입니다. 상품명을 고친 뒤 다시 저장해 주세요. 입력한 값은 그대로 있습니다.`;
        const box = document.getElementById('syncMismatchWarning');
        if (box) {
            box.textContent = text;
            box.style.display = text ? '' : 'none';
        }
        return text;
    },

    async saveDetailedSyncOrders(originalOrders, productOptions = [], progress = { saved: new Set(), docIds: {} }) {
        const self = this;
        try {
            if (navigator.onLine === false) throw new Error('인터넷 연결이 끊겨 있습니다.');

            // 상품명 검증: 제품단가표에 정확히 일치하는 상품명만 저장하고, 없는 주문은 창에 그대로 남긴다
            const pending = originalOrders.map((_, idx) => idx).filter(idx => !progress.saved.has(idx));
            const findMismatched = (names) => pending
                .map(idx => ({ idx, name: (document.querySelector(`[name="order_${idx}_productName"]`)?.value || '').trim() }))
                .filter(({ name }) => name && !names.includes(name));
            let mismatched = findMismatched(productOptions);
            if (mismatched.length > 0) {
                // 창을 연 뒤 제품단가표가 바뀌었거나 처음에 못 읽었을 수 있어 다시 확인
                const names = await self._fetchSyncProductNames();
                if (names.length === 0) throw new Error('제품단가표를 불러오지 못했습니다.');
                mismatched = findMismatched(names);
            }
            const mismatchText = self._showSyncMismatch(originalOrders, mismatched);
            const targets = pending.filter(idx => !mismatched.some(m => m.idx === idx));
            if (targets.length === 0) {
                window.Utils.showNotification(mismatchText, 'warning', 6000);
                document.querySelector(`[name="order_${mismatched[0].idx}_productName"]`)?.focus();
                throw window.PhoneGuard.validationError(mismatchText);
            }

            // 고객(구매자) 핸드폰 번호 필수 + 형식 검증 (저장은 숫자만 — 아래 기본 필드 업데이트에서 반영)
            const syncPhones = [];
            for (const idx of targets) {
                const phoneInput = document.querySelector(`[name="order_${idx}_phone"]`);
                const check = window.PhoneGuard.normalize(phoneInput?.value);
                if (!check.ok) {
                    window.Utils.showNotification(`주문 ${idx + 1}: ${check.message}`, 'error', 5000);
                    phoneInput?.focus();
                    throw window.PhoneGuard.validationError(check.message);
                }
                syncPhones[idx] = check.value;
            }
            
            // Firestore 문서 먼저 생성 (ID 필요)
            const docRefs = [];
            const retriedIds = new Set();
            const batch = window.firebaseDb.batch();
            targets.forEach(idx => {
                // 저장 실패 후 다시 저장하면 같은 문서에 이어서 저장 (중복 주문 방지)
                if (!progress.docIds[idx]) {
                    progress.docIds[idx] = window.firebaseDb.collection('sales').doc('orders').collection('items').doc().id;
                } else {
                    retriedIds.add(progress.docIds[idx]);
                }
                docRefs.push({ id: progress.docIds[idx], orderIdx: idx });
            });
            await batch.commit();
            
            // 각 주문의 이미지를 GCS 경로 그대로 저장 (Firebase Storage 복사 불필요)
            for (const refInfo of docRefs) {
                const docId = refInfo.id;
                const orderIdx = refInfo.orderIdx;
                const order = originalOrders[orderIdx];
                if (order.photos && order.photos.length > 0) {
                    const salesReceiptImages = order.photos.map(url => ({
                        path: url.replace('https://storage.googleapis.com/new_erp/', ''),
                        url: url
                    }));
                    await window.firebaseDb.collection('sales').doc('orders').collection('items').doc(docId).set({
                        images: { salesReceipt: salesReceiptImages, orderSheet: [] }
                    }, { merge: true });
                }
            }
            
            // 기본 필드 업데이트
            const updatedOrders = targets.map(idx => {
                const order = originalOrders[idx];
                const docId = docRefs.find(d => d.orderIdx === idx)?.id;
                const updated = { ...order };
                self.ORDER_FIELDS.filter(f => f.type !== 'status' && f.type !== 'computed').forEach(f => {
                    const input = document.querySelector(`[name="order_${idx}_${f.key}"]`);
                    if (input) {
                        if (f.key === 'commissionRate') {
                            updated[f.key] = input.value; // 빈값과 0 을 구분해야 해서 아래 기본값 적용 후 숫자로 바꾼다
                        } else if (f.type === 'number') {
                            updated[f.key] = parseFloat(input.value) || 0;
                        } else if (f.type === 'date') {
                            updated[f.key] = input.value
                                ? firebase.firestore.Timestamp.fromDate(new Date(input.value))
                                : null;
                        } else {
                            updated[f.key] = input.value;
                        }
                    }
                });
                
                updated.phone = syncPhones[idx];

                // 옵션명 자동생성
                if (!updated.optionName || updated.optionName === '') {
                    const parts = [
                        updated.length ? `${updated.length}cm` : '',
                        updated.color || '',
                        updated.size || '',
                        updated.lockType || '',
                        updated.chainThickness || '',
                        updated.backSupport || ''
                    ].filter(p => p);
                    if (parts.length > 0) {
                        updated.optionName = parts.join('/');
                    }
                }
                
                // 이미지 필드 제거 (별도 업데이트 했으므로)
                delete updated.photos;

                // 자사몰 할부 개월수: 미선택 시 24, 수수료율 칸 값 유지(비면 채널·개월수별 기본값). 자사몰 아니면 필드 없음
                const IC = window.InstallmentCommission;
                if (IC) {
                    const patched = IC.applyToNewOrder(updated, IC.cachedRates(), { keepRate: true });
                    Object.keys(updated).forEach(k => { if (!(k in patched)) delete updated[k]; });
                    Object.assign(updated, patched);
                } else {
                    delete updated.installmentMonths;
                }
                updated.commissionRate = parseFloat(updated.commissionRate) || 0;
                
                return {
                    ...updated,
                    createdAt: new Date(),
                    importedFrom: 'popup_sales',
                    originalId: updated.id,
                    id: docId,
                };
            });

            // 나머지 필드 일괄 업데이트
            for (const order of updatedOrders) {
                const { id, images, ...rest } = order;
                const orderRef = window.firebaseDb.collection('sales').doc('orders').collection('items').doc(id);
                // 대시보드는 delivered 가 거짓 값으로 '저장된' 주문만 조회하므로 새 주문에 false 를 넣는다.
                // 다시 저장하는 주문은 그사이 바뀐 배송완료 값을 유지한다
                const savedDelivered = retriedIds.has(id) ? (await orderRef.get()).data()?.delivered : undefined;
                order.delivered = savedDelivered === undefined ? false : savedDelivered;
                await orderRef.set(order, { merge: true });
            }
            
            // 나석정보 자동 입력
            for (const { id: docId } of docRefs) {
                if (window.ManufacturingCostsModule) {
                    await window.ManufacturingCostsModule.autoFillFromProductRates(docId);
                }
                // 백화점 나석 결제 수수료 (나석정보 자동입력 이후 계산)
                if (window.DeptStoneCommission) {
                    await window.DeptStoneCommission.applyToSavedOrder(docId);
                }
            }

            // 신규 고객 자동 추가 (고객목록에 없는 경우)
            try {
                const customerSnap = await window.firebaseDb
                    .collection('sales').doc('customers').collection('items').get();
                const existingKeys = new Set(customerSnap.docs.map(d => {
                    const cd = d.data();
                    const name = (cd.customerName || '').trim();
                    const phone = (cd.phone || '').replace(/\D/g, '');
                    return phone ? `${name}|${phone}` : name;
                }));
                const newCustKeys = new Set();
                const custCol = window.firebaseDb.collection('sales').doc('customers').collection('items');
                const custBatch = window.firebaseDb.batch();
                let newCustCount = 0;
                for (const order of updatedOrders) {
                    const name = (order.customerName || '').trim();
                    const phone = (order.phone || '').replace(/\D/g, '');
                    const key = phone ? `${name}|${phone}` : name;
                    if (!name || existingKeys.has(key) || newCustKeys.has(key)) continue;
                    newCustKeys.add(key);
                    const ref = custCol.doc();
                    custBatch.set(ref, {
                        customerName: name,
                        phone: order.phone || '',
                        address: order.address || '',
                        addressDetail: order.addressDetail || '',
                        postalCode: '',
                        email: '',
                        ownMallSignup: false,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        source: 'popup_sync'
                    });
                    newCustCount++;
                }
                if (newCustCount > 0) {
                    await custBatch.commit();
                    window.Utils.showNotification(`신규 고객 ${newCustCount}명 고객목록에 자동 추가됐습니다.`, 'success');
                }
            } catch(custErr) {
                console.error('[SalesManagement] 신규 고객 자동추가 실패:', custErr);
            }

            // 저장된 주문은 창에서 빼고, 불일치 주문은 입력값 그대로 남긴다
            targets.forEach(idx => {
                progress.saved.add(idx);
                if (mismatched.length > 0) document.querySelector(`[data-sync-order="${idx}"]`)?.remove();
            });
            if (mismatched.length === 0) {
                window.Utils.showNotification(`${updatedOrders.length}건 저장 완료`, 'success');
            }
            self.allOrders = [];
            await self.loadOrders(1);
            if (mismatched.length > 0) {
                const text = self._showSyncMismatch(originalOrders, mismatched, updatedOrders.length);
                window.Utils.showNotification(text, 'warning', 6000);
                document.querySelector(`[name="order_${mismatched[0].idx}_productName"]`)?.focus();
                throw window.PhoneGuard.validationError(text);
            }
        } catch (err) {
            // 입력 검증 실패는 모달을 닫지 않도록 openModal 로 다시 던진다 (안내는 이미 표시)
            if (err?.silent) throw err;
            console.error('[SalesManagement] 저장 실패:', err);
            window.Utils.showNotification(`저장 실패: ${err.message} - 입력한 값은 그대로 있습니다. 잠시 후 다시 저장해 주세요.`, 'error', 6000);
            throw window.PhoneGuard.validationError(err.message); // 창을 닫지 않는다
        }
    },

    _makeSyncEditField(order, field, rowIdx) {
        const val = order[field.key] || '';
        if (field.key === 'orderDate') {
            return `<input type="date" id="sync_${rowIdx}_${field.key}" value="${val}" style="width:130px;padding:4px;border:1px solid #ccc;border-radius:4px;">`;
        }
        if (field.key === 'orderAmount' || field.key === 'salesAmount') {
            return `<input type="number" id="sync_${rowIdx}_${field.key}" value="${val}" style="width:100px;padding:4px;border:1px solid #ccc;border-radius:4px;">`;
        }
        return `<input type="text" id="sync_${rowIdx}_${field.key}" value="${val}" style="width:120px;padding:4px;border:1px solid #ccc;border-radius:4px;">`;
    },

    normalizePurchasePathDetailOptions(rawOptions = {}) {
        const normalized = {};
        Object.keys(this.PURCHASE_PATH_DETAIL_OPTIONS).forEach(key => {
            const values = Array.isArray(rawOptions?.[key]) ? rawOptions[key] : [];
            normalized[key] = [...new Set(
                values
                    .map(value => String(value || '').trim())
                    .filter(Boolean)
            )];
        });
        return normalized;
    },

    async loadPurchasePathDetailSettings() {
        try {
            const doc = await window.firebaseDb
                .collection('settings')
                .doc('salesManagement')
                .get();
            this.customPurchasePathDetailOptions = this.normalizePurchasePathDetailOptions(
                doc.exists ? doc.data()?.purchasePathDetailOptions : {}
            );
        } catch (error) {
            console.error('[SalesManagement] 구매경로상세 설정 로드 실패:', error);
            this.customPurchasePathDetailOptions = {};
        }
    },

    async savePurchasePathDetailSettings() {
        const normalized = this.normalizePurchasePathDetailOptions(this.customPurchasePathDetailOptions);
        this.customPurchasePathDetailOptions = normalized;
        await window.firebaseDb
            .collection('settings')
            .doc('salesManagement')
            .set({ purchasePathDetailOptions: normalized }, { merge: true });
    },

    async addCustomPurchasePathDetailOption(purchasePath, rawValue) {
        const category = this.PURCHASE_PATH_DETAIL_OPTIONS[purchasePath] ? purchasePath : '온라인';
        const value = String(rawValue || '').trim();
        if (!value) return '';

        const baseOptions = this.PURCHASE_PATH_DETAIL_OPTIONS[category] || [];
        const customOptions = this.customPurchasePathDetailOptions[category] || [];
        if (baseOptions.includes(value) || customOptions.includes(value)) return value;

        this.customPurchasePathDetailOptions = {
            ...this.customPurchasePathDetailOptions,
            [category]: [...customOptions, value]
        };
        await this.savePurchasePathDetailSettings();
        return value;
    },

    getPurchasePathDetailOptions(purchasePath) {
        const category = this.PURCHASE_PATH_DETAIL_OPTIONS[purchasePath] ? purchasePath : '온라인';
        const defaultOptions = this.PURCHASE_PATH_DETAIL_OPTIONS[category] || [];
        const customOptions = this.customPurchasePathDetailOptions[category] || [];
        return [...new Set([...defaultOptions, ...customOptions])];
    },

    buildPurchasePathDetailOptionsHtml(purchasePath, selectedValue = '') {
        const options = this.getPurchasePathDetailOptions(purchasePath);
        const customOption = selectedValue && !options.includes(selectedValue)
            ? `<option value="${selectedValue}" selected>${selectedValue}</option>`
            : '';

        return `<option value="">선택</option>`
            + options.map(opt => `<option value="${opt}" ${selectedValue === opt ? 'selected' : ''}>${opt}</option>`).join('')
            + customOption
            + `<option value="__new__">+ 신규 입력</option>`;
    },

    updatePurchasePathDetailSelect(detailSelect, purchasePath, selectedValue = '') {
        if (!detailSelect) return;
        detailSelect.innerHTML = this.buildPurchasePathDetailOptionsHtml(purchasePath, selectedValue);
        detailSelect.value = selectedValue || '';
    },

    initDetailedSyncPurchasePathFields(wrapper, orders = []) {
        orders.forEach((order, idx) => {
            const purchaseSelect = wrapper.querySelector(`[name="order_${idx}_purchasePath"]`);
            const detailSelect = wrapper.querySelector(`[name="order_${idx}_purchasePathDetail"]`);
            if (!detailSelect) return;

            this.updatePurchasePathDetailSelect(
                detailSelect,
                purchaseSelect?.value || order.purchasePath || '온라인',
                order.purchasePathDetail || ''
            );

            if (purchaseSelect) {
                purchaseSelect.addEventListener('change', (e) => {
                    this.updatePurchasePathDetailSelect(detailSelect, e.target.value, '');
                });
            }

            detailSelect.addEventListener('change', async (e) => {
                if (e.target.value !== '__new__') return;
                const value = prompt('새로운 구매경로상세를 입력하세요:');
                if (value) {
                    try {
                        const savedValue = await this.addCustomPurchasePathDetailOption(
                            purchaseSelect?.value || order.purchasePath || '온라인',
                            value
                        );
                        this.updatePurchasePathDetailSelect(
                            detailSelect,
                            purchaseSelect?.value || order.purchasePath || '온라인',
                            savedValue
                        );
                        this._syncInstallmentBindings?.[idx]?.sync(true);
                    } catch (error) {
                        console.error('[SalesManagement] 구매경로상세 신규 저장 실패:', error);
                        window.Utils.showNotification('구매경로상세 저장 실패: ' + error.message, 'error');
                        e.target.value = '';
                    }
                } else {
                    e.target.value = '';
                }
            });
        });
    },

    openOrderDisplaySettings() {
        const defaultKeys = ['orderDate', 'orderNumber', 'customerName', 'productName', 'orderAmount', 'salesAmount', 'installmentMonths'];
        window.Utils.openDisplayFieldsModal('orders', this.ORDER_FIELDS,
            () => this.loadOrders(),
            defaultKeys);
    },

    // ===== 매출표 =====

    getOrderYears() {
        const years = new Set();
        this.allOrders.forEach(o => {
            const raw = o.orderDate;
            const date = raw?.toDate ? raw.toDate() : (raw ? new Date(raw) : null);
            if (date && !isNaN(date.getTime())) years.add(String(date.getFullYear()));
        });
        return Array.from(years).sort((a, b) => b - a);
    },

    // 기본 보기(검색·필터·연도·구매취소 보기 없음, 주문일 최신순)인지 — 휴대폰 10건씩 조회는 이때만 쓴다
    isDefaultOrderView() {
        const hasColumnFilter = Object.values(this.columnFilters || {}).some(v => String(v || '').trim() !== '');
        const sort = this.orderSortState || {};
        return this.selectedYear === 'all' && !this.showUndeliveredOnly && this.cancelFilter === 'all'
            && !this.searchQuery && !hasColumnFilter && sort.column === 'orderDate' && sort.direction === 'desc';
    },

    ordersCollection() {
        return window.firebaseDb.collection('sales').doc('orders').collection('items');
    },

    toOrderRows(docs) {
        return this.normalizeOrderDisplayFields(this.attachExpectedProfit(docs.map(d => ({ id: d.id, ...d.data() }))));
    },

    async fetchAllOrders(waitFor = null) {
        // waitFor: 제품가격표 읽기 등 — 주문과 동시에 읽고, 예상이익 계산은 둘 다 받은 뒤
        const [snap] = await Promise.all([this.ordersCollection().orderBy('createdAt', 'desc').get(), waitFor]);
        this.allOrders = this.toOrderRows(snap.docs);
        this.partialOrders = false;
        this.ordersCursor = null;
        this.ordersHasMore = false;
    },

    // 10건씩 모드에서 검색·필터·정렬을 쓰면 전체를 한 번 받아 기존 방식으로 다시 계산한다
    requestFullOrders() {
        if (!this.partialOrders) return Promise.resolve();
        if (!this.ordersFullLoading) {
            this.ordersFullLoading = this.fetchAllOrders()
                .then(() => { this.ordersFullLoading = null; this.applyOrderColumnFiltersNow(); })
                .catch((error) => {
                    this.ordersFullLoading = null;
                    console.error('[SalesManagement] 전체 주문 조회 실패:', error);
                    window.Utils.showNotification('매출표 전체 조회 실패', 'error');
                });
            this.renderPagination();
        }
        return this.ordersFullLoading;
    },

    // [더 보기]: 10건 더. 10건씩 모드면 서버에서 다음 10건(커서)을 받는다
    async loadMoreOrders() {
        const MP = window.MobilePaging;
        const want = (this.orders || []).length + MP.SIZE;
        try {
            while (this.partialOrders && this.isDefaultOrderView() && this.ordersHasMore && this.filteredOrders.length < want) {
                const pg = await MP.fetchPage(this.ordersCollection().orderBy('orderDate', 'desc'), this.ordersCursor);
                const seen = new Set(this.allOrders.map(o => o.id));
                const added = this.toOrderRows(pg.docs).filter(o => !seen.has(o.id));
                this.allOrders = this.allOrders.concat(added);
                this.ordersCursor = pg.last;
                this.ordersHasMore = pg.hasMore && added.length > 0; // 새 문서가 없으면 멈춤(무한 반복 방지)
                this.applyOrderFilters();
                this.filteredOrders = this.getSortedOrders(this.filteredOrders);
            }
        } catch (error) {
            console.error('[SalesManagement] 다음 10건 조회 실패:', error);
            window.Utils.showNotification('다음 주문 불러오기 실패', 'error');
        }
        this.mobileShown = want;
        await this.loadOrders(1);
    },

    applyOrderFilters() {
        if (this.partialOrders && !this.isDefaultOrderView()) this.requestFullOrders();
        let data = this.allOrders;
        if (this.selectedYear !== 'all') {
            data = data.filter(o => {
                const raw = o.orderDate;
                const date = raw?.toDate ? raw.toDate() : (raw ? new Date(raw) : null);
                return date && String(date.getFullYear()) === this.selectedYear;
            });
        }
        if (this.showUndeliveredOnly) {
            data = data.filter(o => !o.delivered);
        }
        if (this.cancelFilter === 'canceled') {
            data = data.filter(o => window.Utils.isOrderCanceled(o));
        } else if (this.cancelFilter === 'active') {
            data = window.Utils.excludeCanceledOrders(data);
        }
        if (this.searchQuery) {
            const q = this.searchQuery.toLowerCase();
            data = data.filter(o =>
                (o.customerName || '').toLowerCase().includes(q) ||
                (o.productName || '').toLowerCase().includes(q)
            );
        }
        const activeColumnFilters = Object.entries(this.columnFilters || {})
            .filter(([, value]) => String(value || '').trim() !== '');
        if (activeColumnFilters.length > 0) {
            data = data.filter((order) => activeColumnFilters.every(([key, query]) => {
                const value = this.getOrderFilterValue(order, key).toLowerCase();
                return value.includes(String(query).trim().toLowerCase());
            }));
        }
        this.filteredOrders = data;
    },

    getOrderFilterValue(order, key) {
        if (key === 'installmentMonths') {
            return window.InstallmentCommission ? window.InstallmentCommission.displayLabel(order) : '';
        }
        const field = this.ORDER_FIELDS.find((item) => item.key === key);
        let value = order?.[key];

        if (field?.type === 'date' && value) {
            const date = value.toDate ? value.toDate() : new Date(value);
            return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ko-KR');
        }
        if (field?.type === 'status') {
            return value ? 'y' : 'n';
        }
        if ((field?.type === 'number' || field?.type === 'computed') && value !== undefined && value !== null && value !== '') {
            return String(value);
        }
        return String(value ?? '');
    },

    getOrderFilterSuggestions(key) {
        const field = this.ORDER_FIELDS.find((item) => item.key === key);
        const suggestions = new Set();

        if (field?.type === 'status') {
            suggestions.add('y');
            suggestions.add('n');
        }

        if (Array.isArray(field?.options)) {
            field.options.forEach((option) => {
                if (option !== undefined && option !== null && option !== '') {
                    suggestions.add(String(option));
                }
            });
        }

        this.allOrders.forEach((order) => {
            const value = this.getOrderFilterValue(order, key).trim();
            if (value) suggestions.add(value);
        });

        return Array.from(suggestions).slice(0, 100);
    },

    applyOrderColumnFiltersNow() {
        this.currentPage = 1;
        this.applyOrderFilters();
        this.filteredOrders = this.getSortedOrders(this.filteredOrders);
        this.orders = this.filteredOrders.slice(0, this.pageSize);
        this.renderOrdersTable();
        this.renderPagination();
        this.renderOrderFilterBar();
    },

    scheduleOrderColumnFilterApply() {
        if (this.columnFilterApplyTimer) clearTimeout(this.columnFilterApplyTimer);
        this.columnFilterApplyTimer = setTimeout(() => {
            this.columnFilterApplyTimer = null;
            if (this.isOrderFilterComposing) return;
            this.applyOrderColumnFiltersNow();
        }, 200);
    },

    renderOrderFilterBar() {
        const container = document.getElementById('ordersFilterBar');
        if (!container) return;

        const years = this.getOrderYears();
        const yearBtns = ['all', ...years].map(y =>
            `<button class="btn btn-sm orders-year-btn ${this.selectedYear === y ? 'btn-primary' : 'btn-outline'}" data-year="${y}">${y === 'all' ? '전체' : y + '년'}</button>`
        ).join('');

        const hasColumnFilter = Object.values(this.columnFilters || {}).some(value => String(value || '').trim() !== '');
        const hasFilter = this.searchQuery || this.selectedYear !== 'all' || this.showUndeliveredOnly || hasColumnFilter || this.cancelFilter !== 'all';
        const canceledAll = this.allOrders.filter(o => window.Utils.isOrderCanceled(o));
        // 10건씩 모드에선 앞부분만 받아 건수가 틀리므로 숫자를 숨긴다
        const cancelBtns = [['all', '전체'], ['active', '정상 주문만'], ['canceled', this.partialOrders ? '구매취소 내역' : `구매취소 내역 (${canceledAll.length})`]]
            .map(([k, label]) => `<button class="btn btn-sm orders-cancel-filter-btn ${this.cancelFilter === k ? 'btn-primary' : 'btn-outline'}" data-cancel-filter="${k}">${label}</button>`)
            .join('');
        let cancelSummaryHtml = '';
        if (this.cancelFilter === 'canceled') {
            const list = this.filteredOrders || [];
            const sum = (k) => list.reduce((s, o) => s + (parseFloat(o[k]) || 0), 0);
            cancelSummaryHtml = `
            <div style="padding:8px 12px;margin-bottom:8px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;font-size:0.85rem;color:#991b1b;">
                구매취소 <b>${list.length}</b>건 · 원 매출금액 ${window.Utils.formatNumber(Math.round(sum('salesAmount')))}원
                · 환불액 ${window.Utils.formatNumber(Math.round(sum('refundAmount')))}원
                · 위약금(매출 유지) ${window.Utils.formatNumber(Math.round(list.reduce((s, o) => s + window.Utils.getCancelPenalty(o), 0)))}원
                · 회수 재고 ${window.Utils.formatNumber(Math.round(sum('cancelRecoveredCost')))}원
                · 취소손실(제작 전) ${window.Utils.formatNumber(Math.round(sum('cancelLoss')))}원
                <span style="color:#6b7280;">— 매출·손익 집계에서는 원래 판매한 달에서 제외됩니다.</span>
            </div>`;
        }
        container.innerHTML = `
            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:10px 0 12px;">
                <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
                    <span style="font-size:0.85rem;color:#6b7280;white-space:nowrap;">연도</span>
                    ${yearBtns}
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    <button class="btn btn-sm ${this.showUndeliveredOnly ? 'btn-primary' : 'btn-outline'}" id="undeliveredFilterBtn">
                        🚚 배송완료 전만 보기
                    </button>
                </div>
                <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
                    <span style="font-size:0.85rem;color:#6b7280;white-space:nowrap;">구매취소</span>
                    ${cancelBtns}
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                    <button class="btn btn-sm btn-outline" id="batchRefillStoneBtn" title="제품단가표 기준으로 전체 주문의 나석정보를 다시 채웁니다">
                        💎 나석정보 일괄 재채움
                    </button>
                </div>
                <div style="display:flex;gap:6px;align-items:center;margin-left:auto;flex-wrap:wrap;">
                    <input type="text" id="ordersSearchInput" placeholder="고객명 또는 상품명"
                        value="${this.searchQuery.replace(/"/g, '&quot;')}"
                        style="padding:6px 10px;border:1px solid #d1d5db;border-radius:4px;font-size:0.875rem;width:200px;">
                    <button class="btn btn-sm btn-primary" id="ordersSearchBtn">검색</button>
                    ${hasFilter ? '<button class="btn btn-sm btn-outline" id="ordersClearBtn">초기화</button>' : ''}
                </div>
            </div>${cancelSummaryHtml}`;

        container.querySelectorAll('.orders-cancel-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.cancelFilter = btn.dataset.cancelFilter || 'all';
                this.applyOrderColumnFiltersNow();
            });
        });

        container.querySelectorAll('.orders-year-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectedYear = btn.dataset.year;
                this.currentPage = 1;
                this.applyOrderFilters();
                this.filteredOrders = this.getSortedOrders(this.filteredOrders);
                this.orders = this.filteredOrders.slice(0, this.pageSize);
                this.renderOrdersTable();
                this.renderPagination();
                this.renderOrderFilterBar();
            });
        });

        document.getElementById('batchRefillStoneBtn')?.addEventListener('click', async () => {
            if (!window.ManufacturingCostsModule) {
                window.Utils.showNotification('ManufacturingCostsModule이 로드되지 않았습니다.', 'error');
                return;
            }
            const confirmed = confirm('전체 주문의 나석정보를 제품단가표 기준으로 일괄 재채움합니다.\n잘못 매칭된 나석정보가 수정됩니다. 계속하시겠습니까?');
            if (!confirmed) return;

            const btn = document.getElementById('batchRefillStoneBtn');
            if (btn) { btn.disabled = true; btn.textContent = '💎 처리 중...'; }

            try {
                const result = await window.ManufacturingCostsModule.batchRefillStoneInfo((done, total, name) => {
                    if (btn) btn.textContent = `💎 처리 중 (${done}/${total})`;
                });
                const msg = `완료: ${result.updated}건 업데이트, ${result.skipped}건 건너뜀` +
                    (result.errors.length ? `, ${result.errors.length}건 오류` : '');
                window.Utils.showNotification(msg, result.errors.length ? 'warning' : 'success');
                if (result.errors.length) console.warn('[batchRefill] errors:', result.errors);
                await this.loadOrders(this.currentPage);
            } catch (e) {
                window.Utils.showNotification('일괄 재채움 오류: ' + e.message, 'error');
            } finally {
                if (btn) { btn.disabled = false; btn.textContent = '💎 나석정보 일괄 재채움'; }
            }
        });

        document.getElementById('ordersSearchBtn')?.addEventListener('click', () => {
            this.searchQuery = document.getElementById('ordersSearchInput')?.value?.trim() || '';
            this.currentPage = 1;
            this.applyOrderFilters();
            this.filteredOrders = this.getSortedOrders(this.filteredOrders);
            this.orders = this.filteredOrders.slice(0, this.pageSize);
            this.renderOrdersTable();
            this.renderPagination();
            this.renderOrderFilterBar();
        });

        document.getElementById('ordersSearchInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter') document.getElementById('ordersSearchBtn')?.click();
        });

        document.getElementById('undeliveredFilterBtn')?.addEventListener('click', () => {
            this.showUndeliveredOnly = !this.showUndeliveredOnly;
            this.currentPage = 1;
            this.applyOrderFilters();
            this.filteredOrders = this.getSortedOrders(this.filteredOrders);
            this.orders = this.filteredOrders.slice(0, this.pageSize);
            this.renderOrdersTable();
            this.renderPagination();
            this.renderOrderFilterBar();
        });

        document.getElementById('ordersClearBtn')?.addEventListener('click', () => {
            if (this.columnFilterApplyTimer) {
                clearTimeout(this.columnFilterApplyTimer);
                this.columnFilterApplyTimer = null;
            }
            this.selectedYear = 'all';
            this.searchQuery = '';
            this.columnFilters = {};
            this.showUndeliveredOnly = false;
            this.cancelFilter = 'all';
            this.currentPage = 1;
            this.applyOrderFilters();
            this.filteredOrders = this.getSortedOrders(this.filteredOrders);
            this.orders = this.filteredOrders.slice(0, this.pageSize);
            this.renderOrdersTable();
            this.renderPagination();
            this.renderOrderFilterBar();
        });
    },

    async loadOrders(page = 1) {
        try {
            this.currentPage = page || 1;

            const MP = window.MobilePaging;
            const mobile = !!(MP && MP.active());
            if (mobile) { this.pageSize = MP.SIZE; this.currentPage = 1; }

            // 처음 로드일 때만 Firebase에서 데이터 조회
            // 필수항목·제품가격표·주문을 동시에 읽는다 (2026-12-14, 순차 → 병렬. 계산은 셋 다 받은 뒤 그대로)
            if (this.allOrders.length === 0 && mobile && this.isDefaultOrderView()) {
                // 휴대폰 기본 보기: 주문일 최신순 10건만 (보던 만큼은 유지) (2026-12-18)
                const size = Math.max(MP.SIZE, this.mobileShown || 0);
                const productRatesTask = this.loadProductRates();
                const [required, pg] = await Promise.all([
                    window.Utils.getRequiredFields('orders'),
                    MP.fetchPage(this.ordersCollection().orderBy('orderDate', 'desc'), null, size),
                    productRatesTask
                ]);
                this.orderRequired = required;
                this.allOrders = this.toOrderRows(pg.docs);
                this.partialOrders = true;
                this.ordersCursor = pg.last;
                this.ordersHasMore = pg.hasMore;
            } else if (this.allOrders.length === 0 || (this.partialOrders && !this.isDefaultOrderView())) {
                const productRatesTask = this.loadProductRates();
                const [required] = await Promise.all([
                    window.Utils.getRequiredFields('orders'),
                    this.fetchAllOrders(productRatesTask)
                ]);
                this.orderRequired = required;
            } else {
                this.orderRequired = await window.Utils.getRequiredFields('orders');
            }

            this.applyOrderFilters();
            this.filteredOrders = this.getSortedOrders(this.filteredOrders);

            // 페이지에 맞는 데이터만 추출 (휴대폰: 앞에서부터 보던 만큼)
            if (mobile) {
                this.orders = this.filteredOrders.slice(0, Math.max(MP.SIZE, this.mobileShown || 0));
            } else {
                const startIdx = (this.currentPage - 1) * this.pageSize;
                const endIdx = startIdx + this.pageSize;
                this.orders = this.filteredOrders.slice(startIdx, endIdx);
            }
            this.renderOrdersTable();
            this.renderPagination();
            this.renderOrderFilterBar();
        } catch (error) {
            console.error('[SalesManagement] loadOrders 실패:', error);
            window.Utils.showNotification('매출표 로드 실패', 'error');
        }
    },

    async loadProductRates() {
        try {
            const snap = await window.firebaseDb
                .collection('prices').doc('productRates').collection('items')
                .get();
            this.productRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (error) {
            console.error('[SalesManagement] 제품가격표 로드 실패:', error);
            this.productRates = [];
        }
    },

    buildStoneInfoText(order = {}) {
        if (order.stoneInfo) return order.stoneInfo;
        if (order.stoneQty_text) return order.stoneQty_text;

        if (order.stoneArray) {
            try {
                const parsed = typeof order.stoneArray === 'string'
                    ? JSON.parse(order.stoneArray)
                    : order.stoneArray;
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const text = parsed
                        .map(stone => {
                            const qty = stone.stoneQty ?? stone.qty ?? 0;
                            const type = stone.stoneType || stone.type || '';
                            return qty && type ? `${qty} × ${type}` : '';
                        })
                        .filter(Boolean)
                        .join(', ');
                    if (text) return text;
                }
            } catch (error) {
                console.warn('[SalesManagement] stoneArray 파싱 실패:', error);
            }
        }

        if (Array.isArray(order.stones) && order.stones.length > 0) {
            const text = order.stones
                .map(stone => {
                    const qty = stone.stoneQty ?? stone.qty ?? 0;
                    const type = stone.stoneType || stone.type || '';
                    return qty && type ? `${qty} × ${type}` : '';
                })
                .filter(Boolean)
                .join(', ');
            if (text) return text;
        }

        return '';
    },

    normalizeOrderDisplayFields(orders = []) {
        return orders.map(order => ({
            ...order,
            stoneInfo: this.buildStoneInfoText(order)
        }));
    },

    attachExpectedProfit(orders = []) {
        const findProductRate = (order) => {
            const productCode = (order.productCode || '').trim();
            const productName = (order.productName || '').trim();

            return this.productRates.find(product => {
                const rateCode = (product.productCode || '').trim();
                const rateName = (product.productName || '').trim();
                if (productCode && rateCode && productCode === rateCode) return true;
                if (productName && rateName && productName === rateName) return true;
                return false;
            });
        };

        return orders.map(order => {
            const productRate = findProductRate(order);
            const salesAmount = parseFloat(order.salesAmount) || 0;
            const commissionRate = parseFloat(order.commissionRate) || 0;
            const commission = window.DeptStoneCommission
                ? window.DeptStoneCommission.getOrderCommission(order).total
                : salesAmount * (commissionRate / 100);
            const salesCost = parseFloat(productRate?.salesCost);
            const expectedProfit = Number.isFinite(salesCost)
                ? Math.round(salesAmount - commission - salesCost)
                : null;

            const breakdown = window.DeptStoneCommission ? window.DeptStoneCommission.getOrderCommission(order) : null;
            return {
                ...order,
                expectedProfit,
                stonePaymentAmount: breakdown?.applied ? breakdown.stonePayment : null,
                commissionAmount: Math.round(commission)
            };
        });
    },

    getComparableOrderValue(order, column) {
        if (column === 'installmentMonths') {
            const IC = window.InstallmentCommission;
            if (!IC || !IC.isOwnMall(order)) return -2;
            const m = IC.normalizeMonths(order?.installmentMonths);
            return m === null ? -1 : m;
        }
        let value = order?.[column];
        if (value?.toDate) value = value.toDate();
        return value;
    },

    getSortedOrders(orders = []) {
        const { column, direction } = this.orderSortState || {};
        if (!column) return [...orders];

        return [...orders].sort((a, b) => {
            let aVal = this.getComparableOrderValue(a, column);
            let bVal = this.getComparableOrderValue(b, column);

            if (aVal == null && bVal == null) return 0;
            if (aVal == null) return 1;
            if (bVal == null) return -1;

            if (typeof aVal === 'number' && typeof bVal === 'number') {
                return direction === 'asc' ? aVal - bVal : bVal - aVal;
            }

            if (aVal instanceof Date && bVal instanceof Date) {
                return direction === 'asc' ? aVal - bVal : bVal - aVal;
            }

            const aStr = String(aVal).toLowerCase();
            const bStr = String(bVal).toLowerCase();
            return direction === 'asc'
                ? aStr.localeCompare(bStr, 'ko-KR')
                : bStr.localeCompare(aStr, 'ko-KR');
        });
    },

    sortOrders(column) {
        // 같은 컬럼 클릭 시 방향 전환, 다른 컬럼 클릭 시 asc로 정렬
        if (this.orderSortState.column === column) {
            this.orderSortState.direction = this.orderSortState.direction === 'asc' ? 'desc' : 'asc';
        } else {
            this.orderSortState.column = column;
            this.orderSortState.direction = 'asc';
        }

        // 10건씩 모드: 정렬은 전체를 받은 뒤 다시 계산 (받는 동안은 보이는 건만 정렬)
        if (this.partialOrders && !this.isDefaultOrderView()) this.requestFullOrders();
        this.filteredOrders = this.getSortedOrders(this.filteredOrders);
        const startIdx = (this.currentPage - 1) * this.pageSize;
        const endIdx = startIdx + this.pageSize;
        this.orders = this.filteredOrders.slice(startIdx, endIdx);
        this.renderOrdersTable();
    },

    renderOrdersTable() {
        const table = document.querySelector('#ordersTable');
        const tbody = table?.querySelector('tbody');
        if (!tbody) return;

        // 기본 표시 필드 (표시항목 설정이 없을 때)
        const defaultDisplayFields = ['orderDate', 'orderNumber', 'customerName', 'productName', 'orderAmount', 'salesAmount', 'expectedProfit', 'installmentMonths'];

        // sessionStorage에서 선택된 필드 로드
        const displayFieldKeys = window.Utils.getDisplayFields('orders',
            defaultDisplayFields.length > 0 ? defaultDisplayFields : this.ORDER_FIELDS.map(f => f.key));

        // 필드 객체 매핑
        const fieldMap = {};
        this.ORDER_FIELDS.forEach(f => fieldMap[f.key] = f);

        // 구매취소 내역 보기에서는 취소 정보 열을 뒤에 덧붙인다
        const showCancelCols = this.cancelFilter === 'canceled';
        const OC = window.OrderCancelModule;
        const cancelCols = [
            { label: '취소유형', render: o => o.cancelType || '-' },
            { label: '취소일',   render: o => (OC ? OC.kstDateStr(o.canceledAt) : '') || '-' },
            { label: '환불액',   render: o => (o.refundAmount ?? '') !== '' ? window.Utils.formatNumber(o.refundAmount) : '-' },
            { label: '위약금',   render: o => window.Utils.formatNumber(Math.round(window.Utils.getCancelPenalty(o))) },
            { label: '이미 쓴 비용', render: o => o.cancelType === '제작 전 취소' ? window.Utils.formatNumber(o.cancelSpentCost ?? o.cancelLoss ?? 0) : '-' },
            { label: '회수 재고', render: o => {
                if (o.cancelType !== '제작 전 취소') return '-';
                const parts = (o.cancelRecoveredStones || []).map(x => `${x.stoneType}×${x.qty}`);
                if (o.cancelRecoveredGoldG) parts.push(`금 ${o.cancelRecoveredGoldG}g`);
                return `${window.Utils.formatNumber(o.cancelRecoveredCost || 0)}${parts.length ? ' (' + parts.join(', ') + ')' : ''}`;
            } },
            { label: '취소손실', render: o => o.cancelType === '제작 전 취소' ? window.Utils.formatNumber(o.cancelLoss || 0) : '-' },
            { label: '연결재고', render: o => o.linkedInventoryId || '-' },
            { label: '처리자',   render: o => o.canceledBy || '-' },
        ];
        const extraCancelCols = showCancelCols ? cancelCols : [];

        if (this.orders.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${displayFieldKeys.length + extraCancelCols.length + 3}" style="text-align:center">데이터가 없습니다.</td></tr>`;
            if (window.MobileLayout) window.MobileLayout.renderOrderCards(this);
            return;
        }

        const escCell = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        tbody.innerHTML = this.orders.map(o => {
            const isCanceled = window.Utils.isOrderCanceled(o);
            let badgePending = isCanceled;
            const cells = displayFieldKeys.map(key => {
                const field = fieldMap[key];
                if (!field) return '<td>-</td>';

                let val = o[key];

                // 자사몰 할부 개월수: 개월수 없는 자사몰 주문은 '기타'
                if (key === 'installmentMonths') {
                    val = window.InstallmentCommission ? window.InstallmentCommission.displayLabel(o) : '';
                    if (badgePending) {
                        badgePending = false;
                        return `<td>${OC ? OC.badgeHtml(o) : '[구매취소]'}${val || '-'}</td>`;
                    }
                    return `<td style="white-space:nowrap;${val === '기타' ? 'color:#9ca3af;' : ''}">${val || '-'}</td>`;
                }

                // 상태(체크박스) 타입
                if (field.type === 'status') {
                    return `<td style="text-align:center;"><input type="checkbox" class="status-checkbox" data-id="${o.id}" data-field="${key}" ${val ? 'checked' : ''}></td>`;
                }

                // 날짜 포맷
                if (field.type === 'date' && val) {
                    const parsedDate = val.toDate ? new Date(val.toDate()) : new Date(val);
                    val = Number.isNaN(parsedDate.getTime()) ? '-' : parsedDate.toLocaleDateString('ko-KR');
                } else if ((field.type === 'number' || field.type === 'computed') && val !== undefined && val !== null && val !== '') {
                    val = window.Utils.formatNumber(val);
                } else if (val === undefined || val === null || val === '') {
                    val = '-';
                }

                // 구매취소 배지: 첫 번째 일반 열 앞에 표시
                if (badgePending) {
                    badgePending = false;
                    return `<td>${OC ? OC.badgeHtml(o) : '[구매취소]'}${val}</td>`;
                }
                return `<td>${val}</td>`;
            }).join('') + extraCancelCols.map(c => `<td style="white-space:nowrap;">${escCell(c.render(o))}</td>`).join('');

            // 이미지 링크 (주문관리 IMAGE_TYPES 참조)
            const imageTypes = window.OrderManagementModule?.IMAGE_TYPES || [];
            const imageLinks = imageTypes.map(t => {
                const imgArr = o.images?.[t.key];
                const hasImages = Array.isArray(imgArr) ? imgArr.length > 0 : !!imgArr;
                return hasImages
                    ? `<a href="#" style="font-size:0.75rem;margin-right:4px;"
                        data-action="viewOrderImage" data-id="${o.id}" data-type="${t.key}">📎${t.label}${Array.isArray(imgArr) ? `(${imgArr.length})` : ''}</a>`
                    : '';
            }).filter(Boolean);
            const imageCell = imageLinks.length > 0 ? imageLinks.join('') : '<span style="color:#9ca3af;font-size:0.75rem;">-</span>';

            const rowStyle = isCanceled ? 'background:#f3f4f6;color:#9ca3af;' : '';
            const cancelBtn = isCanceled
                ? `<button class="btn btn-sm btn-outline" style="color:#1d4ed8;border-color:#93c5fd;"
                        data-action="openOrderCancel" data-id="${o.id}" title="구매취소 철회">취소철회</button>`
                : `<button class="btn btn-sm btn-outline" style="color:#b91c1c;border-color:#fca5a5;"
                        data-action="openOrderCancel" data-id="${o.id}" title="구매취소 처리">구매취소</button>`;
            return `
                <tr data-id="${o.id}" class="${isCanceled ? 'order-canceled-row' : ''}" style="${rowStyle}">
                    <td style="text-align:center;"><input type="checkbox" class="row-checkbox" data-id="${o.id}"></td>
                    ${cells}
                    <td style="font-size:0.8rem;">${imageCell}</td>
                    <td style="white-space:nowrap;">
                        <button class="btn btn-sm btn-primary"
                            data-action="showOrderForm" data-id="${o.id}">수정</button>
                        <button class="btn btn-sm btn-outline"
                            data-action="openStatusForm" data-id="${o.id}">상태</button>
                        ${this._renderAsButton(o)}
                        ${cancelBtn}
                    </td>
                </tr>`;
        }).join('');

        // 테이블 헤더 업데이트
        const thead = table?.querySelector('thead');
        const headerRow = thead?.querySelector('tr');
        if (headerRow) {
            // 기존 모든 th 제거
            Array.from(headerRow.querySelectorAll('th')).forEach(th => th.remove());

            // 체크박스 헤더 생성
            const checkboxTh = document.createElement('th');
            checkboxTh.style.textAlign = 'center';
            checkboxTh.className = 'header-checkbox-th';
            checkboxTh.innerHTML = '<input type="checkbox" class="header-checkbox">';
            headerRow.appendChild(checkboxTh);

            // 필드 헤더 생성
            displayFieldKeys.forEach(key => {
                const field = fieldMap[key];
                const th = document.createElement('th');
                const label = field ? field.label : key;
                const isSorted = this.orderSortState.column === key;
                const arrow = isSorted ? (this.orderSortState.direction === 'asc' ? ' ▲' : ' ▼') : '';
                th.textContent = label + arrow;
                th.setAttribute('data-column', key);
                th.style.cursor = 'pointer';
                th.style.userSelect = 'none';
                th.addEventListener('click', (e) => {
                    const column = e.target.dataset.column;
                    this.sortOrders(column);
                });
                headerRow.appendChild(th);
            });

            // 구매취소 내역 열 헤더
            extraCancelCols.forEach(c => {
                const th = document.createElement('th');
                th.textContent = c.label;
                th.style.whiteSpace = 'nowrap';
                headerRow.appendChild(th);
            });

            // 첨부이미지 헤더
            const imageTh = document.createElement('th');
            imageTh.textContent = '첨부이미지';
            headerRow.appendChild(imageTh);

            // 관리 헤더 생성
            const manageTh = document.createElement('th');
            manageTh.textContent = '관리';
            headerRow.appendChild(manageTh);

            // 헤더 체크박스 이벤트
            const headerCheckbox = checkboxTh.querySelector('.header-checkbox');
            if (headerCheckbox) {
                headerCheckbox.addEventListener('change', (e) => {
                    const allCheckboxes = table.querySelectorAll('tbody .row-checkbox');
                    allCheckboxes.forEach(cb => cb.checked = e.target.checked);
                    // 개별 행 체크와 같은 경로로 서류·삭제 버튼과 선택 수 갱신 (2026-12-14)
                    this.updateOrderBulkDeleteBtn();
                });
            }

            let filterRow = thead.querySelector('.orders-filter-row');
            if (!filterRow) {
                filterRow = document.createElement('tr');
                filterRow.className = 'orders-filter-row';
                thead.appendChild(filterRow);
            }
            const filterCells = ['<th></th>'];
            displayFieldKeys.forEach((key) => {
                const field = fieldMap[key];
                const listId = `orders-filter-list-${key}`;
                const suggestions = this.getOrderFilterSuggestions(key);
                filterCells.push(`
                    <th>
                        <input data-filter-column="${key}" type="text" list="${listId}" value="${String(this.columnFilters[key] || '').replace(/"/g, '&quot;')}"
                            placeholder="${field?.type === 'status' ? 'Y/N 또는 직접입력' : '선택 또는 직접입력'}"
                            style="width:100%;padding:4px 6px;border:1px solid #d1d5db;border-radius:4px;">
                        <datalist id="${listId}">
                            ${suggestions.map((option) => `<option value="${String(option).replace(/"/g, '&quot;')}"></option>`).join('')}
                        </datalist>
                    </th>
                `);
            });
            extraCancelCols.forEach(() => filterCells.push('<th></th>'));
            filterCells.push('<th></th><th></th>');
            filterRow.innerHTML = filterCells.join('');
            filterRow.querySelectorAll('[data-filter-column]').forEach((input) => {
                input.addEventListener('compositionstart', () => {
                    this.isOrderFilterComposing = true;
                });
                input.addEventListener('compositionend', (e) => {
                    this.isOrderFilterComposing = false;
                    this.columnFilters[e.target.dataset.filterColumn] = e.target.value || '';
                    this.scheduleOrderColumnFilterApply();
                });
                input.addEventListener('input', (e) => {
                    if (this.isOrderFilterComposing) return;
                    this.columnFilters[e.target.dataset.filterColumn] = e.target.value || '';
                    this.scheduleOrderColumnFilterApply();
                });
            });
        }

        // Event delegation for action buttons
        if (table) {
            table.removeEventListener('click', this._tableHandler);
            this._tableHandler = (e) => {
                const btn = e.target.closest('[data-action]');
                if (!btn) return;
                if (btn.matches('a[href="#"]')) e.preventDefault();
                const action = btn.dataset.action;
                const id = btn.dataset.id;
                if (typeof this[action] === 'function') {
                    this[action](id, btn.dataset.type);
                }
            };
            table.addEventListener('click', this._tableHandler);

            // 각 행의 체크박스 이벤트
            const checkboxes = table.querySelectorAll('tbody .row-checkbox');
            checkboxes.forEach(cb => {
                cb.addEventListener('change', () => this.updateOrderBulkDeleteBtn());
            });

            // 상태 체크박스 이벤트 (즉시 저장)
            table.querySelectorAll('tbody .status-checkbox').forEach(cb => {
                cb.addEventListener('change', async () => {
                    const id = cb.dataset.id;
                    const field = cb.dataset.field;
                    const newVal = cb.checked;
                    try {
                        await window.firebaseDb.collection('sales').doc('orders')
                            .collection('items').doc(id)
                            .update({ [field]: newVal, updatedAt: new Date() });
                        const inAll = this.allOrders.find(o => o.id === id);
                        if (inAll) inAll[field] = newVal;
                        const inCurr = this.orders.find(o => o.id === id);
                        if (inCurr) inCurr[field] = newVal;
                    } catch (err) {
                        window.Utils.showNotification('상태 업데이트 실패', 'error');
                        cb.checked = !newVal;
                    }
                });
            });
        }

        this.updateOrderBulkDeleteBtn();
        window.Utils.initResizableColumns(table);
        // 휴대폰·태블릿에서는 같은 데이터를 카드로도 그린다 (데스크톱에서는 아무것도 하지 않음)
        if (window.MobileLayout) window.MobileLayout.renderOrderCards(this);
    },

    renderPagination() {
        const paginationContainer = document.getElementById('ordersPagination');
        if (!paginationContainer) return;

        // 휴대폰: 페이지 넘김 대신 [더 보기] (2026-12-18)
        const MP = window.MobilePaging;
        if (MP && MP.active()) {
            this.mobileShown = (this.orders || []).length;
            const more = this.filteredOrders.length > this.mobileShown || (this.partialOrders && this.ordersHasMore);
            MP.renderMore(paginationContainer, {
                shown: this.mobileShown,
                total: this.partialOrders ? null : this.filteredOrders.length,
                hasMore: more,
                loading: !!this.ordersFullLoading,
                note: this.ordersFullLoading ? '전체 주문 불러오는 중' : '',
                onMore: () => this.loadMoreOrders()
            });
            return;
        }

        const totalCount = this.filteredOrders.length;
        const totalPages = Math.ceil(totalCount / this.pageSize);
        const maxPageButtons = 5;

        let startPage = Math.max(1, this.currentPage - Math.floor(maxPageButtons / 2));
        let endPage = Math.min(totalPages, startPage + maxPageButtons - 1);

        if (endPage - startPage + 1 < maxPageButtons) {
            startPage = Math.max(1, endPage - maxPageButtons + 1);
        }

        let html = `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px; background: #f9fafb; border-radius: 6px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <label for="pageSizeSelect" style="margin: 0;">페이지당 행:</label>
                    <select id="pageSizeSelect" style="padding: 6px 12px; border: 1px solid #d1d5db; border-radius: 4px;">
                        <option value="10" ${this.pageSize === 10 ? 'selected' : ''}>10개</option>
                        <option value="50" ${this.pageSize === 50 ? 'selected' : ''}>50개</option>
                        <option value="100" ${this.pageSize === 100 ? 'selected' : ''}>100개</option>
                        <option value="200" ${this.pageSize === 200 ? 'selected' : ''}>200개</option>
                    </select>
                </div>

                <div style="display: flex; align-items: center; gap: 8px;">
                    <button class="btn btn-sm" id="prevPageBtn" ${this.currentPage === 1 ? 'disabled' : ''}>이전</button>`;

        for (let i = startPage; i <= endPage; i++) {
            const isActive = i === this.currentPage;
            html += `<button class="btn btn-sm page-btn" data-page="${i}" style="min-width: 36px; ${isActive ? 'background: #3b82f6; color: white;' : ''}">${i}</button>`;
        }

        html += `
                    <button class="btn btn-sm" id="nextPageBtn" ${this.currentPage === totalPages ? 'disabled' : ''}>다음</button>
                </div>

                <div style="color: #6b7280; font-size: 0.875rem;">
                    ${(this.currentPage - 1) * this.pageSize + 1} - ${Math.min(this.currentPage * this.pageSize, totalCount)} / 총 ${totalCount}개
                </div>
            </div>`;

        paginationContainer.innerHTML = html;

        // 이벤트 리스너
        document.getElementById('pageSizeSelect')?.addEventListener('change', (e) => {
            this.pageSize = parseInt(e.target.value);
            this.currentPage = 1;
            this.loadOrders(1);
        });

        document.getElementById('prevPageBtn')?.addEventListener('click', () => {
            if (this.currentPage > 1) this.loadOrders(this.currentPage - 1);
        });

        document.getElementById('nextPageBtn')?.addEventListener('click', () => {
            const totalPages = Math.ceil(this.filteredOrders.length / this.pageSize);
            if (this.currentPage < totalPages) this.loadOrders(this.currentPage + 1);
        });

        document.querySelectorAll('.page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                this.loadOrders(page);
            });
        });
    },

    async showOrderForm(orderId = null) {
        const order = orderId ? this.orders.find(o => o.id === orderId) : null;
        const req = await window.Utils.getRequiredFields('orders');

        // 고객목록 로드
        let customerOptions = [];
        let customerRecords = [];
        try {
            const customerSnap = await window.firebaseDb.collection('sales').doc('customers').collection('items').orderBy('customerName').get();
            const customers = customerSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            // 동명이인 처리: 같은 이름이 있으면 전화번호 뒷 4자리로 구분
            // 예) 박수진 010-2222-3456 → 박수진(3456)
            const customerNameCount = {};
            customers.forEach(customer => {
                const name = customer.customerName || '';
                customerNameCount[name] = (customerNameCount[name] || 0) + 1;
            });

            customerRecords = customers.map(customer => {
                const name = customer.customerName || '';
                let label = name;
                if (customerNameCount[name] > 1) {
                    const phone4 = (customer.phone || '').replace(/\D/g, '').slice(-4);
                    label = phone4 ? `${name}(${phone4})` : `${name}(${customer.id.slice(-4)})`;
                }
                return { ...customer, _displayLabel: label };
            });
            customerOptions = customerRecords.map(customer => customer._displayLabel);
        } catch (e) {
            // 고객목록 없음 무시
        }

        // 저장 시 고객명 검증에 사용할 허용 목록 (신규 추가 시 동적으로 갱신)
        const validCustomerNames = new Set([
            ...customerOptions,
            ...customerRecords.map(c => c.customerName || '')
        ]);

        // 제품단가표 로드
        let products = [];
        try {
            const productSnap = await window.firebaseDb.collection('prices').doc('productRates').collection('items').get();
            products = productSnap.docs.map(d => ({
                name: d.data().productName,
                code: d.data().productCode,
                id: d.id
            }));
        } catch (e) {
            // 제품단가표 없음 무시
        }
        const productOptions = products.map(p => p.name);

        // 판매직원 목록 로드
        let salesmen = [];
        try {
            const ordersSnap = await window.firebaseDb.collection('sales').doc('orders').collection('items').get();
            const allOrders = ordersSnap.docs.map(d => d.data().salesman).filter(s => s);
            salesmen = [...new Set(allOrders)];
        } catch (e) {
            // 주문 데이터 없음 무시
        }

        // 백화점 나석 결제 수수료 설정 (adminSettings/discount, 매장관리 앱과 공유)
        let deptStoneSettings = null;
        try {
            deptStoneSettings = window.DeptStoneCommission ? await window.DeptStoneCommission.loadSettings() : null;
        } catch (e) {
            console.error('[SalesManagement] 나석 결제가 설정 로드 실패:', e);
        }
        const deptStoneManualVal = window.DeptStoneCommission?.hasManual(order?.deptStonePaymentManual)
            ? Math.round(parseFloat(order.deptStonePaymentManual)) : '';

        // 구매취소 안내/버튼 (기존 주문만)
        let cancelBanner = '';
        if (order && window.OrderCancelModule) {
            const OC = window.OrderCancelModule;
            cancelBanner = window.Utils.isOrderCanceled(order)
                ? `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 12px;margin-bottom:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;font-size:0.85rem;color:#991b1b;">
                        <span>${OC.badgeHtml(order)} ${OC.esc(order.cancelType || '구매취소')} · 취소일 ${OC.esc(OC.kstDateStr(order.canceledAt) || '-')} · 환불액 ${OC.won(order.refundAmount)}원 — 매출·손익 집계에서 제외된 주문입니다.</span>
                        <button type="button" class="btn btn-sm btn-outline" id="orderFormCancelBtn">취소철회</button>
                   </div>`
                : `<div style="display:flex;justify-content:flex-end;margin-bottom:8px;">
                        <button type="button" class="btn btn-sm btn-outline" style="color:#b91c1c;border-color:#fca5a5;" id="orderFormCancelBtn">구매취소 처리</button>
                   </div>`;
        }

        const body = cancelBanner + `<div class="form-grid">` +
            this.ORDER_FIELDS.filter(f => f.type !== 'status' && f.type !== 'computed').map(f => {
                const isRequired = req.includes(f.key) || !!f.alwaysRequired;
                let val = order?.[f.key] ?? '';

                // 날짜 포맷
                if (f.type === 'date' && val && val.toDate) {
                    val = val.toDate().toISOString().split('T')[0];
                }

                let input;

                // 특별한 필드 처리
                if (f.key === 'stoneInfo') {
                    // 나석정보: 자동생성 readonly + 나석정보 입력 버튼
                    let stoneDisplayText = val;
                    try {
                        const arr = JSON.parse(order?.stoneArray || '[]');
                        if (arr.length > 0) {
                            stoneDisplayText = arr.map(s => `${s.stoneQty} × ${s.stoneType}`).join(', ');
                        }
                    } catch(e) {}
                    input = `<div style="display:flex;gap:6px;align-items:flex-start;">
                                <input type="text" name="${f.key}" id="stoneInfoDisplay"
                                    value="${stoneDisplayText}"
                                    readonly style="background:#f3f4f6;flex:1;">
                                <button type="button" class="btn btn-sm btn-outline" id="salesStoneInfoBtn"
                                    style="white-space:nowrap;padding:8px 12px;margin-top:0;">나석정보 입력</button>
                             </div>
                             <input type="hidden" name="stoneArray" id="stoneArrayInput"
                                value='${(order?.stoneArray || '[]').replace(/'/g, "&#39;")}'>`;
                } else if (f.key === 'customerName') {
                    // 고객명: 검색 드롭다운 + 신규 입력
                    input = `<div id="customer-select-container" style="width:100%;"></div>
                             <button type="button" class="btn btn-sm btn-secondary" id="newCustomerBtn" style="margin-top:6px; width:100%;">+ 신규 고객 추가</button>`;
                } else if (f.key === 'productName') {
                    // 상품명: 검색 드롭다운 + 신규 등록
                    input = `<div style="display:flex; gap:6px; align-items:flex-start;">
                                <div id="product-select-container" style="flex:1;"></div>
                                <button type="button" class="btn btn-sm btn-secondary" id="newProductBtn" style="padding:8px 12px; white-space:nowrap; margin-top:0;">+ 신규상품</button>
                             </div>`;
                } else if (f.key === 'salesman') {
                    // 판매직원: 드롭다운 + 신규 입력
                    const opts = salesmen.map(s =>
                        `<option value="${s}" ${val === s ? 'selected' : ''}>${s}</option>`
                    ).join('');
                    input = `<input type="text" name="${f.key}" value="${val}" placeholder="판매직원 입력 또는 선택" list="salesman-list">
                             <datalist id="salesman-list">
                                ${opts}
                             </datalist>`;
                } else if (f.key === 'installmentMonths') {
                    // 자사몰 할부 개월수: 신규는 24개월 기본, 개월수가 없는 기존 주문은 '기타' 유지
                    const IC = window.InstallmentCommission;
                    const hasMonths = IC ? IC.normalizeMonths(order?.installmentMonths) !== null : false;
                    input = IC
                        ? `<select name="${f.key}" id="installmentMonthsSelect">
                                ${IC.optionsHtml(order ? order.installmentMonths : null, { allowEtc: !!order && !hasMonths })}
                           </select>
                           <small style="color:#6b7280;font-size:0.75rem;">개월수를 고르면 수수료율이 자동으로 계산됩니다</small>`
                        : '';
                } else if (f.key === 'purchasePathDetail') {
                    input = `<select name="${f.key}" class="purchase-detail-select">
                                ${this.buildPurchasePathDetailOptionsHtml(order?.purchasePath || '온라인', val)}
                             </select>`;
                } else if (f.type === 'select') {
                    const opts = (f.options || []).map(opt =>
                        `<option value="${opt}" ${val === opt ? 'selected' : ''}>${opt}</option>`
                    ).join('');
                    input = `<select name="${f.key}" ${isRequired ? 'required' : ''}>
                                <option value="">선택</option>${opts}
                             </select>`;
                } else if (f.key === 'orderNumber' && !orderId) {
                    // 신규 직접입력 주문: 주문번호 자동생성 (연도4+월일4+시분초6+랜덤1)
                    const _now = new Date();
                    const _auto = String(_now.getFullYear())
                        + String(_now.getMonth()+1).padStart(2,'0')
                        + String(_now.getDate()).padStart(2,'0')
                        + String(_now.getHours()).padStart(2,'0')
                        + String(_now.getMinutes()).padStart(2,'0')
                        + String(_now.getSeconds()).padStart(2,'0')
                        + String(Math.floor(Math.random()*10));
                    input = `<input type="${f.type}" name="${f.key}" value="${_auto}"
                                ${isRequired ? 'required' : ''}>`;
                } else if (f.key === 'phone') {
                    // 고객(구매자) 핸드폰 번호: 필수, 하이픈 허용 (저장은 숫자만)
                    input = `<input type="tel" name="phone" value="${String(val).replace(/"/g, '&quot;')}"
                                inputmode="tel" autocomplete="off" placeholder="예) 010-1234-5678" required
                                oninvalid="this.setCustomValidity(this.value.trim() ? '' : '고객 핸드폰 번호를 입력해 주세요')" oninput="this.setCustomValidity('')">`;
                } else if (f.key === 'commissionRate') {
                    // 채널·할부 개월수에 따라 자동 입력. step=any: 소수 자릿수가 긴 기존 값도 저장이 막히지 않게
                    input = `<input type="number" name="${f.key}" value="${val}" step="any" min="0" max="100"
                                ${isRequired ? 'required' : ''}>`;
                } else if (f.key === 'size') {
                    // 사이즈: 예시 표시
                    input = `<input type="${f.type}" name="${f.key}" value="${val}"
                                placeholder="예) 13호, S, M, L"
                                step="${f.type === 'number' ? '0.01' : ''}"
                                ${isRequired ? 'required' : ''}>`;
                } else {
                    input = `<input type="${f.type}" name="${f.key}" value="${val}"
                                step="${f.type === 'number' ? '0.01' : ''}"
                                ${isRequired ? 'required' : ''}>`;
                }

                return `
                    <div class="form-group">
                        <label>${f.label}${isRequired ? ' <span style="color:red">*</span>' : ''}</label>
                        ${input}
                    </div>`;
            }).join('') + `
            ${deptStoneSettings ? `
            <div id="deptStoneBox" style="grid-column:1/-1; border-top:1px solid #e5e7eb; padding-top:16px; margin-top:16px;">
                <p style="font-weight:600;margin-bottom:8px;">💠 백화점 나석 결제 · 수수료</p>
                <div id="deptStoneSummary" style="color:#6b7280;font-size:0.875rem;">계산 중...</div>
                <div class="form-group" style="margin-top:10px;max-width:340px;">
                    <label>나석결제액 수동입력 <span style="color:#9ca3af;font-size:0.75rem;">(비우면 자동계산 · 백화점 주문만 적용)</span></label>
                    <input type="number" name="deptStonePaymentManual" id="deptStonePaymentManualInput"
                        value="${deptStoneManualVal}" step="1" min="0" placeholder="자동">
                </div>
            </div>` : ''}
            <div style="grid-column:1/-1; border-top:1px solid #e5e7eb; padding-top:16px; margin-top:16px;">
                <p style="font-weight:600;margin-bottom:12px;">영수증/주문서 이미지 첨부</p>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                    <div class="form-group">
                        <label>영수증 이미지 (여러 개 가능)</label>
                        <input type="file" name="img_salesReceipt" accept="image/*" multiple
                            style="font-size:0.875rem;">
                        ${this._savedImageThumbsHtml(order, 'salesReceipt')}
                    </div>
                    <div class="form-group">
                        <label>주문서 이미지 (여러 개 가능)</label>
                        <input type="file" name="img_orderSheet" accept="image/*" multiple
                            style="font-size:0.875rem;">
                        ${this._savedImageThumbsHtml(order, 'orderSheet')}
                    </div>
                </div>
            </div>
        </div>`;

        // 채널·자사몰 할부 개월수 → 수수료율 자동 입력 (모달 생성 후 연결)
        let installmentBinding = null;
        if (window.InstallmentCommission) await window.InstallmentCommission.loadRates(true);

        const wrapper = window.Utils.openModal(
            orderId ? '주문 수정' : '주문 추가',
            body,
            async (data, w) => {
                // 고객명 검증: 고객목록에 없는 고객은 저장 불가
                const enteredCustomer = (data.customerName || '').trim();
                if (enteredCustomer && !validCustomerNames.has(enteredCustomer)) {
                    window.Utils.showNotification(
                        `"${enteredCustomer}"은(는) 고객목록에 없는 고객입니다. 먼저 "+ 신규 고객 추가"로 등록해주세요.`,
                        'error'
                    );
                    throw new Error('고객 미등록');
                }

                // 고객(구매자) 핸드폰 번호 필수 + 형식 검증, 저장은 숫자만
                const phoneCheck = window.PhoneGuard.normalize(data.phone);
                if (!phoneCheck.ok) {
                    window.Utils.showNotification(phoneCheck.message, 'error', 5000);
                    w.querySelector('[name="phone"]')?.focus();
                    throw window.PhoneGuard.validationError(phoneCheck.message);
                }
                data.phone = phoneCheck.value;

                // 동명이인 레이블(박수진(3456)) 대신 실제 고객명(박수진) 저장
                const actualName = w.querySelector('#_actualCustomerName')?.value;
                if (actualName) data.customerName = actualName;

                // 날짜 변환
                if (data.orderDate) {
                    data.orderDate = firebase.firestore.Timestamp.fromDate(new Date(data.orderDate));
                }

                // 상품명에서 제품코드 자동 매칭
                if (data.productName) {
                    const product = products.find(p => p.name === data.productName);
                    if (product) {
                        data.productCode = product.code;
                    }

                    // 종류(category) 자동 추출: 제품코드의 왼쪽 세번째 영문
                    if (data.productCode) {
                        const codeChars = data.productCode.match(/[A-Za-z]/g);
                        if (codeChars && codeChars.length >= 3) {
                            const categoryChar = codeChars[2].toUpperCase();
                            const categoryMap = { 'E': 'E(귀걸이)', 'R': 'R(반지)', 'N': 'N(목걸이)', 'B': 'B(팔찌)' };
                            data.category = categoryMap[categoryChar] || '기타';
                        }
                    }
                }

                // stoneArray에서 stoneInfo 자동 생성 (수기 입력 불가이므로 항상 덮어씀)
                if (data.stoneArray) {
                    try {
                        const arr = JSON.parse(data.stoneArray);
                        data.stoneInfo = arr.length > 0
                            ? arr.map(s => `${s.stoneQty} × ${s.stoneType}`).join(', ')
                            : '';
                    } catch(e) {}
                }

                // 옵션명 자동생성: {길이}/{색상}/{사이즈}/{잠금장치}/{체인굵기}/{뒷침}
                if (!data.optionName || data.optionName === '') {
                    const parts = [
                        data.length ? `${data.length}cm` : '',
                        data.color || '',
                        data.size || '',
                        data.lockType || '',
                        data.chainThickness || '',
                        data.backSupport || ''
                    ].filter(p => p);
                    if (parts.length > 0) {
                        data.optionName = parts.join('/');
                    }
                }

                ['orderAmount','salesAmount','length'].forEach(k => {
                    if (data[k] !== undefined) data[k] = parseFloat(data[k]) || 0;
                });

                // 수수료율: 화면에 보이는 값 그대로 저장. 신규에서 비어 있으면 채널·개월수별 기본값 (0 은 입력한 값)
                // 자사몰 할부 개월수: 신규는 미선택 시 24개월, 수정은 '기타'면 필드를 건드리지 않음
                const IC = window.InstallmentCommission;
                if (IC) {
                    const patched = orderId
                        ? IC.applyToEditedOrder(data, order, firebase.firestore.FieldValue.delete())
                        : IC.applyToNewOrder(data, IC.cachedRates(), { keepRate: true });
                    Object.keys(data).forEach(k => { if (!(k in patched)) delete data[k]; });
                    Object.assign(data, patched);
                } else {
                    delete data.installmentMonths;
                }
                if (data.commissionRate !== undefined) data.commissionRate = parseFloat(data.commissionRate) || 0;

                // 이미지 Firebase Storage 업로드 및 경로 저장
                const images = {};
                const fileFields = ['img_salesReceipt', 'img_orderSheet'];
                for (const field of fileFields) {
                    const files = data[field];
                    const key = field === 'img_salesReceipt' ? 'salesReceipt' : 'orderSheet';
                    if (files && files.length > 0) {
                        images[key] = [];
                        for (let fIdx = 0; fIdx < files.length; fIdx++) {
                            const file = files[fIdx];
                            try {
                                const ext = file.name.split('.').pop() || 'png';
                                const safeName = `img_${Date.now()}_${fIdx}.${ext}`;
                                const path = `orders/${orderId || 'new'}/${key}/${safeName}`;
                                console.log(`[ImageUpload] Starting upload to ${path}`);
                                const snapshot = await window.firebaseStorage.ref(path).put(file);
                                console.log(`[ImageUpload] Upload complete, getting URL`);
                                const downloadURL = await snapshot.ref.getDownloadURL();
                                console.log(`[ImageUpload] Got URL: ${downloadURL}`);
                                images[key].push({ path, url: downloadURL });
                            } catch (err) {
                                console.error(`${field} 업로드 실패:`, err);
                            }
                        }
                        // 기존 이미지 병합 (수정 시)
                        if (order?.images?.[key]) {
                            images[key] = [...(order.images[key] || []), ...images[key]];
                        }
                    } else if (order?.images?.[key]) {
                        // 파일이 없으면 기존 이미지 유지
                        images[key] = order.images[key];
                    }
                }
                if (Object.keys(images).length > 0) {
                    data.images = images;
                } else {
                    delete data.images;
                }

                // 이미지 파일 필드 제거 (Firestore에 저장할 수 없음)
                delete data.img_salesReceipt;
                delete data.img_orderSheet;

                // status 필드: 폼에서 문자열로 오는 경우 boolean 변환 (수정 시 타입 보정)
                ['stoneRequested','workshopRequested','productionComplete','shippingReady','delivered'].forEach(k => {
                    if (data[k] === 'true') data[k] = true;
                    else if (data[k] === 'false' || data[k] === '') delete data[k]; // 수정 시 기존값 유지
                });

                // 귀걸이(E)가 아니면 뒷침 제거
                if (data.category !== 'E(귀걸이)') {
                    data.backSupport = '';
                }

                // 백화점 나석 결제 분리 수수료 (1ct 이상 나석 → 나석결제액 × 나석수수료율 + 나머지 × 수수료율)
                const deptStoneManual = data.deptStonePaymentManual;
                delete data.deptStonePaymentManual;
                if (window.DeptStoneCommission && deptStoneSettings) {
                    const DSC = window.DeptStoneCommission;
                    if (orderId) {
                        const merged = { ...(order || {}), ...data };
                        const stonePatch = DSC.buildOrderFields(merged, deptStoneSettings, {
                            productRates: this.productRates,
                            manual: deptStoneManual
                        });
                        if (stonePatch) {
                            Object.assign(data, stonePatch, DSC.buildProfitPatch({ ...merged, ...stonePatch }));
                        } else if ((parseFloat(order?.commissionRate) || 0) !== (parseFloat(merged.commissionRate) || 0)) {
                            // 수수료율이 바뀐 경우(예: 할부 개월수 변경) 입력완료 주문의 매출이익도 함께 갱신
                            Object.assign(data, DSC.buildProfitPatch(merged));
                        }
                    } else if (DSC.hasManual(deptStoneManual)) {
                        // 신규 주문: 수동값만 넣어 두고, 저장·나석 자동입력 후 applyToSavedOrder 에서 계산
                        data.deptStonePaymentManual = Math.round(parseFloat(deptStoneManual));
                    }
                }

                if (orderId) {
                    await window.firebaseDb
                        .collection('sales').doc('orders').collection('items').doc(orderId)
                        .update({ ...data, updatedAt: new Date() });
                } else {
                    // Phase 3-3: 매출 저장 시 제조원가/주문관리 기본값도 함께 저장
                    const fullData = {
                        ...data,
                        // 제조원가 기본값
                        productWeight: 0,
                        stoneWeight: 0,
                        goldWeight14k: 0,
                        goldWeightPure: 0,
                        goldMarketPrice: 0,
                        goldValue_auto: 0,
                        goldValue: '',
                        settingCost: 0,
                        laborCost: 0,
                        platingCost: 0,
                        stoneCostManual: 0,
                        stoneCostRef: 0,
                        otherCost: 0,
                        manufacturingCost: 0,
                        productionMonth: '',
                        salesProfit: 0,
                        salesProfitRate: 0,
                        // 나석 10개 필드
                        ...Array.from({length: 10}, (_, i) => ({
                            [`stoneType${i+1}`]: '',
                            [`stoneQty${i+1}`]: 0,
                            [`stoneCert${i+1}`]: '',
                            [`stonePrice${i+1}`]: 0
                        })).reduce((acc, obj) => ({...acc, ...obj}), {}),
                        // 주문관리 기본값
                        stoneRequestDate: null,
                        stoneCertificationDate: null,
                        workshopRequestDate: null,
                        workshopDeliveryDate: null,
                        completionDate: null,
                        shippingReadyDate: null,
                        stoneRequested: false,
                        workshopRequested: false,
                        productionComplete: false,
                        shippingReady: false,
                        delivered: false,
                        deliveryRemarks: '',
                        // 시스템 필드
                        createdAt: new Date(),
                        updatedAt: new Date()
                    };

                    const docRef = await window.firebaseDb
                        .collection('sales').doc('orders').collection('items')
                        .add(fullData);

                    // 제조원가표 자동 입력 - 제품단가표의 나석정보 복사
                    if (window.ManufacturingCostsModule) {
                        await window.ManufacturingCostsModule.autoFillFromProductRates(docRef.id);
                    }
                    // 백화점 나석 결제 수수료 (나석정보 자동입력 이후 계산)
                    if (window.DeptStoneCommission) {
                        await window.DeptStoneCommission.applyToSavedOrder(docRef.id);
                    }
                }
                w.remove();
                this.allOrders = [];
                await this.loadOrders();
            }
        );
        this._loadSavedImageThumbs(wrapper, order);

        // 구매취소 / 취소철회 버튼 (주문 수정 화면) — 처리 후 수정 화면을 닫고 목록을 새로 읽는다
        wrapper.querySelector('#orderFormCancelBtn')?.addEventListener('click', () => {
            window.OrderCancelModule.openCancelModal(order, async () => {
                wrapper.remove();
                if (window.OrderManagementModule) window.OrderManagementModule.allItems = [];
                if (window.ManufacturingCostsModule) window.ManufacturingCostsModule.allCosts = [];
                if (window.InventoryManagementModule) window.InventoryManagementModule.allItems = [];
                this.allOrders = [];
                await this.loadOrders(this.currentPage);
            });
        });

        // 나석정보 입력 버튼 이벤트
        const salesStoneInfoBtn = wrapper.querySelector('#salesStoneInfoBtn');
        if (salesStoneInfoBtn && window.StoneInputModalModule) {
            salesStoneInfoBtn.addEventListener('click', async () => {
                // diamondRates 로드 (ManufacturingCostsModule 캐시 우선)
                let diamondRates = window.ManufacturingCostsModule?.diamondRates || [];
                if (diamondRates.length === 0) {
                    try {
                        const snap = await window.firebaseDb
                            .collection('prices').doc('diamondRates').collection('items').get();
                        diamondRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                        if (window.ManufacturingCostsModule) {
                            window.ManufacturingCostsModule.diamondRates = diamondRates;
                        }
                    } catch(e) {}
                }

                let existingStones = [];
                try {
                    const stoneArrayInput = wrapper.querySelector('#stoneArrayInput');
                    existingStones = JSON.parse(stoneArrayInput?.value || '[]');
                } catch(e) {}

                window.StoneInputModalModule.open(diamondRates, existingStones, (stoneArray) => {
                    const stoneQtyText = stoneArray.map(s => `${s.stoneQty} × ${s.stoneType}`).join(', ');
                    const stoneInfoDisplay = wrapper.querySelector('#stoneInfoDisplay');
                    const stoneArrayInput = wrapper.querySelector('#stoneArrayInput');
                    if (stoneInfoDisplay) stoneInfoDisplay.value = stoneQtyText;
                    if (stoneArrayInput) stoneArrayInput.value = JSON.stringify(stoneArray);
                    updateDeptStoneSummary();
                });
            });
        }

        // 백화점 나석 결제 · 수수료 실시간 표시
        function updateDeptStoneSummary() {
            const box = wrapper.querySelector('#deptStoneSummary');
            const DSC = window.DeptStoneCommission;
            if (!box || !DSC || !deptStoneSettings) return;
            try {
                const form = wrapper.querySelector('#modalForm');
                const fd = Object.fromEntries(new FormData(form));
                const manual = fd.deptStonePaymentManual;
                delete fd.deptStonePaymentManual;
                ['orderAmount', 'salesAmount', 'commissionRate'].forEach(k => { fd[k] = parseFloat(fd[k]) || 0; });
                const merged = { ...(order || {}), ...fd };
                if (!merged.productCode && merged.productName) {
                    const p = products.find(pp => pp.name === merged.productName);
                    if (p) merged.productCode = p.code;
                }
                const patch = DSC.buildOrderFields({ ...merged, deptStoneApplied: merged.deptStoneApplied ?? false }, deptStoneSettings, {
                    productRates: self.productRates,
                    manual
                });
                box.innerHTML = DSC.renderOrderBreakdownHtml(merged, patch, deptStoneSettings);
            } catch (err) {
                console.error('[SalesManagement] 나석 수수료 미리보기 실패:', err);
                box.textContent = '나석 수수료 미리보기 계산 실패';
            }
        }
        const self = this;
        const deptForm = wrapper.querySelector('#modalForm');
        deptForm?.addEventListener('input', updateDeptStoneSummary);
        deptForm?.addEventListener('change', updateDeptStoneSummary);
        updateDeptStoneSummary();

        // 고객명 검색 드롭다운 설정
        const customerContainer = wrapper.querySelector('#customer-select-container');
        if (customerContainer) {
            const applyCustomerInfo = (selectedLabel) => {
                const selectedCustomer = customerRecords.find(customer => customer._displayLabel === selectedLabel);
                if (!selectedCustomer) return;

                const fieldMap = {
                    postalCode: selectedCustomer.postalCode || '',
                    recipient: selectedCustomer.customerName || '',
                    phone: selectedCustomer.phone || '',
                    address: selectedCustomer.address || '',
                    addressDetail: selectedCustomer.addressDetail || ''
                };

                Object.entries(fieldMap).forEach(([fieldName, fieldValue]) => {
                    const input = wrapper.querySelector(`[name="${fieldName}"]`);
                    // 고객목록에 번호가 없으면 이미 입력한 핸드폰 번호를 지우지 않는다
                    if (fieldName === 'phone' && !fieldValue) return;
                    if (input) input.value = fieldValue;
                });

                // 저장 시 실제 고객명(레이블 아닌 원본)을 사용하기 위해 hidden input에 보관
                let actualNameInput = wrapper.querySelector('#_actualCustomerName');
                if (!actualNameInput) {
                    actualNameInput = document.createElement('input');
                    actualNameInput.type = 'hidden';
                    actualNameInput.id = '_actualCustomerName';
                    wrapper.querySelector('#modalForm')?.appendChild(actualNameInput);
                }
                actualNameInput.value = selectedCustomer.customerName || '';
            };

            const searchableSelect = window.Utils.createSearchableSelect(
                customerOptions,
                order?.customerName || '',
                applyCustomerInfo,
                '고객명 검색...',
                'customerName'
            );
            customerContainer.replaceWith(searchableSelect);

            const customerInput = wrapper.querySelector('.searchable-select-input[name="customerName"]');
            if (customerInput) {
                customerInput.addEventListener('change', (e) => applyCustomerInfo(e.target.value));
                customerInput.addEventListener('blur', (e) => applyCustomerInfo(e.target.value));
            }

            // 신규 고객 추가 버튼 처리
            const newCustomerBtn = wrapper.querySelector('#newCustomerBtn');
            if (newCustomerBtn) {
                newCustomerBtn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    const customerBody = `
                        <div class="form-grid">
                            <div class="form-group">
                                <label>고객명 <span style="color:red">*</span></label>
                                <input type="text" name="newCustomerName" required>
                            </div>
                            <div class="form-group">
                                <label>이메일</label>
                                <input type="email" name="newCustomerEmail">
                            </div>
                            <div class="form-group">
                                <label>핸드폰 번호 <span style="color:red">*</span></label>
                                <input type="tel" name="newCustomerPhone" inputmode="tel" placeholder="예) 010-1234-5678" required
                                    oninvalid="this.setCustomValidity(this.value.trim() ? '' : '고객 핸드폰 번호를 입력해 주세요')" oninput="this.setCustomValidity('')">
                            </div>
                            <div class="form-group">
                                <label>우편번호</label>
                                <input type="text" name="newCustomerPostalCode">
                            </div>
                            <div class="form-group">
                                <label>주소</label>
                                <input type="text" name="newCustomerAddress">
                            </div>
                            <div class="form-group">
                                <label>주소상세</label>
                                <input type="text" name="newCustomerAddressDetail">
                            </div>
                            <div class="form-group" style="flex-direction:row;align-items:center;gap:10px;">
                                <input type="checkbox" name="newCustomerSignup" id="newCustomerSignup">
                                <label for="newCustomerSignup" style="margin:0;">자사몰가입여부</label>
                            </div>
                        </div>
                    `;

                    const customerModal = window.Utils.openModal(
                        '신규 고객 정보 입력',
                        customerBody,
                        async (data, modal) => {
                            const newPhoneCheck = window.PhoneGuard.normalize(data.newCustomerPhone);
                            if (!newPhoneCheck.ok) {
                                window.Utils.showNotification(newPhoneCheck.message, 'error', 5000);
                                modal.querySelector('[name="newCustomerPhone"]')?.focus();
                                throw window.PhoneGuard.validationError(newPhoneCheck.message);
                            }
                            data.newCustomerPhone = newPhoneCheck.value;
                            const customerId = `CUST_${Date.now()}`;
                            const customerData = {
                                id: customerId,
                                customerName: data.newCustomerName,
                                email: data.newCustomerEmail || '',
                                phone: data.newCustomerPhone || '',
                                postalCode: data.newCustomerPostalCode || '',
                                address: data.newCustomerAddress || '',
                                addressDetail: data.newCustomerAddressDetail || '',
                                ownMallSignup: !!data.newCustomerSignup,
                                createdAt: new Date(),
                                updatedAt: new Date()
                            };

                            // 고객목록에 저장
                            await window.firebaseDb
                                .collection('sales').doc('customers').collection('items').doc(customerId)
                                .set(customerData);

                            modal.remove();

                            // 허용 목록에 신규 고객 추가 (저장 시 검증 통과를 위해)
                            validCustomerNames.add(data.newCustomerName);

                            // 원래 폼의 고객명 필드에 자동 설정
                            const customerInput = wrapper.querySelector('[name="customerName"]');
                            if (customerInput) customerInput.value = data.newCustomerName;

                            // 신규 고객 정보도 주문 폼에 즉시 반영
                            const fieldValues = {
                                postalCode: data.newCustomerPostalCode || '',
                                recipient: data.newCustomerName || '',
                                phone: data.newCustomerPhone || '',
                                address: data.newCustomerAddress || '',
                                addressDetail: data.newCustomerAddressDetail || ''
                            };
                            Object.entries(fieldValues).forEach(([fieldName, fieldValue]) => {
                                const input = wrapper.querySelector(`[name="${fieldName}"]`);
                                if (input) input.value = fieldValue;
                            });
                        },
                        '저장'
                    );
                });
            }
        }

        const getBackSupportGroup = () => wrapper.querySelector('[name="backSupport"]')?.closest('.form-group');
        const setBackSupportVisibility = (isEarring) => {
            const backSupportGroup = getBackSupportGroup();
            if (!backSupportGroup) return;
            backSupportGroup.style.display = isEarring ? '' : 'none';
        };

        // 상품명 검색 드롭다운 설정
        const productContainer = wrapper.querySelector('#product-select-container');
        if (productContainer) {
            const applyProductInfo = (productName) => {
                const product = products.find(p => p.name === productName);
                if (!product) return;

                // 제품코드 자동 설정
                const codeInput = wrapper.querySelector('[name="productCode"]');
                if (codeInput) codeInput.value = product.code;

                // 종류 자동 추출
                const codeChars = product.code?.match(/[A-Za-z]/g);
                if (codeChars && codeChars.length >= 3) {
                    const categoryChar = codeChars[2].toUpperCase();
                    const categoryMap = { 'E': 'E(귀걸이)', 'R': 'R(반지)', 'N': 'N(목걸이)', 'B': 'B(팔찌)' };
                    const category = categoryMap[categoryChar] || '기타';
                    const categorySelect = wrapper.querySelector('[name="category"]');
                    if (categorySelect) categorySelect.value = category;

                    // 귀걸이면 뒷침 표시, 아니면 해당 필드만 숨김
                    setBackSupportVisibility(categoryChar === 'E');
                }
            };

            const searchableSelect = window.Utils.createSearchableSelect(
                productOptions,
                order?.productName || '',
                applyProductInfo,
                '상품명 검색...',
                'productName'
            );
            productContainer.replaceWith(searchableSelect);

            // 상품명 변경 시 자동으로 종류와 제품코드 업데이트
            const productInput = wrapper.querySelector('.searchable-select-input[name="productName"]');
            if (productInput) {
                productInput.addEventListener('change', (e) => applyProductInfo(e.target.value));
                productInput.addEventListener('blur', (e) => applyProductInfo(e.target.value));
            }

            // 신규 상품 추가 버튼
            const newProductBtn = wrapper.querySelector('#newProductBtn');
            if (newProductBtn) {
                newProductBtn.addEventListener('click', async (e) => {
                    e.preventDefault();

                    const productBody = `
                        <div class="form-grid">
                            <div class="form-group">
                                <label>상품명 <span style="color:red">*</span></label>
                                <input type="text" name="newProductName" required>
                            </div>
                            <div class="form-group">
                                <label>상품코드 <span style="color:red">*</span></label>
                                <input type="text" name="newProductCode" placeholder="예) RN001" required>
                            </div>
                            <div class="form-group">
                                <label>가격</label>
                                <input type="number" name="newProductPrice" step="0.01">
                            </div>
                        </div>
                    `;

                    const productModal = window.Utils.openModal(
                        '신규 상품 추가',
                        productBody,
                        async (data, modal) => {
                            try {
                                const productId = `PROD_${Date.now()}`;
                                const newProduct = {
                                    id: productId,
                                    productName: data.newProductName,
                                    productCode: data.newProductCode,
                                    expectedPrice: parseFloat(data.newProductPrice) || 0,
                                    createdAt: new Date(),
                                    updatedAt: new Date()
                                };

                                // 제품단가표에 저장
                                await window.firebaseDb
                                    .collection('prices').doc('productRates').collection('items').doc(productId)
                                    .set(newProduct);

                                modal.remove();

                                // 원래 폼의 상품명 필드에 자동 설정
                                const productInput = wrapper.querySelector('[name="productName"]');
                                if (productInput) productInput.value = data.newProductName;

                                // 상품코드도 자동 설정
                                const codeInput = wrapper.querySelector('[name="productCode"]');
                                if (codeInput) codeInput.value = data.newProductCode;

                                window.Utils.showNotification('신규 상품이 추가되었습니다.', 'success');
                            } catch (error) {
                                window.Utils.showNotification('상품 추가 실패: ' + error.message, 'error');
                            }
                        },
                        '저장'
                    );
                });
            }
        }

        const currentCategory = wrapper.querySelector('[name="category"]')?.value || order?.category || '';
        setBackSupportVisibility(currentCategory === 'E(귀걸이)');

        // 구매경로 변경 시 구매경로상세 옵션 업데이트
        const purchaseSelect = wrapper.querySelector('[name="purchasePath"]');
        const updatePurchasePathDetailOptions = (purchasePath, selectedValue = '') => {
            const detailSelect = wrapper.querySelector('[name="purchasePathDetail"]');
            if (!detailSelect) return;
            this.updatePurchasePathDetailSelect(detailSelect, purchasePath, selectedValue);
        };

        if (window.InstallmentCommission) {
            const monthsSelect = wrapper.querySelector('#installmentMonthsSelect');
            installmentBinding = window.InstallmentCommission.bindForm({
                pathSelect: wrapper.querySelector('[name="purchasePath"]'),
                detailSelect: wrapper.querySelector('[name="purchasePathDetail"]'),
                monthsSelect,
                rateInput: wrapper.querySelector('[name="commissionRate"]'),
                wrap: monthsSelect?.closest('.form-group')
            }, { isNew: !orderId });
        }

        if (purchaseSelect) {
            purchaseSelect.addEventListener('change', (e) => {
                updatePurchasePathDetailOptions(e.target.value, '');
                installmentBinding?.sync(true);
            });
        }

        // 구매경로상세에서 신규입력 처리
        const detailSelect = wrapper.querySelector('[name="purchasePathDetail"]');
        if (detailSelect) {
            detailSelect.addEventListener('change', async (e) => {
                if (e.target.value === '__new__') {
                    const value = prompt('새로운 구매경로상세를 입력하세요:');
                    if (value) {
                        try {
                            const savedValue = await this.addCustomPurchasePathDetailOption(
                                purchaseSelect?.value || order?.purchasePath || '온라인',
                                value
                            );
                            updatePurchasePathDetailOptions(purchaseSelect?.value || '', savedValue);
                            installmentBinding?.sync(true);
                            updateDeptStoneSummary();
                        } catch (error) {
                            console.error('[SalesManagement] 구매경로상세 신규 저장 실패:', error);
                            window.Utils.showNotification('구매경로상세 저장 실패: ' + error.message, 'error');
                            e.target.value = '';
                        }
                    } else {
                        e.target.value = '';
                    }
                }
            });
        }
    },

    // ===== 구매취소 (2026-11-20) =====
    // 목록의 '구매취소' / '취소철회' 버튼. 실제 처리는 OrderCancelModule (js/modules/orderCancel.js)
    openOrderCancel(id) {
        const order = this.allOrders.find(o => o.id === id) || this.orders.find(o => o.id === id);
        if (!order) { window.Utils.showNotification('주문을 찾을 수 없습니다.', 'error'); return; }
        if (!window.OrderCancelModule) { window.Utils.showNotification('구매취소 모듈이 로드되지 않았습니다.', 'error'); return; }
        const after = async () => {
            // 집계·목록 캐시를 비워 다음 화면 진입 시 새로 읽게 한다
            if (window.OrderManagementModule) window.OrderManagementModule.allItems = [];
            if (window.ManufacturingCostsModule) window.ManufacturingCostsModule.allCosts = [];
            if (window.InventoryManagementModule) window.InventoryManagementModule.allItems = [];
            this.allOrders = [];
            await this.loadOrders(this.currentPage);
        };
        window.OrderCancelModule.openCancelModal(order, after);
    },

    async deleteOrder(id) {
        const target = this.allOrders.find(o => o.id === id);
        const linkedWarn = target?.linkedInventoryId
            ? `\n\n※ 구매취소로 재고(${target.linkedInventoryId})가 등록된 주문입니다. 주문을 지워도 재고는 남습니다. 먼저 '취소철회'를 권장합니다.`
            : '';
        if (!(await window.Utils.confirm('이 주문과 관련된 모든 데이터(제조원가, 주문관리)가 삭제됩니다. 계속하시겠습니까?' + linkedWarn))) return;

        const batch = window.firebaseDb.batch();
        const ordersCollection = window.firebaseDb.collection('sales').doc('orders').collection('items');

        // 1. 매출 주문 삭제
        batch.delete(ordersCollection.doc(id));

        // 2. 해당 orderId를 가진 제조원가/주문관리 항목 찾아서 삭제
        try {
            const snap = await ordersCollection.where('orderId', '==', id).get();
            snap.docs.forEach(doc => {
                batch.delete(doc.ref);
            });
        } catch (e) {
            console.error('Failed to find related data:', e);
        }

        await batch.commit();
        this.allOrders = [];
        this.loadOrders();
        window.Utils.showNotification('주문이 삭제되었습니다.', 'success');
    },

    updateOrderBulkDeleteBtn() {
        const table = document.querySelector('#ordersTable');
        const checkedCount = table?.querySelectorAll('tbody .row-checkbox:checked').length || 0;
        const buttonGroup = document.querySelector('#ordersContent .button-group');

        const mkBtn = (id, className, marginLeft = '8px') => {
            let btn = document.getElementById(id);
            if (!btn) {
                btn = document.createElement('button');
                btn.id = id;
                btn.className = `btn ${className}`;
                btn.style.marginLeft = marginLeft;
                if (buttonGroup) buttonGroup.appendChild(btn);
            }
            return btn;
        };

        if (checkedCount > 0) {
            const printOrderBtn = mkBtn('printOrderBtn', 'btn-success');
            printOrderBtn.textContent = `🖨️ 주문서 (${checkedCount})`;
            printOrderBtn.onclick = () => this.printOrders();

            const printValexBtn = mkBtn('printValexFormBtn', 'btn-success');
            printValexBtn.textContent = `📦 발렉스 (${checkedCount})`;
            printValexBtn.onclick = () => this.printValexForm();

            const printPostBtn = mkBtn('printPostOfficeFormBtn', 'btn-success');
            printPostBtn.textContent = `📮 우체국 (${checkedCount})`;
            printPostBtn.onclick = () => this.printPostOfficeForm();

            const shippingDocBtn = mkBtn('shippingDocOrderBtn', 'btn-secondary');
            shippingDocBtn.textContent = `📦 배송표 (${checkedCount})`;
            shippingDocBtn.onclick = () => this.generateShippingDocument();

            const warrantyCardBtn = mkBtn('warrantyCardBtn', 'btn-secondary');
            warrantyCardBtn.textContent = `🎁 게런티 카드 (${checkedCount})`;
            warrantyCardBtn.onclick = () => this.printWarrantyCards();

            const invoiceBtn = mkBtn('invoiceBtn', 'btn-secondary');
            invoiceBtn.textContent = `🧾 인보이스 (${checkedCount})`;
            invoiceBtn.onclick = () => this.printInvoice();

            const bulkDeleteBtn = mkBtn('bulkDeleteOrderBtn', 'btn-danger');
            bulkDeleteBtn.textContent = `🗑️ ${checkedCount}개 삭제`;
            bulkDeleteBtn.onclick = () => this.bulkDeleteOrders();
        } else {
            document.getElementById('printOrderBtn')?.remove();
            document.getElementById('printValexFormBtn')?.remove();
            document.getElementById('printPostOfficeFormBtn')?.remove();
            document.getElementById('shippingDocOrderBtn')?.remove();
            document.getElementById('warrantyCardBtn')?.remove();
            document.getElementById('invoiceBtn')?.remove();
            document.getElementById('bulkDeleteOrderBtn')?.remove();
        }
    },

    async bulkDeleteOrders() {
        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) return;
        const linkedCount = checkedIds.filter(id => this.allOrders.find(o => o.id === id)?.linkedInventoryId).length;
        const linkedWarn = linkedCount
            ? `\n\n※ 선택한 주문 중 ${linkedCount}건은 구매취소로 재고가 등록된 주문입니다. 주문을 지워도 재고는 남습니다.`
            : '';
        if (!(await window.Utils.confirm(`${checkedIds.length}개 주문과 관련된 모든 데이터(제조원가, 주문관리)가 삭제됩니다. 계속하시겠습니까?` + linkedWarn))) return;

        const batch = window.firebaseDb.batch();
        const ordersCollection = window.firebaseDb.collection('sales').doc('orders').collection('items');

        // 각 주문에 대해 삭제
        for (const id of checkedIds) {
            // 1. 매출 주문 삭제
            batch.delete(ordersCollection.doc(id));

            // 2. 해당 orderId를 가진 제조원가/주문관리 항목 찾아서 삭제
            try {
                const snap = await ordersCollection.where('orderId', '==', id).get();
                snap.docs.forEach(doc => {
                    batch.delete(doc.ref);
                });
            } catch (e) {
                console.error('Failed to find related data:', e);
            }
        }

        await batch.commit();
        this.allOrders = [];
        this.loadOrders();
        window.Utils.showNotification(`${checkedIds.length}개 주문이 삭제되었습니다.`, 'success');
    },

    /**
     * 템플릿 선택 모달 (간단한 confirm 방식)
     * @returns {Promise<string|null>} 선택된 templateId, 'builtin', 또는 null(취소)
     */
    _pickTemplate(templates) {
        return new Promise(resolve => {
            // 기존 모달 제거
            document.getElementById('_templatePickerModal')?.remove();

            const overlay = document.createElement('div');
            overlay.id = '_templatePickerModal';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;';

            const box = document.createElement('div');
            box.style.cssText = 'background:#fff;border-radius:8px;padding:24px;min-width:320px;max-width:480px;width:90%;';

            const close = (val) => { overlay.remove(); resolve(val); };

            box.innerHTML = `
                <h3 style="margin:0 0 12px;font-size:1.1em;">출력 양식 선택</h3>
                <p style="color:#6b7280;font-size:.85em;margin:0 0 16px;">사용할 Word 양식을 선택하거나 기본 양식을 사용하세요.</p>
                <div id="_templateList" style="display:flex;flex-direction:column;gap:8px;"></div>
                <div style="margin-top:16px;display:flex;gap:8px;justify-content:flex-end;">
                    <button id="_templateBuiltin" class="btn btn-outline" style="font-size:.9em;">📋 기본 양식 사용</button>
                    <button id="_templateCancel" class="btn btn-secondary" style="font-size:.9em;">취소</button>
                </div>
            `;

            const list = box.querySelector('#_templateList');
            templates.forEach(t => {
                const btn = document.createElement('button');
                btn.className = 'btn btn-primary';
                btn.style.cssText = 'text-align:left;';
                btn.innerHTML = `<strong>${t.name}</strong> <span style="font-weight:normal;color:#e0f2fe;font-size:.85em;">${t.purpose || ''}</span>`;
                btn.onclick = () => close(t.id);
                list.appendChild(btn);
            });

            box.querySelector('#_templateBuiltin').onclick = () => close('builtin');
            box.querySelector('#_templateCancel').onclick = () => close(null);
            overlay.addEventListener('click', e => { if (e.target === overlay) close(null); });

            overlay.appendChild(box);
            document.body.appendChild(overlay);
        });
    },

    /**
     * 업로드된 양식만 선택 (기본 양식 없음) - 인보이스 등에 사용
     * @returns {Promise<string|null>} 선택된 templateId, 또는 null(취소)
     */
    _pickTemplateOnly(templates) {
        return new Promise(resolve => {
            document.getElementById('_templateOnlyPickerModal')?.remove();

            const overlay = document.createElement('div');
            overlay.id = '_templateOnlyPickerModal';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;';

            const box = document.createElement('div');
            box.style.cssText = 'background:#fff;border-radius:8px;padding:24px;min-width:320px;max-width:480px;width:90%;';

            const close = (val) => { overlay.remove(); resolve(val); };

            box.innerHTML = `
                <h3 style="margin:0 0 12px;font-size:1.1em;">인보이스 양식 선택</h3>
                <div id="_templateOnlyList" style="display:flex;flex-direction:column;gap:8px;"></div>
                <div style="margin-top:16px;display:flex;gap:8px;justify-content:flex-end;">
                    <button id="_templateOnlyCancel" class="btn btn-secondary" style="font-size:.9em;">취소</button>
                </div>
            `;

            const list = box.querySelector('#_templateOnlyList');
            templates.forEach(t => {
                const btn = document.createElement('button');
                btn.className = 'btn btn-primary';
                btn.style.cssText = 'text-align:left;';
                btn.innerHTML = `<strong>${t.name}</strong>`;
                btn.onclick = () => close(t.id);
                list.appendChild(btn);
            });

            box.querySelector('#_templateOnlyCancel').onclick = () => close(null);
            overlay.addEventListener('click', e => { if (e.target === overlay) close(null); });

            overlay.appendChild(box);
            document.body.appendChild(overlay);
        });
    },

    _loadDocxLibrary() {
        return new Promise((resolve, reject) => {
            if (window.docx) return resolve(window.docx);
            const script = document.createElement('script');
            script.src = '/js/lib/docx.umd.js';
            script.onload = () => window.docx ? resolve(window.docx) : reject(new Error('docx 로드 실패'));
            script.onerror = () => reject(new Error('docx 스크립트 로드 실패'));
            document.head.appendChild(script);
        });
    },

    async generateShippingDocument() {
        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);
        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        const selectedOrders = this.allOrders.filter(o => checkedIds.includes(o.id));

        // 등록된 Word 양식이 있으면 선택지를 제공
        const templates = window.WordTemplateManager
            ? await window.WordTemplateManager.getTemplateList().catch(() => [])
            : [];

        if (templates.length > 0) {
            const chosen = await this._pickTemplate(templates);
            if (chosen === null) return; // 취소
            if (chosen !== 'builtin') {
                // 선택한 템플릿으로 일괄 생성
                await window.WordTemplateManager.generateBatchFromTemplate(chosen, selectedOrders);
                return;
            }
        }

        // 기본 내장 양식으로 생성
        let D;
        try {
            D = await this._loadDocxLibrary();
        } catch (e) {
            window.Utils.showNotification('Word 라이브러리 로드에 실패했습니다: ' + e.message, 'error');
            return;
        }

        const {
            Document, Paragraph, TextRun, Table, TableRow, TableCell,
            Packer, AlignmentType, BorderStyle, WidthType, ShadingType,
            VerticalAlign, convertInchesToTwip,
        } = D;

        const fmt = n => (parseFloat(n) || 0).toLocaleString('ko-KR');

        const border = (style = BorderStyle.SINGLE, size = 4, color = '999999') =>
            ({ style, size, color });
        const solidBorders = {
            top: border(), bottom: border(), left: border(), right: border(),
        };

        const p = (text, opts = {}) => new Paragraph({
            children: [new TextRun({ text: String(text ?? ''), size: opts.size ?? 20, bold: opts.bold, color: opts.color })],
            alignment: opts.align || AlignmentType.LEFT,
            spacing: { after: opts.spaceAfter ?? 60 },
        });

        const cell = (children, opts = {}) => new TableCell({
            children: Array.isArray(children) ? children : [children],
            borders: opts.borders ?? solidBorders,
            shading: opts.shading,
            columnSpan: opts.columnSpan,
            rowSpan: opts.rowSpan,
            verticalAlign: VerticalAlign.CENTER,
            width: opts.width,
            margins: { top: 60, bottom: 60, left: 120, right: 120 },
        });

        const shadeGray  = { type: ShadingType.SOLID, fill: 'F3F4F6' };
        const shadeBlue  = { type: ShadingType.SOLID, fill: 'EFF6FF' };

        // 각 주문을 하나의 배송표 섹션으로 생성
        const sections = [];
        for (let i = 0; i < selectedOrders.length; i++) {
            const o = selectedOrders[i];
            const isLast = i === selectedOrders.length - 1;

            const titlePara = new Paragraph({
                children: [new TextRun({ text: '배송표', bold: true, size: 40 })],
                alignment: AlignmentType.CENTER,
                spacing: { after: 200 },
            });

            const shippingTable = new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    // 헤더
                    new TableRow({
                        children: [
                            cell(p('항목', { bold: true }), { shading: shadeBlue, width: { size: 25, type: WidthType.PERCENTAGE } }),
                            cell(p('내용', { bold: true }), { shading: shadeBlue, width: { size: 75, type: WidthType.PERCENTAGE } }),
                        ],
                    }),
                    new TableRow({ children: [
                        cell(p('주문번호', { bold: true }), { shading: shadeGray }),
                        cell(p(o.orderNumber || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('상품명', { bold: true }), { shading: shadeGray }),
                        cell(p(o.productName || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('옵션명', { bold: true }), { shading: shadeGray }),
                        cell(p(o.optionName || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('수령인', { bold: true }), { shading: shadeGray }),
                        cell(p(o.recipient || o.customerName || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('연락처', { bold: true }), { shading: shadeGray }),
                        cell(p(o.phone || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('우편번호', { bold: true }), { shading: shadeGray }),
                        cell(p(o.postalCode || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('주소', { bold: true }), { shading: shadeGray }),
                        cell(p(o.address || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('주소상세', { bold: true }), { shading: shadeGray }),
                        cell(p(o.addressDetail || '')),
                    ]}),
                    new TableRow({ children: [
                        cell(p('주문금액', { bold: true }), { shading: shadeGray }),
                        cell(p(`${fmt(o.orderAmount)} 원`)),
                    ]}),
                    new TableRow({ children: [
                        cell(p('기타', { bold: true }), { shading: shadeGray }),
                        cell(p(o.remark || '')),
                    ]}),
                ],
            });

            const children = [titlePara, shippingTable];
            if (!isLast) {
                children.push(new Paragraph({ children: [], pageBreakBefore: true }));
            }

            sections.push({ children, isLast });
        }

        // 페이지 나누기: 마지막 섹션 제외하고 각 섹션 뒤에 pageBreak 삽입
        const allChildren = [];
        sections.forEach(({ children, isLast }) => {
            allChildren.push(...children);
        });

        const doc = new Document({
            sections: [{
                properties: {
                    page: {
                        margin: {
                            top:    convertInchesToTwip(0.8),
                            right:  convertInchesToTwip(0.8),
                            bottom: convertInchesToTwip(0.8),
                            left:   convertInchesToTwip(0.8),
                        },
                    },
                },
                children: allChildren,
            }],
        });

        try {
            const blob = await Packer.toBlob(doc);
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href     = url;
            a.download = `배송표_${selectedOrders.length}건_${new Date().toLocaleDateString('ko-KR').replace(/\. /g, '-').replace('.', '')}.docx`;
            a.click();
            URL.revokeObjectURL(url);
            window.Utils.showNotification('배송표가 다운로드되었습니다.', 'success');
        } catch (err) {
            console.error('[generateShippingDocument]', err);
            window.Utils.showNotification('배송표 생성에 실패했습니다: ' + err.message, 'error');
        }
    },

    // CSV - 매출표 (날짜 등 복잡한 타입 제외하고 text 기반으로 처리)
    downloadOrderCsvTemplate() {
        window.Utils.downloadCsvTemplate(this.ORDER_FIELDS, '매출표_양식.csv');
    },

    downloadOrderCsvData() {
        const STATUS_KEYS = ['stoneRequested','workshopRequested','productionComplete','shippingReady','delivered'];
        const rows = this.orders.map(o => {
            const row = { ...o };
            if (row.orderDate?.toDate) {
                row.orderDate = row.orderDate.toDate().toLocaleDateString('ko-KR');
            }
            STATUS_KEYS.forEach(k => { row[k] = row[k] === true ? 'Y' : 'N'; });
            if (window.InstallmentCommission) row.installmentMonths = window.InstallmentCommission.csvValue(o);
            this._formatCancelCsvRow(row);
            return row;
        });
        window.Utils.downloadCsvData([...this.ORDER_FIELDS, ...this.CANCEL_CSV_FIELDS], rows, '매출표.csv');
    },

    openOrderCsvUpload() {
        window.Utils.openCsvUploadModal(this.ORDER_FIELDS, async (rows) => {
            const batch = window.firebaseDb.batch();
            rows.forEach(row => {
                const ref = window.firebaseDb
                    .collection('sales').doc('orders').collection('items').doc();
                if (row.orderDate) {
                    const d = new Date(row.orderDate);
                    row.orderDate = isNaN(d) ? null : firebase.firestore.Timestamp.fromDate(d);
                }
                // 수수료율 칸이 비어 있으면 채널·개월수별 기본값 (숫자 변환 전에 판단). 값이 있거나 '기타'인 기존 데이터는 그대로
                if (window.InstallmentCommission) window.InstallmentCommission.applyToCsvRow(row, window.InstallmentCommission.cachedRates());
                else delete row.installmentMonths;
                ['orderAmount','salesAmount','commissionRate'].forEach(k => {
                    if (row[k] !== undefined) row[k] = parseFloat(String(row[k]).replace(/,/g, '')) || 0;
                });
                // 대시보드 조회용: 열이 없거나 N 이어도 false 로 저장
                row.delivered = /^(y|yes|true|1)$/i.test(String(row.delivered ?? '').trim());
                // 화면 계산 전용(computed) 열은 저장하지 않는다
                this.ORDER_FIELDS.filter(f => f.type === 'computed').forEach(f => { delete row[f.key]; });
                batch.set(ref, { ...row, createdAt: new Date(), updatedAt: new Date() });
            });
            await batch.commit();
            alert(`${rows.length}개 주문이 저장되었습니다.`);
            this.loadOrders();
        });
    },

    // 통합 CSV - 매출표 + 제조원가 + 주문관리 (하나의 파일로 업로드)
    downloadIntegratedCsvTemplate() {
        // separator 필드는 제외하고 다운로드
        const fields = this.INTEGRATED_CSV_FIELDS.filter(f => !f.key.startsWith('separator'));
        window.Utils.downloadCsvTemplate(fields, '통합_양식.csv');
    },

    downloadIntegratedCsvData() {
        const fields = this.INTEGRATED_CSV_FIELDS.filter(f => !f.key.startsWith('separator'));
        const rows = this.orders.map(o => {
            const row = { ...o };
            // 날짜 포맷팅
            ['orderDate', 'stoneRequestDate', 'stoneCertificationDate', 'workshopRequestDate',
             'workshopDeliveryDate', 'completionDate', 'shippingReadyDate'].forEach(k => {
                if (row[k]?.toDate) {
                    row[k] = row[k].toDate().toLocaleDateString('ko-KR');
                }
            });
            // boolean → Y/N 변환 (입력완료 + 상태 필드)
            ['inputCompleted', 'stoneRequested', 'workshopRequested', 'productionComplete', 'shippingReady', 'delivered'].forEach(k => {
                row[k] = row[k] === true ? 'Y' : 'N';
            });
            if (window.InstallmentCommission) row.installmentMonths = window.InstallmentCommission.csvValue(o);
            this._formatCancelCsvRow(row);
            return row;
        });
        window.Utils.downloadCsvData(fields, rows, '통합.csv');
    },

    // CSV 내보내기용 구매취소 열 정리 (취소일 YYYY-MM-DD, 구매취소 Y/N)
    _formatCancelCsvRow(row) {
        row.canceled = row.canceled === true ? 'Y' : 'N';
        if (Array.isArray(row.cancelRecoveredStones)) {
            row.cancelRecoveredStones = row.cancelRecoveredStones.length ? JSON.stringify(row.cancelRecoveredStones) : '';
        }
        if (Array.isArray(row.linkedStoneInventoryIds)) row.linkedStoneInventoryIds = row.linkedStoneInventoryIds.join(';');
        if (row.canceledAt) {
            row.canceledAt = window.OrderCancelModule
                ? window.OrderCancelModule.kstDateStr(row.canceledAt)
                : (row.canceledAt.toDate ? row.canceledAt.toDate().toLocaleDateString('ko-KR') : row.canceledAt);
        }
        return row;
    },

    // 통합 CSV 업로드: 구매취소 열 파싱. 'Y'가 아니면 취소 필드를 저장하지 않는다.
    _parseCancelCsvRow(row) {
        const isY = ['Y','y','YES','yes','TRUE','true','1'].includes(String(row.canceled ?? '').trim());
        if (!isY) {
            this.CANCEL_CSV_FIELDS.forEach(f => { delete row[f.key]; });
            return row;
        }
        row.canceled = true;
        if (row.canceledAt) {
            const raw = String(row.canceledAt).trim();
            const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00+09:00`) : new Date(raw);
            row.canceledAt = isNaN(d) ? null : firebase.firestore.Timestamp.fromDate(d);
        }
        ['refundAmount', 'cancelLoss', 'penaltyAmount', 'cancelSpentCost', 'cancelRecoveredCost',
         'cancelRecoveredGoldG', 'cancelRecoveredGoldValue'].forEach(k => {
            if (row[k] !== undefined) row[k] = parseFloat(String(row[k]).replace(/,/g, '')) || 0;
        });
        if (row.linkedInventoryId === '') row.linkedInventoryId = null;
        if (row.linkedRecoveredGoldId === '') row.linkedRecoveredGoldId = null;
        if (row.linkedStoneInventoryIds !== undefined) {
            row.linkedStoneInventoryIds = String(row.linkedStoneInventoryIds || '').split(';').map(x => x.trim()).filter(Boolean);
        }
        if (row.cancelRecoveredStones !== undefined) {
            try {
                const arr = String(row.cancelRecoveredStones || '').trim() ? JSON.parse(row.cancelRecoveredStones) : [];
                row.cancelRecoveredStones = Array.isArray(arr) ? arr : [];
            } catch (e) {
                row.cancelRecoveredStones = [];
            }
        }
        return row;
    },

    openIntegratedCsvUpload() {
        const fields = this.INTEGRATED_CSV_FIELDS.filter(f => !f.key.startsWith('separator'));

        // 추가/교체 선택 다이얼로그
        const choiceWrapper = document.createElement('div');
        choiceWrapper.setAttribute('data-modal', '');
        choiceWrapper.innerHTML = `
            <div class="modal-overlay" style="z-index:10000;">
                <div class="modal-content" style="max-width:420px;">
                    <div class="modal-header">
                        <h3>통합 CSV 업로드 방식 선택</h3>
                    </div>
                    <div style="padding:20px 24px;">
                        <p style="margin-bottom:16px;color:#374151;">기존 데이터를 어떻게 처리할까요?</p>
                        <div style="display:flex;flex-direction:column;gap:12px;">
                            <button id="csvModeAppend" class="btn btn-primary" style="padding:14px;font-size:1rem;">
                                ➕ 추가 — 기존 데이터 유지 후 새 항목 추가
                            </button>
                            <button id="csvModeReplace" class="btn btn-danger" style="padding:14px;font-size:1rem;">
                                🔄 교체 — 기존 데이터 전체 삭제 후 새 항목으로 교체
                            </button>
                            <button id="csvModeCancel" class="btn btn-secondary" style="padding:10px;">취소</button>
                        </div>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(choiceWrapper);

        const cleanup = () => choiceWrapper.remove();

        choiceWrapper.querySelector('#csvModeCancel').addEventListener('click', cleanup);
        choiceWrapper.querySelector('.modal-overlay').addEventListener('click', e => {
            if (e.target.classList.contains('modal-overlay')) cleanup();
        });

        const startUpload = (replaceMode) => {
            cleanup();
            window.Utils.openCsvUploadModal(fields, async (rows) => {
                try {
                    const col = window.firebaseDb.collection('sales').doc('orders').collection('items');

                    // 교체 모드: 기존 전체 삭제
                    if (replaceMode) {
                        const existing = await col.get();
                        const delBatches = [];
                        let delBatch = window.firebaseDb.batch();
                        let count = 0;
                        existing.docs.forEach(doc => {
                            delBatch.delete(doc.ref);
                            count++;
                            if (count % 500 === 0) {
                                delBatches.push(delBatch.commit());
                                delBatch = window.firebaseDb.batch();
                            }
                        });
                        if (count % 500 !== 0) delBatches.push(delBatch.commit());
                        await Promise.all(delBatches);
                    }

                    // 새 데이터 저장 (500개씩 배치 분할)
                    const addBatches = [];
                    let addBatch = window.firebaseDb.batch();
                    rows.forEach((row, idx) => {
                        const ref = col.doc();

                        ['orderDate', 'stoneRequestDate', 'stoneCertificationDate', 'workshopRequestDate',
                         'workshopDeliveryDate', 'completionDate', 'shippingReadyDate'].forEach(k => {
                            if (row[k]) {
                                const d = new Date(row[k]);
                                row[k] = isNaN(d) ? null : firebase.firestore.Timestamp.fromDate(d);
                            }
                        });

                        // 수수료율 칸이 비어 있으면 채널·개월수별 기본값 (숫자 변환 전에 판단). 값이 있거나 '기타'인 기존 데이터는 그대로
                        if (window.InstallmentCommission) window.InstallmentCommission.applyToCsvRow(row, window.InstallmentCommission.cachedRates());
                        else delete row.installmentMonths;

                        ['orderAmount','salesAmount','commissionRate','productWeight','stoneWeight',
                         'goldWeight14k','goldWeightPure','goldMarketPrice','goldValue_auto','settingCost','laborCost',
                         'platingCost','stoneCostManual','stoneCostRef','otherCost','manufacturingCost'].forEach(k => {
                            if (row[k] !== undefined) row[k] = parseFloat(String(row[k]).replace(/,/g, '')) || 0;
                        });

                        if (row.goldValue !== undefined) {
                            const rawGoldValue = String(row.goldValue).replace(/,/g, '').trim();
                            row.goldValue = rawGoldValue === '' ? '' : (parseFloat(rawGoldValue) || 0);
                        }

                        for (let i = 1; i <= 10; i++) {
                            if (row[`stoneQty${i}`]) row[`stoneQty${i}`] = parseFloat(String(row[`stoneQty${i}`]).replace(/,/g, '')) || 0;
                            if (row[`stonePrice${i}`]) row[`stonePrice${i}`] = parseFloat(String(row[`stonePrice${i}`]).replace(/,/g, '')) || 0;
                        }

                        const toBool = v => ['Y','y','YES','yes','TRUE','true','1'].includes(String(v ?? '').trim()) || v === true;
                        ['stoneRequested','workshopRequested','productionComplete','shippingReady','delivered'].forEach(k => {
                            row[k] = toBool(row[k]);
                        });
                        row['inputCompleted'] = toBool(row['inputCompleted']);
                        this._parseCancelCsvRow(row);
                        // 화면 계산 전용(computed) 열은 저장하지 않는다
                        this.ORDER_FIELDS.filter(f => f.type === 'computed').forEach(f => { delete row[f.key]; });

                        addBatch.set(ref, { ...row, createdAt: new Date(), updatedAt: new Date() });
                        if ((idx + 1) % 500 === 0) {
                            addBatches.push(addBatch.commit());
                            addBatch = window.firebaseDb.batch();
                        }
                    });
                    if (rows.length % 500 !== 0) addBatches.push(addBatch.commit());
                    await Promise.all(addBatches);

                    const modeLabel = replaceMode ? '교체' : '추가';
                    window.Utils.showNotification(`${rows.length}개 항목 ${modeLabel} 완료(매출+제조원가+주문관리)`, 'success');
                    this.allOrders = [];
                    if (window.ManufacturingCostsModule) window.ManufacturingCostsModule.allCosts = [];
                    this.loadOrders();
                } catch (err) {
                    console.error('[IntegratedCSV] 업로드 실패:', err);
                    window.Utils.showNotification(`업로드 실패: ${err.message}`, 'error');
                }
            });
        };

        choiceWrapper.querySelector('#csvModeAppend').addEventListener('click', () => startUpload(false));
        choiceWrapper.querySelector('#csvModeReplace').addEventListener('click', async () => {
            const ok = await window.Utils.confirm('기존 데이터를 모두 삭제하고 CSV 파일로 교체합니다. 계속하시겠습니까?');
            if (ok) startUpload(true);
        });
    },


    openOrderRequiredSettings() {
        window.Utils.openRequiredFieldsModal('orders', this.ORDER_FIELDS);
    },

    openStatusForm(orderId) {
        const order = this.orders.find(o => o.id === orderId);
        if (!order) return;
        if (window.OrderManagementModule) {
            window.OrderManagementModule.showForm(orderId, order, () => {
                this.allOrders = [];
                this.loadOrders();
            });
        }
    },

    // ===== A/S(수선) 이력 =====
    // 저장 위치: sales/orders/items/{orderId}/asRecords/{recordId}
    // 주문 문서에는 목록 표시용 요약(asCount, asOpenCount, lastAsStatus, lastAsRequestDate)만 갱신한다.

    AS_STATUS_OPTIONS: ['접수', '진행중', '완료'],
    AS_SHIPPING_BEARER_OPTIONS: ['없음', '고객', '회사'],

    _asCollection(orderId) {
        return window.firebaseDb.collection('sales').doc('orders')
            .collection('items').doc(orderId).collection('asRecords');
    },

    _escAs(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    _todayAsDate() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },

    // 완료일이 있으면 무조건 '완료', 없는데 '완료'로 선택했으면 '진행중'으로 되돌린다.
    _resolveAsStatus(status, completedDate) {
        if (completedDate) return '완료';
        return status === '접수' ? '접수' : '진행중';
    },

    _renderAsButton(order) {
        const count = Number(order.asCount) || 0;
        const openCount = Number(order.asOpenCount) || 0;
        if (count === 0) {
            return `<button class="btn btn-sm btn-outline" data-action="openAsHistory" data-id="${order.id}">A/S</button>`;
        }
        // 진행 중인 수선이 있으면 강조 색상으로 표시
        const style = openCount > 0
            ? 'background:#fef3c7;color:#b45309;border-color:#f59e0b;'
            : 'background:#f3f4f6;color:#374151;border-color:#9ca3af;';
        const title = openCount > 0 ? `A/S ${count}건 (진행중 ${openCount}건)` : `A/S ${count}건 (모두 완료)`;
        return `<button class="btn btn-sm btn-outline" style="${style}" title="${title}"
                    data-action="openAsHistory" data-id="${order.id}">A/S(${count})</button>`;
    },

    async _loadAsRecords(orderId) {
        const snap = await this._asCollection(orderId).get();
        const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        // 시계열: 요청일 오름차순, 같은 날이면 등록순
        records.sort((a, b) => {
            const byDate = String(a.requestDate || '').localeCompare(String(b.requestDate || ''));
            if (byDate !== 0) return byDate;
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
            return ta - tb;
        });
        return records;
    },

    // 하위 컬렉션 기준으로 주문 문서의 요약 필드를 다시 계산해 저장
    async _syncAsSummary(orderId, records) {
        const last = records[records.length - 1] || null;
        const summary = {
            asCount: records.length,
            asOpenCount: records.filter(r => r.status !== '완료').length,
            lastAsStatus: last ? last.status : null,
            lastAsRequestDate: last ? last.requestDate : null,
            asUpdatedAt: new Date(),
        };
        await window.firebaseDb.collection('sales').doc('orders')
            .collection('items').doc(orderId).update(summary);
        [this.allOrders, this.orders, this.filteredOrders].forEach(list => {
            const target = (list || []).find(o => o.id === orderId);
            if (target) Object.assign(target, summary);
        });
        // 매출표 버튼의 건수 표시만 갱신
        const btn = document.querySelector(`#ordersTable button[data-action="openAsHistory"][data-id="${orderId}"]`);
        const order = this.orders.find(o => o.id === orderId);
        if (btn && order) btn.outerHTML = this._renderAsButton(order);
    },

    _formatAsOrderDate(val) {
        if (!val) return '-';
        const d = val.toDate ? val.toDate() : new Date(val);
        return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('ko-KR');
    },

    _renderAsTimeline(records) {
        if (records.length === 0) {
            return '<div style="padding:16px;text-align:center;color:#9ca3af;font-size:0.85rem;">등록된 A/S 이력이 없습니다.</div>';
        }
        const statusColor = { '접수': '#6b7280', '진행중': '#d97706', '완료': '#059669' };
        return records.map((r, idx) => {
            const color = statusColor[r.status] || '#6b7280';
            const extra = Number(r.extraCharge) || 0;
            const fee = Number(r.shippingFee) || 0;
            const bearer = r.shippingFeeBearer || '없음';
            const feeText = bearer === '없음'
                ? '없음'
                : `${this._escAs(bearer)} 부담${fee ? ` (${window.Utils.formatNumber(fee)}원)` : ''}`;
            return `
                <div class="as-record" data-record-id="${r.id}"
                    style="position:relative;padding:10px 12px 10px 20px;margin-left:8px;border-left:2px solid ${color};">
                    <span style="position:absolute;left:-7px;top:14px;width:12px;height:12px;border-radius:50%;background:${color};"></span>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <div style="font-weight:600;">
                            ${idx + 1}회차
                            <span style="margin-left:6px;padding:1px 8px;border-radius:10px;font-size:0.75rem;color:#fff;background:${color};">${this._escAs(r.status)}</span>
                            <span style="margin-left:6px;font-weight:400;color:#374151;font-size:0.85rem;">
                                ${this._escAs(r.requestDate || '-')} → ${r.completedDate ? this._escAs(r.completedDate) : '<span style="color:#d97706;">미완료</span>'}
                            </span>
                        </div>
                        <div>
                            <button type="button" class="btn btn-sm btn-outline" data-as-edit="${r.id}">수정</button>
                            <button type="button" class="btn btn-sm btn-danger" data-as-delete="${r.id}">삭제</button>
                        </div>
                    </div>
                    <div style="margin-top:6px;font-size:0.875rem;white-space:pre-wrap;">${this._escAs(r.repairContent || '-')}</div>
                    <div style="margin-top:4px;font-size:0.8rem;color:#6b7280;">
                        추가금 ${extra ? `${window.Utils.formatNumber(extra)}원` : '없음'} · 배송비 ${feeText}
                        ${r.memo ? ` · 메모: ${this._escAs(r.memo)}` : ''}
                    </div>
                </div>`;
        }).join('');
    },

    _renderAsForm(record = null) {
        const r = record || {};
        const statusOpts = this.AS_STATUS_OPTIONS.map(s =>
            `<option value="${s}" ${(r.status || '접수') === s ? 'selected' : ''}>${s}</option>`).join('');
        const bearerOpts = this.AS_SHIPPING_BEARER_OPTIONS.map(s =>
            `<option value="${s}" ${(r.shippingFeeBearer || '없음') === s ? 'selected' : ''}>${s === '없음' ? '없음' : `${s} 부담`}</option>`).join('');
        return `
            <div class="as-form" style="margin-top:16px;padding:12px;border:1px solid #e5e7eb;border-radius:8px;background:#fafafa;">
                <div style="font-weight:600;margin-bottom:10px;">${record ? 'A/S 기록 수정' : '새 A/S 기록 추가'}</div>
                <input type="hidden" name="asRecordId" value="${record ? record.id : ''}">
                <div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px;">
                    <div class="form-group">
                        <label>요청일 *</label>
                        <input type="date" name="asRequestDate" value="${this._escAs(r.requestDate || this._todayAsDate())}">
                    </div>
                    <div class="form-group">
                        <label>수선완료일</label>
                        <input type="date" name="asCompletedDate" value="${this._escAs(r.completedDate || '')}">
                    </div>
                    <div class="form-group">
                        <label>상태</label>
                        <select name="asStatus">${statusOpts}</select>
                    </div>
                    <div class="form-group">
                        <label>추가금(원)</label>
                        <input type="number" name="asExtraCharge" min="0" step="1000" value="${Number(r.extraCharge) || ''}" placeholder="0">
                    </div>
                    <div class="form-group">
                        <label>배송비 부담</label>
                        <select name="asShippingFeeBearer">${bearerOpts}</select>
                    </div>
                    <div class="form-group">
                        <label>배송비(원)</label>
                        <input type="number" name="asShippingFee" min="0" step="500" value="${Number(r.shippingFee) || ''}" placeholder="0">
                    </div>
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                    <label>수선 내용 *</label>
                    <textarea name="asRepairContent" rows="3" placeholder="예: 반지 사이즈 12호 → 13호 조정, 스톤 재세팅">${this._escAs(r.repairContent || '')}</textarea>
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                    <label>메모</label>
                    <input type="text" name="asMemo" value="${this._escAs(r.memo || '')}" placeholder="택배 송장번호, 고객 요청사항 등">
                </div>
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                    ${record ? '<button type="button" class="btn btn-secondary" data-as-cancel>수정 취소</button>' : ''}
                    <button type="button" class="btn btn-primary" data-as-save>${record ? '수정 저장' : '기록 추가'}</button>
                </div>
            </div>`;
    },

    async openAsHistory(orderId) {
        const order = this.orders.find(o => o.id === orderId) || this.allOrders.find(o => o.id === orderId);
        if (!order) return;

        const body = `
            <div style="padding:10px 12px;margin-bottom:12px;background:#f9fafb;border-radius:8px;font-size:0.875rem;display:flex;gap:18px;flex-wrap:wrap;">
                <div><span style="color:#6b7280;">고객명</span> <strong>${this._escAs(order.customerName || '-')}</strong></div>
                <div><span style="color:#6b7280;">제품명</span> <strong>${this._escAs(order.productName || '-')}</strong></div>
                <div><span style="color:#6b7280;">주문일</span> <strong>${this._formatAsOrderDate(order.orderDate)}</strong></div>
                ${order.orderNumber ? `<div><span style="color:#6b7280;">주문번호</span> ${this._escAs(order.orderNumber)}</div>` : ''}
            </div>
            <div style="font-weight:600;margin-bottom:6px;">A/S 이력 <span class="as-count" style="color:#6b7280;font-weight:400;"></span></div>
            <div class="as-timeline" style="max-height:340px;overflow-y:auto;padding:4px 0;">
                <div style="padding:16px;text-align:center;color:#9ca3af;">불러오는 중...</div>
            </div>
            <div class="as-form-slot"></div>`;

        const wrapper = window.Utils.openModal('🔧 A/S 이력', body);
        const content = wrapper.querySelector('.modal-content');
        if (content) {
            content.style.maxWidth = '820px';
            content.style.width = '94vw';
        }
        // 모달 바디가 <form> 안에 있으므로 Enter 키로 인한 페이지 새로고침 방지
        wrapper.querySelector('#modalForm')?.addEventListener('submit', e => e.preventDefault());

        let records = [];
        const timelineEl = wrapper.querySelector('.as-timeline');
        const formSlot = wrapper.querySelector('.as-form-slot');
        const countEl = wrapper.querySelector('.as-count');

        const render = (editing = null) => {
            timelineEl.innerHTML = this._renderAsTimeline(records);
            countEl.textContent = records.length ? `(${records.length}건)` : '';
            formSlot.innerHTML = this._renderAsForm(editing);
            // 완료일 입력 시 상태를 자동으로 '완료'로 맞춘다
            const completedInput = formSlot.querySelector('[name="asCompletedDate"]');
            const statusSelect = formSlot.querySelector('[name="asStatus"]');
            completedInput.addEventListener('change', () => {
                statusSelect.value = this._resolveAsStatus(statusSelect.value, completedInput.value);
            });
        };

        const reload = async (editing = null) => {
            records = await this._loadAsRecords(orderId);
            render(editing);
        };

        try {
            await reload();
        } catch (err) {
            console.error('[SalesManagement] A/S 이력 조회 실패:', err);
            timelineEl.innerHTML = `<div style="padding:16px;color:#dc2626;">A/S 이력을 불러오지 못했습니다: ${this._escAs(err?.message || err)}</div>`;
            return;
        }

        wrapper.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('[data-as-edit]');
            const deleteBtn = e.target.closest('[data-as-delete]');
            const saveBtn = e.target.closest('[data-as-save]');
            const cancelBtn = e.target.closest('[data-as-cancel]');

            if (editBtn) {
                const rec = records.find(r => r.id === editBtn.dataset.asEdit);
                if (rec) {
                    render(rec);
                    formSlot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                return;
            }

            if (cancelBtn) {
                render();
                return;
            }

            if (deleteBtn) {
                const idx = records.findIndex(r => r.id === deleteBtn.dataset.asDelete);
                if (idx < 0) return;
                const ok = await window.Utils.confirm(`${idx + 1}회차 A/S 기록을 삭제하시겠습니까?<br>삭제 후에는 복구할 수 없습니다.`);
                if (!ok) return;
                try {
                    await this._asCollection(orderId).doc(records[idx].id).delete();
                    await reload();
                    await this._syncAsSummary(orderId, records);
                    window.Utils.showNotification('A/S 기록을 삭제했습니다.', 'success');
                } catch (err) {
                    console.error('[SalesManagement] A/S 삭제 실패:', err);
                    window.Utils.showNotification('A/S 삭제 실패: ' + (err?.message || err), 'error', 6000);
                }
                return;
            }

            if (saveBtn) {
                const get = name => formSlot.querySelector(`[name="${name}"]`)?.value ?? '';
                const recordId = get('asRecordId');
                const requestDate = get('asRequestDate');
                const completedDate = get('asCompletedDate');
                const repairContent = get('asRepairContent').trim();

                if (!requestDate) {
                    window.Utils.showNotification('요청일을 입력해주세요.', 'error');
                    return;
                }
                if (!repairContent) {
                    window.Utils.showNotification('수선 내용을 입력해주세요.', 'error');
                    return;
                }
                if (completedDate && completedDate < requestDate) {
                    window.Utils.showNotification('수선완료일이 요청일보다 빠릅니다.', 'error');
                    return;
                }

                const shippingFeeBearer = get('asShippingFeeBearer') || '없음';
                const data = {
                    requestDate,
                    completedDate: completedDate || null,
                    status: this._resolveAsStatus(get('asStatus'), completedDate),
                    repairContent,
                    extraCharge: Number(get('asExtraCharge')) || 0,
                    shippingFeeBearer,
                    shippingFee: shippingFeeBearer === '없음' ? 0 : (Number(get('asShippingFee')) || 0),
                    memo: get('asMemo').trim(),
                    updatedAt: new Date(),
                };

                saveBtn.disabled = true;
                saveBtn.textContent = '저장 중...';
                try {
                    if (recordId) {
                        await this._asCollection(orderId).doc(recordId).update(data);
                    } else {
                        await this._asCollection(orderId).add({
                            ...data,
                            createdAt: new Date(),
                            createdBy: window.firebaseAuth?.currentUser?.email || '',
                        });
                    }
                    await reload();
                    await this._syncAsSummary(orderId, records);
                    window.Utils.showNotification(recordId ? 'A/S 기록을 수정했습니다.' : 'A/S 기록을 추가했습니다.', 'success');
                } catch (err) {
                    console.error('[SalesManagement] A/S 저장 실패:', err);
                    window.Utils.showNotification('A/S 저장 실패: ' + (err?.message || err), 'error', 6000);
                    if (saveBtn.isConnected) {
                        saveBtn.disabled = false;
                        saveBtn.textContent = recordId ? '수정 저장' : '기록 추가';
                    }
                }
            }
        });
    },

    // ===== 첨부이미지 보기 =====
    // 저장 형식 (모두 지원): {path, url} — url 이 비공개 GCS(new_erp) 또는 Firebase Storage / 문자열 path — 위치가 기록되지 않음
    GCS_IMAGE_PREFIX: 'https://storage.googleapis.com/new_erp/',
    SIGNED_URL_MS: 14 * 60 * 1000, // 서명 주소는 15분 유효

    /** 주문의 해당 종류 이미지 전부 → [{path, url}] */
    _orderImageEntries(order, imageType) {
        const val = order?.images?.[imageType];
        return (Array.isArray(val) ? val : [val]).map(v => {
            const raw = typeof v === 'string' ? (/^https?:\/\//i.test(v) ? { url: v } : { path: v }) : (v || {});
            const url = /^https?:\/\//i.test(raw.url || '') ? raw.url : '';
            const path = String(raw.path || '') || (url.startsWith(this.GCS_IMAGE_PREFIX) ? url.slice(this.GCS_IMAGE_PREFIX.length) : '');
            return { path, url };
        }).filter(v => v.path || v.url);
    },

    async _signedImageUrl(path) {
        const token = await window.firebaseAuth.currentUser?.getIdToken();
        if (!token) throw new Error('로그인이 만료되었습니다. 다시 로그인해주세요.');
        let res;
        try {
            res = await fetch(`/api/signed-url?path=${encodeURIComponent(path)}`, { headers: { 'Authorization': `Bearer ${token}` } });
        } catch (e) {
            throw new Error('네트워크 오류로 이미지를 불러오지 못했습니다.');
        }
        if (res.status === 401) throw new Error('로그인이 만료되었습니다. 다시 로그인해주세요.');
        const url = res.ok ? (await res.json()).url : '';
        if (!url) throw new Error(`이미지 주소를 받지 못했습니다. (${res.status})`);
        return url;
    },

    /** 이미지 주소를 받을 방법 목록 (앞에서부터 시도). GCS 는 비공개라 저장된 url 대신 서명 주소를 쓴다 */
    _imageUrlSources({ path, url }) {
        const signed = () => this._signedImageUrl(path);
        const firebase = () => window.firebaseStorage.ref(path).getDownloadURL();
        if (url && !url.startsWith(this.GCS_IMAGE_PREFIX)) return [() => url];
        return url ? [signed] : [signed, firebase];
    },

    _showImage(img, url) {
        return new Promise((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('load'));
            img.src = url;
        });
    },

    /** img 에 이미지를 띄우고 주소를 돌려준다. 실패하면 이유가 담긴 오류 (주소라도 받았으면 err.url) */
    async _loadOrderImage(entry, img) {
        let url = '';
        for (const source of this._imageUrlSources(entry)) {
            let next;
            try {
                next = await source();
            } catch (e) {
                if (!String(e?.code || '').startsWith('storage/')) throw e;   // 로그인·네트워크·서버 오류
                if (e.code !== 'storage/object-not-found') throw new Error(`이미지를 불러오지 못했습니다. (${e.code})`);
                continue;
            }
            url = next;
            try {
                await this._showImage(img, url);
                return url;
            } catch (e) { /* 다음 저장소에서 다시 시도 */ }
        }
        if (!entry.url.startsWith(this.GCS_IMAGE_PREFIX) && await this._firebaseFileSize(entry.path) === 0) {
            throw new Error('저장된 파일이 비어 있습니다(0바이트). 원본을 다시 첨부해주세요.');
        }
        const err = new Error('파일이 없거나 화면에 표시할 수 없는 형식입니다.');
        err.url = url;
        throw err;
    },

    async _firebaseFileSize(path) {
        try {
            return Number((await window.firebaseStorage.ref(path).getMetadata()).size);
        } catch (e) {
            return null;
        }
    },

    async viewOrderImage(orderId, imageType) {
        const order = this.orders.find(o => o.id === orderId) || this.allOrders.find(o => o.id === orderId);
        this._openOrderImages(order, imageType);
    },

    /** 해당 종류 이미지를 모두 화면 안 창에 표시. 새 탭은 실제 링크라 팝업 차단에 걸리지 않는다 */
    _openOrderImages(order, imageType) {
        const label = window.OrderManagementModule?.IMAGE_TYPES?.find(t => t.key === imageType)?.label || '첨부 이미지';
        const entries = this._orderImageEntries(order, imageType);
        if (!entries.length) {
            window.Utils.showNotification(`${label} 이미지가 없습니다.`, 'error');
            return;
        }
        const wrapper = window.Utils.openModal(`${label} (${entries.length}장)`, `
            <p style="font-size:12px;color:#6b7280;margin:0 0 10px;">사진을 누르면 크게 보입니다.</p>
            <div class="order-image-list" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px;">
                ${entries.map((_, i) => `
                    <div class="order-image-item" style="min-width:0;border:1px solid #e5e7eb;border-radius:6px;padding:8px;">
                        <img alt="${label} ${i + 1}" style="display:none;width:100%;max-height:320px;object-fit:contain;cursor:zoom-in;">
                        <p class="order-image-status" style="font-size:13px;color:#6b7280;margin:8px 0;word-break:keep-all;">불러오는 중...</p>
                        <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;">
                            <span>${i + 1} / ${entries.length}</span>
                            <a target="_blank" rel="noopener noreferrer" style="display:none;padding:8px 0;">새 탭에서 열기</a>
                        </div>
                    </div>`).join('')}
            </div>`);
        const content = wrapper.querySelector('.modal-content');
        if (content && entries.length > 1) content.style.maxWidth = '960px';

        wrapper.querySelectorAll('.order-image-item').forEach((box, i) => {
            const img = box.querySelector('img');
            const status = box.querySelector('.order-image-status');
            const link = box.querySelector('a');
            let loadedAt = 0;
            const setLink = url => { link.style.display = url ? '' : 'none'; if (url) link.href = url; };
            const load = async () => {
                try {
                    setLink(await this._loadOrderImage(entries[i], img));
                    img.style.display = 'block';
                    status.style.display = 'none';
                } catch (e) {
                    img.style.display = 'none';
                    status.style.display = '';
                    status.style.color = '#b91c1c';
                    status.textContent = e.message;
                    setLink(e.url);
                }
                loadedAt = Date.now();
            };
            img.addEventListener('click', () => {
                const big = img.style.maxHeight !== 'none';
                img.style.maxHeight = big ? 'none' : '320px';
                img.style.cursor = big ? 'zoom-out' : 'zoom-in';
                box.style.gridColumn = big ? '1 / -1' : '';
            });
            link.addEventListener('click', e => {
                if (Date.now() - loadedAt < this.SIGNED_URL_MS) return;
                e.preventDefault();
                window.Utils.showNotification('이미지 주소가 만료되어 다시 불러옵니다. 잠시 후 다시 눌러주세요.', 'info');
                load();
            });
            load();
        });
    },

    // 주문 수정창의 저장된 이미지 썸네일 (주소는 창을 연 뒤 _loadSavedImageThumbs 가 채운다)
    _savedImageThumbsHtml(order, imageType) {
        const n = this._orderImageEntries(order, imageType).length;
        if (!n) return '';
        return `<div style="margin-top:8px;">
            <p style="font-size:0.8rem;color:#6b7280;margin:4px 0;">저장된 이미지 (${n}개):</p>
            <div class="saved-image-thumbs" data-type="${imageType}" style="display:flex;flex-wrap:wrap;gap:6px;">
                ${`<button type="button" title="크게 보기" style="position:relative;width:60px;height:60px;padding:0;border:1px solid #ddd;border-radius:4px;overflow:hidden;background:#f9fafb;color:#6b7280;font-size:11px;cursor:pointer;">
                    <img alt="" style="display:none;width:100%;height:100%;object-fit:cover;"><span>...</span>
                </button>`.repeat(n)}
            </div>
        </div>`;
    },

    _loadSavedImageThumbs(wrapper, order) {
        wrapper.querySelectorAll('.saved-image-thumbs').forEach(group => {
            const imageType = group.dataset.type;
            const entries = this._orderImageEntries(order, imageType);
            group.querySelectorAll('button').forEach((btn, i) => {
                const img = btn.querySelector('img');
                const text = btn.querySelector('span');
                btn.addEventListener('click', () => this._openOrderImages(order, imageType));
                this._loadOrderImage(entries[i], img).then(() => {
                    img.style.display = 'block';
                    text.style.display = 'none';
                }).catch(e => {
                    text.textContent = '열 수 없음';
                    btn.title = e.message;
                });
            });
        });
    },

    /**
     * 주문서 출력용 나석정보 표시: "14 × 1.7mm, 2 × 1.5mm" → "1.7mm x 14개, 1.5mm x 2개"
     * 저장값은 바꾸지 않는다. '수량 × 종류'(예전 형식은 '종류 x 수량')가 확실한 항목만 바꾸고 애매하면 원문 그대로 둔다.
     */
    formatOrderSheetStoneInfo(raw) {
        if (typeof raw !== 'string') return raw;
        // 괄호 안 쉼표(예: 마퀴즈컷(7x3.5mm, 3부))는 나누지 않고, 구분자·줄바꿈은 그대로 유지
        return raw.split(/(,(?![^()]*\))|\r?\n)/).map((part, i) => {
            if (i % 2) return part;
            // 예전 형식 '종류 x 수량'(1.5mm x 43): 종류에 단위·컷이 분명할 때만 '개'를 붙인다 (숫자로 끝나면 규격일 수 있음: 페어컷 5 x 3)
            const old = part.match(/^(\s*)(\S.*?)\s+[×xX*]\s+([1-9]\d*)(\s*)$/);
            if (old && /(mm|ct|캐럿|\d부|컷)/i.test(old[2]) && !/\s[×xX*]\s|\d$/.test(old[2])) {
                return `${old[1]}${old[2]} x ${old[3]}개${old[4]}`;
            }
            const m = part.match(/^(\s*)([1-9]\d*)(\s*)([×xX*])(\s*)(\S.*?)(\s*)$/);
            if (!m) return part;
            const [, lead, qty, gapL, sign, gapR, type, tail] = m;
            // 단위 없는 숫자(16 × 0.9), 곱셈 기호가 또 있는 값(5 × 3 × 2mm), 이미 개수로 끝나는 값은 애매함
            if (/^[\d.]+$/.test(type) || /\s[×xX*]\s/.test(type) || /\d\s*(개|ea|pcs)$/i.test(type)) return part;
            // ERP 가 만드는 모양은 '수량 × 종류'(×, 양쪽 공백). 그 외 표기는 규격(5x3mm)일 수 있어 더 엄격히 본다
            const generated = sign === '×' && gapL && gapR;
            if (!generated && (/^[\d.]+\s*(mm|[×xX*])/i.test(type) || !/(mm|ct|캐럿|\d부|컷)/i.test(type))) return part;
            return `${lead}${type} x ${qty}개${tail}`;
        }).join('');
    },

    printOrders() {
        // SheetJS 라이브러리 로드 대기
        if (typeof XLSX === 'undefined') {
            window.Utils.showNotification('라이브러리를 로드하는 중입니다...', 'warning');
            window.Utils.ensureXLSX(() => this.printOrders());
            return;
        }

        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        // 선택된 주문 데이터 수집
        const selectedOrders = this.orders.filter(o => checkedIds.includes(o.id));

        // 엑셀용 데이터 변환
        const excelData = selectedOrders.map(order => {
            const orderDate = order.orderDate?.toDate
                ? new Date(order.orderDate.toDate()).toLocaleDateString('ko-KR')
                : (order.orderDate || '');
            const stoneInfo = this.formatOrderSheetStoneInfo(this.buildStoneInfoText(order));

            return {
                '주문일': orderDate,
                '고객명': order.customerName || '',
                '제품명': order.productName || '',
                '옵션명': order.optionName || '',
                '나석정보': stoneInfo,
                '기타': order.remark || '',
                '보증서': order.warranty || ''
            };
        });

        try {
            // 워크북 및 워크시트 생성
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(excelData);

            // 나석정보 칸은 가장 긴 값에 맞춰 넓힌다 (한글은 2칸, 20~60)
            const textWidth = v => [...String(v ?? '')].reduce((w, c) => w + (c.charCodeAt(0) > 0xff ? 2 : 1), 0);
            const stoneWidth = Math.min(60, Math.max(20, ...excelData.map(r => textWidth(r['나석정보']) + 2)));

            // 컬럼 너비 설정
            worksheet['!cols'] = [
                { wch: 15 },  // 주문일
                { wch: 15 },  // 고객명
                { wch: 15 },  // 제품명
                { wch: 15 },  // 옵션명
                { wch: stoneWidth },  // 나석정보
                { wch: 20 },  // 기타
                { wch: 15 }   // 보증서
            ];

            XLSX.utils.book_append_sheet(workbook, worksheet, '주문서');

            // 파일명 생성
            const now = new Date();
            const timeString = now.getFullYear() +
                String(now.getMonth() + 1).padStart(2, '0') +
                String(now.getDate()).padStart(2, '0') + '_' +
                String(now.getHours()).padStart(2, '0') +
                String(now.getMinutes()).padStart(2, '0') +
                String(now.getSeconds()).padStart(2, '0');

            // 엑셀 파일 다운로드
            XLSX.writeFile(workbook, `주문서_${timeString}.xlsx`);
            window.Utils.showNotification(`${checkedIds.length}개 주문서가 다운로드되었습니다.`, 'success');
        } catch (error) {
            console.error('Failed to generate Excel file:', error);
            window.Utils.showNotification('주문서 출력에 실패했습니다.', 'error');
        }
    },

    printValexForm() {
        if (typeof XLSX === 'undefined') {
            window.Utils.showNotification('라이브러리를 로드하는 중입니다...', 'warning');
            window.Utils.ensureXLSX(() => this.printValexForm());
            return;
        }

        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        const selectedOrders = this.orders.filter(o => checkedIds.includes(o.id));

        // 오늘 날짜 (YYYY-MM-DD)
        const today = new Date();
        const todayStr = today.getFullYear() + '-' +
            String(today.getMonth() + 1).padStart(2, '0') + '-' +
            String(today.getDate()).padStart(2, '0');

        const headers = [
            '*NO(삭제금지)',
            '*고객사주문번호',
            '*주문형태',
            '*주문일',
            '*고객명',
            '*연락처',
            '우편번호',
            '*주소',
            '상세주소',
            '*상품명',
            '주문수량',
            '*상품무게(kg)',
            '상자크기',
            '*상품가격(원)',
            '고객 메모',
            '고객사 메모'
        ];

        const rows = selectedOrders.map((order, idx) => ({
            '*NO(삭제금지)': idx + 1,
            '*고객사주문번호': order.orderNumber || '',
            '*주문형태': '배송',
            '*주문일': todayStr,
            '*고객명': order.customerName || '',
            '*연락처': order.phone || '',
            '우편번호': order.postalCode || '',
            '*주소': order.address || '',
            '상세주소': order.addressDetail || '',
            '*상품명': order.productName || '',
            '주문수량': 1,
            '*상품무게(kg)': 0.2,
            '상자크기': 20,
            '*상품가격(원)': 999000,
            '고객 메모': '안전한 배송 부탁드립니다.',
            '고객사 메모': ''
        }));

        try {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });

            worksheet['!cols'] = [
                { wch: 12 },  // NO
                { wch: 20 },  // 고객사주문번호
                { wch: 10 },  // 주문형태
                { wch: 12 },  // 주문일
                { wch: 12 },  // 고객명
                { wch: 15 },  // 연락처
                { wch: 10 },  // 우편번호
                { wch: 30 },  // 주소
                { wch: 20 },  // 상세주소
                { wch: 20 },  // 상품명
                { wch: 10 },  // 주문수량
                { wch: 14 },  // 상품무게
                { wch: 10 },  // 상자크기
                { wch: 14 },  // 상품가격
                { wch: 25 },  // 고객 메모
                { wch: 15 }   // 고객사 메모
            ];

            XLSX.utils.book_append_sheet(workbook, worksheet, '발렉스양식');

            const now = new Date();
            const timeString = now.getFullYear() +
                String(now.getMonth() + 1).padStart(2, '0') +
                String(now.getDate()).padStart(2, '0') + '_' +
                String(now.getHours()).padStart(2, '0') +
                String(now.getMinutes()).padStart(2, '0') +
                String(now.getSeconds()).padStart(2, '0');

            XLSX.writeFile(workbook, `발렉스양식_${timeString}.xlsx`);
            window.Utils.showNotification(`${checkedIds.length}건 발렉스 양식이 다운로드되었습니다.`, 'success');
        } catch (error) {
            console.error('Failed to generate Valex Excel file:', error);
            window.Utils.showNotification('발렉스 양식 출력에 실패했습니다.', 'error');
        }
    },

    // 우체국 창구소포 파일접수양식(.xls, BIFF8) 출력
    // A~F: 주문 데이터, G~I: 기본값(3kg / 80cm / 의류/패션잡화), 나머지 빈칸
    printPostOfficeForm() {
        if (typeof XLSX === 'undefined') {
            window.Utils.showNotification('라이브러리를 로드하는 중입니다...', 'warning');
            window.Utils.ensureXLSX(() => this.printPostOfficeForm());
            return;
        }

        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        const selectedOrders = this.orders.filter(o => checkedIds.includes(o.id));

        const headers = [
            '받는 분',
            '우편번호',
            '주소(시도+시군구+도로명+건물번호)',
            '상세주소(동, 호수, 洞명칭, 아파트, 건물명 등)',
            '일반전화(02-1234-5678)',
            '휴대전화(010-1234-5678)',
            '중량(kg)',
            '부피(cm)=가로+세로+높이',
            '내용품코드',
            '내용물',
            '배달방식',
            '배송시요청사항',
            '분할접수 여부(Y/N)',
            '분할접수 첫번째 중량(kg)',
            '분할접수 첫번째 부피(cm)',
            '분할접수 두번째 중량(kg)',
            '분할접수 두번째 부피(cm)'
        ];

        // 전화번호 → { mobile, landline } (하이픈 형식). 휴대폰(01x)은 F열, 그 외 0으로 시작하면 E열
        const splitPhone = (raw) => {
            const str = String(raw || '').trim();
            const d = str.replace(/\D/g, '');
            if (/^01\d{9}$/.test(d)) return { mobile: `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`, landline: '' };
            if (/^01\d{8}$/.test(d)) return { mobile: `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`, landline: '' };
            if (/^02\d{7,8}$/.test(d)) return { mobile: '', landline: `02-${d.slice(2, d.length - 4)}-${d.slice(-4)}` };
            if (/^0[3-9]\d{8,9}$/.test(d)) return { mobile: '', landline: `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}` };
            return { mobile: str, landline: '' };
        };

        // 우편번호: 문자열 유지, 4자리로 저장된 경우 앞자리 0 복원
        const formatPostal = (raw) => {
            const d = String(raw ?? '').replace(/\D/g, '');
            if (!d) return '';
            return d.length === 4 ? '0' + d : d;
        };

        const rows = selectedOrders.map(order => {
            const { mobile, landline } = splitPhone(order.phone);
            return [
                String(order.recipient || order.customerName || '').trim(),
                formatPostal(order.postalCode),
                String(order.address || '').trim(),
                String(order.addressDetail || '').trim(),
                landline,
                mobile,
                '3',
                '80',
                '의류/패션잡화',
                '', '', '', '', '', '', '', ''
            ];
        });

        try {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);

            // 우편번호·전화번호 등 모든 데이터 셀을 텍스트(@)로 고정 (앞자리 0 보존)
            const range = XLSX.utils.decode_range(worksheet['!ref']);
            for (let R = 1; R <= range.e.r; ++R) {
                for (let C = 0; C <= range.e.c; ++C) {
                    const cell = worksheet[XLSX.utils.encode_cell({ r: R, c: C })];
                    if (cell && cell.t === 's') cell.z = '@';
                }
            }

            worksheet['!cols'] = [
                { wch: 10 }, { wch: 8 }, { wch: 50 }, { wch: 33 }, { wch: 20 }, { wch: 20 },
                { wch: 7 }, { wch: 20 }, { wch: 25 }, { wch: 25 }, { wch: 9 }, { wch: 38 },
                { wch: 14 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 20 }
            ];

            XLSX.utils.book_append_sheet(workbook, worksheet, '창구소포 파일접수양식');

            const now = new Date();
            const yymmdd = String(now.getFullYear()).slice(2) +
                String(now.getMonth() + 1).padStart(2, '0') +
                String(now.getDate()).padStart(2, '0');

            XLSX.writeFile(workbook, `우체국택배_${yymmdd}.xls`, { bookType: 'biff8' });
            window.Utils.showNotification(`${selectedOrders.length}건 우체국 양식이 다운로드되었습니다.`, 'success');
        } catch (error) {
            console.error('Failed to generate Post Office Excel file:', error);
            window.Utils.showNotification('우체국 양식 출력에 실패했습니다.', 'error');
        }
    },

    async printWarrantyCards() {
        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        // 3×9 테이블 한 페이지 최대 27개 제한
        if (checkedIds.length > 27) {
            window.Utils.showNotification(
                `게런티 카드는 한 파일에 최대 27개까지 출력 가능합니다. 선택된 주문: ${checkedIds.length}개`,
                'warning'
            );
            return;
        }

        const selectedOrders = this.allOrders.filter(o => checkedIds.includes(o.id));

        // 게런티 카드 양식 템플릿 조회
        const allTemplates = window.WordTemplateManager
            ? await window.WordTemplateManager.getTemplateList().catch(() => [])
            : [];

        const warrantyCardTemplates = allTemplates.filter(t => t.purpose === '게런티카드');

        if (warrantyCardTemplates.length === 0) {
            window.Utils.showNotification(
                '등록된 게런티 카드 양식이 없습니다. 양식 관리 메뉴에서 게런티 카드 양식을 먼저 업로드하세요.',
                'warning'
            );
            return;
        }

        let templateId;
        if (warrantyCardTemplates.length === 1) {
            templateId = warrantyCardTemplates[0].id;
        } else {
            templateId = await this._pickTemplate(warrantyCardTemplates);
            if (templateId === null || templateId === 'builtin') return;
        }

        // 단일 파일로 게런티 카드 생성 ({{변수명-1}}~{{변수명-27}} 배치 치환)
        await window.WordTemplateManager.generateWarrantyCardFromTemplate(templateId, selectedOrders);
    },

    /**
     * 인보이스 출력 - 양식 관리에 업로드된 인보이스 양식만 사용 (기본 양식 없음)
     */
    async printInvoice() {
        const table = document.querySelector('#ordersTable');
        const checkedIds = Array.from(table.querySelectorAll('tbody .row-checkbox:checked'))
            .map(cb => cb.dataset.id);

        if (checkedIds.length === 0) {
            window.Utils.showNotification('선택된 주문이 없습니다.', 'warning');
            return;
        }

        const selectedOrders = this.allOrders.filter(o => checkedIds.includes(o.id));

        const allTemplates = window.WordTemplateManager
            ? await window.WordTemplateManager.getTemplateList().catch(() => [])
            : [];

        const invoiceTemplates = allTemplates.filter(t => t.purpose === '인보이스');

        if (invoiceTemplates.length === 0) {
            window.Utils.showNotification(
                '등록된 인보이스 양식이 없습니다. 양식 관리 메뉴에서 인보이스 양식을 먼저 업로드하세요.',
                'warning'
            );
            return;
        }

        let templateId;
        if (invoiceTemplates.length === 1) {
            templateId = invoiceTemplates[0].id;
        } else {
            templateId = await this._pickTemplateOnly(invoiceTemplates);
            if (templateId === null) return;
        }

        await window.WordTemplateManager.generateBatchFromTemplate(templateId, selectedOrders);
    },
};
