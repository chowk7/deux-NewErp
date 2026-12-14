/**
 * 판관비 모듈
 */
window.AdminExpensesModule = {

    ACCOUNT_TYPES: ['R&D비용','광고선전비','재료매입','판관비','운송비','지급수수료','포장비','임대료','기타'],

    FIELDS: [
        { key: 'date',          label: '날짜',     type: 'date'   },
        { key: 'accountType',   label: '계정과목', type: 'select', options: [] }, // 동적으로 설정
        { key: 'description',   label: '거래내용', type: 'text'   },
        { key: 'vendor',        label: '거래처',   type: 'text'   },
        { key: 'amount',        label: '금액',     type: 'number' },
        // 구매경로 (2026-11-25 CFO): 빈 값/누락 = 공통(간접비). 값이 있으면 그 경로의 직접비로 P&L 에 잡힌다.
        { key: 'purchasePath',  label: '구매경로', type: 'select', options: [], emptyLabel: '공통(간접비)' },
        { key: 'paymentMethod', label: '결제방식', type: 'select',
          options: ['법인카드','계좌이체','현금','기타'] },
        { key: 'isBizExpense',  label: '비용처리', type: 'select',
          options: ['처리','미처리'] },
        { key: 'expenseMonth',  label: '비용월',   type: 'text', placeholder: 'MM' },
        { key: 'expenseYear',   label: '비용연도', type: 'text', placeholder: 'YYYY' },
    ],

    expenses: [],
    allExpenses: [],
    filteredExpenses: [],
    filterYear: new Date().getFullYear(),
    filterMonth: '',
    // 페이지 나눔 + 선택 (2026-12-14): 선택은 페이지와 무관하게 유지, 전체선택 = 검색 결과 전체 (기존 PC 동작)
    pageSize: 50,
    currentPage: 1,
    selectedIds: new Set(),
    sortState: { column: 'date', direction: 'desc' },
    COMMON_PATH_LABEL: '공통(간접비)',
    COMMON_FILTER_VALUE: '__common__',
    searchFilters: {
        date: '',
        accountType: '',
        purchasePath: '',
        description: '',
        vendor: '',
        amount: ''
    },

    /**
     * 구매경로 선택값 — 매출(주문) 입력의 구매경로 목록을 그대로 쓴다 (SalesManagementModule.ORDER_FIELDS).
     * 모듈이 아직 없을 때만 같은 기본값으로 대체.
     */
    getPurchasePathOptions() {
        const field = window.SalesManagementModule?.ORDER_FIELDS?.find(f => f.key === 'purchasePath');
        const opts = Array.isArray(field?.options) && field.options.length ? field.options : ['온라인', '오프라인'];
        return opts.map(o => String(o).trim()).filter(Boolean);
    },

    /** 저장/업로드 값 정리: 공통 표기·빈 값 → '', 목록 값은 그대로, 그 외는 null(알 수 없음) */
    normalizePurchasePath(value) {
        const v = String(value ?? '').trim();
        if (!v || v === '공통' || v === this.COMMON_PATH_LABEL || v === '간접비' || v === '-') return '';
        return this.getPurchasePathOptions().includes(v) ? v : null;
    },

    purchasePathLabel(expense = {}) {
        const v = String(expense.purchasePath ?? '').trim();
        return v || this.COMMON_PATH_LABEL;
    },

    async init() {
        // FIELDS의 accountType options 동적으로 설정
        this.FIELDS.find(f => f.key === 'accountType').options = this.ACCOUNT_TYPES;
        this.FIELDS.find(f => f.key === 'purchasePath').options = this.getPurchasePathOptions();

        document.getElementById('addAdminExpenseBtn')
            ?.addEventListener('click', () => this.showForm());
        document.getElementById('bulkDeleteAdminExpenseBtn')
            ?.addEventListener('click', () => this.bulkDelete());

        this.renderYearOptions();
        document.getElementById('expenseYearFilter')
            ?.addEventListener('change', (e) => {
                this.filterYear = e.target.value;
                this.load();
            });
        document.getElementById('expenseMonthFilter')
            ?.addEventListener('change', (e) => {
                this.filterMonth = e.target.value;
                this.load();
            });

        document.getElementById('expenseDateSearch')
            ?.addEventListener('input', (e) => {
                this.searchFilters.date = e.target.value.trim();
                this.applyFiltersAndSort();
            });
        document.getElementById('expenseAccountTypeFilter')
            ?.addEventListener('change', (e) => {
                this.searchFilters.accountType = e.target.value;
                this.applyFiltersAndSort();
            });
        document.getElementById('expensePurchasePathFilter')
            ?.addEventListener('change', (e) => {
                this.searchFilters.purchasePath = e.target.value;
                this.applyFiltersAndSort();
            });
        document.getElementById('expenseDescriptionSearch')
            ?.addEventListener('input', (e) => {
                this.searchFilters.description = e.target.value.trim();
                this.applyFiltersAndSort();
            });
        document.getElementById('expenseVendorSearch')
            ?.addEventListener('input', (e) => {
                this.searchFilters.vendor = e.target.value.trim();
                this.applyFiltersAndSort();
            });
        document.getElementById('expenseAmountSearch')
            ?.addEventListener('input', (e) => {
                this.searchFilters.amount = e.target.value.trim();
                this.applyFiltersAndSort();
            });
        document.getElementById('expenseFilterResetBtn')
            ?.addEventListener('click', () => this.resetFilters());

        // CSV 버튼 리스너
        document.getElementById('csvUploadAdminBtn')
            ?.addEventListener('click', () => this.openCsvUpload());
        document.getElementById('downloadAdminTemplateBtn')
            ?.addEventListener('click', () => this.downloadTemplate());
        document.getElementById('downloadAdminDataBtn')
            ?.addEventListener('click', () => this.downloadData());

        // 표시항목 설정
        document.getElementById('adminDisplaySettingsBtn')
            ?.addEventListener('click', () => this.openDisplaySettings());

        // 새로고침 버튼
        document.getElementById('adminRefreshBtn')
            ?.addEventListener('click', async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                btn.textContent = '⏳ 로딩중...';
                this.allExpenses = [];
                await this.load();
                btn.disabled = false;
                btn.textContent = '🔄 새로고침';
            });
    },

    openDisplaySettings() {
        window.Utils.openDisplayFieldsModal('adminExpenses', this.FIELDS,
            () => this.load());
    },

    /** 연도 선택칸: 전체 + 2024 ~ 올해, 처음엔 올해 (조회도 올해만) */
    renderYearOptions() {
        const select = document.getElementById('expenseYearFilter');
        if (!select) return;
        const thisYear = new Date().getFullYear();
        const cur = String(this.filterYear ?? '');
        const years = [];
        for (let y = Math.max(thisYear, parseInt(cur, 10) || thisYear); y >= 2024; y--) years.push(y);
        select.innerHTML = '<option value="">전체</option>' + years.map(y => `<option value="${y}">${y}</option>`).join('');
        select.value = cur;
    },

    async load() {
        let query = window.firebaseDb
            .collection('sales').doc('adminExpenses').collection('items')
            .orderBy('date', 'desc');

        const yearNum = parseInt(this.filterYear);
        if (!isNaN(yearNum) && yearNum > 0) {
            query = query.where('expenseYear', '==', String(yearNum));
        }

        const snap = await query.get();
        this.allExpenses = snap.docs.map(d => ({ id: d.id, ...d.data() }));

        this.populateAccountTypeFilter();
        this.populatePurchasePathFilter();
        this.applyFiltersAndSort();
    },

    normalizeDateString(value) {
        if (!value) return '';
        if (value.toDate) value = value.toDate();
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    },

    applyFiltersAndSort() {
        const amountQuery = String(this.searchFilters.amount || '').replace(/,/g, '').trim();
        const dateQuery = String(this.searchFilters.date || '').replace(/\./g, '-').replace(/\s+/g, '');
        const descriptionQuery = String(this.searchFilters.description || '').toLowerCase();
        const vendorQuery = String(this.searchFilters.vendor || '').toLowerCase();

        let data = [...this.allExpenses];

        if (this.filterMonth) {
            data = data.filter(e =>
                String(e.expenseMonth).padStart(2, '0') === String(this.filterMonth).padStart(2, '0'));
        }

        if (dateQuery) {
            data = data.filter(e => this.normalizeDateString(e.date).includes(dateQuery));
        }
        if (this.searchFilters.accountType) {
            data = data.filter(e => String(e.accountType || '') === this.searchFilters.accountType);
        }
        if (this.searchFilters.purchasePath) {
            const want = this.searchFilters.purchasePath === this.COMMON_FILTER_VALUE ? '' : this.searchFilters.purchasePath;
            data = data.filter(e => String(e.purchasePath ?? '').trim() === want);
        }
        if (descriptionQuery) {
            data = data.filter(e => String(e.description || '').toLowerCase().includes(descriptionQuery));
        }
        if (vendorQuery) {
            data = data.filter(e => String(e.vendor || '').toLowerCase().includes(vendorQuery));
        }
        if (amountQuery) {
            data = data.filter(e => String(parseFloat(e.amount) || 0).includes(amountQuery));
        }

        const { column, direction } = this.sortState;
        const dir = direction === 'asc' ? 1 : -1;
        data.sort((a, b) => {
            let av = a[column];
            let bv = b[column];

            if (column === 'date') {
                av = this.normalizeDateString(av);
                bv = this.normalizeDateString(bv);
            } else if (column === 'amount') {
                av = parseFloat(av) || 0;
                bv = parseFloat(bv) || 0;
                return (av - bv) * dir;
            } else {
                av = String(av || '').toLowerCase();
                bv = String(bv || '').toLowerCase();
            }

            return String(av).localeCompare(String(bv), 'ko') * dir;
        });

        this.filteredExpenses = data;
        this.expenses = data;
        // 검색·정렬이 바뀌면 기존처럼 선택을 풀고 첫 페이지로
        this.selectedIds = new Set();
        this.currentPage = 1;
        this.renderTable();
        this.renderSummary();
        this.renderResultCount();
    },

    populateAccountTypeFilter() {
        const select = document.getElementById('expenseAccountTypeFilter');
        if (!select) return;

        const currentValue = this.searchFilters.accountType || '';
        select.innerHTML = `
            <option value="">전체</option>
            ${this.ACCOUNT_TYPES.map(type => `
                <option value="${type}" ${type === currentValue ? 'selected' : ''}>${type}</option>
            `).join('')}
        `;
    },

    populatePurchasePathFilter() {
        const select = document.getElementById('expensePurchasePathFilter');
        if (!select) return;
        const current = this.searchFilters.purchasePath || '';
        const paths = Array.from(new Set([
            ...this.getPurchasePathOptions(),
            ...this.allExpenses.map(e => String(e.purchasePath ?? '').trim()).filter(Boolean),
        ]));
        const opt = (value, label) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`;
        select.innerHTML = opt('', '전체') + opt(this.COMMON_FILTER_VALUE, this.COMMON_PATH_LABEL)
            + paths.map(p => opt(p, p)).join('');
    },

    renderResultCount() {
        const countEl = document.getElementById('expenseResultCount');
        if (!countEl) return;
        countEl.textContent = `검색 건수 ${this.expenses.length}건`;
    },

    resetFilters() {
        this.searchFilters = {
            date: '',
            accountType: '',
            purchasePath: '',
            description: '',
            vendor: '',
            amount: ''
        };

        const ids = [
            'expenseDateSearch',
            'expenseDescriptionSearch',
            'expenseVendorSearch',
            'expenseAmountSearch'
        ];
        ids.forEach((id) => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });
        const accountSelect = document.getElementById('expenseAccountTypeFilter');
        if (accountSelect) accountSelect.value = '';
        const pathSelect = document.getElementById('expensePurchasePathFilter');
        if (pathSelect) pathSelect.value = '';

        this.applyFiltersAndSort();
    },

    toggleSort(column) {
        if (this.sortState.column === column) {
            this.sortState.direction = this.sortState.direction === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortState = { column, direction: column === 'date' || column === 'amount' ? 'desc' : 'asc' };
        }
        this.applyFiltersAndSort();
    },

    renderTable() {
        const tbody = document.querySelector('#adminExpensesTable tbody');
        if (!tbody) return;
        if (this.expenses.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" style="text-align:center">데이터가 없습니다.</td></tr>`;
            this.renderPagination();
            this.updateBulkDeleteButton();
            return;
        }
        const totalPages = Math.max(1, Math.ceil(this.expenses.length / this.pageSize));
        if (this.currentPage > totalPages) this.currentPage = totalPages;
        const start = (this.currentPage - 1) * this.pageSize;
        tbody.innerHTML = this.expenses.slice(start, start + this.pageSize).map(e => {
            // date를 포맷팅
            let dateStr = '-';
            if (e.date) {
                if (e.date.toDate) {
                    dateStr = new Date(e.date.toDate()).toLocaleDateString('ko-KR');
                } else if (typeof e.date === 'string') {
                    dateStr = new Date(e.date).toLocaleDateString('ko-KR');
                }
            }
            return `
            <tr>
                <td style="text-align:center;"><input type="checkbox" class="admin-expense-row-checkbox" data-id="${e.id}" ${this.selectedIds.has(e.id) ? 'checked' : ''}></td>
                <td>${dateStr}</td>
                <td><span class="badge">${e.accountType || '-'}</span></td>
                <td>${e.purchasePath ? `<span class="badge badge-path">${e.purchasePath}</span>` : `<span style="color:#9ca3af;">${this.COMMON_PATH_LABEL}</span>`}</td>
                <td>${e.description || '-'}</td>
                <td>${e.vendor || '-'}</td>
                <td style="text-align:right;">${window.Utils.formatNumber(e.amount)}</td>
                <td>${e.paymentMethod || '-'}</td>
                <td>${e.isBizExpense || '-'}</td>
                <td>
                    <button class="btn btn-sm btn-primary"
                        data-action="showForm" data-id="${e.id}">수정</button>
                    <button class="btn btn-sm btn-danger"
                        data-action="delete" data-id="${e.id}">삭제</button>
                </td>
            </tr>`;
        }).join('');

        // Event delegation for action buttons
        const table = document.querySelector('#adminExpensesTable');
        if (table) {
            table.removeEventListener('click', this._tableHandler);
            this._tableHandler = (e) => {
                const sortableHeader = e.target.closest('th[data-column]');
                if (sortableHeader) {
                    this.toggleSort(sortableHeader.dataset.column);
                    return;
                }
                const btn = e.target.closest('[data-action]');
                if (!btn) return;
                const action = btn.dataset.action;
                const id = btn.dataset.id;
                if (typeof this[action] === 'function') {
                    this[action](id);
                }
            };
            table.addEventListener('click', this._tableHandler);

            table.querySelectorAll('thead th[data-column]').forEach((th) => {
                const column = th.dataset.column;
                const isActive = this.sortState.column === column;
                const arrow = isActive ? (this.sortState.direction === 'asc' ? ' ▲' : ' ▼') : '';
                const baseLabel = th.textContent.replace(/ [▲▼]$/, '');
                th.textContent = `${baseLabel}${arrow}`;
                th.style.cursor = 'pointer';
                th.style.userSelect = 'none';
            });

            const headerCheckbox = document.getElementById('adminExpenseHeaderCheckbox');
            if (headerCheckbox) {
                headerCheckbox.onchange = (e) => {
                    // 전체선택 = 검색 결과 전체 (페이지 나눔 전과 같은 범위)
                    if (e.target.checked) this.expenses.forEach(x => this.selectedIds.add(x.id));
                    else this.selectedIds.clear();
                    table.querySelectorAll('tbody .admin-expense-row-checkbox').forEach((cb) => {
                        cb.checked = e.target.checked;
                    });
                    this.updateBulkDeleteButton();
                };
            }

            table.querySelectorAll('tbody .admin-expense-row-checkbox').forEach((checkbox) => {
                checkbox.addEventListener('change', () => {
                    if (checkbox.checked) this.selectedIds.add(checkbox.dataset.id);
                    else this.selectedIds.delete(checkbox.dataset.id);
                    this.updateBulkDeleteButton();
                });
            });
        }
        this.renderPagination();
        this.updateBulkDeleteButton();
    },

    renderPagination() {
        const box = document.getElementById('adminExpensesPagination');
        if (!box || !window.ErpPager) return;
        window.ErpPager.render(box, {
            page: this.currentPage, pageSize: this.pageSize, total: this.expenses.length,
            onChange: (page, size) => { this.currentPage = page; this.pageSize = size; this.renderTable(); }
        });
    },

    updateBulkDeleteButton() {
        const button = document.getElementById('bulkDeleteAdminExpenseBtn');
        if (!button) return;
        const checkedCount = this.selectedIds.size;
        const headerCheckbox = document.getElementById('adminExpenseHeaderCheckbox');
        if (headerCheckbox) headerCheckbox.checked = checkedCount > 0 && checkedCount === this.expenses.length;
        button.style.display = checkedCount > 0 ? '' : 'none';
        button.textContent = `🗑️ 선택 삭제 (${checkedCount})`;
    },

    getSelectedExpenseIds() {
        return [...this.selectedIds].filter(Boolean);
    },

    async bulkDelete() {
        const selectedIds = this.getSelectedExpenseIds();
        if (selectedIds.length === 0) {
            window.Utils.showNotification('선택된 항목이 없습니다.', 'warning');
            return;
        }
        if (!(await window.Utils.confirm(`선택한 ${selectedIds.length}개 항목을 삭제하시겠습니까?`))) return;

        const collection = window.firebaseDb.collection('sales').doc('adminExpenses').collection('items');
        const batch = window.firebaseDb.batch();
        selectedIds.forEach((id) => batch.delete(collection.doc(id)));
        await batch.commit();
        await this.load();
    },

    renderSummary() {
        const summaryEl = document.getElementById('expenseSummary');
        if (!summaryEl) return;

        const totals = {};
        this.ACCOUNT_TYPES.forEach(t => { totals[t] = 0; });
        this.expenses.forEach(e => {
            if (totals[e.accountType] !== undefined) totals[e.accountType] += (e.amount || 0);
        });
        const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

        summaryEl.innerHTML = `
            <div class="summary-grid">
                ${Object.entries(totals).map(([type, amt]) => `
                    <div class="summary-item">
                        <span class="summary-label">${type}</span>
                        <span class="summary-value">${window.Utils.formatNumber(amt)}</span>
                    </div>`).join('')}
                <div class="summary-item" style="border-top:2px solid #374151; padding-top:8px; font-weight:700;">
                    <span class="summary-label">합계</span>
                    <span class="summary-value">${window.Utils.formatNumber(grandTotal)}</span>
                </div>
            </div>`;
    },

    showForm(expId = null) {
        const exp = expId ? this.expenses.find(e => e.id === expId) : null;
        const today = new Date().toISOString().split('T')[0];
        const now = new Date();

        const fields = this.FIELDS.map(f => {
            if (f.key === 'accountType') return { ...f, options: this.ACCOUNT_TYPES };
            if (f.key === 'purchasePath') {
                // 목록에 없는 기존 값도 지워지지 않게 선택지에 남긴다
                const cur = String(exp?.purchasePath ?? '').trim();
                const opts = this.getPurchasePathOptions();
                return { ...f, options: cur && !opts.includes(cur) ? [...opts, cur] : opts };
            }
            return f;
        });

        const body = `<div class="form-grid">` + fields.map(f => {
            let val = exp?.[f.key] ?? '';
            if (f.key === 'date') {
                if (val?.toDate) {
                    val = this.normalizeDateString(val);
                } else if (val) {
                    val = this.normalizeDateString(val);
                } else {
                    val = today;
                }
            }
            if (f.key === 'expenseYear' && !val) val = String(now.getFullYear());
            if (f.key === 'expenseMonth' && !val) val = String(now.getMonth() + 1).padStart(2,'0');

            if (f.type === 'select') {
                const opts = (f.options || []).map(o =>
                    `<option value="${o}" ${val === o ? 'selected' : ''}>${o}</option>`
                ).join('');
                const hint = f.key === 'purchasePath'
                    ? `<small style="color:#6b7280;">경로를 고르면 그 경로 직접비, 공통이면 매출 비중으로 배분</small>` : '';
                return `<div class="form-group"><label>${f.label}</label>
                    <select name="${f.key}"><option value="">${f.emptyLabel || '선택'}</option>${opts}</select>${hint}</div>`;
            }
            return `<div class="form-group"><label>${f.label}</label>
                <input type="${f.type}" name="${f.key}" value="${val}"
                    step="${f.type === 'number' ? '1' : ''}"
                    placeholder="${f.placeholder || ''}"></div>`;
        }).join('') + `</div>`;

        window.Utils.openModal(
            expId ? '판관비 수정' : '판관비 추가', body,
            async (data, w) => {
                // 데이터 정규화
                data.amount = parseFloat(data.amount) || 0;
                data.purchasePath = String(data.purchasePath ?? '').trim();
                const parsedYear = parseInt(data.expenseYear);
                data.expenseYear = String(!isNaN(parsedYear) && parsedYear > 0 ? parsedYear : new Date().getFullYear());
                const parsedMonth = parseInt(data.expenseMonth);
                data.expenseMonth = String(!isNaN(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12 ? parsedMonth : new Date().getMonth() + 1).padStart(2, '0');

                // date를 Firestore Timestamp로 변환
                if (data.date && typeof data.date === 'string') {
                    data.date = firebase.firestore.Timestamp.fromDate(new Date(data.date));
                }

                if (expId) {
                    await window.firebaseDb.collection('sales').doc('adminExpenses')
                        .collection('items').doc(expId)
                        .update({ ...data, updatedAt: new Date() });
                } else {
                    await window.firebaseDb.collection('sales').doc('adminExpenses')
                        .collection('items').add({ ...data, createdAt: new Date(), updatedAt: new Date() });
                }
                w.remove();
                await this.load();
            }
        );
    },

    async delete(id) {
        if (!(await window.Utils.confirm('이 항목을 삭제하시겠습니까?'))) return;
        await window.firebaseDb.collection('sales').doc('adminExpenses')
            .collection('items').doc(id).delete();
        this.load();
    },

    downloadTemplate() { window.Utils.downloadCsvTemplate(this.FIELDS, '판관비_양식.csv'); },
    downloadData() {
        const rows = this.expenses.map(e => ({ ...e, purchasePath: this.purchasePathLabel(e) }));
        window.Utils.downloadCsvData(this.FIELDS, rows, '판관비.csv');
    },
    openCsvUpload() {
        window.Utils.openCsvUploadModal(this.FIELDS, async (rows) => {
            const batch = window.firebaseDb.batch();
            let unknownPath = 0;
            rows.forEach(r => {
                r.amount = parseFloat(r.amount) || 0;
                const path = this.normalizePurchasePath(r.purchasePath);
                if (path === null) unknownPath++;
                r.purchasePath = path || '';
                r.expenseYear = String(r.expenseYear || new Date().getFullYear());
                r.expenseMonth = String(r.expenseMonth || String(new Date().getMonth() + 1).padStart(2,'0')).padStart(2,'0');

                // date를 Firestore Timestamp로 변환
                if (r.date && typeof r.date === 'string') {
                    r.date = firebase.firestore.Timestamp.fromDate(new Date(r.date));
                }

                const ref = window.firebaseDb.collection('sales').doc('adminExpenses').collection('items').doc();
                batch.set(ref, { ...r, createdAt: new Date(), updatedAt: new Date() });
            });
            await batch.commit();
            window.Utils.showNotification(`${rows.length}개 항목이 저장되었습니다.`
                + (unknownPath ? ` (구매경로 목록에 없는 값 ${unknownPath}건은 공통(간접비)으로 저장)` : ''), 'success');
            this.load();
        });
    },
};
