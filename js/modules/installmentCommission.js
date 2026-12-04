/**
 * 자사몰 할부 개월수별 수수료율 (2026-12-04 CFO 요청)
 *
 * - 대상: 구매경로상세가 '공식 온라인 스토어'(= 자사몰·아임웹)인 주문만.
 * - 주문 필드 installmentMonths: 정수 0~24 (0 = 일시불). 필드가 없는 기존 주문은 화면에 '기타'로 표시하고 그대로 둔다.
 * - 신규 등록(매출표 직접 등록·아임웹 가져오기·매장관리 싱크)에서 선택하지 않으면 24개월로 저장한다.
 * - 설정: Firestore settings/installmentCommission.rates = { "0": 13, ..., "24": 13 } (단위 %).
 *   문서가 없으면 가격옵션의 자사몰 수수료율(prices/settings.ownMallCommission, 현재 13%)을 모든 개월수에 쓴다.
 * - 계산: 주문 저장 시점에 개월수별 수수료율을 주문의 commissionRate 에 넣는다.
 *   매출원가·영업이익(P&L, 제조원가표, 매출표 예상수익, 구매취소 위약금 수수료)은 모두 기존처럼 commissionRate 를 읽으므로
 *   계산식 변경 없이 개월수에 따라 차등 적용된다. 설정을 바꿔도 이미 저장된 주문은 자동으로 바뀌지 않는다(소급 없음).
 *   소급이 필요하면 설정 화면의 '현재 수수료율 다시 적용' 버튼으로 미리보기 후 명시적으로 반영한다.
 *
 * 순수 함수는 Node 테스트에서 require 로 쓸 수 있다 (scripts/test/installmentCommission.test.js).
 */
