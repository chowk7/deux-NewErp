/**
 * 제조원가표 모듈 - 주문(orderId)과 연결
 */
window.ManufacturingCostsModule = {

    // 주문 기본정보 필드 (표시항목 설정에서 제일 앞에 배치)
    HEADER_FIELDS: [
        { key: 'orderDate',    label: '주문일',  type: 'date' },
        { key: 'customerName', label: '고객명',  type: 'text' },
        { key: 'productName',  label: '상품명',  type: 'text' },
        { key: 'optionName',   label: '옵션명',  type: 'text' },
    ],

    BASE_FIELDS: [
        { key: 'orderId',         label: '주문번호(연결)',  type: 'text' },
        { key: 'productWeight',   label: '제품중량(참고g)', type: 'number' },
        { key: 'stoneWeight',     label: '나석중량(참고ct)',type: 'number' },
        { key: 'goldWeight14k',   label: '금중량14K(g)',    type: 'number' },
        { key: 'goldWeightPure',  label: '금중량순금해리(g)',type: 'number' },
        { key: 'goldMarketPrice', label: '금시세(순금1g, VAT포함)',  type: 'number' },
        { key: 'goldValue_auto',  label: '금값(자동, VAT포함)',      type: 'number', calc: true },
        { key: 'goldValue',       label: '금값(입력, VAT포함)',      type: 'number' },
        { key: 'settingCost',     label: '물림비(VAT별도)',         type: 'number' },
        { key: 'laborCost',       label: '공임(VAT별도)',           type: 'number' },
        { key: 'platingCost',     label: '도금/각인(VAT별도)',      type: 'number' },
        { key: 'stoneCostManual', label: '나석가격(수동입력, VAT별도)',type: 'number' },
        { key: 'stoneCostRef',    label: '나석가격(참고, VAT별도)',  type: 'number', calc: true },
        { key: 'otherCost',       label: '기타비용(VAT별도)',       type: 'number' },
        { key: 'manufacturingCost',label: '제조가격(VAT포함)', type: 'number', calc: true },
        { key: 'delivered',       label: '배송완료',       type: 'checkbox' },
        { key: 'inputCompleted',  label: '입력 완료',      type: 'checkbox' },
        { key: 'salesProfit',     label: '매출이익',       type: 'number', calc: true },
        { key: 'salesProfitRate', label: '매출이익률(%)',   type: 'number', calc: true },
    ],

    // 나석 10개 동적 필드
    STONE_FIELDS: Array.from({length: 10}, (_, i) => [
        { key: `stoneType${i+1}`,    label: `나석종류${i+1}`,   type: 'text'   },
        { key: `stoneQty${i+1}`,     label: `나석갯수${i+1}`,   type: 'number' },
        { key: `stoneCert${i+1}`,    label: `나석보증서${i+1}`,  type: 'text'   },
        { key: `stonePrice${i+1}`,   label: `나석가격${i+1}`,   type: 'number' },
    ]).flat(),

    costs: [],
    allCosts: [], // 필터링 전 전체 데이터
    filteredCosts: [], // 연도+검색 필터 적용 데이터
    diamondRates: [],
    productRates: [],
    pageSize: 50,
    currentPage: 1,
    selectedYear: 'all',
    searchQuery: '',
    columnFilters: {},
    mfgColumnFilterApplyTimer: null,
    isMfgFilterComposing: false,
    mfgSortState: { column: 'orderDate', direction: 'desc' },
    // 휴대폰 10건씩 (2026-12-18): partialCosts=true 이면 allCosts 에 주문일 최신순 앞부분만 있다 (js/mobilePaging.js)
    partialCosts: false,
    costsCursor: null,
    costsHasMore: false,
    costsFullLoading: null,
    mobileShown: 0,

    async init() {
        // 나석단가표 로드
        await this.loadDiamondRates();
        // 제품단가표 로드 (나석 정보 참조용)
        await this.loadProductRates();

        // 표시항목 설정
        document.getElementById('mfgDisplaySettingsBtn')
            ?.addEventListener('click', () => this.openDisplaySettings());

        // 필수항목 설정
        document.getElementById('mfgRequiredSettingsBtn')
            ?.addEventListener('click', () => this.openRequiredSettings());

        // 새로고침 버튼
        document.getElementById('mfgRefreshBtn')
            ?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                btn.textContent = '⏳ 로딩중...';
                this.allCosts = [];
                await this.load(1);
                btn.disabled = false;
                btn.textContent = '🔄 새로고침';
            });
    },

    async loadDiamondRates() {
        try {
            const snap = await window.firebaseDb
                .collection('prices').doc('diamondRates').collection('items').get();
            this.diamondRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (e) {
            console.error('Failed to load diamond rates:', e);
            this.diamondRates = [];
        }
    },

    async loadProductRates() {
        try {
            const snap = await window.firebaseDb
                .collection('prices').doc('productRates').collection('items').get();
            this.productRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (e) {
            console.error('Failed to load product rates:', e);
            this.productRates = [];
        }
    },

    findProductRate(productRates = [], { productCode = '', productName = '' } = {}) {
        const normalizedCode = String(productCode || '').trim();
        const normalizedName = String(productName || '').trim();
        const items = Array.isArray(productRates) ? productRates : [];

        // 제품명 우선 매칭
        if (normalizedName) {
            const byName = items.find(item => String(item?.productName || '').trim() === normalizedName);
            if (byName) return byName;
        }

        // 제품명 없을 때만 코드로 폴백
        if (normalizedCode) {
            return items.find(item => String(item?.productCode || '').trim() === normalizedCode) || null;
        }

        return null;
    },

    getDefaultDisplayFieldKeys() {
        return ['orderDate', 'customerName', 'productName', 'optionName', 'goldValue_auto', 'goldValue', 'stoneCostManual', 'manufacturingCost', 'delivered', 'inputCompleted', 'salesProfit', 'salesProfitRate'];
    },

    getAllFields() {
        return [...this.HEADER_FIELDS, ...this.BASE_FIELDS, ...this.STONE_FIELDS];
    },

    getDisplayFieldDefs() {
        const fieldMap = {};
        this.getAllFields().forEach(field => {
            fieldMap[field.key] = field;
        });

        return window.Utils
            .getDisplayFields('manufacturingCosts', this.getDefaultDisplayFieldKeys())
            .map(key => fieldMap[key])
            .filter(Boolean);
    },

    openDisplaySettings() {
        window.Utils.openDisplayFieldsModal('manufacturingCosts',
            this.getAllFields(),
            () => this.load(),
            this.getDefaultDisplayFieldKeys());
    },

    openRequiredSettings() {
        const editableFields = this.BASE_FIELDS.filter(f => !f.calc && f.key !== 'orderId');
        window.Utils.openRequiredFieldsModal('manufacturingCosts', editableFields);
    },

    getMfgYears() {
        const years = new Set();
        this.allCosts.forEach(o => {
            const raw = o.orderDate;
            const date = raw?.toDate ? raw.toDate() : (raw ? new Date(raw) : null);
            if (date && !isNaN(date.getTime())) years.add(String(date.getFullYear()));
        });
        return Array.from(years).sort((a, b) => b - a);
    },

    isDefaultMfgView() {
        const hasColumnFilter = Object.values(this.columnFilters || {}).some(v => String(v || '').trim() !== '');
        const sort = this.mfgSortState || {};
        return this.selectedYear === 'all' && !this.searchQuery && !hasColumnFilter
            && sort.column === 'orderDate' && sort.direction === 'desc';
    },

    costsCollection() {
        return window.firebaseDb.collection('sales').doc('orders').collection('items');
    },

    async fetchAllCosts() {
        const snap = await this.costsCollection().orderBy('createdAt', 'desc').get();
        this.allCosts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        this.partialCosts = false;
        this.costsCursor = null;
        this.costsHasMore = false;
    },

    // 10건씩 모드에서 검색·필터·정렬을 쓰면 전체를 한 번 받아 기존 방식으로 다시 계산한다
    requestFullCosts() {
        if (!this.partialCosts) return Promise.resolve();
        if (!this.costsFullLoading) {
            this.costsFullLoading = this.fetchAllCosts()
                .then(() => { this.costsFullLoading = null; return this.load(1); })
                .catch((error) => {
                    this.costsFullLoading = null;
                    console.error('[ManufacturingCosts] 전체 조회 실패:', error);
                    window.Utils.showNotification('원가표 전체 조회 실패', 'error');
                });
            this.renderPagination();
        }
        return this.costsFullLoading;
    },

    // [더 보기]: 10건 더. 10건씩 모드면 서버에서 다음 10건(커서)을 받는다
    async loadMoreCosts() {
        const MP = window.MobilePaging;
        const want = (this.costs || []).length + MP.SIZE;
        try {
            while (this.partialCosts && this.isDefaultMfgView() && this.costsHasMore && this.filteredCosts.length < want) {
                const pg = await MP.fetchPage(this.costsCollection().orderBy('orderDate', 'desc'), this.costsCursor);
                const seen = new Set(this.allCosts.map(c => c.id));
                const added = pg.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => !seen.has(c.id));
                this.allCosts = this.allCosts.concat(added);
                this.costsCursor = pg.last;
                this.costsHasMore = pg.hasMore && added.length > 0; // 새 문서가 없으면 멈춤(무한 반복 방지)
                this.applyMfgFilters();
            }
        } catch (error) {
            console.error('[ManufacturingCosts] 다음 10건 조회 실패:', error);
            window.Utils.showNotification('다음 원가 불러오기 실패', 'error');
        }
        this.mobileShown = want;
        await this.load(1);
    },

    applyMfgFilters() {
        if (this.partialCosts && !this.isDefaultMfgView()) this.requestFullCosts();
        let data = this.allCosts;
        if (this.selectedYear !== 'all') {
            data = data.filter(o => {
                const raw = o.orderDate;
                const date = raw?.toDate ? raw.toDate() : (raw ? new Date(raw) : null);
                return date && String(date.getFullYear()) === this.selectedYear;
            });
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
            data = data.filter((cost) => activeColumnFilters.every(([key, query]) => {
                const value = this.getMfgFilterValue(cost, key).toLowerCase();
                return value.includes(String(query).trim().toLowerCase());
            }));
        }
        // 현재 정렬 상태 적용
        const { column, direction } = this.mfgSortState;
        if (column) {
            const dir = direction === 'asc' ? 1 : -1;
            data = [...data].sort((a, b) => {
                let av = a[column], bv = b[column];
                if (av && av.toDate) av = av.toDate();
                if (bv && bv.toDate) bv = bv.toDate();
                if (av instanceof Date && bv instanceof Date) return (av - bv) * dir;
                if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
                av = av == null ? '' : String(av);
                bv = bv == null ? '' : String(bv);
                return av.localeCompare(bv, 'ko') * dir;
            });
        }
        this.filteredCosts = data;
    },

    applyMfgColumnFiltersNow() {
        this.currentPage = 1;
        this.applyMfgFilters();
        this.costs = this.filteredCosts.slice(0, this.pageSize);
        this.renderTable();
        this.renderPagination();
        this.renderMfgFilterBar();
    },

    scheduleMfgColumnFilterApply() {
        if (this.mfgColumnFilterApplyTimer) clearTimeout(this.mfgColumnFilterApplyTimer);
        this.mfgColumnFilterApplyTimer = setTimeout(() => {
            this.mfgColumnFilterApplyTimer = null;
            if (this.isMfgFilterComposing) return;
            this.applyMfgColumnFiltersNow();
        }, 200);
    },

    getMfgFilterValue(cost, key) {
        const field = this.getAllFields().find((item) => item.key === key);
        let value = cost?.[key];

        if (key === 'inputCompleted' || key === 'delivered') {
            return value ? 'y' : 'n';
        }
        if (field?.type === 'date' && value) {
            const date = value.toDate ? value.toDate() : new Date(value);
            return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ko-KR');
        }
        if (key === 'stoneCostManual' && (!value || value === 0)) {
            value = cost?.stoneCostRef || 0;
        }
        if (key === 'salesProfitRate' && value !== undefined && value !== null && value !== '') {
            return String(Math.round(value));
        }
        return String(value ?? '');
    },

    renderMfgFilterBar() {
        const container = document.getElementById('mfgFilterBar');
        if (!container) return;

        const years = this.getMfgYears();
        const yearBtns = ['all', ...years].map(y =>
            `<button class="btn btn-sm mfg-year-btn ${this.selectedYear === y ? 'btn-primary' : 'btn-outline'}" data-year="${y}">${y === 'all' ? '전체' : y + '년'}</button>`
        ).join('');

        const hasColumnFilter = Object.values(this.columnFilters || {}).some(value => String(value || '').trim() !== '');
        const hasFilter = this.searchQuery || this.selectedYear !== 'all' || hasColumnFilter;
        container.innerHTML = `
            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:10px 0 12px;">
                <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
                    <span style="font-size:0.85rem;color:#6b7280;white-space:nowrap;">연도</span>
                    ${yearBtns}
                </div>
                <div style="display:flex;gap:6px;align-items:center;margin-left:auto;flex-wrap:wrap;">
                    <input type="text" id="mfgSearchInput" placeholder="고객명 또는 상품명"
                        value="${this.searchQuery.replace(/"/g, '&quot;')}"
                        style="padding:6px 10px;border:1px solid #d1d5db;border-radius:4px;font-size:0.875rem;width:200px;">
                    <button class="btn btn-sm btn-primary" id="mfgSearchBtn">검색</button>
                    ${hasFilter ? '<button class="btn btn-sm btn-outline" id="mfgClearBtn">초기화</button>' : ''}
                </div>
            </div>`;

        container.querySelectorAll('.mfg-year-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectedYear = btn.dataset.year;
                this.currentPage = 1;
                this.applyMfgFilters();
                this.costs = this.filteredCosts.slice(0, this.pageSize);
                this.renderTable();
                this.renderPagination();
                this.renderMfgFilterBar();
            });
        });

        document.getElementById('mfgSearchBtn')?.addEventListener('click', () => {
            this.searchQuery = document.getElementById('mfgSearchInput')?.value?.trim() || '';
            this.currentPage = 1;
            this.applyMfgFilters();
            this.costs = this.filteredCosts.slice(0, this.pageSize);
            this.renderTable();
            this.renderPagination();
            this.renderMfgFilterBar();
        });

        document.getElementById('mfgSearchInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter') document.getElementById('mfgSearchBtn')?.click();
        });

        document.getElementById('mfgClearBtn')?.addEventListener('click', () => {
            this.selectedYear = 'all';
            this.searchQuery = '';
            this.columnFilters = {};
            this.currentPage = 1;
            this.applyMfgFilters();
            this.costs = this.filteredCosts.slice(0, this.pageSize);
            this.renderTable();
            this.renderPagination();
            this.renderMfgFilterBar();
        });
    },

    async load(page = 1) {
        try {
            this.currentPage = page || 1;
            const MP = window.MobilePaging;
            const mobile = !!(MP && MP.active());
            if (mobile) { this.pageSize = MP.SIZE; this.currentPage = 1; }

            // 처음 로드일 때만 Firebase에서 데이터 조회
            if (this.allCosts.length === 0 && mobile && this.isDefaultMfgView()) {
                // 휴대폰 기본 보기: 주문일 최신순 10건만 (보던 만큼은 유지) (2026-12-18)
                const pg = await MP.fetchPage(this.costsCollection().orderBy('orderDate', 'desc'), null, Math.max(MP.SIZE, this.mobileShown || 0));
                this.allCosts = pg.docs.map(d => ({ id: d.id, ...d.data() }));
                this.partialCosts = true;
                this.costsCursor = pg.last;
                this.costsHasMore = pg.hasMore;
            } else if (this.allCosts.length === 0 || (this.partialCosts && !this.isDefaultMfgView())) {
                await this.fetchAllCosts();
            }

            this.applyMfgFilters();

            // 페이지에 맞는 데이터만 추출 (휴대폰: 앞에서부터 보던 만큼)
            let allItems;
            if (mobile) {
                allItems = this.filteredCosts.slice(0, Math.max(MP.SIZE, this.mobileShown || 0));
            } else {
                const startIdx = (this.currentPage - 1) * this.pageSize;
                const endIdx = startIdx + this.pageSize;
                allItems = this.filteredCosts.slice(startIdx, endIdx);
            }

            // ✅ 기존 데이터 중 계산 필드가 비어있으면 자동 계산하여 저장
            const needsUpdate = [];
            allItems = allItems.map(item => {
                // 계산 필드 확인
                const needsCalc =
                    item.goldValue_auto === undefined ||
                    item.goldValue_auto === null ||
                    item.goldValue_auto === '' ||
                    item.manufacturingCost === undefined ||
                    item.manufacturingCost === null ||
                    item.manufacturingCost === '' ||
                    item.salesProfit === undefined ||
                    item.salesProfitRate === undefined;

                if (needsCalc) {
                    // 자동 계산
                    const calculated = this.calculate(item);
                    needsUpdate.push({ id: item.id, data: calculated });
                    return calculated;
                }
                return item;
            });

            // 계산이 필요한 항목들을 batch로 업데이트
            if (needsUpdate.length > 0) {
                const batch = window.firebaseDb.batch();
                const collection = window.firebaseDb.collection('sales').doc('orders').collection('items');

                for (const { id, data } of needsUpdate) {
                    batch.update(collection.doc(id), {
                        ...data,
                        updatedAt: new Date()
                    });
                }

                try {
                    await batch.commit();
                    console.log(`[ManufacturingCosts] 자동 계산 업데이트: ${needsUpdate.length}개 항목`);
                    this.costs = allItems;
                } catch (error) {
                    console.error('Failed to update calculated fields:', error);
                    this.costs = [];
                }
            } else {
                this.costs = allItems;
            }

            this.renderTable();
            this.renderPagination();
            this.renderMfgFilterBar();
        } catch (error) {
            console.error('[ManufacturingCosts] 데이터 로드 실패:', error);
            window.Utils.showNotification(`제조원가표 로드 실패: ${error.message}`, 'error');

            this.costs = [];
            this.renderTable();
        }
    },

    renderTable() {
        const mfgTable = document.querySelector('#manufacturingCostsTable');
        const tbody = mfgTable?.querySelector('tbody');
        if (!tbody) {
            console.warn('[ManufacturingCosts] Table tbody element not found');
            return;
        }

        try {
            const displayFieldDefs = this.getDisplayFieldDefs();
            const displayFieldKeys = displayFieldDefs.map(field => field.key);
            const fieldMap = {};
            displayFieldDefs.forEach(field => fieldMap[field.key] = field);

            if (this.costs.length === 0) {
                tbody.innerHTML = `<tr><td colspan="${displayFieldKeys.length + 2}" style="text-align:center">데이터가 없습니다.</td></tr>`;
                return;
            }

            tbody.innerHTML = this.costs.map(c => {
                const cells = displayFieldKeys.map(key => {
                    const field = fieldMap[key];
                    let val = c[key];

                    if (field?.type === 'checkbox') {
                        const checked = c[key] ? 'checked' : '';
                        return `<td style="text-align:center;"><input type="checkbox" class="mfg-boolean-checkbox" data-id="${c.id}" data-field="${key}" ${checked}></td>`;
                    }

                    if (!c.inputCompleted && (key === 'salesProfit' || key === 'salesProfitRate')) {
                        return `<td style="color:#9ca3af;">미입력</td>`;
                    }

                    if (key === 'stoneCostManual' && (!val || val === 0)) {
                        val = c.stoneCostRef || 0;
                    }

                    if (key === 'orderDate' && val) {
                        val = val.toDate ? new Date(val.toDate()).toLocaleDateString('ko-KR') : '-';
                    } else if (key === 'salesProfitRate' && val !== undefined && val !== null && val !== '') {
                        val = Math.round(val) + '%';
                    } else if (field?.calc && field?.type === 'number' && val !== undefined && val !== null && val !== '') {
                        val = window.Utils.formatNumber(Math.round(val));
                    } else if (field?.type === 'number' && val !== undefined && val !== null && val !== '') {
                        val = window.Utils.formatNumber(val);
                    } else if (val === undefined || val === null || val === '') {
                        val = '-';
                    }

                    return `<td>${val}</td>`;
                }).join('');

                return `
                    <tr data-id="${c.id}" style="${window.Utils.isOrderCanceled(c) ? 'background:#f3f4f6;color:#9ca3af;' : ''}">
                        <td style="text-align:center;"><input type="checkbox" class="row-checkbox" data-id="${c.id}">${window.Utils.isOrderCanceled(c) && window.OrderCancelModule ? '<br>' + window.OrderCancelModule.badgeHtml(c) : ''}</td>
                        ${cells}
                        <td>
                            <button class="btn btn-sm btn-primary"
                                data-action="showForm" data-id="${c.id}">수정</button>
                        </td>
                    </tr>`;
            }).join('');

            // 테이블 헤더 업데이트
            const thead = mfgTable.querySelector('thead');
            const headerRow = thead?.querySelector('tr');
            if (headerRow) {
                const checkboxTh = document.createElement('th');
                checkboxTh.style.textAlign = 'center';
                checkboxTh.className = 'header-checkbox-th';
                checkboxTh.innerHTML = '<input type="checkbox" class="header-checkbox">';

                headerRow.innerHTML = displayFieldKeys.map(key => {
                    const field = fieldMap[key];
                    const label = field ? field.label : key;
                    const isSorted = this.mfgSortState.column === key;
                    const indicator = isSorted ? (this.mfgSortState.direction === 'asc' ? ' ▲' : ' ▼') : '';
                    return `<th data-column="${key}" style="cursor:pointer;user-select:none;">${label}${indicator}</th>`;
                }).join('') + '<th>관리</th>';
                headerRow.insertBefore(checkboxTh, headerRow.firstChild);

                headerRow.querySelectorAll('th[data-column]').forEach(th => {
                    th.addEventListener('click', () => this.sortMfgCosts(th.dataset.column));
                });

                let filterRow = thead.querySelector('.mfg-filter-row');
                if (!filterRow) {
                    filterRow = document.createElement('tr');
                    filterRow.className = 'mfg-filter-row';
                    thead.appendChild(filterRow);
                }
                const filterCells = ['<th></th>'];
                displayFieldKeys.forEach((key) => {
                    const field = fieldMap[key];
                    if (field?.type === 'checkbox') {
                        const currentValue = this.columnFilters[key] || '';
                        filterCells.push(`
                            <th>
                                <select data-filter-column="${key}" style="width:100%;padding:4px 6px;border:1px solid #d1d5db;border-radius:4px;">
                                    <option value="">전체</option>
                                    <option value="y" ${currentValue === 'y' ? 'selected' : ''}>Y</option>
                                    <option value="n" ${currentValue === 'n' ? 'selected' : ''}>N</option>
                                </select>
                            </th>
                        `);
                    } else {
                        filterCells.push(`
                            <th>
                                <input data-filter-column="${key}" type="text" value="${String(this.columnFilters[key] || '').replace(/"/g, '&quot;')}"
                                    placeholder="필터" style="width:100%;padding:4px 6px;border:1px solid #d1d5db;border-radius:4px;">
                            </th>
                        `);
                    }
                });
                filterCells.push('<th></th>');
                filterRow.innerHTML = filterCells.join('');
                filterRow.querySelectorAll('[data-filter-column]').forEach((input) => {
                    const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
                    input.addEventListener('compositionstart', () => {
                        this.isMfgFilterComposing = true;
                    });
                    input.addEventListener('compositionend', (e) => {
                        this.isMfgFilterComposing = false;
                        this.columnFilters[e.target.dataset.filterColumn] = e.target.value || '';
                        this.scheduleMfgColumnFilterApply();
                    });
                    input.addEventListener(eventName, (e) => {
                        if (eventName === 'input' && this.isMfgFilterComposing) return;
                        this.columnFilters[e.target.dataset.filterColumn] = e.target.value || '';
                        if (eventName === 'change') {
                            this.applyMfgColumnFiltersNow();
                            return;
                        }
                        this.scheduleMfgColumnFilterApply();
                    });
                });
            }

            // 이벤트 위임
            mfgTable.removeEventListener('click', this._tableHandler);
            this._tableHandler = (e) => {
                const btn = e.target.closest('[data-action]');
                if (!btn) return;
                const action = btn.dataset.action;
                const id = btn.dataset.id;
                if (typeof this[action] === 'function') this[action](id);
            };
            mfgTable.addEventListener('click', this._tableHandler);

            // 헤더 체크박스 이벤트
            const headerCheckbox = mfgTable.querySelector('thead .header-checkbox');
            if (headerCheckbox) {
                headerCheckbox.addEventListener('change', (e) => {
                    mfgTable.querySelectorAll('tbody .row-checkbox').forEach(cb => cb.checked = e.target.checked);
                    // 제조원가표에는 일괄 작업 버튼이 없다 (없는 함수 호출로 나던 오류 수정, 2026-12-14)
                    if (typeof this.updateBulkDeleteBtn === 'function') this.updateBulkDeleteBtn();
                });
            }

            // boolean 체크박스 이벤트
            mfgTable.querySelectorAll('tbody .mfg-boolean-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', async (e) => {
                    const costId = e.target.dataset.id;
                    const fieldKey = e.target.dataset.field;
                    const cost = this.costs.find(c => c.id === costId);
                    if (!cost || !fieldKey) return;

                    const checked = e.target.checked;
                    const updateData = { [fieldKey]: checked, updatedAt: new Date() };
                    cost[fieldKey] = checked;

                    if (fieldKey === 'inputCompleted') {
                        if (!checked) {
                            cost.salesProfit = 0;
                            cost.salesProfitRate = 0;
                        } else {
                            // 입력 완료 체크는 원가를 다시 계산하지 않는다 (2026-12-05 CFO "다시 계산하지마"):
                            // 저장된 제조가격이 있으면 그 값 기준으로 매출이익만 구한다.
                            const calc = this.calculate(cost);
                            const stored = parseFloat(cost.manufacturingCost);
                            const sales = parseFloat(cost.salesAmount) || 0;
                            cost.salesProfit = stored > 0 ? calc.salesProfit + calc.manufacturingCost - stored : calc.salesProfit;
                            cost.salesProfitRate = sales > 0 ? (cost.salesProfit / sales) * 100 : 0;
                        }
                        updateData.salesProfit = cost.salesProfit;
                        updateData.salesProfitRate = cost.salesProfitRate;
                    }

                    try {
                        await window.firebaseDb.collection('sales').doc('orders')
                            .collection('items').doc(costId)
                            .update(updateData);
                        const allCostItem = this.allCosts.find(c => c.id === costId);
                        if (allCostItem) {
                            allCostItem[fieldKey] = checked;
                            if (fieldKey === 'inputCompleted') {
                                allCostItem.salesProfit = cost.salesProfit;
                                allCostItem.salesProfitRate = cost.salesProfitRate;
                            }
                        }
                        this.renderTable();
                    } catch (err) {
                        console.error(`Failed to update ${fieldKey}:`, err);
                        window.Utils.showNotification('저장 실패', 'error');
                    }
                });
            });

            window.Utils.initResizableColumns(mfgTable);
        } catch (error) {
            console.error('[ManufacturingCosts] renderTable 오류:', error);
        }
    },

    sortMfgCosts(column) {
        if (this.mfgSortState.column === column) {
            this.mfgSortState.direction = this.mfgSortState.direction === 'asc' ? 'desc' : 'asc';
        } else {
            this.mfgSortState.column = column;
            this.mfgSortState.direction = 'asc';
        }
        // 10건씩 모드: 정렬은 전체를 받은 뒤 다시 계산 (받는 동안은 보이는 건만 정렬)
        if (this.partialCosts && !this.isDefaultMfgView()) this.requestFullCosts();

        const dir = this.mfgSortState.direction === 'asc' ? 1 : -1;
        const col = column;

        this.costs.sort((a, b) => {
            let av = a[col], bv = b[col];

            // 날짜
            if (av && av.toDate) av = av.toDate();
            if (bv && bv.toDate) bv = bv.toDate();
            if (av instanceof Date && bv instanceof Date) return (av - bv) * dir;

            // 숫자
            if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;

            // 문자열
            av = av == null ? '' : String(av);
            bv = bv == null ? '' : String(bv);
            return av.localeCompare(bv, 'ko') * dir;
        });

        this.renderTable();
    },

    renderPagination() {
        const paginationContainer = document.getElementById('manufacturingCostsPagination');
        if (!paginationContainer) return;

        // 휴대폰: 페이지 넘김 대신 [더 보기] (2026-12-18)
        const MP = window.MobilePaging;
        if (MP && MP.active()) {
            this.mobileShown = (this.costs || []).length;
            const more = this.filteredCosts.length > this.mobileShown || (this.partialCosts && this.costsHasMore);
            MP.renderMore(paginationContainer, {
                shown: this.mobileShown,
                total: this.partialCosts ? null : this.filteredCosts.length,
                hasMore: more,
                loading: !!this.costsFullLoading,
                note: this.costsFullLoading ? '전체 불러오는 중' : '',
                onMore: () => this.loadMoreCosts()
            });
            return;
        }

        const totalCount = this.filteredCosts.length;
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
                    <label for="mfgPageSizeSelect" style="margin: 0;">페이지당 행:</label>
                    <select id="mfgPageSizeSelect" style="padding: 6px 12px; border: 1px solid #d1d5db; border-radius: 4px;">
                        <option value="10" ${this.pageSize === 10 ? 'selected' : ''}>10개</option>
                        <option value="50" ${this.pageSize === 50 ? 'selected' : ''}>50개</option>
                        <option value="100" ${this.pageSize === 100 ? 'selected' : ''}>100개</option>
                        <option value="200" ${this.pageSize === 200 ? 'selected' : ''}>200개</option>
                    </select>
                </div>

                <div style="display: flex; align-items: center; gap: 8px;">
                    <button class="btn btn-sm" id="mfgPrevPageBtn" ${this.currentPage === 1 ? 'disabled' : ''}>이전</button>`;

        for (let i = startPage; i <= endPage; i++) {
            const isActive = i === this.currentPage;
            html += `<button class="btn btn-sm mfg-page-btn" data-page="${i}" style="min-width: 36px; ${isActive ? 'background: #3b82f6; color: white;' : ''}">${i}</button>`;
        }

        html += `
                    <button class="btn btn-sm" id="mfgNextPageBtn" ${this.currentPage === totalPages ? 'disabled' : ''}>다음</button>
                </div>

                <div style="color: #6b7280; font-size: 0.875rem;">
                    ${(this.currentPage - 1) * this.pageSize + 1} - ${Math.min(this.currentPage * this.pageSize, totalCount)} / 총 ${totalCount}개
                </div>
            </div>`;

        paginationContainer.innerHTML = html;

        // 이벤트 리스너
        document.getElementById('mfgPageSizeSelect')?.addEventListener('change', (e) => {
            this.pageSize = parseInt(e.target.value);
            this.currentPage = 1;
            this.load(1);
        });

        document.getElementById('mfgPrevPageBtn')?.addEventListener('click', () => {
            if (this.currentPage > 1) this.load(this.currentPage - 1);
        });

        document.getElementById('mfgNextPageBtn')?.addEventListener('click', () => {
            const totalCount = this.filteredCosts.length;
            const totalPages = Math.ceil(totalCount / this.pageSize);
            if (this.currentPage < totalPages) this.load(this.currentPage + 1);
        });

        document.querySelectorAll('.mfg-page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = parseInt(btn.dataset.page);
                this.load(page);
            });
        });
    },


    // 나석 배열로부터 폼 필드 업데이트
    populateFormFromStones(stoneArray, wrapper) {
        // 나석갯수 텍스트 포맷팅
        const stoneQtyText = stoneArray
            .map(s => `${s.stoneQty} × ${s.stoneType}`)
            .join(', ');

        // 폼 필드 업데이트
        const stoneQtyDisplay = wrapper.querySelector('#stoneQtyDisplay');
        const stoneQtyInput = wrapper.querySelector('#stoneQtyInput');
        const stoneArrayInput = wrapper.querySelector('#stoneArrayInput');

        if (stoneQtyDisplay) {
            stoneQtyDisplay.textContent = stoneQtyText || '나석정보가 입력되지 않았습니다';
        }
        if (stoneQtyInput) {
            stoneQtyInput.value = stoneQtyText;
        }
        if (stoneArrayInput) {
            stoneArrayInput.value = JSON.stringify(stoneArray);
        }
        // cost.stoneArray도 업데이트 (모달 재오픈 시 참조하기 위함)
        // cost는 wrapper._costRef로 전달받음
        if (wrapper._costRef) {
            wrapper._costRef.stoneArray = JSON.stringify(stoneArray);
        }

        // 실시간 계산 업데이트
        const fd = new FormData(wrapper.querySelector('#modalForm'));
        const data = Object.fromEntries(fd);

        data.stoneArray = JSON.stringify(stoneArray);

        const calc = this.calculate({ ...this._stoneCommissionFields(wrapper._costRef), ...data });

        const calcFields = ['goldValue_auto', 'stoneCostRef', 'manufacturingCost', 'salesProfit', 'salesProfitRate'];
        calcFields.forEach(k => {
            const el = wrapper.querySelector(`[name="${k}"]`);
            if (el) {
                el.value = k === 'salesProfitRate'
                    ? parseFloat(calc[k] || 0).toFixed(1)
                    : Math.round(calc[k] || 0);
            }
        });

        window.Utils.showNotification(`${stoneArray.length}개의 나석이 추가되었습니다`, 'success');
    },

    // 주문의 백화점 나석 결제 수수료 스냅샷 필드만 골라낸다 (폼·CSV 계산용)
    _stoneCommissionFields(order) {
        if (!window.DeptStoneCommission || !order || order.deptStoneApplied === undefined) return {};
        const fields = window.DeptStoneCommission.pickOrderFields(order);
        // 나석결제액 상한(최종주문금액) 계산용
        if (order.orderAmount !== undefined) fields.orderAmount = order.orderAmount;
        return fields;
    },

    calculate(data) {
        const n = k => parseFloat(data[k]) || 0;

        // ========== 자동 계산 로직 ==========
        //
        // 1️⃣ 금값 = 금중량순금해리(g) × 금시세(순금1g)
        const goldValue_auto = n('goldWeightPure') * n('goldMarketPrice');
        // 0은 "수동으로 0원 입력"이 아니라 "수동입력 안 함"으로 간주한다
        // (나석가격(수동입력)의 stoneCostManual과 동일한 규칙). 값이 비어있지
        // 않기만 하면 override로 보던 이전 로직은, 과거 데이터에 저장된 숫자
        // 0이 그대로 폼에 표시되면서 금값(자동)을 항상 0으로 덮어써버리는
        // 문제가 있었다.
        const hasManualGoldValue = n('goldValue') > 0;
        const goldValue = hasManualGoldValue ? n('goldValue') : '';
        const appliedGoldValue = hasManualGoldValue ? goldValue : goldValue_auto;

        // 2️⃣ 제조가격 = 금값 + 물림비 + 공임 + 나석가격(수동입력) + 기타비용
        // 나석 가격 합산 + 보증서 추가금 계산
        let stoneCostRef = 0;
        let stoneWarrantyFeeTotal = 0;
        const stoneWarrantyCostRate = 0.8;  // 보증서 추가금 원가율 80%

        // 새로운 stoneArray 형식 확인 (최우선)
        let stoneArray = null;
        try {
            stoneArray = JSON.parse(data.stoneArray || '[]');
        } catch (e) {
            stoneArray = [];
        }

        if (stoneArray && stoneArray.length > 0) {
            // 새 형식: stoneArray 사용
            stoneCostRef = stoneArray.reduce((sum, s) => sum + (s.totalPrice || 0), 0);
            stoneWarrantyFeeTotal = stoneArray.reduce((sum, s) => sum + (s.warrantyFee || 0), 0);
        } else {
            // 구형식: stoneType1-10 사용 (백워드 호환성)
            for (let i = 1; i <= 10; i++) {
                stoneCostRef += n(`stonePrice${i}`);

                // 보증서 추가금 계산 (증명서 필드에서 VS/VVS 여부 확인)
                const cert = data[`stoneCert${i}`] || '';
                const stoneType = data[`stoneType${i}`];
                const selectedStone = this.diamondRates?.find(d => d.diamondType === stoneType);

                if (selectedStone && cert) {
                    if (cert.includes('VS')) {
                        stoneWarrantyFeeTotal += parseFloat(selectedStone.vsWarrantyFee) || 0;
                    } else if (cert.includes('VVS')) {
                        stoneWarrantyFeeTotal += parseFloat(selectedStone.vvsWarrantyFee) || 0;
                    }
                }
            }
        }

        // 나석가격(참고)은 보증서 원가 80%까지 포함한 기준값으로 저장한다.
        const stoneWarrantyCost = stoneWarrantyFeeTotal * stoneWarrantyCostRate;
        stoneCostRef += stoneWarrantyCost;

        // 수동입력이 있으면 수동, 없으면 참고값 사용
        const stoneUsed = n('stoneCostManual') > 0 ? n('stoneCostManual') : stoneCostRef;

        // 제조가격(VAT포함) = 금값(VAT포함) + (물림비 + 공임 + 도금 + 나석가격 + 기타비용, VAT별도 입력) × 1.1
        // 2026-12-05 CFO: 금은 VAT 포함 가격으로 입력한다(금재고 구매금액·평단가 = 실제 결제금액, VAT포함).
        //   → 금값에는 부가세를 다시 붙이지 않는다. 나머지 항목은 VAT별도로 입력하고 여기서 ×1.1.
        //   이미 저장된 주문은 다시 계산하지 않는다(CFO 10447). 새로 입력·수정하는 주문부터 적용.
        const otherCostExVat = n('settingCost') + n('laborCost') + n('platingCost') + stoneUsed + n('otherCost');
        const manufacturingCost = appliedGoldValue + otherCostExVat * 1.1;

        // 3️⃣ 매출이익 = 매출 × (1 - 수수료율(%)/100) - 제조가격(VAT포함)
        // 백화점 나석 결제 분리 수수료(deptStoneApplied) 주문은 나석결제액 × 나석수수료율 + 나머지 × 수수료율
        const commissionRate = n('commissionRate') || 0;
        const commissionCost = window.DeptStoneCommission
            ? window.DeptStoneCommission.getOrderCommission(data).total
            : n('salesAmount') * (commissionRate / 100);
        const netSalesAmount = n('salesAmount') - commissionCost;
        const salesProfit = netSalesAmount - manufacturingCost;

        // 4️⃣ 매출이익률(%) = 매출이익 / 매출 × 100
        const salesProfitRate = n('salesAmount') > 0
            ? (salesProfit / n('salesAmount')) * 100 : 0;

        return {
            ...data,
            goldValue_auto,
            goldValue,
            stoneCostRef,
            stoneWarrantyFeeTotal,
            manufacturingCost,
            salesProfit,
            salesProfitRate
        };
    },

    async showForm(costId = null) {
        // 신규 입력 불가 - costId가 없으면 경고 후 반환
        if (!costId) {
            window.Utils.showNotification('제조원가는 매출표에서 신규 입력됩니다.', 'info');
            return;
        }

        const required = await window.Utils.getRequiredFields('manufacturingCosts');
        const cost = costId ? this.costs.find(c => c.id === costId) : null;
        // productionMonth 필드 제외, orderId 는 아래 orderField 로 맨 위에 한 번만 표시 (중복 표시 방지)
        const allFields = [...this.BASE_FIELDS.filter(f => f.key !== 'productionMonth' && f.key !== 'orderId')];

        // 매출금액 참고 필드 추가
        const salesField = { key: 'salesAmount', label: '매출금액(이익계산용)', type: 'number', calc: false };
        // 주문번호 필드 추가
        const orderField = { key: 'orderId', label: '주문번호(연결)', type: 'text', calc: false };
        // 수수료율 참고 필드 추가 (매출표에서 가져옴, 이익 계산에 사용)
        const commissionField = { key: 'commissionRate', label: '수수료율(%)(참고)', type: 'number', calc: false };
        
        // 금시세 기본값: 기존 저장값 우선(절대 바꾸지 않음), 없으면 그 주문 주문일 시점의 금재고 평단가
        // (금재고 매입·사용 장부 이동평균 기준. 첫 매입 이전 주문은 첫 매입 평단가)
        let defaultGoldPrice = null;
        if (cost && cost.goldMarketPrice && cost.goldMarketPrice !== 0) {
            defaultGoldPrice = cost.goldMarketPrice;
        } else if (window.GoldInventoryModule?.getAvgPriceAt) {
            defaultGoldPrice = await window.GoldInventoryModule.getAvgPriceAt(cost?.orderDate);
        } else if (window.GoldInventoryModule?.getLatestAvgPrice) {
            defaultGoldPrice = await window.GoldInventoryModule.getLatestAvgPrice();
        }

        const makeInput = (f) => {
            // 금시세: 기존값이 있으면 사용, 없으면 defaultGoldPrice(주문일 시점 금재고 평단가) 사용
            let val = cost?.[f.key] ?? '';
            if (f.key === 'goldMarketPrice' && (!val || val === 0)) {
                if (defaultGoldPrice) val = Math.round(defaultGoldPrice);
            }
            // 주문번호(orderId), 매출금액(salesAmount), 수수료율(commissionRate)은 수정 불가 (매출표에서 관리)
            const isReadOnly = f.key === 'orderId' || f.key === 'salesAmount' || f.key === 'commissionRate' || f.calc;
            const isRequired = !isReadOnly && f.type !== 'checkbox' && required.includes(f.key);

            // "입력 완료" 체크박스 특별 처리
            if (f.type === 'checkbox') {
                const checked = cost?.[f.key] ? 'checked' : '';
                return `
                    <div class="form-group">
                        <label style="display:flex; align-items:center; gap:8px;">
                            <input type="checkbox" name="${f.key}" ${checked}>
                            <span>${f.label}</span>
                        </label>
                    </div>`;
            }

            // 금시세 안내 (2026-12-05 CFO: 금은 VAT 포함 가격으로 입력)
            const hint = f.key === 'goldMarketPrice'
                ? '<p style="font-size:12px;color:#6b7280;margin:4px 0 0;">금시세는 VAT 포함 가격으로 입력합니다(기본값: 주문일 시점 금재고 평단가). 금값에는 부가세를 다시 붙이지 않습니다. 물림비·공임·도금·나석·기타는 VAT 별도 금액으로 입력합니다.</p>'
                : '';
            return `
                <div class="form-group">
                    <label>${f.label}${f.calc ? ' <span style="color:#9ca3af;font-size:0.75rem">(자동)</span>' : ''}${isRequired ? ' <span style="color:red">*</span>' : ''}</label>
                    <input type="${f.type}" name="${f.key}" value="${f.calc && val !== '' ? Math.round(val) : val}" step="0.01"
                        ${isReadOnly ? 'readonly style="background:#f3f4f6;"' : ''}
                        ${isRequired ? 'required' : ''}>${hint}
                </div>`;
        };

        // 나석 섹션을 새로운 모달형 UI로 변경
        const stoneSection = `
            <div style="grid-column:1/-1; border-top:1px solid #e5e7eb; padding-top:16px; margin-top:16px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <strong style="font-size:0.95rem; color:#1f2937;">나석 정보</strong>
                    <button type="button" class="btn btn-sm btn-outline" id="stoneInfoBtn" data-cost-id="${costId || ''}">
                        나석정보 입력
                    </button>
                </div>
                <div id="stoneQtyDisplay"
                    style="padding:12px; background:#f9fafb; border-radius:6px; border:1px solid #e5e7eb; min-height:40px; color:#374151; font-size:0.95rem;">
                    ${(() => {
                        // stoneQty_text가 있으면 사용
                        if (cost?.stoneQty_text) return cost.stoneQty_text;
                        // stoneArray(JSON)가 있으면 파싱해서 사용
                        if (cost?.stoneArray) {
                            try {
                                const arr = JSON.parse(cost.stoneArray);
                                if (arr.length > 0) {
                                    return arr.map(s => `${s.stoneQty || s.qty || 0} × ${s.stoneType || s.type || ''}`).join(', ');
                                }
                            } catch(e) {}
                        }
                        // stones 배열이 있으면 사용 (legacy 형식)
                        if (cost?.stones && cost.stones.length > 0) {
                            return cost.stones.map(s => `${s.stoneQty || s.qty || 0} × ${s.stoneType || s.type || ''}`).join(', ');
                        }
                        return '나석정보가 입력되지 않았습니다';
                    })()}
                </div>
                <input type="hidden" name="stoneQty_text" id="stoneQtyInput" value="${cost?.stoneQty_text || ''}">
                <input type="hidden" name="stoneArray" id="stoneArrayInput" value='${(() => {
                    if (cost?.stoneArray) return cost.stoneArray;
                    if (cost?.stones) return JSON.stringify(cost.stones);
                    return '[]';
                })()}'>
            </div>
        `;

        const body = `
            <div class="form-grid">
                ${makeInput(orderField)}
                ${makeInput(salesField)}
                ${makeInput(commissionField)}
                ${allFields.map(makeInput).join('')}
                ${stoneSection}
            </div>`;

        const wrapper = window.Utils.openModal(
            '제조원가 수정', body,
            async (data, w) => {
                Object.keys(data).forEach(k => {
                    if (k === 'inputCompleted') {
                        // 체크박스 값 boolean으로 변환
                        data[k] = data[k] === 'on' || data[k] === true;
                    } else if (k === 'goldValue') {
                        const rawGoldValue = String(data[k] ?? '').trim();
                        data[k] = rawGoldValue === '' ? '' : (parseFloat(rawGoldValue) || 0);
                    } else if (k !== 'orderId' && k !== 'productionMonth' && k !== 'stoneArray' && k !== 'stoneQty_text') {
                        data[k] = parseFloat(data[k]) || 0;
                    }
                });
                // 나석 결제 분리 수수료 필드는 폼에 없으므로 기존 주문 값을 넣어 계산한다
                const calculated = this.calculate({ ...this._stoneCommissionFields(cost), ...data });
                // 수정만 가능 (신규 입력은 매출표에서만)
                await window.firebaseDb.collection('sales').doc('orders')
                    .collection('items').doc(costId)
                    .update({ ...calculated, updatedAt: new Date() });
                // 나석중량·나석정보 변경 시 백화점 나석 결제 수수료 재계산 (적용 시작일 이후·기적용 주문만)
                if (window.DeptStoneCommission) {
                    await window.DeptStoneCommission.applyToSavedOrder(costId);
                }
                w.remove();
                const savedPage = this.currentPage;
                this.allCosts = [];  // 캐시 비우기
                this.load(savedPage);
            }
        );

        // cost 참조 저장 (populateFormFromStones에서 업데이트하기 위함)
        wrapper._costRef = cost;

        // 나석정보 입력 버튼 클릭 이벤트
        const stoneInfoBtn = wrapper.querySelector('#stoneInfoBtn');
        if (stoneInfoBtn) {
            stoneInfoBtn.addEventListener('click', async () => {
                // 1. 이미 수정된 나석 정보가 있으면 사용 (stones 또는 stoneArray)
                let existingStones = [];
                
                // stoneArray가 있으면 그것 사용 (새 형식)
                if (cost?.stoneArray) {
                    try {
                        existingStones = JSON.parse(cost.stoneArray);
                    } catch (e) { existingStones = []; }
                }
                
                // 없으면 stones 배열에서 로드 (legacy 형식: {type, qty} 또는 {stoneType, stoneQty})
                if (existingStones.length === 0 && cost?.stones && cost.stones.length > 0) {
                    existingStones = cost.stones.map(s => ({
                        stoneType: s.stoneType || s.type || '',
                        stoneQty: s.stoneQty || s.qty || 0,
                        stoneCert: s.stoneCert || '',
                        stonePrice: s.stonePrice || 0,
                        warrantyFee: s.warrantyFee || 0
                    }));
                }

                // 2. 없으면 제품단가표에서 기본 나석 정보 로드 (상품명 우선, 다음 productCode)
                if (existingStones.length === 0) {
                    // productRates가 없으면 먼저 로드
                    if (!this.productRates || this.productRates.length === 0) {
                        const snap = await window.firebaseDb
                            .collection('prices').doc('productRates').collection('items').get();
                        this.productRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                    }
                    
                    // diamondRates가 없으면 먼저 로드
                    if (!this.diamondRates || this.diamondRates.length === 0) {
                        const snap = await window.firebaseDb
                            .collection('prices').doc('diamondRates').collection('items').get();
                        this.diamondRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                    }
                    console.log('[나석정보] diamondRates diamondTypes:', this.diamondRates.map(d => d.diamondType));
                    const product = this.findProductRate(this.productRates, {
                        productCode: cost?.productCode,
                        productName: cost?.productName
                    });
                    if (product && product.stones && product.stones.length > 0) {
                        const productWarranty = product.stoneWarranty || '없음';
                        existingStones = product.stones.map(s => {
                            const stoneTypeKey = s.stoneType || s.type || '';
                            const diamond = this.diamondRates.find(d => d.diamondType === stoneTypeKey);
                            const stonePrice = diamond?.costWithoutVat || 0;
                            const qty = s.stoneQty || s.qty || 0;
                            const warrantyFee = (productWarranty === 'VS' ? (diamond?.vsWarrantyFee || 0)
                                             : productWarranty === 'VVS' ? (diamond?.vvsWarrantyFee || 0) : 0) * qty;
                            return {
                                stoneType: stoneTypeKey,
                                stoneQty: qty,
                                stonePrice: stonePrice,
                                totalPrice: stonePrice * qty,
                                warrantyFee: warrantyFee
                            };
                        });
                    }
                }

                window.StoneInputModalModule.open(this.diamondRates, existingStones, (stoneArray) => {
                    this.populateFormFromStones(stoneArray, wrapper);
                });
            });
        }

        // 실시간 계산
        const updateCalculatedFields = () => {
            const fd = new FormData(wrapper.querySelector('#modalForm'));
            const data = Object.fromEntries(fd);
            const calc = this.calculate({ ...this._stoneCommissionFields(cost), ...data });
            ['goldValue_auto','stoneCostRef','manufacturingCost','salesProfit','salesProfitRate'].forEach(k => {
                const el = wrapper.querySelector(`[name="${k}"]`);
                if (el) el.value = Math.round(calc[k] || 0);
            });
        };
        wrapper.querySelector('#modalForm').addEventListener('input', updateCalculatedFields);

        // VAT포함으로 보이는 물림비·공임·도금·나석(수동)·기타 입력 경고 + 저장 시 확인창 (저장 로직·필드는 그대로)
        if (window.VatInputGuard) {
            window.VatInputGuard.attach(wrapper.querySelector('#modalForm'), wrapper);
        }

        // 나석 종류 선택 시 자동 가격 제안
        for (let i = 1; i <= 10; i++) {
            const stoneTypeSelect = wrapper.querySelector(`[name="stoneType${i}"]`);
            if (stoneTypeSelect) {
                stoneTypeSelect.addEventListener('change', () => {
                    const stoneTypeValue = stoneTypeSelect.value;
                    const selectedStone = this.diamondRates.find(d => d.diamondType === stoneTypeValue);

                    if (selectedStone) {
                        // 나석 가격 자동 입력
                        const priceInput = wrapper.querySelector(`[name="stonePrice${i}"]`);
                        if (priceInput) {
                            priceInput.value = selectedStone.costWithoutVat || '';
                        }

                        // 보증서 기본값 제안 (증명서 필드에 미리 값 설정)
                        const certInput = wrapper.querySelector(`[name="stoneCert${i}"]`);
                        if (certInput && !certInput.value) {
                            certInput.placeholder = 'VS 또는 VVS 입력';
                        }

                        // 계산 업데이트
                        updateCalculatedFields();
                    }
                });
            }
        }
    },


    downloadTemplate() {
        // 제작월(productionMonth) 필드 제외
        window.Utils.downloadCsvTemplate(
            [...this.BASE_FIELDS.filter(f => !f.calc && f.key !== 'productionMonth'), ...this.STONE_FIELDS],
            '제조원가표_양식.csv');
    },
    downloadData() {
        const displayFields = this.getDisplayFieldDefs();
        const rows = this.costs.map(cost => {
            const row = {};

            displayFields.forEach(field => {
                let value = cost[field.key];

                if (field.type === 'checkbox') {
                    if (field.key === 'delivered') {
                        value = cost.delivered ? '배송완료' : '미완료';
                    } else {
                        value = cost[field.key] ? '완료' : '미완료';
                    }
                } else if (!cost.inputCompleted && (field.key === 'salesProfit' || field.key === 'salesProfitRate')) {
                    value = '미입력';
                } else if (field.key === 'stoneCostManual' && (!value || value === 0)) {
                    value = cost.stoneCostRef || 0;
                } else if (field.key === 'orderDate' && value) {
                    const date = value.toDate ? value.toDate() : new Date(value);
                    value = isNaN(date.getTime()) ? '' : date.toLocaleDateString('ko-KR');
                } else if (field.key === 'salesProfitRate' && value !== undefined && value !== null && value !== '') {
                    value = Math.round(value) + '%';
                } else if (field.type === 'number' && value !== undefined && value !== null && value !== '') {
                    value = field.calc ? Math.round(value) : value;
                } else if (value === undefined || value === null) {
                    value = '';
                }

                row[field.key] = value;
            });

            return row;
        });

        window.Utils.downloadCsvData(displayFields, rows, '제조원가표.csv');
    },

    openCsvUpload() {
        // 제작월(productionMonth) 필드 제외
        window.Utils.openCsvUploadModal(
            [...this.BASE_FIELDS.filter(f => !f.calc && f.key !== 'productionMonth'), ...this.STONE_FIELDS],
            async (rows) => {
                const batch = window.firebaseDb.batch();
                const collection = window.firebaseDb
                    .collection('sales').doc('orders').collection('items');

                for (const row of rows) {
                    // ✅ 각 행에 대해 calculate() 호출하여 자동 계산 필드 채우기
                    const existingOrder = (this.allCosts || []).find(c => c.id === row.orderId)
                        || (this.costs || []).find(c => c.id === row.orderId);
                    const calculatedRow = this.calculate({ ...this._stoneCommissionFields(existingOrder), ...row });

                    // orderId를 문서 ID로 사용하거나, 새 ID 생성
                    const docId = row.orderId || window.firebaseDb.collection('_').doc().id;
                    const docRef = collection.doc(docId);
                    batch.set(docRef, {
                        ...calculatedRow,
                        // 주문ID 없이 새로 만드는 문서: 대시보드 조회용 배송완료 값을 꼭 저장
                        ...(row.orderId ? {} : { delivered: /^(y|yes|true|1)$/i.test(String(row.delivered ?? '').trim()) }),
                        updatedAt: new Date()
                    }, { merge: true }); // 기존 필드(salesAmount 등) 보존
                }

                await batch.commit();
                this.load();
                window.Utils.showNotification('제조원가 정보가 업로드되었습니다. (자동 계산 적용됨)', 'success');
            }
        );
    },

    /**
     * 주문ID로부터 제품단가표의 나석정보를 조회하여 자동으로 채워줌
     * @param {string} orderId - 주문 문서 ID
     */
    async autoFillFromProductRates(orderId) {
        try {
            // 주문 정보 조회
            const orderDoc = await window.firebaseDb
                .collection('sales').doc('orders').collection('items').doc(orderId).get();

            if (!orderDoc.exists) return;

            const order = orderDoc.data();
            const productName = order.productName || '';
            const productCode  = order.productCode  || '';

            if (!productName && !productCode) return;

            // 제품단가표 - 캐시 우선, 없으면 Firestore 조회
            let productRates = this.productRates;
            if (!productRates || productRates.length === 0) {
                const snap = await window.firebaseDb
                    .collection('prices').doc('productRates').collection('items').get();
                productRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            const targetProduct = this.findProductRate(productRates, { productCode, productName });

            if (!targetProduct || !targetProduct.stones || targetProduct.stones.length === 0) {
                window.Utils.showNotification(
                    `"${productName || productCode}"의 나석정보가 제품가격표에 등록되지 않았습니다.`, 'warning'
                );
                return;
            }

            // 나석 단가표 - 캐시 우선, 없으면 Firestore 조회
            let diamondRates = this.diamondRates;
            if (!diamondRates || diamondRates.length === 0) {
                const snap = await window.firebaseDb
                    .collection('prices').doc('diamondRates').collection('items').get();
                diamondRates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            // 제품 stones [{type, qty}] → stoneArray [{stoneType, stoneQty, stonePrice, totalPrice, warrantyFee}]
            const warranty = targetProduct.stoneWarranty || '없음';
            const stoneArray = targetProduct.stones
                .filter(s => s.type && s.qty > 0)
                .map(s => {
                    const diamond = diamondRates.find(d => d.diamondType === s.type);
                    const stonePrice = diamond?.costWithoutVat || 0;
                    const totalPrice = stonePrice * s.qty;
                    const warrantyFee = warranty === 'VS'  ? (diamond?.vsWarrantyFee  || 0)
                                      : warranty === 'VVS' ? (diamond?.vvsWarrantyFee || 0) : 0;
                    return { stoneType: s.type, stoneQty: s.qty, stonePrice, totalPrice, warrantyFee };
                });

            if (stoneArray.length === 0) {
                window.Utils.showNotification(
                    `"${productName}"의 나석정보가 제품가격표에 등록되지 않았습니다.`, 'warning'
                );
                return;
            }

            // stoneQty_text 생성
            const stoneQtyText = stoneArray
                .map(s => `${s.stoneQty} × ${s.stoneType}`).join(', ');

            // calculate()로 파생 필드 계산 (기존 주문 데이터 + stoneArray 주입)
            const dataForCalc = {
                ...order,
                stoneArray: JSON.stringify(stoneArray),
                stoneQty_text: stoneQtyText,
                stoneCostManual: order.stoneCostManual || 0
            };
            const calculated = this.calculate(dataForCalc);

            // Firestore 업데이트 (set with merge: 문서가 없어도 오류 없음)
            await window.firebaseDb
                .collection('sales').doc('orders').collection('items').doc(orderId)
                .set({
                    ...calculated,
                    stoneArray:    JSON.stringify(stoneArray),
                    stoneQty_text: stoneQtyText,
                    stones:        targetProduct.stones, // 원본 보관
                    updatedAt:     new Date()
                }, { merge: true });

            window.Utils.showNotification(
                `"${productName}"의 나석정보가 자동으로 입력되었습니다.`, 'success'
            );

        } catch (error) {
            console.error('[ManufacturingCosts] autoFillFromProductRates error:', error);
            window.Utils.showNotification(
                '나석정보 자동입력 중 오류가 발생했습니다: ' + error.message, 'error'
            );
        }
    },

    /**
     * 전체 주문의 나석정보를 제품단가표 기준으로 일괄 재채움
     * - productCode 우선 매칭 → 없으면 productName 정확 매칭
     * - stoneArray/stoneQty_text/stones 필드 덮어씀
     * - 제조원가 파생값도 재계산
     * @param {Function} [onProgress] - (done, total, productName) 콜백
     * @returns {{ updated: number, skipped: number, errors: string[] }}
     */
    async batchRefillStoneInfo(onProgress) {
        const result = { updated: 0, skipped: 0, errors: [] };

        try {
            const [ordersSnap, ratesSnap, diamondSnap] = await Promise.all([
                window.firebaseDb.collection('sales').doc('orders').collection('items').get(),
                window.firebaseDb.collection('prices').doc('productRates').collection('items').get(),
                window.firebaseDb.collection('prices').doc('diamondRates').collection('items').get(),
            ]);

            const productRates = ratesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            const diamondRates = diamondSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            const orders = ordersSnap.docs.map(d => ({ _docId: d.id, ...d.data() }));
            const total = orders.length;

            const col = window.firebaseDb.collection('sales').doc('orders').collection('items');

            for (let i = 0; i < orders.length; i++) {
                const order = orders[i];
                const { _docId, productName = '', productCode = '' } = order;

                if (onProgress) onProgress(i + 1, total, productName);

                if (!productName && !productCode) { result.skipped++; continue; }

                const targetProduct = this.findProductRate(productRates, { productCode, productName });
                if (!targetProduct || !targetProduct.stones || targetProduct.stones.length === 0) {
                    result.skipped++;
                    continue;
                }

                const warranty = targetProduct.stoneWarranty || '없음';
                const stoneArray = targetProduct.stones
                    .filter(s => (s.type || s.stoneType) && (s.qty || s.stoneQty) > 0)
                    .map(s => {
                        const typeKey = s.type || s.stoneType || '';
                        const qty = s.qty || s.stoneQty || 0;
                        const diamond = diamondRates.find(d => d.diamondType === typeKey);
                        const stonePrice = diamond?.costWithoutVat || 0;
                        const warrantyFee = (warranty === 'VS'  ? (diamond?.vsWarrantyFee  || 0)
                                          : warranty === 'VVS' ? (diamond?.vvsWarrantyFee || 0) : 0) * qty;
                        return { stoneType: typeKey, stoneQty: qty, stonePrice, totalPrice: stonePrice * qty, warrantyFee };
                    });

                if (stoneArray.length === 0) { result.skipped++; continue; }

                const stoneQtyText = stoneArray.map(s => `${s.stoneQty} × ${s.stoneType}`).join(', ');
                const dataForCalc = { ...order, stoneArray: JSON.stringify(stoneArray), stoneQty_text: stoneQtyText };
                const calculated = this.calculate(dataForCalc);

                try {
                    await col.doc(_docId).set({
                        ...calculated,
                        stoneArray:    JSON.stringify(stoneArray),
                        stoneQty_text: stoneQtyText,
                        stones:        targetProduct.stones,
                        updatedAt:     new Date()
                    }, { merge: true });
                    result.updated++;
                } catch (e) {
                    result.errors.push(`${productName}(${_docId}): ${e.message}`);
                }
            }
        } catch (err) {
            result.errors.push('일괄 처리 오류: ' + err.message);
        }

        return result;
    },
};
