/**
 * 재고 원가 상세 (2026-12-06 CFO)
 *
 * 재고 1개의 제조가격을 제조원가표처럼 항목별(금중량·금시세·물림비·공임·도금·나석·기타)로 입력한다.
 *   저장: inventory_costs/{itemId}.detail  (ERP 전용 — 매장관리 popup_inventory_items 에는 넣지 않는다)
 *         inventory_costs/{itemId}.manufacturingPrice = 상세로 계산한 제조가격(VAT포함, 원 단위 반올림)
 *         inventory_costs/{itemId}.source = 'detail'
 *   계산: ManufacturingCostsModule.calculate() 를 그대로 호출한다 (매출·수수료 값은 재고에 없으므로 이익 값은 무시)
 *         제조가격(VAT포함) = 금값(VAT포함) + (물림비+공임+도금+나석+기타, VAT별도) × 1.1
 *         금값 = 순금중량 × 금시세 (금값(입력)이 0보다 크면 입력값)
 *   나석: 제조원가표와 같은 나석 목록(stoneArray, JSON 문자열) + 나석가격(수동입력) + 나석 메모
 */
(function (root) {
    // 사람이 입력하는 숫자 항목 (제조원가표 BASE_FIELDS 중 원가 항목과 같은 키)
    const DETAIL_KEYS = ['productWeight', 'stoneWeight', 'goldWeight14k', 'goldWeightPure', 'goldMarketPrice',
        'goldValue', 'settingCost', 'laborCost', 'platingCost', 'stoneCostManual', 'otherCost'];
    // 화면 라벨 (제조원가표와 같은 문구)
    const LABELS = {
        productWeight: '제품중량(참고g)', stoneWeight: '나석중량(참고ct)', goldWeight14k: '금중량14K(g)',
        goldWeightPure: '금중량순금해리(g)', goldMarketPrice: '금시세(순금1g, VAT포함)',
        goldValue_auto: '금값(자동, VAT포함)', goldValue: '금값(입력, VAT포함)',
        settingCost: '물림비(VAT별도)', laborCost: '공임(VAT별도)', platingCost: '도금/각인(VAT별도)',
        stoneCostManual: '나석가격(수동입력, VAT별도)', stoneCostRef: '나석가격(참고, VAT별도)',
        otherCost: '기타비용(VAT별도)', manufacturingCost: '제조가격(VAT포함)',
    };

    function num(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[,\s원]/g, ''));
        return Number.isFinite(n) ? n : null;
    }
    const r2 = v => Math.round(v * 100) / 100;

    function parseStones(v) {
        if (Array.isArray(v)) return v;
        if (!v) return [];
        try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }

    function stoneSummary(stoneArray) {
        return parseStones(stoneArray)
            .map(s => `${s.stoneQty || s.qty || 0} × ${s.stoneType || s.type || ''}`).join(', ');
    }

    /** 상세 문서인지 (inventory_costs 문서) */
    function hasDetail(costDoc) {
        return !!(costDoc && costDoc.detail && typeof costDoc.detail === 'object');
    }

    /**
     * 입력값 정리: 숫자 항목은 숫자 또는 null, 음수·잘못된 값은 오류 목록에 넣는다.
     * @returns {{detail, errors: string[]}}
     */
    function normalize(raw) {
        const detail = {};
        const errors = [];
        DETAIL_KEYS.forEach(k => {
            const s = raw[k];
            if (s === undefined || s === null || String(s).trim() === '') { detail[k] = null; return; }
            const n = num(s);
            if (n === null || n < 0) { errors.push(LABELS[k] || k); detail[k] = null; return; }
            detail[k] = r2(n);
        });
        const stones = parseStones(raw.stoneArray);
        detail.stoneArray = stones.length ? JSON.stringify(stones) : '';
        detail.stoneMemo = String(raw.stoneMemo || '').trim();
        return { detail, errors };
    }

    /** calculate() 결과에서 재고에 필요한 값만 (manufacturingCost 는 반올림 전 값도 함께) */
    function compute(detail, calc) {
        const input = {};
        DETAIL_KEYS.forEach(k => { const v = detail[k]; input[k] = v === null || v === undefined ? '' : v; });
        input.stoneArray = detail.stoneArray || '[]';
        const r = calc(input);
        const raw = num(r.manufacturingCost) || 0;
        const stoneManual = num(detail.stoneCostManual) || 0;
        const stoneCostRef = num(r.stoneCostRef) || 0;
        return {
            goldValue_auto: num(r.goldValue_auto) || 0,
            stoneCostRef,
            stoneWarrantyFeeTotal: num(r.stoneWarrantyFeeTotal) || 0,
            stoneUsed: stoneManual > 0 ? stoneManual : stoneCostRef,
            manufacturingCostRaw: raw,
            manufacturingCost: Math.round(raw),
        };
    }

    /** inventory_costs 에 쓸 detail 객체 (입력값 + 계산 참고값) */
    function detailForSave(detail, calc) {
        const c = compute(detail, calc);
        return {
            detail: {
                ...detail,
                goldValue_auto: r2(c.goldValue_auto),
                stoneCostRef: r2(c.stoneCostRef),
                stoneWarrantyFeeTotal: r2(c.stoneWarrantyFeeTotal),
            },
            manufacturingPrice: c.manufacturingCost,
        };
    }

    /**
     * 구매취소 재입고 재고: 원래 주문(sales/orders/items)의 원가 항목으로 미리 채운다.
     * 나석 목록(stoneArray)이 있으면 그대로, 구형식(stonePrice1~10)·legacy stones 만 있으면
     * 목록으로 바꾸거나(stones) 주문에 저장된 나석가격(참고)을 나석가격(수동입력)에 넣는다.
     */
    function fromOrder(order) {
        const detail = {};
        DETAIL_KEYS.forEach(k => {
            const n = num(order[k]);
            detail[k] = n === null ? null : n;
        });
        if (!(num(order.goldValue) > 0)) detail.goldValue = null;   // 0 = 금값 수동입력 안 함
        if (!(num(order.stoneCostManual) > 0)) detail.stoneCostManual = null;
        let stones = parseStones(order.stoneArray);
        if (!stones.length && Array.isArray(order.stones) && order.stones.length) {
            stones = order.stones.map(s => {
                const qty = num(s.stoneQty ?? s.qty) || 0;
                const price = num(s.stonePrice) || 0;
                return { stoneType: s.stoneType || s.type || '', stoneQty: qty, stoneCert: s.stoneCert || '',
                    stonePrice: price, totalPrice: price * qty, warrantyFee: num(s.warrantyFee) || 0 };
            });
        }
        detail.stoneArray = stones.length ? JSON.stringify(stones) : '';
        detail.stoneMemo = '';
        if (!stones.length && detail.stoneCostManual === null) {
            const ref = num(order.stoneCostRef) || 0;
            if (ref > 0) {
                detail.stoneCostManual = r2(ref);
                detail.stoneMemo = '원래 주문의 나석가격(참고) 합계';
            }
        }
        return detail;
    }

    /**
     * 빠른 수정(숫자 하나)으로 제조가격을 바꿀 때 상세값과 맞추기:
     * 차액(VAT 제외 = 차액 ÷ 1.1)을 기타비용에 더한다. 기타비용이 0보다 작아지면 ok=false.
     */
    function adjustToPrice(detail, price, calc) {
        const cur = compute(detail, calc);
        const diff = price - cur.manufacturingCostRaw;
        const adjusted = r2(diff / 1.1);
        const otherCost = r2((num(detail.otherCost) || 0) + adjusted);
        if (otherCost < 0) return { ok: false, adjusted, otherCost, current: cur.manufacturingCost };
        const next = { ...detail, otherCost: otherCost === 0 && detail.otherCost === null ? null : otherCost };
        const after = compute(next, calc);
        return { ok: true, detail: next, adjusted, otherCost, current: cur.manufacturingCost, price: after.manufacturingCost };
    }

    /** 재판매용: 재고 상세값 → 원래 주문과 같은 모양(제조원가표 필드)으로 */
    function asOrderLike(detail, calc) {
        const c = compute(detail, calc);
        const out = { manufacturingCost: c.manufacturingCostRaw, stoneCostRef: c.stoneCostRef };
        DETAIL_KEYS.forEach(k => { out[k] = detail[k] === undefined ? null : detail[k]; });
        return out;
    }

    /**
     * 제조가격표(prices/productRates/items) 행 → 재고 상세 (2026-12-06 CFO: 다시 불러오기 시 상세까지 채움)
     *   금중량14K      ← goldWeight14k (14K 행만. 18K 재고는 14K 중량이 아니므로 비움)
     *   금중량순금해리  ← 제조가격표 금값 계산과 같은 환산:
     *                    14K: goldWeight14k × 14/24
     *                    18K: goldWeight14k × 18K 중량보정(settings.weightAdjustment18K) × 18/24
     *   금시세         ← opts.goldMarketPrice (상세 창과 같은 규칙: 금재고 평단가, VAT포함)
     *   공임           ← laborCost
     *   기타비용        ← otherMaterial
     *   나석 목록       ← stones[{type, qty}] × 나석단가표 costWithoutVat (+ stoneWarranty VS/VVS 보증서 추가금)
     *                    = 제조원가표 '나석정보 입력'이 제품가격표에서 기본 나석을 불러오는 규칙과 같음
     *   물림비·도금/각인·나석중량 ← 제조가격표에 없음 (비움)
     *   배송및패키지(shipping)는 제조원가가 아니라 판매원가 항목이라 넣지 않는다.
     * @returns {{detail, missing: string[]}}  missing = 채우지 못한 항목 라벨
     */
    function fromRate(rate, opts = {}) {
        const is18 = opts.karat === '18K';
        const w14 = num(rate.goldWeight14k);
        const rate18 = num(opts.weight18kRate) || 1;
        const detail = {};
        DETAIL_KEYS.forEach(k => { detail[k] = null; });
        const missing = [];
        const pw = num(opts.productWeight);
        detail.productWeight = pw !== null && pw >= 0 ? r2(pw) : null;
        if (w14 !== null && w14 > 0) {
            if (!is18) detail.goldWeight14k = r2(w14);
            detail.goldWeightPure = r2(is18 ? w14 * rate18 * 18 / 24 : w14 * 14 / 24);
        } else {
            missing.push(LABELS.goldWeightPure);
        }
        const gp = num(opts.goldMarketPrice);
        if (gp !== null && gp > 0) detail.goldMarketPrice = Math.round(gp); else if (w14 > 0) missing.push(LABELS.goldMarketPrice);
        const labor = num(rate.laborCost);
        if (labor !== null && labor > 0) detail.laborCost = labor;
        const other = num(rate.otherMaterial);
        if (other !== null && other > 0) detail.otherCost = other;

        const rates = opts.diamondRates || [];
        const warranty = rate.stoneWarranty || '없음';
        const stones = [];
        const unknown = [];
        (Array.isArray(rate.stones) ? rate.stones : []).forEach(st => {
            const type = String(st.type || st.stoneType || '').trim();
            const qty = num(st.qty ?? st.stoneQty) || 0;
            if (!type || qty <= 0) return;
            const d = rates.find(x => x.diamondType === type);
            if (!d) { unknown.push(type); return; }
            const price = num(d.costWithoutVat) || 0;
            const fee = warranty === 'VS' ? (num(d.vsWarrantyFee) || 0) : warranty === 'VVS' ? (num(d.vvsWarrantyFee) || 0) : 0;
            stones.push({ stoneType: type, stoneQty: qty, stoneCert: warranty === 'VS' || warranty === 'VVS' ? warranty : '',
                stonePrice: price, totalPrice: price * qty, warrantyFee: fee * qty });
        });
        detail.stoneArray = stones.length ? JSON.stringify(stones) : '';
        detail.stoneMemo = unknown.length ? `나석단가표에 없는 나석: ${unknown.join(', ')}` : '';
        if (unknown.length) missing.push(`나석(${unknown.join(', ')})`);
        return { detail, missing };
    }

    const api = { DETAIL_KEYS, fromRate, LABELS, num, parseStones, stoneSummary, hasDetail, normalize, compute,
        detailForSave, fromOrder, adjustToPrice, asOrderLike };
    root.InventoryCostDetail = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
