/**
 * 고객(구매자) 핸드폰 번호 필수 입력 (2026-12-11 대표님 지시)
 *
 * 매출(주문) 수동 입력·수정 화면에서 phone 이 비었거나 형식이 틀리면 저장을 막는다.
 * - 숫자만 남겨 010 으로 시작하는 10~11자리면 통과 (하이픈·공백 입력 허용)
 * - 저장값은 숫자만 (예: 01012345678) — 자사몰(아임웹) 연동 주문·고객목록의 기존 저장 형식과 같다
 *
 * 자사몰(아임웹) 자동 연동(imwebIntegration.js) 경로에는 쓰지 않는다. 기존 데이터도 바꾸지 않는다.
 */
(function () {
    const REQUIRED_MESSAGE = '고객 핸드폰 번호를 입력해 주세요';
    const FORMAT_MESSAGE = '고객 핸드폰 번호 형식을 확인해 주세요 (010으로 시작하는 10~11자리)';

    /** @returns {{ ok: true, value: string } | { ok: false, reason: 'empty'|'format', message: string }} */
    function normalize(raw) {
        const text = String(raw ?? '').trim();
        const digits = text.replace(/\D/g, '');
        if (!text || /^[\s\-.()]*$/.test(text)) return { ok: false, reason: 'empty', message: REQUIRED_MESSAGE };
        if (!/^010\d{7,8}$/.test(digits)) return { ok: false, reason: 'format', message: FORMAT_MESSAGE };
        return { ok: true, value: digits };
    }

    /** 검증 실패 시 openModal 이 일반 오류 알림을 한 번 더 띄우지 않도록 표시한 Error */
    function validationError(message) {
        const err = new Error(message);
        err.silent = true;
        return err;
    }

    const PhoneGuard = { REQUIRED_MESSAGE, FORMAT_MESSAGE, normalize, validationError };

    if (typeof module !== 'undefined' && module.exports) module.exports = PhoneGuard;
    if (typeof window !== 'undefined') window.PhoneGuard = PhoneGuard;
})();
