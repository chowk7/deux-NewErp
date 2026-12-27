/**
 * 재고 재판매 → 매출표 제조원가 자동 입력 (2026-12-05 CFO)
 *
 * 재고관리 상태 변경에서 '재판매'를 고르고 판매된 주문을 선택하면,
 * 그 주문(sales/orders/items)의 제조원가표 항목을 재고의 원가로 채운다.
 *
 *   원가 출처 (우선순위: 재고 원가 상세 > 원래 주문 > 제조가격만)
 *   0) 재고 원가 상세(inventory_costs.detail, 2026-12-06)가 있으면: 그 항목(금중량·금시세·금값·물림비·공임·도금·기타)을 복사하고,
 *      나석은 상세에서 실제 적용된 나석가격(수동값 또는 나석 목록 참고값)을 '나석가격(수동입력)'으로 넣는다.
 *   1) 구매취소 재입고 재고(inventory_costs.sourceOrderId 있음):
 *      원래 주문의 원가 항목(금중량·금시세·금값·물림비·공임·도금·기타)을 복사하고,
 *      나석은 원래 주문에서 실제 적용된 나석가격(수동값 또는 참고값)을 '나석가격(수동입력)'으로 넣는다
 *      (원래 주문의 나석 주문 목록 stoneArray 는 나석신청 상태와 묶여 있어 복사하지 않는다).
 *   2) 원래 주문 연결 없이 제조가격만 있는 재고: 제조가격(VAT포함) ÷ 1.1 을 '기타비용'에 넣는다.
 *
 *   목표 제조가격 = 재고 화면의 제조가격(manufacturingPrice, VAT포함). 없으면 원래 주문의 제조가격.
 *   복사 후 다시 계산한 제조가격이 목표와 1원 넘게 다르면 차액(VAT 제외)을 기타비용에 더해 맞춘다.
 *
 *   입력 완료(inputCompleted): 원가를 실제로 채우면 같은 쓰기에서 true 로 자동 체크한다 (2026-12-28 대표님 지시,
 *   이전 '담당자가 확인 후 체크' 규칙을 대체). 원가 자료가 없어 못 채우면 건드리지 않는다.
 *   연결: 주문.resoldInventoryId / resoldSourceOrderId / resoldAt,
 *         inventory_costs.resoldOrderId / resoldOrderNumber / resoldAt
 */