(function () {
    const OWN_MALL_DETAILS = ['공식 온라인 스토어'];
    const MIN_MONTHS = 0;
    const MAX_MONTHS = 24;
    const DEFAULT_MONTHS = 24;
    const FALLBACK_RATE = 13;
    const SETTINGS_COLLECTION = 'settings';
    const SETTINGS_DOC = 'installmentCommission';
    const ETC_LABEL = '기타';
    const MONTHS = Array.from({ length: MAX_MONTHS - MIN_MONTHS + 1 }, (_, i) => MIN_MONTHS + i);

    function detailOf(orderOrDetail) {
        if (orderOrDetail && typeof orderOrDetail === 'object') return String(orderOrDetail.purchasePathDetail || '').trim();
        return String(orderOrDetail || '').trim();
    }

    /** 자사몰(공식 온라인 스토어) 주문인지 */
    function isOwnMall(orderOrDetail) {
        return OWN_MALL_DETAILS.includes(detailOf(orderOrDetail));
    }

    /** 0~24 정수로 정규화. 빈값·'기타'·범위 밖·소수는 null */
    function normalizeMonths(value) {
        if (value === undefined || value === null) return null;
        if (typeof value === 'number') {
            return Number.isInteger(value) && value >= MIN_MONTHS && value <= MAX_MONTHS ? value : null;
        }
        const s = String(value).trim();
        if (!s || s === ETC_LABEL) return null;
        if (s === '일시불') return 0;
        const m = s.match(/^(\d{1,2})\s*(개월)?$/);
        if (!m) return null;
        const n = parseInt(m[1], 10);
        return n >= MIN_MONTHS && n <= MAX_MONTHS ? n : null;
    }

    function monthLabel(m) {
        return m === 0 ? '0개월(일시불)' : `${m}개월`;
    }

    /** 목록·카드 표시용. 자사몰이 아니면 '' */
    function displayLabel(order) {
        if (!isOwnMall(order)) return '';
        const m = normalizeMonths(order?.installmentMonths);
        return m === null ? ETC_LABEL : monthLabel(m);
    }

    function toRate(v) {
        if (v === undefined || v === null || String(v).trim() === '') return null;
        const n = parseFloat(String(v).replace(/,/g, ''));
        return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
    }

    /** 모든 개월수를 같은 값으로 채운 기본 표 */
    function defaultRates(base) {
        const b = toRate(base);
        const v = b === null ? FALLBACK_RATE : b;
        const out = {};
        MONTHS.forEach(m => { out[String(m)] = v; });
        return out;
    }

    /** 저장된 표를 0~24 전부 채운 표로 (빠진 칸·잘못된 값은 base) */
    function normalizeRates(raw, base) {
        const out = defaultRates(base);
        if (raw && typeof raw === 'object') {
            MONTHS.forEach(m => {
                const r = toRate(raw[String(m)] ?? raw[m]);
                if (r !== null) out[String(m)] = r;
            });
        }
        return out;
    }

    function rateFor(months, rates) {
        const m = normalizeMonths(months);
        const table = rates || defaultRates();
        if (m === null) return null;
        const r = toRate(table[String(m)]);
        return r === null ? FALLBACK_RATE : r;
    }

    /**
     * 신규 주문 저장 직전 보정 (매출표 직접 등록·아임웹 가져오기·매장관리 싱크 공통).
     * - 자사몰: installmentMonths 없으면 24. commissionRate 는 keepRate 가 아니면 개월수별 수수료율.
     * - 자사몰 아님: installmentMonths 제거.
     * @param {Object} data 저장할 주문 데이터 (복사본을 돌려줌)
     * @param {Object} rates normalizeRates 결과
     * @param {Object} [opts]
     * @param {boolean} [opts.keepRate] 사용자가 수수료율을 직접 바꾼 경우 true (그 값을 유지, 빈값이면 표 값)
     */
    function applyToNewOrder(data, rates, opts = {}) {
        const out = { ...data };
        if (!isOwnMall(out)) {
            delete out.installmentMonths;
            return out;
        }
        const m = normalizeMonths(out.installmentMonths);
        out.installmentMonths = m === null ? DEFAULT_MONTHS : m;
        const typed = toRate(out.commissionRate);
        if (!opts.keepRate || typed === null) {
            out.commissionRate = rateFor(out.installmentMonths, rates);
        } else {
            out.commissionRate = typed;
        }
        return out;
    }

    /**
     * 기존 주문 수정 저장 직전 보정. 기존 주문을 몰래 바꾸지 않는다.
     * - 폼 값이 '기타'(빈값)면 installmentMonths 를 건드리지 않는다 (필드 없음 유지).
     * - 숫자를 고르면 저장한다. 수수료율은 폼 값(개월수 선택 시 화면에서 자동 채움) 그대로.
     * - 자사몰이 아니게 바뀌었고 원래 값이 있었으면 삭제 표시(deleteSentinel)를 넣는다.
     */
    function applyToEditedOrder(data, original, deleteSentinel) {
        const out = { ...data };
        const merged = { ...(original || {}), ...out };
        const m = normalizeMonths(out.installmentMonths);
        if (!isOwnMall(merged)) {
            const had = original && Object.prototype.hasOwnProperty.call(original, 'installmentMonths');
            if (had && deleteSentinel !== undefined) out.installmentMonths = deleteSentinel;
            else delete out.installmentMonths;
            return out;
        }
        if (m === null) delete out.installmentMonths;
        else out.installmentMonths = m;
        return out;
    }

    /** CSV 업로드 행 보정 — 빈값·'기타'는 필드를 만들지 않는다 (기본 24 적용 안 함: CSV 는 기존 데이터 재업로드에 쓰임) */
    function applyToCsvRow(row, rates) {
        const m = normalizeMonths(row.installmentMonths);
        if (m === null || !isOwnMall(row)) {
            delete row.installmentMonths;
            return row;
        }
        row.installmentMonths = m;
        if (toRate(row.commissionRate) === null) row.commissionRate = rateFor(m, rates);
        return row;
    }

    /** CSV 내보내기 값 */
    function csvValue(order) {
        if (!isOwnMall(order)) return '';
        const m = normalizeMonths(order?.installmentMonths);
        return m === null ? ETC_LABEL : m;
    }

    /**
     * '현재 수수료율 다시 적용' 대상 계산 — 자사몰 + installmentMonths 있음 + 저장된 commissionRate 가 표와 다름.
     * 구매취소 주문도 위약금 수수료에 commissionRate 를 쓰므로 포함한다. 개월수가 없는('기타') 주문은 제외.
     */
    function planReapply(orders, rates) {
        const list = [];
        (orders || []).forEach(o => {
            if (!isOwnMall(o)) return;
            const m = normalizeMonths(o.installmentMonths);
            if (m === null) return;
            const next = rateFor(m, rates);
            const cur = toRate(o.commissionRate);
            if (cur !== null && Math.abs(cur - next) < 1e-9) return;
            list.push({ id: o.id, months: m, from: cur, to: next });
        });
        return list;
    }

    /** <option> HTML. allowEtc=true 면 맨 위에 '기타' (기존 주문 수정용) */
    function optionsHtml(selected, opts = {}) {
        const m = normalizeMonths(selected);
        const sel = m === null ? (opts.allowEtc ? '' : DEFAULT_MONTHS) : m;
        const etc = opts.allowEtc ? `<option value="" ${sel === '' ? 'selected' : ''}>${ETC_LABEL} (기존 입력)</option>` : '';
        return etc + [...MONTHS].reverse().map(v =>
            `<option value="${v}" ${sel === v ? 'selected' : ''}>${monthLabel(v)}</option>`).join('');
    }

    // ===== 브라우저 전용: 설정 로드·저장·설정 화면 =====

    const state = { rates: null, saved: false, base: FALLBACK_RATE, meta: null };

    async function loadRates(force = false) {
        if (state.rates && !force) return state.rates;
        const db = typeof window !== 'undefined' ? window.firebaseDb : null;
        if (!db) { state.rates = defaultRates(); return state.rates; }
        try {
            const [doc, priceDoc] = await Promise.all([
                db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC).get(),
                db.collection('prices').doc('settings').get()
            ]);
            const base = toRate(priceDoc.exists ? priceDoc.data()?.ownMallCommission : null);
            state.base = base === null ? FALLBACK_RATE : base;
            const d = doc.exists ? doc.data() : null;
            state.saved = !!(d && d.rates);
            state.meta = d ? { updatedAt: d.updatedAt, updatedBy: d.updatedBy || '' } : null;
            state.rates = normalizeRates(d?.rates, state.base);
        } catch (e) {
            console.error('[InstallmentCommission] 설정 로드 실패, 기본값 사용:', e);
            state.rates = defaultRates(state.base);
        }
        return state.rates;
    }

    function cachedRates() {
        return state.rates || defaultRates(state.base);
    }

    async function saveRates(rates) {
        const normalized = normalizeRates(rates, state.base);
        const user = (typeof window !== 'undefined' && window.firebaseAuth?.currentUser?.email)
            || (typeof firebase !== 'undefined' && firebase.auth?.().currentUser?.email) || '';
        await window.firebaseDb.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC)
            .set({ rates: normalized, updatedAt: new Date(), updatedBy: user }, { merge: true });
        state.rates = normalized;
        state.saved = true;
        state.meta = { updatedAt: new Date(), updatedBy: user };
        return normalized;
    }

    /**
     * 폼에 개월수 선택 ↔ 수수료율 자동 채움을 연결한다.
     * @param {Object} els { detailSelect, monthsSelect, rateInput, wrap(개월수 칸 감싸는 요소) }
     * @param {Object} opts { isNew: 신규면 true — 자사몰 선택 시 수수료율 자동 채움 }
     */
    function bindForm(els, opts = {}) {
        const { detailSelect, monthsSelect, rateInput, wrap } = els;
        if (!monthsSelect) return { isRateTouched: () => false, sync: () => {} };
        let rateTouched = false;
        rateInput?.addEventListener('input', () => { rateTouched = true; });
        const fill = () => {
            const r = rateFor(monthsSelect.value, cachedRates());
            if (rateInput && r !== null) { rateInput.value = r; rateTouched = false; }
        };
        const sync = (fromDetailChange) => {
            const own = isOwnMall(detailSelect ? detailSelect.value : '');
            if (wrap) wrap.style.display = own ? '' : 'none';
            monthsSelect.disabled = !own;
            if (own && opts.isNew && (fromDetailChange || !rateTouched)) fill();
        };
        monthsSelect.addEventListener('change', fill);
        detailSelect?.addEventListener('change', () => sync(true));
        sync(false);
        return { isRateTouched: () => rateTouched, sync };
    }

    const SettingsMenu = {
        esc(v) {
            return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        },

        async load() {
            const rates = await loadRates(true);
            this.render(rates);
        },

        render(rates) {
            const tbody = document.getElementById('installmentRateTbody');
            if (!tbody) return;
            // 0~24 를 4열(개월수·수수료율 쌍)로 배치
            const months = [...MONTHS];
            const perCol = Math.ceil(months.length / 3);
            const rows = [];
            for (let r = 0; r < perCol; r++) {
                const cells = [0, 1, 2].map(c => {
                    const m = months[c * perCol + r];
                    if (m === undefined) return '<td></td><td></td>';
                    return `<td style="white-space:nowrap;font-weight:500;">${monthLabel(m)}${m === DEFAULT_MONTHS ? ' <span style="color:#2563eb;font-size:0.75rem;">(기본)</span>' : ''}</td>
                            <td><input type="number" class="installment-rate-input" data-month="${m}" value="${this.esc(rates[String(m)])}"
                                step="0.01" min="0" max="100" style="width:90px;"> %</td>`;
                }).join('');
                rows.push(`<tr>${cells}</tr>`);
            }
            tbody.innerHTML = rows.join('');

            const meta = document.getElementById('installmentRateMeta');
            if (meta) {
                if (!state.saved) {
                    meta.innerHTML = `<span style="color:#b45309;">아직 저장된 표가 없습니다. 지금 보이는 값은 가격옵션의 자사몰 수수료율(${this.esc(state.base)}%)을 모든 개월수에 채운 기본값입니다.</span>`;
                } else {
                    const at = state.meta?.updatedAt?.toDate ? state.meta.updatedAt.toDate() : (state.meta?.updatedAt ? new Date(state.meta.updatedAt) : null);
                    meta.textContent = `마지막 저장: ${at && !Number.isNaN(at.getTime()) ? at.toLocaleString('ko-KR') : '-'}${state.meta?.updatedBy ? ' · ' + state.meta.updatedBy : ''}`;
                }
            }
        },

        readForm() {
            const out = {};
            document.querySelectorAll('.installment-rate-input').forEach(el => { out[el.dataset.month] = el.value; });
            return out;
        },

        async onSubmit(e) {
            e.preventDefault();
            const raw = this.readForm();
            const bad = Object.entries(raw).filter(([, v]) => toRate(v) === null).map(([m]) => monthLabel(Number(m)));
            if (bad.length) {
                alert(`수수료율을 0~100 사이 숫자로 입력해주세요: ${bad.join(', ')}`);
                return;
            }
            try {
                const saved = await saveRates(raw);
                this.render(saved);
                window.Utils?.showNotification?.('할부 개월수별 수수료율을 저장했습니다. 이후 새로 등록하는 자사몰 주문부터 적용됩니다.', 'success');
            } catch (err) {
                console.error('[InstallmentCommission] 저장 실패:', err);
                alert('저장 실패: ' + err.message);
            }
        },

        fillAll() {
            const v = prompt('모든 개월수에 넣을 수수료율(%)을 입력하세요:');
            if (v === null) return;
            if (toRate(v) === null) { alert('0~100 사이 숫자를 입력해주세요.'); return; }
            document.querySelectorAll('.installment-rate-input').forEach(el => { el.value = toRate(v); });
        },

        async reapply() {
            const rates = await loadRates(true);
            const snap = await window.firebaseDb.collection('sales').doc('orders').collection('items').get();
            const orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            const plan = planReapply(orders, rates);
            if (plan.length === 0) {
                alert('다시 적용할 주문이 없습니다. (할부 개월수가 입력된 자사몰 주문의 수수료율이 모두 현재 표와 같습니다. 개월수가 없는 기존 \'기타\' 주문은 대상이 아닙니다.)');
                return;
            }
            const byId = new Map(orders.map(o => [o.id, o]));
            const sample = plan.slice(0, 15).map(p => {
                const o = byId.get(p.id) || {};
                const d = o.orderDate?.toDate ? o.orderDate.toDate().toLocaleDateString('ko-KR') : '';
                return `- ${d} ${o.customerName || ''} ${o.productName || ''} · ${monthLabel(p.months)} · ${p.from ?? '빈값'}% → ${p.to}%`;
            }).join('\n');
            const ok = confirm(`저장된 설정표 기준으로 ${plan.length}건의 수수료율을 바꿉니다. (매출이익은 입력완료 건만 다시 계산)\n\n${sample}${plan.length > 15 ? `\n... 외 ${plan.length - 15}건` : ''}\n\n진행할까요?`);
            if (!ok) return;
            const DSC = window.DeptStoneCommission;
            let batch = window.firebaseDb.batch();
            let n = 0;
            const commits = [];
            plan.forEach(p => {
                const o = byId.get(p.id);
                const patch = { commissionRate: p.to, updatedAt: new Date() };
                if (DSC?.buildProfitPatch) Object.assign(patch, DSC.buildProfitPatch({ ...o, commissionRate: p.to }));
                batch.update(window.firebaseDb.collection('sales').doc('orders').collection('items').doc(p.id), patch);
                n++;
                if (n % 400 === 0) { commits.push(batch.commit()); batch = window.firebaseDb.batch(); }
            });
            if (n % 400 !== 0) commits.push(batch.commit());
            await Promise.all(commits);
            if (window.SalesManagementModule) window.SalesManagementModule.allOrders = [];
            if (window.ManufacturingCostsModule) window.ManufacturingCostsModule.allCosts = [];
            window.Utils?.showNotification?.(`${plan.length}건 수수료율을 다시 적용했습니다.`, 'success');
        },

        bind() {
            if (this._bound) return;
            this._bound = true;
            document.getElementById('installmentRateForm')?.addEventListener('submit', (e) => this.onSubmit(e));
            document.getElementById('installmentRateReloadBtn')?.addEventListener('click', () => this.load());
            document.getElementById('installmentRateFillAllBtn')?.addEventListener('click', () => this.fillAll());
            document.getElementById('installmentRateReapplyBtn')?.addEventListener('click', () => this.reapply().catch(err => {
                console.error('[InstallmentCommission] 다시 적용 실패:', err);
                alert('다시 적용 실패: ' + err.message);
            }));
        }
    };

    const InstallmentCommission = {
        OWN_MALL_DETAILS, MIN_MONTHS, MAX_MONTHS, DEFAULT_MONTHS, FALLBACK_RATE, MONTHS, ETC_LABEL,
        SETTINGS_COLLECTION, SETTINGS_DOC,
        isOwnMall, normalizeMonths, monthLabel, displayLabel, defaultRates, normalizeRates, rateFor,
        applyToNewOrder, applyToEditedOrder, applyToCsvRow, csvValue, planReapply, optionsHtml,
        loadRates, cachedRates, saveRates, bindForm, SettingsMenu, _state: state
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = InstallmentCommission;
    if (typeof window !== 'undefined') {
        window.InstallmentCommission = InstallmentCommission;
        if (typeof document !== 'undefined') {
            const bind = () => SettingsMenu.bind();
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
            else bind();
        }
    }
})();
