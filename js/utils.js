/**
 * 공통 유틸리티
 * - 모달 관리
 * - CSV 다운로드/업로드
 */

window.Utils = {
    // 매장관리 앱(DI_store_mangement) DEPT_STONE_CARAT_TIERS 와 동일하게 유지 (5ct 구간 포함)
    DEPT_STONE_CARAT_TIERS: ['1', '1.5', '2', '3', '4', '5'],
    DEPT_STONE_GROUPS: {
        generalRound: '일반 라운드컷',
        generalFancy: '일반 팬시컷',
        earringRound: '귀걸이 라운드컷',
        earringFancy: '귀걸이 팬시컷',
    },

    // ===== 구매취소 (2026-11-20) =====
    // 구매취소 주문(canceled=true)은 매출·수수료·원가·이익 집계에서 원래 판매한 달 기준으로 바로 제외한다.
    // 집계하는 모든 곳은 이 함수를 써서 같은 기준으로 거른다.
    isOrderCanceled(order) {
        return !!(order && order.canceled === true);
    },
    excludeCanceledOrders(orders = []) {
        return (orders || []).filter(o => !(o && o.canceled === true));
    },
    // 위약금 (구매취소 주문 중 부분 환불분): 저장된 penaltyAmount, 없으면 매출금액 − 환불액. 원래 판매한 달 매출로 남긴다.
    getCancelPenalty(order) {
        if (!(order && order.canceled === true)) return 0;
        const stored = Number(order.penaltyAmount);
        if (order.penaltyAmount !== undefined && order.penaltyAmount !== null && order.penaltyAmount !== '' && Number.isFinite(stored)) {
            return Math.max(0, stored);
        }
        if (order.refundAmount === undefined || order.refundAmount === null || order.refundAmount === '') return 0;
        return Math.max(0, (parseFloat(order.salesAmount) || 0) - (parseFloat(order.refundAmount) || 0));
    },
    // 위약금 수수료 = 위약금 × 수수료율 (백화점 등 판매 수수료를 위약금 기준으로 비례)
    getCancelPenaltyCommission(order) {
        return this.getCancelPenalty(order) * ((parseFloat(order?.commissionRate) || 0) / 100);
    },

    // ===== 모달 =====

    /**
     * 모달 열기
     * @param {string} title - 제목
     * @param {string} bodyHtml - 바디 HTML
     * @param {Function} onSubmit - submit 콜백 (formData) => void
     * @param {string} submitLabel - 버튼 레이블 (기본: 저장)
     * @returns {HTMLElement} - 모달 wrapper
     */
    openModal(title, bodyHtml, onSubmit = null, submitLabel = '저장') {
        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-modal', '');

        wrapper.innerHTML = `
            <div class="modal-overlay">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>${title}</h3>
                        <button type="button" class="modal-close-btn" aria-label="닫기">✕</button>
                    </div>
                    <form id="modalForm">
                        ${bodyHtml}
                        ${onSubmit ? `
                        <div class="modal-footer">
                            <button type="submit" class="btn btn-primary">${submitLabel}</button>
                            <button type="button" class="btn btn-secondary modal-cancel-btn">취소</button>
                        </div>` : ''}
                    </form>
                </div>
            </div>
        `;

        // 닫기 버튼
        wrapper.querySelector('.modal-close-btn').addEventListener('click', () => wrapper.remove());

        // 취소 버튼
        const cancelBtn = wrapper.querySelector('.modal-cancel-btn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => wrapper.remove());

        // 폼 제출
        if (onSubmit) {
            wrapper.querySelector('#modalForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const submitBtn = e.target.querySelector('button[type="submit"]');
                const origText = submitBtn ? submitBtn.textContent : '';
                if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '저장 중...'; }
                try {
                    const formData = new FormData(e.target);
                    // 파일 필드는 getAll로 직접 추출 (Object.fromEntries는 다중 파일 미처리)
                    const data = Object.fromEntries(formData);
                    ['img_salesReceipt', 'img_orderSheet'].forEach(key => {
                        if (formData.has(key)) {
                            data[key] = formData.getAll(key).filter(file =>
                                file instanceof File && file.name && file.size > 0
                            );
                        }
                    });
                    await onSubmit(data, wrapper);
                    // 저장 성공 후 모달이 아직 열려 있으면 닫기
                    if (wrapper.isConnected) wrapper.remove();
                } catch (err) {
                    console.error('[openModal] 저장 오류:', err);
                    // 입력 검증 실패(err.silent)는 이미 안내했으므로 일반 오류 알림을 생략
                    if (!err?.silent) this.showNotification('저장 중 오류가 발생했습니다: ' + (err?.message || err), 'error', 6000);
                } finally {
                    if (submitBtn && submitBtn.isConnected) { submitBtn.disabled = false; submitBtn.textContent = origText; }
                }
            });
        }

        document.body.appendChild(wrapper);
        return wrapper;
    },

    getDefaultDeptStonePrices() {
        return {
            generalRound: { '1': 700000, '1.5': 1050000, '2': 1400000, '3': 2100000, '4': 2800000, '5': 3500000 },
            generalFancy: { '1': 800000, '1.5': 1200000, '2': 1600000, '3': 2400000, '4': 3200000, '5': 4000000 },
            earringRound: { '1': 550000, '1.5': 825000, '2': 1100000, '3': 1650000, '4': 2200000, '5': 2750000 },
            earringFancy: { '1': 600000, '1.5': 900000, '2': 1200000, '3': 1800000, '4': 2400000, '5': 3000000 }
        };
    },

    normalizeDeptStonePrices(stonePrices = {}) {
        const defaults = this.getDefaultDeptStonePrices();
        const normalized = {};

        Object.keys(defaults).forEach(groupKey => {
            normalized[groupKey] = {};
            const source = stonePrices[groupKey] || {};

            this.DEPT_STONE_CARAT_TIERS.forEach(tier => {
                const fallbackValue = defaults[groupKey][tier];
                const rawValue = typeof source === 'object' && source !== null ? source[tier] : undefined;
                normalized[groupKey][tier] = parseInt(rawValue, 10) || fallbackValue;
            });
        });

        return normalized;
    },

    getDeptStoneTierPrice(priceMap = {}, totalCarat = 0) {
        if (totalCarat < 1) return 0;

        for (let i = this.DEPT_STONE_CARAT_TIERS.length - 1; i >= 0; i--) {
            const tier = this.DEPT_STONE_CARAT_TIERS[i];
            if (totalCarat >= parseFloat(tier)) {
                return parseInt(priceMap[tier], 10) || 0;
            }
        }

        return 0;
    },

    getDeptStoneGroupKey(category, hasFancyCut = false) {
        const cat = String(category || '').trim();
        const isEarring = cat === 'E(귀걸이)' || cat === '귀걸이' || cat === 'E';
        if (isEarring) {
            return hasFancyCut ? 'earringFancy' : 'earringRound';
        }
        return hasFancyCut ? 'generalFancy' : 'generalRound';
    },

    extractDeptStoneCarat(typeText) {
        const typeStr = String(typeText || '').trim();
        const match = typeStr.match(/([0-9]+(?:\.[0-9]+)?)\s*(캐럿|ct)/i);
        if (!match) return null;

        const prefix = typeStr.slice(0, match.index).trim();
        const carat = parseFloat(match[1]) || 0;
        if (!carat) return null;

        return {
            carat,
            isFancy: /[^\d\s./()-]/.test(prefix)
        };
    },

    normalizeDeptStoneRowsFromPrices(stonePrices = {}) {
        const normalized = this.normalizeDeptStonePrices(stonePrices);
        return Object.entries(this.DEPT_STONE_GROUPS).map(([key, label]) => ({
            key,
            label,
            prices: { ...(normalized[key] || {}) }
        }));
    },

    legacyDeptStonePricesFromMatrix(rows = []) {
        const defaults = this.normalizeDeptStonePrices({});
        const output = this.normalizeDeptStonePrices({});
        const labelToGroup = {
            'generalRound': 'generalRound',
            '일반 라운드컷': 'generalRound',
            'generalFancy': 'generalFancy',
            '일반 팬시컷': 'generalFancy',
            'earringRound': 'earringRound',
            '귀걸이 라운드컷': 'earringRound',
            'earringFancy': 'earringFancy',
            '귀걸이 팬시컷': 'earringFancy',
        };

        (Array.isArray(rows) ? rows : []).forEach(row => {
            const groupKey = labelToGroup[String(row?.label || row?.name || row?.stoneType || '').trim()];
            if (!groupKey) return;
            this.DEPT_STONE_CARAT_TIERS.forEach(size => {
                const raw = row?.prices?.[size] ?? row?.[size] ?? '';
                if (raw !== '' && raw != null) {
                    output[groupKey][size] = parseInt(raw, 10) || defaults[groupKey][size];
                }
            });
        });

        return output;
    },

    /**
     * 확인 모달
     */
    confirm(message, confirmLabel = '삭제') {
        return new Promise((resolve) => {
            const wrapper = document.createElement('div');
            wrapper.setAttribute('data-modal', '');
            wrapper.innerHTML = `
                <div class="modal-overlay">
                    <div class="modal-content" style="max-width:400px;">
                        <p style="margin-bottom:20px;">${message}</p>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-danger" id="confirmYes">${confirmLabel}</button>
                            <button type="button" class="btn btn-secondary" id="confirmNo">취소</button>
                        </div>
                    </div>
                </div>
            `;
            wrapper.querySelector('#confirmYes').addEventListener('click', () => { wrapper.remove(); resolve(true); });
            wrapper.querySelector('#confirmNo').addEventListener('click', () => { wrapper.remove(); resolve(false); });
            document.body.appendChild(wrapper);
        });
    },

    // ===== CSV =====

    /**
     * CSV 파일 다운로드 (빈 양식)
     * @param {Array<{key, label}>} fields - 필드 정의
     * @param {string} filename - 파일명
     */
    downloadCsvTemplate(fields, filename) {
        const header = fields.map(f => `"${f.label}"`).join(',');
        const blob = new Blob(['\uFEFF' + header + '\n'], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    },

    /**
     * CSV 데이터 다운로드 (데이터 포함)
     * @param {Array<{key, label}>} fields - 필드 정의
     * @param {Array<Object>} rows - 데이터 배열
     * @param {string} filename - 파일명
     */
    downloadCsvData(fields, rows, filename) {
        const header = fields.map(f => `"${f.label}"`).join(',');
        const dataRows = rows.map(row =>
            fields.map(f => {
                const val = row[f.key] ?? '';
                return `"${String(val).replace(/"/g, '""')}"`;
            }).join(',')
        );
        const csv = '\uFEFF' + [header, ...dataRows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    },

    /**
     * CSV 파일 파싱
     * @param {File} file - 업로드된 파일
     * @returns {Promise<{headers: string[], rows: string[][]}>}
     */
    parseCsv(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    let text = e.target.result;
                    // BOM 제거
                    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

                    const lines = text.split(/\r?\n/).filter(l => l.trim());
                    if (lines.length === 0) return reject(new Error('빈 파일입니다.'));

                    const parseRow = (line) => {
                        const result = [];
                        let cur = '', inQuote = false;
                        for (let i = 0; i < line.length; i++) {
                            const ch = line[i];
                            if (ch === '"') {
                                if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
                                else inQuote = !inQuote;
                            } else if (ch === ',' && !inQuote) {
                                result.push(cur.trim()); cur = '';
                            } else {
                                cur += ch;
                            }
                        }
                        result.push(cur.trim());
                        return result;
                    };

                    const headers = parseRow(lines[0]);
                    const rows = lines.slice(1).map(parseRow);
                    resolve({ headers, rows });
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error('파일 읽기 실패'));
            reader.readAsText(file, 'UTF-8');
        });
    },

    /**
     * CSV 업로드 모달 표시
     * @param {Array<{key, label, type}>} fields - 필드 정의
     * @param {Function} onImport - (rows: Object[], mode: 'add'|'replace') => Promise<void>
     * @param {Object} [options]
     * @param {boolean} [options.importModeSelector] - 추가/교체 선택 UI 표시 여부
     */
    openCsvUploadModal(fields, onImport, options = {}) {
        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-modal', '');

        const modeSelectorHtml = options.importModeSelector ? `
            <div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; padding:12px 16px; margin-bottom:16px;">
                <p style="font-weight:600; margin-bottom:8px; font-size:0.875rem;">업로드 방식 선택</p>
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer; margin-bottom:6px;">
                    <input type="radio" name="importMode" value="add" checked>
                    <span><strong>추가</strong> — 기존 데이터는 유지하고 CSV 데이터를 추가합니다</span>
                </label>
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                    <input type="radio" name="importMode" value="replace">
                    <span><strong>교체</strong> — 기존 데이터를 모두 삭제하고 CSV 데이터로 교체합니다</span>
                </label>
            </div>` : '';

        wrapper.innerHTML = `
            <div class="modal-overlay">
                <div class="modal-content" style="max-width:800px;">
                    <div class="modal-header">
                        <h3>CSV 일괄 업로드</h3>
                        <button type="button" class="modal-close-btn">✕</button>
                    </div>
                    <div id="csvStep1">
                        ${modeSelectorHtml}
                        <p style="margin-bottom:12px; color:#6b7280; font-size:0.875rem;">
                            CSV 양식을 먼저 다운로드하여 데이터를 입력한 후 업로드하세요.
                        </p>
                        <div style="display:flex; gap:10px; margin-bottom:20px;">
                            <button type="button" class="btn btn-secondary" id="csvTemplateBtn">📥 양식 다운로드</button>
                        </div>
                        <div class="form-group">
                            <label>CSV 파일 선택</label>
                            <input type="file" id="csvFileInput" accept=".csv">
                        </div>
                        <div id="csvPreview" class="hidden" style="margin-top:16px;">
                            <p id="csvPreviewInfo" style="margin-bottom:8px; font-weight:600;"></p>
                            <div style="overflow-x:auto; max-height:300px; overflow-y:auto;">
                                <table id="csvPreviewTable" class="data-table" style="font-size:0.8rem;"></table>
                            </div>
                            <div id="csvErrors" class="error-message hidden" style="margin-top:8px;"></div>
                        </div>
                    </div>
                    <div class="modal-footer" style="margin-top:20px;">
                        <button type="button" class="btn btn-primary hidden" id="csvImportBtn">저장</button>
                        <button type="button" class="btn btn-secondary modal-cancel-btn">취소</button>
                    </div>
                </div>
            </div>
        `;

        let parsedData = [];

        wrapper.querySelector('.modal-close-btn').addEventListener('click', () => wrapper.remove());
        wrapper.querySelector('.modal-cancel-btn').addEventListener('click', () => wrapper.remove());

        // CSV 양식 다운로드
        wrapper.querySelector('#csvTemplateBtn').addEventListener('click', () => {
            this.downloadCsvTemplate(fields, 'template.csv');
        });

        // 파일 선택 → 파싱 → 미리보기
        wrapper.querySelector('#csvFileInput').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            try {
                const { headers, rows } = await this.parseCsv(file);
                parsedData = this._mapCsvToObjects(fields, headers, rows);

                this._renderCsvPreview(wrapper, fields, parsedData);
                wrapper.querySelector('#csvImportBtn').classList.remove('hidden');
            } catch (err) {
                const errDiv = wrapper.querySelector('#csvErrors');
                errDiv.textContent = '파일 파싱 오류: ' + err.message;
                errDiv.classList.remove('hidden');
            }
        });

        // 저장
        wrapper.querySelector('#csvImportBtn').addEventListener('click', async () => {
            if (parsedData.length === 0) return;
            const btn = wrapper.querySelector('#csvImportBtn');
            const modeRadio = wrapper.querySelector('input[name="importMode"]:checked');
            const mode = modeRadio ? modeRadio.value : 'add';

            // 교체 모드일 때 확인
            if (mode === 'replace') {
                const confirmed = await this.confirm(
                    `기존 데이터를 모두 삭제하고 CSV 데이터(${parsedData.length}개)로 교체합니다. 계속하시겠습니까?`,
                    '교체'
                );
                if (!confirmed) return;
            }

            btn.disabled = true;
            btn.textContent = '저장 중...';
            try {
                await onImport(parsedData, mode);
                wrapper.remove();
            } catch (err) {
                btn.disabled = false;
                btn.textContent = '저장';
                alert('저장 실패: ' + err.message);
            }
        });

        document.body.appendChild(wrapper);
    },

    _mapCsvToObjects(fields, headers, rows) {
        // 헤더 레이블 → key 매핑, 숫자 필드 key 집합
        const labelToKey = {};
        const numberKeys = new Set();
        fields.forEach(f => {
            labelToKey[f.label] = f.key;
            // 라벨을 바꾼 항목은 예전 CSV 헤더도 읽는다 (예: '연락처' → '고객(구매자) 핸드폰 번호')
            (f.aliases || []).forEach(a => { if (!(a in labelToKey)) labelToKey[a] = f.key; });
            if (f.type === 'number') numberKeys.add(f.key);
        });

        const keyIndices = headers.map(h => labelToKey[h] || null);

        return rows.filter(r => r.some(v => v)).map(row => {
            const obj = {};
            keyIndices.forEach((key, i) => {
                if (!key) return;
                let val = row[i] || '';
                // 숫자 필드: 쉼표 제거
                if (numberKeys.has(key) && val !== '') {
                    val = val.replace(/,/g, '');
                }
                obj[key] = val;
            });
            return obj;
        });
    },

    _renderCsvPreview(wrapper, fields, data) {
        const previewDiv = wrapper.querySelector('#csvPreview');
        const infoEl = wrapper.querySelector('#csvPreviewInfo');
        const table = wrapper.querySelector('#csvPreviewTable');

        infoEl.textContent = `${data.length}개 행이 감지되었습니다.`;

        const thead = `<thead><tr>${fields.map(f => `<th>${f.label}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${data.slice(0, 20).map(row =>
            `<tr>${fields.map(f => `<td>${row[f.key] || ''}</td>`).join('')}</tr>`
        ).join('')}${data.length > 20 ? `<tr><td colspan="${fields.length}" style="text-align:center;color:#6b7280;">... 외 ${data.length - 20}개</td></tr>` : ''}</tbody>`;

        table.innerHTML = thead + tbody;
        previewDiv.classList.remove('hidden');
    },

    // ===== 필수항목 설정 =====

    /**
     * Firestore에서 특정 테이블의 필수항목 설정 불러오기
     */
    async getRequiredFields(tableKey) {
        try {
            const doc = await window.firebaseDb
                .collection('settings')
                .doc('requiredFields')
                .get();
            const fields = (doc.exists && doc.data()[tableKey]) || [];
            // localStorage에 캐시 (오프라인 폴백용)
            localStorage.setItem(`requiredFields_${tableKey}`, JSON.stringify(fields));
            return fields;
        } catch {
            // Firestore 실패 시 localStorage 폴백
            try {
                const saved = localStorage.getItem(`requiredFields_${tableKey}`);
                return saved ? JSON.parse(saved) : [];
            } catch {
                return [];
            }
        }
    },

    /**
     * Firestore에 필수항목 설정 저장
     */
    async saveRequiredFields(tableKey, requiredFieldKeys) {
        // localStorage에 즉시 저장 (항상 성공)
        localStorage.setItem(`requiredFields_${tableKey}`, JSON.stringify(requiredFieldKeys));
        // Firestore에도 저장 시도 (실패해도 오류를 throw하지 않음)
        try {
            await window.firebaseDb
                .collection('settings')
                .doc('requiredFields')
                .set({ [tableKey]: requiredFieldKeys }, { merge: true });
        } catch (e) {
            console.warn('[saveRequiredFields] Firestore 저장 실패, 로컬에만 저장됨:', e);
        }
    },

    /**
     * 필수항목 설정 모달
     * @param {string} tableKey - 테이블 식별자
     * @param {Array<{key, label}>} fields - 전체 필드 목록
     */
    async openRequiredFieldsModal(tableKey, fields) {
        const currentRequired = await this.getRequiredFields(tableKey);

        const checkboxes = fields.map(f => `
            <label style="display:flex; align-items:center; gap:8px; padding:6px 0; cursor:pointer;">
                <input type="checkbox" name="req_${f.key}" value="${f.key}"
                    ${currentRequired.includes(f.key) ? 'checked' : ''}>
                ${f.label}
            </label>
        `).join('');

        this.openModal(
            '필수 항목 설정',
            `<p style="color:#6b7280; font-size:0.875rem; margin-bottom:16px;">
                체크한 항목은 입력 시 반드시 값을 입력해야 합니다.
             </p>
             <div style="columns:2; gap:20px;">${checkboxes}</div>`,
            async (data, wrapper) => {
                const required = fields
                    .map(f => f.key)
                    .filter(key => data[`req_${key}`]);
                await this.saveRequiredFields(tableKey, required);
                this.showNotification('필수 항목 설정이 저장되었습니다.', 'success');
            },
            '저장'
        );
    },

    // ===== 기타 =====

    _getDisplayFieldsStorageKey(tableKey) {
        return `${tableKey}_displayFields`;
    },

    _loadDisplayFields(tableKey) {
        const storageKey = this._getDisplayFieldsStorageKey(tableKey);

        try {
            const localSaved = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (Array.isArray(localSaved) && localSaved.length > 0) {
                return localSaved;
            }
        } catch (error) {
            console.warn('표시항목 localStorage 로드 실패:', error);
        }

        try {
            const sessionSaved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
            if (Array.isArray(sessionSaved) && sessionSaved.length > 0) {
                localStorage.setItem(storageKey, JSON.stringify(sessionSaved));
                return sessionSaved;
            }
        } catch (error) {
            console.warn('표시항목 sessionStorage 로드 실패:', error);
        }

        return [];
    },

    _saveDisplayFields(tableKey, selectedKeys) {
        const storageKey = this._getDisplayFieldsStorageKey(tableKey);
        localStorage.setItem(storageKey, JSON.stringify(selectedKeys));
        sessionStorage.setItem(storageKey, JSON.stringify(selectedKeys));
    },

    /**
     * 표시 항목 선택 모달
     * @param {string} tableKey - 테이블 키
     * @param {Array} fields - 전체 필드 배열
     * @param {Function} onSave - 저장 콜백 (selectedFieldKeys) => void
     */
    openDisplayFieldsModal(tableKey, fields, onSave, defaultKeys = null) {
        // 저장된 표시 필드 로드 (없으면 defaultKeys, 그것도 없으면 전체)
        const savedFields = this._loadDisplayFields(tableKey);
        const fallback = defaultKeys || fields.map(f => f.key);
        const displayFieldKeys = savedFields.length > 0 ? savedFields : fallback;

        const bodyHtml = `
            <div style="max-height:400px;overflow-y:auto;padding:12px;">
                <p style="margin-bottom:12px;font-size:0.9rem;color:#666;">표시할 항목을 선택하세요</p>
                ${fields.map(f => `
                    <label style="display:block;margin-bottom:8px;cursor:pointer;">
                        <input type="checkbox" name="displayField" value="${f.key}"
                            ${displayFieldKeys.includes(f.key) ? 'checked' : ''}
                            style="margin-right:6px;">
                        ${f.label}
                    </label>
                `).join('')}
            </div>
        `;

        this.openModal('표시 항목 설정', bodyHtml, async (formData, wrapper) => {
            const selectedKeys = Array.from(wrapper.querySelectorAll('input[name="displayField"]:checked'))
                .map(el => el.value);
            this._saveDisplayFields(tableKey, selectedKeys);
            if (onSave) await onSave(selectedKeys);
        }, '저장');
    },

    /**
     * 저장된 표시 필드 조회
     */
    getDisplayFields(tableKey, allFieldKeys) {
        const saved = this._loadDisplayFields(tableKey);
        return saved.length > 0 ? saved : allFieldKeys;
    },

    /**
     * 알림 표시
     * @param {string} message - 메시지
     * @param {string} type - 타입 (success, error, warning, info)
     * @param {number} duration - 표시 시간 (ms, 기본 3000)
     */
    showNotification(message, type = 'info', duration = 3000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 6px;
            color: white;
            font-size: 14px;
            z-index: 10000;
            animation: slideIn 0.3s ease-out;
        `;

        const bgColorMap = {
            'success': '#10b981',
            'error': '#ef4444',
            'warning': '#f59e0b',
            'info': '#3b82f6'
        };

        notification.style.backgroundColor = bgColorMap[type] || bgColorMap['info'];

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }, duration);
    },

    formatNumber(num) {
        return new Intl.NumberFormat('ko-KR').format(num || 0);
    },

    /**
     * 검색 기능이 있는 드롭다운 생성
     * @param {Array<string>} options - 선택 옵션 배열
     * @param {string} selectedValue - 선택된 값 (optional)
     * @param {Function} onSelect - 선택 시 콜백 (value) => void
     * @param {string} placeholder - 플레이스홀더
     * @param {string} fieldName - 필드 이름 (폼 제출용, optional)
     * @returns {HTMLElement} - 컨테이너 엘리먼트
     */
    createSearchableSelect(options, selectedValue = '', onSelect = null, placeholder = '검색...', fieldName = '') {
        const container = document.createElement('div');
        container.className = 'searchable-select-container';
        container.style.position = 'relative';
        container.style.display = 'inline-block';
        container.style.width = '100%';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'searchable-select-input';
        input.placeholder = placeholder;
        input.value = selectedValue;
        if (fieldName) input.name = fieldName;
        input.style.cssText = `
            width: 100%;
            padding: 8px 12px;
            border: 1px solid #d1d5db;
            border-radius: 4px;
            font-size: 14px;
            box-sizing: border-box;
        `;

        const dropdown = document.createElement('div');
        dropdown.className = 'searchable-select-dropdown';
        dropdown.style.cssText = `
            position: absolute;
            top: 100%;
            left: 0;
            right: 0;
            border: 1px solid #d1d5db;
            border-top: none;
            border-radius: 0 0 4px 4px;
            background: white;
            max-height: 250px;
            overflow-y: auto;
            z-index: 1000;
            display: none;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        `;

        const updateDropdown = (filterText) => {
            dropdown.innerHTML = '';
            const filtered = filterText.trim() === ''
                ? options
                : options.filter(opt =>
                    opt.toLowerCase().includes(filterText.toLowerCase())
                );

            if (filtered.length === 0) {
                const noOption = document.createElement('div');
                noOption.style.cssText = `
                    padding: 12px;
                    color: #9ca3af;
                    text-align: center;
                    font-size: 13px;
                `;
                noOption.textContent = '검색 결과 없음';
                dropdown.appendChild(noOption);
            } else {
                filtered.forEach(opt => {
                    const optionEl = document.createElement('div');
                    optionEl.textContent = opt;
                    optionEl.className = 'searchable-select-option';
                    optionEl.style.cssText = `
                        padding: 10px 12px;
                        cursor: pointer;
                        border-bottom: 1px solid #f3f4f6;
                        font-size: 14px;
                    `;
                    optionEl.addEventListener('mouseenter', () => {
                        optionEl.style.backgroundColor = '#f0f9ff';
                    });
                    optionEl.addEventListener('mouseleave', () => {
                        optionEl.style.backgroundColor = 'white';
                    });
                    optionEl.addEventListener('click', () => {
                        input.value = opt;
                        dropdown.style.display = 'none';
                        if (onSelect) onSelect(opt);
                    });
                    dropdown.appendChild(optionEl);
                });
            }
        };

        input.addEventListener('focus', () => {
            dropdown.style.display = 'block';
            updateDropdown(input.value);
        });

        input.addEventListener('input', () => {
            updateDropdown(input.value);
        });

        input.addEventListener('blur', () => {
            // blur 후 약간의 지연을 주어 click 이벤트가 실행되도록 함
            setTimeout(() => {
                dropdown.style.display = 'none';
            }, 200);
        });

        container.appendChild(input);
        container.appendChild(dropdown);

        // 드롭다운 외부 클릭 감지
        document.addEventListener('click', (e) => {
            if (!container.contains(e.target)) {
                dropdown.style.display = 'none';
            }
        });

        return container;
    },

    /**
     * XLSX 라이브러리가 로드될 때까지 대기했다가 콜백을 실행합니다.
     * @param {Function} callback - XLSX 로드 후 실행할 함수
     * @param {number} timeout - 타임아웃 (ms)
     */
    async ensureXLSX(callback, timeout = 30000) {
        const startTime = Date.now();
        while (typeof XLSX === 'undefined') {
            if (Date.now() - startTime > timeout) {
                this.showNotification('라이브러리 로드 실패. 페이지를 새로고침해주세요.', 'error');
                return;
            }
            await new Promise(r => setTimeout(r, 100));
        }
        callback();
    },

    /**
     * 표 머리글의 열 필터 줄 갱신.
     * 열 구성이 그대로면 입력칸을 다시 만들지 않는다 — 다시 만들면 입력 중이던 칸의 커서와 한글 조합이 끊긴다 (2027-01-02)
     * @param {HTMLElement} row - 필터 줄 <tr>
     * @param {string} html - 새로 그릴 셀들 (data-filter-column 입력칸 포함)
     * @param {(input: HTMLElement) => void} bind - 새로 만든 입력칸에 이벤트 연결
     */
    updateFilterRow(row, html, bind) {
        const next = document.createElement('tr');
        next.innerHTML = html;
        const inputsOf = (tr) => [...tr.querySelectorAll('[data-filter-column]')];
        const layout = (tr) => tr.cells.length + '|' + inputsOf(tr).map(el => `${el.tagName}:${el.dataset.filterColumn}`).join(',');
        if (!row.cells.length || layout(row) !== layout(next)) {
            row.innerHTML = html;
            inputsOf(row).forEach(bind);
            return;
        }
        const fresh = inputsOf(next);
        inputsOf(row).forEach((el, i) => {
            if (el === document.activeElement) return; // 입력 중인 칸은 그대로 둔다
            if (el.value !== fresh[i].value) el.value = fresh[i].value;
            const list = el.parentElement.querySelector('datalist');
            const freshList = fresh[i].parentElement.querySelector('datalist');
            if (list && freshList && list.innerHTML !== freshList.innerHTML) list.innerHTML = freshList.innerHTML;
        });
    },

    /**
     * 테이블 헤더에 열 크기 조절 핸들을 추가합니다.
     * @param {HTMLTableElement} table
     */
    initResizableColumns(table) {
        if (!table) return;
        const ths = table.querySelectorAll('thead th');
        ths.forEach(th => {
            // 체크박스 컬럼 제외
            if (th.querySelector('input[type="checkbox"]')) return;

            th.classList.add('resizable');
            // 이미 핸들이 있으면 추가하지 않음
            if (th.querySelector('.col-resize-handle')) return;

            const handle = document.createElement('span');
            handle.className = 'col-resize-handle';
            th.appendChild(handle);

            let startX, startWidth;

            handle.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                startX = e.pageX;
                startWidth = th.offsetWidth;
                handle.classList.add('dragging');

                const onMouseMove = (moveEvent) => {
                    const newWidth = Math.max(40, startWidth + (moveEvent.pageX - startX));
                    th.style.width = newWidth + 'px';
                    th.style.minWidth = newWidth + 'px';
                };

                const onMouseUp = () => {
                    handle.classList.remove('dragging');
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                };

                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
            });
        });
    },

    /**
     * 주문의 추가 정보(구매경로, 수수료율, 보증서) 입력 모달
     * @param {Object} orderData - 기존 주문 데이터 (purchasePath 등 초기값으로 사용)
     * @param {Object} [context] - 다건 입력 시 진행 상황/주문 요약 표시용
     * @param {number} [context.index]   - 현재 순번 (1부터)
     * @param {number} [context.total]   - 전체 건수
     * @param {Object} [context.order]   - 요약 표시할 주문 (customerName, productName, optionName, quantity, orderAmount, orderNumber, orderDate)
     * @param {boolean} [context.restored] - orderData 가 이 주문에 전에 입력했던 값인지 여부 (수수료율 유지)
     * @param {boolean} [context.allowApplyToRest] - "나머지 전부 동일 적용" 버튼 표시 여부
     * @returns {Promise<{purchasePath, purchasePathDetail, installmentMonths, commissionRate, warranty, applyToRest}|null>}
     *          취소(또는 닫기) 시 null 반환
     */
    showAdditionalOrderModal(orderData = {}, context = {}) {
        return new Promise((resolve) => {
            const onlineOptions = ['공식 온라인 스토어', '신세계V', 'SSG', '더현대하이'];
            const offlineOptions = ['현대백화점 압구정본점', '현대백화점 무역점', '현대백화점 킨텍스점', '현대백화점 목동점'];
            const warrantyOptions = ['없음', 'VS', 'VVS'];

            const esc = (v) => String(v ?? '')
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

            const { index, total, order, allowApplyToRest } = context;
            const isMulti   = Number.isFinite(index) && Number.isFinite(total) && total > 1;
            const remaining = isMulti ? total - index : 0;
            const titleText = isMulti ? `추가 정보 입력 (${index} / ${total})` : '추가 정보 입력';
            const progressPct = isMulti ? Math.round(((index - 1) / total) * 100) : 0;

            // 현재 입력 중인 주문 요약 (어떤 건을 입력 중인지 명확히 보여줌)
            let summaryHtml = '';
            if (order) {
                const dateStr = order.orderDate ? new Date(order.orderDate).toLocaleDateString('ko-KR') : '';
                const amount  = Number(order.orderAmount || 0).toLocaleString();
                const rows = [
                    ['고객명',  `${esc(order.customerName)}${order.recipient && order.recipient !== order.customerName ? ` <span style="color:#6b7280;">(수령인 ${esc(order.recipient)})</span>` : ''}`],
                    ['주문번호', `${esc(order.orderNumber)}${dateStr ? ` <span style="color:#6b7280;">· ${dateStr}</span>` : ''}`],
                    ['제품명',  `<strong>${esc(order.productName)}</strong>`],
                    ['옵션',    esc(order.optionName || '-')],
                    ['수량/금액', `${esc(order.quantity ?? '')}개 · ${amount}원`],
                ];
                summaryHtml = `
                    <div style="margin:0 1.5rem;padding:0.75rem 1rem;background:#f0f9ff;border:1px solid #bae6fd;border-radius:0.5rem;font-size:13px;line-height:1.7;">
                        <div style="font-weight:600;color:#0369a1;margin-bottom:0.25rem;">📦 현재 입력 중인 주문</div>
                        <table style="border-collapse:collapse;width:100%;">
                            ${rows.map(([k, v]) => `
                                <tr>
                                    <td style="color:#6b7280;white-space:nowrap;padding:0 0.75rem 0 0;vertical-align:top;width:70px;">${k}</td>
                                    <td style="word-break:break-all;">${v}</td>
                                </tr>`).join('')}
                        </table>
                    </div>`;
            }

            const progressHtml = isMulti ? `
                <div style="margin:0.75rem 1.5rem 0;">
                    <div style="height:6px;background:#e5e7eb;border-radius:3px;overflow:hidden;">
                        <div style="height:100%;width:${progressPct}%;background:#3b82f6;transition:width .2s;"></div>
                    </div>
                    <div style="font-size:12px;color:#6b7280;margin-top:4px;">${index - 1}건 완료 · ${remaining}건 남음</div>
                </div>` : '';

            const wrapper = document.createElement('div');
            wrapper.setAttribute('data-modal', '');
            wrapper.innerHTML = `
                <div class="modal-overlay">
                    <div class="modal-content" style="max-width:520px;">
                        <div class="modal-header">
                            <h3>${titleText}</h3>
                            <button type="button" class="modal-close-btn" aria-label="닫기">✕</button>
                        </div>
                        ${progressHtml}
                        ${summaryHtml ? `<div style="margin-top:0.75rem;">${summaryHtml}</div>` : ''}
                        <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.75rem;">
                            <div>
                                <label style="display:block; font-weight:500; margin-bottom:0.25rem;">구매경로</label>
                                <select id="addl-purchasePath" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:0.375rem;">
                                    <option value="">선택하세요</option>
                                    <option value="온라인" ${orderData.purchasePath === '온라인' ? 'selected' : ''}>온라인</option>
                                    <option value="오프라인" ${orderData.purchasePath === '오프라인' ? 'selected' : ''}>오프라인</option>
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-weight:500; margin-bottom:0.25rem;">구매경로상세</label>
                                <select id="addl-purchasePathDetail" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:0.375rem;">
                                    <option value="">선택하세요</option>
                                </select>
                            </div>
                            <div id="addl-installmentWrap">
                                <label style="display:block; font-weight:500; margin-bottom:0.25rem;">할부 개월수 <span style="color:#6b7280;font-weight:400;font-size:12px;">(자사몰 · 기본 24개월 · 수수료율 자동 계산)</span></label>
                                <select id="addl-installmentMonths" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:0.375rem;">
                                    ${window.InstallmentCommission ? window.InstallmentCommission.optionsHtml(orderData.installmentMonths) : ''}
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-weight:500; margin-bottom:0.25rem;">수수료율(%)</label>
                                <input id="addl-commissionRate" type="number" min="0" max="100" step="any"
                                    value="${orderData.commissionRate ?? ''}"
                                    style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:0.375rem; box-sizing:border-box;" />
                            </div>
                            <div>
                                <label style="display:block; font-weight:500; margin-bottom:0.25rem;">보증서</label>
                                <select id="addl-warranty" style="width:100%; padding:0.5rem; border:1px solid #d1d5db; border-radius:0.375rem;">
                                    <option value="">선택하세요</option>
                                    ${warrantyOptions.map(opt => `<option value="${opt}" ${orderData.warranty === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                        <div class="modal-footer" style="flex-wrap:wrap;gap:0.5rem;">
                            <button type="button" id="addl-confirm" class="btn btn-primary">
                                ${isMulti && remaining > 0 ? '저장 후 다음 →' : '저장'}
                            </button>
                            ${isMulti && allowApplyToRest && remaining > 0
                                ? `<button type="button" id="addl-apply-rest" class="btn" style="background:#16a34a;color:#fff;" title="현재 입력값을 남은 ${remaining}건에도 동일하게 적용합니다">나머지 ${remaining}건 동일 적용</button>`
                                : ''}
                            <button type="button" id="addl-cancel" class="btn btn-secondary">${isMulti ? '가져오기 중단' : '취소'}</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(wrapper);

            const pathSelect   = wrapper.querySelector('#addl-purchasePath');
            const detailSelect = wrapper.querySelector('#addl-purchasePathDetail');
            const commInput    = wrapper.querySelector('#addl-commissionRate');
            const warrantySelect = wrapper.querySelector('#addl-warranty');

            const updateDetailOptions = () => {
                const options = pathSelect.value === '온라인' ? onlineOptions
                              : pathSelect.value === '오프라인' ? offlineOptions : [];
                detailSelect.innerHTML = '<option value="">선택하세요</option>' +
                    options.map(opt => `<option value="${opt}" ${orderData.purchasePathDetail === opt ? 'selected' : ''}>${opt}</option>`).join('');
            };

            pathSelect.addEventListener('change', updateDetailOptions);
            updateDetailOptions();

            // 채널·자사몰 할부 개월수 → 수수료율 자동 입력. 중단·오류 전에 입력했던 값(restored)은 덮지 않는다
            const monthsSelect = wrapper.querySelector('#addl-installmentMonths');
            const IC = window.InstallmentCommission;
            const installmentBinding = IC
                ? IC.bindForm({ pathSelect, detailSelect, monthsSelect, rateInput: commInput,
                    wrap: wrapper.querySelector('#addl-installmentWrap') }, { isNew: true, restored: !!context.restored })
                : null;
            if (!IC) wrapper.querySelector('#addl-installmentWrap')?.remove();
            pathSelect.addEventListener('change', () => installmentBinding?.sync(true));

            const readValues = (applyToRest) => ({
                purchasePath:       pathSelect.value,
                purchasePathDetail: detailSelect.value,
                installmentMonths:  IC && IC.isOwnMall(detailSelect.value) ? IC.normalizeMonths(monthsSelect.value) : null,
                // 비우면 null → 저장 시 채널·개월수별 기본값 (기본값이 없는 채널은 0)
                commissionRate:     commInput.value ? parseFloat(commInput.value) : null,
                warranty:           warrantySelect.value,
                applyToRest:        !!applyToRest
            });

            const finish = (result) => {
                document.removeEventListener('keydown', onKey);
                wrapper.remove();
                resolve(result);
            };

            // Enter → 저장, Esc → 취소
            const onKey = (e) => {
                if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); finish(readValues(false)); }
                if (e.key === 'Escape') { e.preventDefault(); finish(null); }
            };
            document.addEventListener('keydown', onKey);

            wrapper.querySelector('#addl-confirm').addEventListener('click', () => finish(readValues(false)));
            wrapper.querySelector('#addl-apply-rest')?.addEventListener('click', () => finish(readValues(true)));
            wrapper.querySelector('#addl-cancel').addEventListener('click', () => finish(null));
            wrapper.querySelector('.modal-close-btn').addEventListener('click', () => finish(null));

            pathSelect.focus();
        });
    },
};