(function (root) {
    const COPY_KEYS = ['productWeight', 'stoneWeight', 'goldWeight14k', 'goldWeightPure', 'goldMarketPrice',
        'goldValue', 'settingCost', 'laborCost', 'platingCost', 'otherCost'];
    const CLEAR_STONE_KEYS = Array.from({ length: 10 }, (_, i) => [`stoneType${i + 1}`, `stoneQty${i + 1}`, `stoneCert${i + 1}`, `stonePrice${i + 1}`]).flat();

    function num(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
        return Number.isFinite(n) ? n : null;
    }
    const r2 = v => Math.round(v * 100) / 100;

    /** 원래 주문에서 실제 적용된 나석가격 (calculate 규칙: 수동값 > 0 이면 수동, 아니면 참고값) */
    function sourceStoneUsed(src) {
        const manual = num(src.stoneCostManual) || 0;
        return manual > 0 ? manual : (num(src.stoneCostRef) || 0);
    }

    /**
     * 주문에 넣을 원가 필드 계산 (순수 함수)
     * @param {object} target   판매된(새) 주문
     * @param {object|null} source  원래 주문 (구매취소 재입고 재고일 때)
     * @param {number|null} invPrice  재고 제조가격 (VAT포함)
     * @param {function} calc  ManufacturingCostsModule.calculate
     * @param {object|null} invDetail  재고 원가 상세 (InventoryCostDetail.asOrderLike 결과: 제조원가표 필드 + manufacturingCost·stoneCostRef)
     * @returns {{fields, mode, expected, result, adjusted}}  fields 가 null 이면 원가 자료 없음
     *          mode: 'detail'(재고 상세) / 'source'(원래 주문) / 'price'(제조가격만) / 'none'
     */
    function buildCostFields(target, source, invPrice, calc, invDetail = null) {
        const detCost = invDetail ? num(invDetail.manufacturingCost) : null;
        const useDetail = !!invDetail && detCost !== null && detCost > 0;
        const srcCost = source ? num(source.manufacturingCost) : null;
        const useSource = !useDetail && !!source && srcCost !== null && srcCost > 0;
        const base = useDetail ? invDetail : (useSource ? source : null);
        const baseCost = useDetail ? detCost : (useSource ? srcCost : null);
        const expected = invPrice !== null && invPrice !== undefined && invPrice > 0 ? invPrice : baseCost;
        if (expected === null) return { fields: null, mode: 'none', expected: null };

        const fields = {};
        COPY_KEYS.forEach(k => { fields[k] = null; });
        CLEAR_STONE_KEYS.forEach(k => { fields[k] = null; });
        let mode;
        if (base) {
            mode = useDetail ? 'detail' : 'source';
            COPY_KEYS.forEach(k => { const v = base[k]; fields[k] = (v === undefined || v === '') ? null : v; });
            fields.stoneCostManual = sourceStoneUsed(base) || null;
        } else {
            mode = 'price';
            fields.stoneCostManual = null;
            fields.otherCost = r2(expected / 1.1);
        }
        // 새 주문의 나석 주문 목록은 그대로 두되, 수동 나석가격이 없으면 목록 가격이 더해지지 않게 비교·보정한다
        let result = calc({ ...target, ...fields });
        let adjusted = 0;
        const diff = expected - (num(result.manufacturingCost) || 0);
        if (Math.abs(diff) > 1) {
            adjusted = r2(diff / 1.1);
            fields.otherCost = r2((num(fields.otherCost) || 0) + adjusted);
            result = calc({ ...target, ...fields });
        }
        return { fields, mode, expected, result, adjusted };
    }

    /** 주문 → Firestore update 데이터 (원가 필드 + 계산 필드 + 입력 완료 + 연결) */
    function buildOrderUpdate(built, link, now = new Date()) {
        const res = built.result;
        return {
            ...built.fields,
            goldValue_auto: res.goldValue_auto,
            stoneCostRef: res.stoneCostRef,
            stoneWarrantyFeeTotal: res.stoneWarrantyFeeTotal,
            manufacturingCost: res.manufacturingCost,
            salesProfit: res.salesProfit,
            salesProfitRate: res.salesProfitRate,
            // 제조원가표 체크박스 저장과 같은 불리언. 매출이익은 위에서 같은 식(매출 − 수수료 − 제조가격)으로 이미 계산됨
            ...(num(res.manufacturingCost) > 0 ? { inputCompleted: true } : {}),
            resoldInventoryId: link.inventoryId,
            resoldSourceOrderId: link.sourceOrderId || null,
            resoldAt: now,
            updatedAt: now,
        };
    }

    /** 재판매 후보 주문 (2026-12-05 CFO 수정): 제품명과 상관없이 '제작완료 전'(productionComplete 아님) 주문 전체.
     *  취소 주문·원래(구매취소) 주문은 제외. 최신 주문이 위. */
    function normName(s) {
        return String(s || '').replace(/\[(?:[^\]]*이벤트[^\]]*|online exclusive)\]/gi, '').replace(/\s+/g, '').toLowerCase();
    }
    function isDone(v) {
        return v === true || ['true', 'y', 'yes', '완료'].includes(String(v || '').trim().toLowerCase());
    }
    function candidates(orders, item, excludeOrderId) {
        return orders
            .filter(o => o.canceled !== true && !isDone(o.productionComplete) && o.id !== excludeOrderId)
            .sort((a, b) => toMs(b.orderDate) - toMs(a.orderDate));
    }
    function toMs(v) {
        if (!v) return 0;
        const d = v.toDate ? v.toDate() : new Date(v);
        return Number.isNaN(d.getTime()) ? 0 : d.getTime();
    }

    const api = { COPY_KEYS, num, sourceStoneUsed, buildCostFields, buildOrderUpdate, normName, isDone, candidates, toMs };
    root.InventoryResale = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
