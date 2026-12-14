/**
 * Mobile Layout
 * 휴대폰·태블릿(터치 기기)에서만 하단 탭바·더보기·상단 제목을 붙인다.
 * 데이터 조회·저장은 기존 모듈을 그대로 쓰고, 화면 틀만 바꾼다.
 *
 * 감지: index.html <head> 의 스크립트가 <html class="is-mobile"> 을 붙인다.
 *   - 폭 767px 이하, 또는
 *   - 손가락 입력 기기(hover:none + pointer:coarse) 이면서 폭 1366px 이하 (아이패드 세로·가로 포함)
 *   - localStorage 'erpViewMode' = 'desktop' | 'mobile' 이면 그 값을 우선한다 (더보기 > PC 화면으로 보기)
 */
(function () {
    const MOBILE_QUERY = '(max-width: 767px), (hover: none) and (pointer: coarse) and (max-width: 1366px)';
    const VIEW_MODE_KEY = 'erpViewMode';

    // 탭 기본 구성 (CFO 지정): 홈 · 매출표 · 원가 · P&L · 더보기
    const PREFERRED_TABS = ['dashboard', 'orders', 'manufacturing-costs', 'profit-loss'];
    // 권한이 없어 빈 칸이 생기면 이 순서로 채운다
    const FALLBACK_TABS = ['customers', 'inventory', 'gold-inventory', 'product-rates', 'admin-expenses', 'notes'];
    const MAX_MENU_TABS = 4;

    const TAB_LABELS = {
        'dashboard': '홈',
        'orders': '매출표',
        'manufacturing-costs': '원가',
        'profit-loss': 'P&L',
        'customers': '고객',
        'inventory': '재고',
        'gold-inventory': '금재고',
        'product-rates': '가격표',
        'admin-expenses': '판관비',
        'notes': '노트'
    };

    const ICONS = {
        'dashboard': '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
        'orders': '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
        'manufacturing-costs': '<circle cx="12" cy="12" r="8.5"/><path d="M8 9l2 7 2-5 2 5 2-7M7.5 12.5h9"/>',
        'profit-loss': '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7.5 15l3.5-4 3 2.5 5-6"/>',
        'customers': '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 19.5c.8-3.3 3.2-5 6-5s5.2 1.7 6 5"/><path d="M16 5.5a3.2 3.2 0 0 1 0 6.2M17.5 14.8c1.8.6 3 2.2 3.5 4.7"/>',
        'inventory': '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
        'more': '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
        'default': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8"/>'
    };

    function readViewMode() {
        try { return localStorage.getItem(VIEW_MODE_KEY); } catch (e) { return null; }
    }

    function writeViewMode(mode) {
        try {
            if (mode) localStorage.setItem(VIEW_MODE_KEY, mode);
            else localStorage.removeItem(VIEW_MODE_KEY);
        } catch (e) { /* 저장 불가 환경은 무시 */ }
    }

    function deviceWantsMobile() {
        return !!(window.matchMedia && window.matchMedia(MOBILE_QUERY).matches);
    }

    function shouldUseMobile() {
        const mode = readViewMode();
        if (mode === 'desktop') return false;
        if (mode === 'mobile') return true;
        return deviceWantsMobile();
    }

    function isMobile() {
        return document.documentElement.classList.contains('is-mobile');
    }

    function icon(menuId) {
        const paths = ICONS[menuId] || ICONS.default;
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

    const MobileLayout = {
        app: null,
        built: false,
        moreOpen: false,

        /** 권한에 맞춘 탭 목록 (순수 함수 — 테스트용으로 노출) */
        computeTabs(allowedMenus) {
            const allowed = new Set(allowedMenus || []);
            const tabs = PREFERRED_TABS.filter(id => allowed.has(id));
            for (const id of FALLBACK_TABS) {
                if (tabs.length >= MAX_MENU_TABS) break;
                if (allowed.has(id) && !tabs.includes(id)) tabs.push(id);
            }
            return tabs.slice(0, MAX_MENU_TABS);
        },

        allowedMenus() {
            const app = this.app;
            if (!app) return ['dashboard'];
            return app.normalizeAllowedMenus(app.currentUserProfile?.allowedMenus, app.currentUserProfile?.role);
        },

        menuLabel(menuId) {
            const def = (this.app?.menuDefinitions || []).find(m => m.id === menuId);
            return def ? def.label : '';
        },

        init(app) {
            this.app = app;
            this.patchApp();
            this.applyMode(shouldUseMobile());

            if (window.matchMedia) {
                const mq = window.matchMedia(MOBILE_QUERY);
                const onChange = () => {
                    if (readViewMode()) return; // 사용자가 직접 고른 화면은 유지
                    this.applyMode(deviceWantsMobile());
                };
                if (mq.addEventListener) mq.addEventListener('change', onChange);
                else if (mq.addListener) mq.addListener(onChange);
            }

            this.observeNumberInputs();
            this.observeModals();
            this.observeFit();
            this.renderBackToMobileButton();
        },

        applyMode(mobile) {
            document.documentElement.classList.toggle('is-mobile', mobile);
            document.documentElement.classList.toggle('erp-touch-desktop', !mobile && deviceWantsMobile());
            if (mobile) {
                this.build();
                this.refresh();
                this.queueFitScan();
            } else {
                this.closeMore();
            }
            this.renderOrderCards();
        },

        /** 기존 앱 메서드를 감싸서 메뉴 이동·권한 반영 때 탭도 갱신 */
        patchApp() {
            const app = this.app;
            const self = this;

            const originalMenuClick = app.handleMenuClick.bind(app);
            app.handleMenuClick = async function (menuId, options) {
                self.closeMore();
                const result = originalMenuClick(menuId, options);
                self.refresh();
                if (isMobile()) window.scrollTo(0, 0);
                await result;
                self.refresh();
                return result;
            };

            const originalUpdateUserInfo = app.updateUserInfo.bind(app);
            app.updateUserInfo = function () {
                const result = originalUpdateUserInfo();
                self.refresh();
                return result;
            };
        },

        build() {
            if (this.built) return;
            const page = document.getElementById('dashboardPage');
            const navbar = page?.querySelector('.navbar');
            if (!page || !navbar) return;

            const title = document.createElement('h1');
            title.className = 'm-title';
            title.id = 'mTitle';
            navbar.insertBefore(title, navbar.firstChild);

            const tabbar = document.createElement('nav');
            tabbar.className = 'm-tabbar';
            tabbar.id = 'mTabBar';
            tabbar.setAttribute('aria-label', '모바일 메뉴');
            tabbar.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-m-tab]');
                if (!btn) return;
                const id = btn.getAttribute('data-m-tab');
                if (id === 'more') this.toggleMore();
                else this.app.handleMenuClick(id);
            });
            page.appendChild(tabbar);

            const more = document.createElement('div');
            more.className = 'm-more';
            more.id = 'mMore';
            more.addEventListener('click', (e) => this.onMoreClick(e));
            page.appendChild(more);

            this.built = true;
        },

        refresh() {
            if (!this.built || !isMobile()) return;
            const current = this.app.currentMenu || 'dashboard';
            const tabs = this.computeTabs(this.allowedMenus());

            const title = document.getElementById('mTitle');
            if (title) title.textContent = this.moreOpen ? '전체 메뉴' : (this.menuLabel(current) || '듀인피니스 ERP');

            const tabbar = document.getElementById('mTabBar');
            if (tabbar) {
                const moreActive = this.moreOpen || !tabs.includes(current);
                tabbar.innerHTML = tabs.map(id => `
                    <button type="button" class="m-tab${!this.moreOpen && id === current ? ' active' : ''}" data-m-tab="${id}">
                        ${icon(id)}<span>${escapeHtml(TAB_LABELS[id] || this.menuLabel(id))}</span>
                    </button>`).join('') + `
                    <button type="button" class="m-tab${moreActive ? ' active' : ''}" data-m-tab="more">
                        ${icon('more')}<span>더보기</span>
                    </button>`;
            }

            if (this.moreOpen) this.renderMore();
        },

        renderMore() {
            const more = document.getElementById('mMore');
            if (!more) return;
            const allowed = new Set(this.allowedMenus());
            const current = this.app.currentMenu;
            const sections = [];
            (this.app.menuDefinitions || []).forEach(menu => {
                if (!allowed.has(menu.id)) return;
                let group = sections.find(s => s.name === menu.section);
                if (!group) { group = { name: menu.section, items: [] }; sections.push(group); }
                group.items.push(menu);
            });

            const email = this.app.currentUser?.email || '';
            const role = this.app.getRoleLabel ? this.app.getRoleLabel(this.app.currentUserProfile?.role) : '';
            const quickBtn = document.getElementById('quickActionsBtn');
            const canQuick = quickBtn && !quickBtn.classList.contains('hidden');

            more.innerHTML = `
                <div class="m-more-user">
                    <span class="m-email">${escapeHtml(email)}</span>
                    <span class="badge">${escapeHtml(role)}</span>
                </div>
                ${sections.map(group => `
                    <div class="m-more-section">${escapeHtml(group.name)}</div>
                    <div class="m-more-list">
                        ${group.items.map(menu => `
                            <button type="button" class="m-more-item${menu.id === current ? ' active' : ''}" data-m-menu="${menu.id}">
                                <span>${escapeHtml(menu.label)}</span><span class="m-chev">›</span>
                            </button>`).join('')}
                    </div>`).join('')}
                <div class="m-more-section">설정</div>
                <div class="m-more-list">
                    ${canQuick ? '<button type="button" class="m-more-item" data-m-action="quick"><span>빠른작업</span><span class="m-chev">›</span></button>' : ''}
                    <button type="button" class="m-more-item" data-m-action="desktop"><span>PC 화면으로 보기</span><span class="m-chev">›</span></button>
                    <button type="button" class="m-more-item danger" data-m-action="logout"><span>로그아웃</span></button>
                </div>`;
        },

        onMoreClick(e) {
            const menuBtn = e.target.closest('[data-m-menu]');
            if (menuBtn) {
                this.app.handleMenuClick(menuBtn.getAttribute('data-m-menu'));
                return;
            }
            const actionBtn = e.target.closest('[data-m-action]');
            if (!actionBtn) return;
            const action = actionBtn.getAttribute('data-m-action');
            if (action === 'quick') {
                this.closeMore();
                document.getElementById('quickActionsBtn')?.click();
            } else if (action === 'desktop') {
                writeViewMode('desktop');
                this.applyMode(false);
                this.renderBackToMobileButton();
            } else if (action === 'logout') {
                this.closeMore();
                document.getElementById('logoutBtn')?.click();
            }
        },

        toggleMore() {
            if (this.moreOpen) this.closeMore();
            else this.openMore();
        },

        openMore() {
            const more = document.getElementById('mMore');
            if (!more) return;
            this.moreOpen = true;
            more.classList.add('open');
            this.refresh();
        },

        closeMore() {
            const more = document.getElementById('mMore');
            this.moreOpen = false;
            if (more) more.classList.remove('open');
            if (this.built && isMobile()) this.refresh();
        },

        /** 터치 기기에서 PC 화면을 고른 경우 상단바에 '모바일 화면' 버튼을 둔다 */
        renderBackToMobileButton() {
            const userBox = document.querySelector('.navbar-user');
            if (!userBox || document.getElementById('mBackToMobileBtn')) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'mBackToMobileBtn';
            btn.className = 'btn btn-sm btn-outline m-back-to-mobile';
            btn.textContent = '모바일 화면';
            btn.addEventListener('click', () => {
                writeViewMode(null);
                this.applyMode(shouldUseMobile());
            });
            userBox.insertBefore(btn, userBox.firstChild);
        },

        // ===================== 2단계: 매출표 카드 =====================

        /** 주문 1건 → 카드 HTML (순수 함수, 테스트용 노출) */
        orderCardHtml(o, now = new Date(), selected = null) {
            const U = window.Utils || {};
            const OC = window.OrderCancelModule;
            const fmt = (v) => (U.formatNumber ? U.formatNumber(v) : Number(v || 0).toLocaleString('ko-KR'));
            const toDate = (v) => {
                if (!v) return null;
                const d = v.toDate ? v.toDate() : new Date(v);
                return Number.isNaN(d.getTime()) ? null : d;
            };
            const canceled = U.isOrderCanceled ? U.isOrderCanceled(o) : false;
            const orderDate = toDate(o.orderDate);
            const days = orderDate ? Math.floor((now - orderDate) / 86400000) : null;
            const overdue = !canceled && !o.delivered && days !== null && days > 14;
            const dateStr = orderDate ? `${orderDate.getMonth() + 1}.${String(orderDate.getDate()).padStart(2, '0')}` : '-';
            const amount = (o.salesAmount ?? '') !== '' ? o.salesAmount : o.orderAmount;
            const path = [o.purchasePath, o.purchasePathDetail].filter(Boolean);
            const inst = window.InstallmentCommission ? window.InstallmentCommission.displayLabel(o) : '';
            if (inst && path.length > 1) path[1] = `${path[1]}·${inst}`;
            const pathStr = path.length > 1 ? `${path[0]}(${path[1]})` : (path[0] || '');
            const meta = [dateStr, pathStr, o.orderNumber ? `#${o.orderNumber}` : '', overdue ? `${days}일 경과` : '']
                .filter(Boolean).map(escapeHtml).join(' · ');
            const steps = [
                ['stoneRequested', '나석'], ['workshopRequested', '공방'], ['productionComplete', '제작'],
                ['shippingReady', '배송준비'], ['delivered', '배송완료']
            ];
            const chips = steps.map(([key, label]) =>
                `<span class="m-chip${o[key] ? ' done' : ''}">${label}${o[key] ? ' ✓' : ''}</span>`).join('');
            const asCount = Number(o.asCount) || 0;
            const product = [o.productName, o.optionName].filter(Boolean).map(escapeHtml).join(' · ');
            // 첨부 (나석·공방 매입전표, 주문서, 영수증) — PC 표의 📎 링크와 같은 viewOrderImage
            const imageTypes = window.OrderManagementModule?.IMAGE_TYPES || [];
            const files = imageTypes.map(t => {
                const arr = o.images?.[t.key];
                const n = Array.isArray(arr) ? arr.length : (arr ? 1 : 0);
                return n ? `<button type="button" class="btn btn-outline" data-action="viewOrderImage" data-id="${escapeHtml(o.id)}" data-type="${escapeHtml(t.key)}">📎 ${escapeHtml(t.label)}${n > 1 ? `(${n})` : ''}</button>` : '';
            }).filter(Boolean).join('');
            const checked = !!selected && selected.has(String(o.id));
            return `
                <div class="m-card${overdue ? ' overdue' : ''}${canceled ? ' canceled' : ''}${checked ? ' m-checked' : ''}" data-id="${escapeHtml(o.id)}">
                    <label class="m-card-check"><input type="checkbox" class="m-order-cb" data-id="${escapeHtml(o.id)}"${checked ? ' checked' : ''}> 선택</label>
                    <div class="m-card-row">
                        <span class="m-card-name">${canceled && OC?.badgeHtml ? OC.badgeHtml(o) : ''}${escapeHtml(o.customerName || '-')}</span>
                        <span class="m-card-amt">${amount !== undefined && amount !== null && amount !== '' ? fmt(amount) : '-'}</span>
                    </div>
                    <div class="m-card-product">${product || '-'}</div>
                    <div class="m-card-meta">${meta}</div>
                    <div class="m-chips">${chips}</div>
                    ${files ? `<div class="m-card-files">${files}</div>` : ''}
                    <div class="m-card-actions">
                        <button type="button" class="btn btn-primary" data-action="showOrderForm" data-id="${escapeHtml(o.id)}">수정</button>
                        <button type="button" class="btn btn-outline" data-action="openStatusForm" data-id="${escapeHtml(o.id)}">상태</button>
                        <button type="button" class="btn btn-outline" data-action="openAsHistory" data-id="${escapeHtml(o.id)}">A/S${asCount ? `(${asCount})` : ''}</button>
                        <button type="button" class="btn btn-outline m-card-cancel" data-action="openOrderCancel" data-id="${escapeHtml(o.id)}">${canceled ? '취소철회' : '구매취소'}</button>
                        <button type="button" class="btn btn-outline m-card-del" data-action="deleteOrder" data-id="${escapeHtml(o.id)}">삭제</button>
                    </div>
                </div>`;
        },

        /** 매출표 현재 페이지(module.orders)를 카드로 그린다. 표·필터·정렬·페이지는 기존 것을 그대로 쓴다 */
        renderOrderCards(module) {
            const mod = module || window.SalesManagementModule;
            const table = document.getElementById('ordersTable');
            if (!mod || !table) return;
            let list = document.getElementById('ordersCardList');
            if (!isMobile()) {
                if (list) list.innerHTML = '';
                return;
            }
            if (!list) {
                list = document.createElement('div');
                list.id = 'ordersCardList';
                list.className = 'm-card-list';
                table.parentNode.insertBefore(list, table.nextSibling);
                list.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-action]');
                    if (!btn) return;
                    e.preventDefault();
                    const target = window.SalesManagementModule;
                    const action = btn.dataset.action;
                    if (target && typeof target[action] === 'function') target[action](btn.dataset.id, btn.dataset.type);
                });
                // 카드 선택 = 숨은 PC 표의 같은 행 체크 (서류 6종·일괄 삭제가 그 체크를 읽는다)
                list.addEventListener('change', (e) => {
                    const cb = e.target.closest('.m-order-cb');
                    if (!cb) return;
                    const rowCb = [...table.querySelectorAll('tbody .row-checkbox')].find(x => x.dataset.id === cb.dataset.id);
                    cb.closest('.m-card')?.classList.toggle('m-checked', cb.checked);
                    if (rowCb && rowCb.checked !== cb.checked) {
                        rowCb.checked = cb.checked;
                        rowCb.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                });
            }
            const orders = Array.isArray(mod.orders) ? mod.orders : [];
            const selected = new Set([...table.querySelectorAll('tbody .row-checkbox:checked')].map(cb => String(cb.dataset.id)));
            const total = Array.isArray(mod.filteredOrders) ? mod.filteredOrders.length : orders.length;
            list.innerHTML = orders.length === 0
                ? '<div class="m-card-empty">데이터가 없습니다.</div>'
                : `<div class="m-card-count">${total.toLocaleString('ko-KR')}건</div>` + orders.map(o => this.orderCardHtml(o, new Date(), selected)).join('');
            this.queueFitScan();
        },

        // ===================== 3단계: 제조원가 수정 폼 =====================

        COST_GROUPS: [
            { title: '금', keys: ['goldWeight14k', 'goldWeightPure', 'goldMarketPrice', 'goldValue_auto', 'goldValue'] },
            { title: '공임 · 나석 (VAT별도)', keys: ['settingCost', 'laborCost', 'platingCost', 'stoneCostManual', 'stoneCostRef', 'otherCost'] },
            { title: '결과 (자동)', keys: ['manufacturingCost', 'salesProfit', 'salesProfitRate'] },
            { title: '상태', keys: ['delivered', 'inputCompleted'] },
            { title: '참고 정보', keys: ['orderId', 'salesAmount', 'commissionRate', 'productWeight', 'stoneWeight'], collapsible: true }
        ],

        /**
         * 제조원가 수정 모달을 모바일용으로 묶는다.
         * 입력칸(form-group)을 같은 form 안에서 옮기기만 하므로 저장 값·계산·VAT 경고 동작은 그대로다.
         */
        enhanceCostForm(wrapper) {
            if (!isMobile() || !wrapper || wrapper.dataset.mCost) return;
            const title = wrapper.querySelector('.modal-header h3')?.textContent?.trim();
            if (title !== '제조원가 수정') return;
            const form = wrapper.querySelector('#modalForm');
            const grid = form?.querySelector('.form-grid');
            if (!grid) return;
            wrapper.dataset.mCost = '1';
            wrapper.querySelector('.modal-content')?.classList.add('m-cost-modal');

            const groupOf = (key) => form.querySelector(`[name="${key}"]`)?.closest('.form-group');
            const stoneSection = grid.querySelector('#stoneInfoBtn')?.closest('div[style*="grid-column"]');
            const frag = document.createDocumentFragment();

            this.COST_GROUPS.forEach(group => {
                const items = group.keys.map(groupOf).filter(Boolean);
                if (items.length === 0) return;
                const box = document.createElement(group.collapsible ? 'details' : 'div');
                box.className = 'm-cost-card';
                if (group.collapsible) {
                    const summary = document.createElement('summary');
                    summary.className = 'm-cost-head';
                    summary.textContent = group.title;
                    box.appendChild(summary);
                    // 필수 입력칸이 숨은 채로 남으면 저장이 막히므로 그 경우엔 펼친다
                    if (items.some(g => g.querySelector('[required]'))) box.open = true;
                } else {
                    const head = document.createElement('div');
                    head.className = 'm-cost-head';
                    head.textContent = group.title;
                    frag.appendChild(head);
                }
                items.forEach(item => box.appendChild(item));
                frag.appendChild(box);
            });
            if (stoneSection) {
                stoneSection.classList.add('m-cost-stone');
                frag.insertBefore(stoneSection, frag.querySelector('details.m-cost-card') || null);
            }
            // 어떤 주문인지 맨 위에 한 줄로 보여준다
            const cost = wrapper._costRef;
            if (cost) {
                const info = document.createElement('div');
                info.className = 'm-cost-context';
                info.innerHTML = `<b>${escapeHtml(cost.customerName || '-')}</b> · ${escapeHtml([cost.productName, cost.optionName].filter(Boolean).join(' · ') || '-')}`;
                frag.insertBefore(info, frag.firstChild);
            }
            // 묶이지 않은 나머지 입력칸은 결과 앞에 그대로 둔다
            const rest = [...grid.children];
            grid.innerHTML = '';
            grid.appendChild(frag);
            if (rest.length) {
                const box = document.createElement('div');
                box.className = 'm-cost-card';
                rest.forEach(el => box.appendChild(el));
                grid.insertBefore(box, grid.querySelector('details.m-cost-card'));
            }

            // 저장 버튼 옆에 제조가격·이익률 실시간 표시
            const footer = wrapper.querySelector('.modal-footer');
            if (footer) {
                const total = document.createElement('div');
                total.className = 'm-cost-total';
                footer.insertBefore(total, footer.firstChild);
                const read = (key) => form.querySelector(`[name="${key}"]`)?.value;
                const update = () => {
                    const cost = Number(read('manufacturingCost'));
                    const rate = read('salesProfitRate');
                    total.innerHTML = `<span>제조가격(VAT포함)</span><b>${Number.isFinite(cost) && read('manufacturingCost') !== '' ? cost.toLocaleString('ko-KR') + '원' : '-'}</b>`
                        + (rate !== undefined && rate !== '' ? `<small>이익률 ${escapeHtml(rate)}%</small>` : '');
                };
                update();
                form.addEventListener('input', () => setTimeout(update, 0));
                form.addEventListener('click', () => setTimeout(update, 0));
            }
        },

        observeModals() {
            if (!window.MutationObserver) return;
            const observer = new MutationObserver(mutations => {
                if (!isMobile()) return;
                for (const m of mutations) {
                    m.addedNodes.forEach(node => {
                        if (node.nodeType === 1 && node.hasAttribute('data-modal')) {
                            // showForm 이 입력 이벤트를 다 붙인 뒤에 정리한다
                            setTimeout(() => this.enhanceCostForm(node), 0);
                        }
                    });
                }
            });
            observer.observe(document.body, { childList: true });
        },

        // ===================== 화면 폭 맞춤: 표 → 카드, 버튼 줄 → 2열 + ⋮ =====================

        /** 표별로 카드에 늘 보일 열 (머리글 앞부분 일치). 나머지는 탭하면 펼쳐진다. 'all' 은 전부 보임 */
        TABLE_KEY_COLUMNS: {
            profitLossTable: ['월', '매출', '매출이익', '매출이익률', '영업이익', '영업이익률'],
            plChannelTable: ['구매경로', '매출', '공헌이익', '영업이익', '영업이익률'],
            manufacturingCostsTable: ['주문일', '고객명', '상품명', '제조가격', '매출이익률'],
            dashboardTable: 'all',
            customersTable: ['고객명', '전화번호', '이메일'],
            inventoryTable: 'all',
            adminExpensesTable: ['날짜', '계정과목', '구매경로', '거래내용', '금액'],
            goldInventoryTable: 'all'
        },
        DEFAULT_KEY_COUNT: 4,

        cleanHeader(text) {
            return String(text || '').replace(/[↕▲▼]/g, '').replace(/\s+/g, ' ').trim();
        },

        /** 머리글 목록 → 각 열이 카드에서 늘 보이는지 (순수 함수, 테스트용 노출) */
        keyColumnFlags(tableId, headers) {
            const conf = this.TABLE_KEY_COLUMNS[tableId];
            if (conf === 'all') return headers.map(() => true);
            if (Array.isArray(conf)) {
                return headers.map(h => conf.some(k => h === k || h.startsWith(k + '(') || h.startsWith(k + ' ')));
            }
            let shown = 0;
            return headers.map(h => {
                if (!h || shown >= this.DEFAULT_KEY_COUNT) return false;
                shown++;
                return true;
            });
        },

        /** 표 하나를 카드형으로 표시하도록 칸마다 이름표·클래스를 붙인다 (DOM 구조는 그대로) */
        cardifyTable(table) {
            const headRow = table.tHead?.rows?.[0];
            if (!headRow || !table.tBodies.length) return;
            const headers = [...headRow.cells].map(th => this.cleanHeader(th.textContent));
            const flags = this.keyColumnFlags(table.id, headers);
            const selectable = !!this.SELECT_TABLES[table.id];
            table.classList.add('m-cardify');
            [...table.tBodies].forEach(tbody => {
                [...tbody.rows].forEach(tr => {
                    let hasMinor = false;
                    [...tr.cells].forEach((td, i) => {
                        if (tr.cells.length === 1 && td.colSpan > 1) { td.classList.add('m-full'); return; }
                        const label = headers[i] || '';
                        const controls = td.querySelectorAll('button, a.btn');
                        const onlyCheckbox = td.querySelector('input[type="checkbox"].row-checkbox, input[type="checkbox"]:not(.status-checkbox)')
                            && td.textContent.trim() === '' && !controls.length;
                        td.classList.remove('m-actions', 'm-minor', 'm-skip', 'm-select');
                        if (onlyCheckbox && !label) {
                            // 일괄 작업이 있는 표는 카드 맨 위에 선택 체크를 보인다. 그 밖의 표는 숨김
                            td.classList.add(selectable ? 'm-select' : 'm-skip');
                            if (selectable) tr.classList.toggle('m-checked', !!td.querySelector('input[type="checkbox"]')?.checked);
                            return;
                        }
                        if (label === '관리' || controls.length > 0) { td.classList.add('m-actions'); return; }
                        if (td.getAttribute('data-label') !== label) td.setAttribute('data-label', label);
                        if (!flags[i]) { td.classList.add('m-minor'); hasMinor = true; }
                    });
                    tr.classList.toggle('m-has-more', hasMinor);
                });
            });
        },

        /** 버튼 줄: 자주 쓰는 버튼만 2열로 남기고 나머지는 ⋮ 메뉴로 */
        isPrimaryButton(btn) {
            const id = btn.id || '';
            return btn.classList.contains('btn-primary') || /refresh/i.test(id) || /^add/i.test(id) || /^calc/i.test(id);
        },

        fitButtonGroup(group) {
            if (group.dataset.mGroup) return;
            const buttons = [...group.querySelectorAll('button.btn')].filter(b => !b.classList.contains('m-more-btn'));
            if (buttons.length <= 2) { group.dataset.mGroup = 'small'; return; }
            let primaries = buttons.filter(b => this.isPrimaryButton(b));
            if (primaries.length === 0) primaries = buttons.slice(0, 1);
            const secondaries = buttons.filter(b => !primaries.includes(b));
            group.dataset.mGroup = '1';
            if (secondaries.length === 0) return;
            secondaries.forEach(b => b.classList.add('m-secondary'));
            const more = document.createElement('button');
            more.type = 'button';
            more.className = 'btn btn-outline m-more-btn';
            more.textContent = '⋮ 기타 작업';
            more.addEventListener('click', () => this.openActionSheet(secondaries));
            group.appendChild(more);
        },

        isAvailable(btn) {
            if (!btn.isConnected || btn.disabled || btn.classList.contains('hidden')) return false;
            for (let el = btn.parentElement; el && !el.classList.contains('button-group'); el = el.parentElement) {
                if (el.classList.contains('hidden') || getComputedStyle(el).display === 'none') return false;
            }
            return btn.style.display !== 'none';
        },

        openActionSheet(buttons) {
            const list = buttons.filter(b => this.isAvailable(b));
            let sheet = document.getElementById('mActionSheet');
            if (!sheet) {
                sheet = document.createElement('div');
                sheet.id = 'mActionSheet';
                sheet.className = 'm-sheet-backdrop';
                sheet.addEventListener('click', (e) => {
                    const item = e.target.closest('[data-m-index]');
                    const targets = sheet._targets || [];
                    sheet.classList.remove('open');
                    if (item) targets[Number(item.dataset.mIndex)]?.click();
                });
                document.body.appendChild(sheet);
            }
            sheet._targets = list;
            sheet.innerHTML = `<div class="m-sheet" role="menu">
                ${list.length ? list.map((b, i) => `<button type="button" class="m-sheet-item" data-m-index="${i}">${escapeHtml(b.textContent.trim())}</button>`).join('')
                    : '<div class="m-sheet-empty">사용할 수 있는 작업이 없습니다.</div>'}
                <button type="button" class="m-sheet-item m-sheet-cancel">닫기</button></div>`;
            sheet.classList.add('open');
        },

        fitScan() {
            this._fitQueued = false;
            if (!isMobile()) return;
            document.querySelectorAll('#dashboardPage .button-group').forEach(g => this.fitButtonGroup(g));
            document.querySelectorAll('#dashboardPage .content-section table, [data-modal] table.data-table').forEach(t => {
                if (t.id !== 'ordersTable') { // 매출표는 전용 카드(renderOrderCards)
                    if (t.closest('[data-modal]') && t.querySelector('tbody input:not([type="checkbox"]), tbody select')) {
                        t.classList.add('m-fit-inputs'); // 입력칸이 든 표는 폭에 맞춰 줄이기만
                        return;
                    }
                    this.cardifyTable(t);
                }
                if (this.SELECT_TABLES[t.id]) this.ensureSelectBar(t);
                if (this.SORT_TABLES.includes(t.id)) this.ensureTools(t);
            });
        },

        // ===================== 2026-12-14: 선택 작업 바 · 필터/정렬 =====================

        /** 일괄 작업이 있는 표 (카드 맨 위 체크 + 선택 작업 바) */
        SELECT_TABLES: {
            ordersTable: 1, productRatesTable: 1, customersTable: 1, newProductPricingTable: 1,
            goldInventoryTable: 1, adminExpensesTable: 1, diamondRatesTable: 1, invReloadTable: 1
        },
        /** 모듈이 선택 상태를 따로 들고 있는 표 (페이지를 넘겨도 선택 유지) */
        SELECT_COUNT: {
            adminExpensesTable: () => window.AdminExpensesModule?.selectedIds?.size,
            customersTable: () => window.CustomerManagementModule?.selectedIds?.size
        },
        /** 선택하면 나타나는 기존 일괄 버튼 (모듈이 만든 버튼을 그대로 누른다) */
        BULK_BUTTON_ID: /^(bulk|print)|^(goldBulkDeleteBtn|addToProductRatesBtn|shippingDocOrderBtn|warrantyCardBtn|invoiceBtn)$/,
        SORT_TABLES: ['ordersTable', 'manufacturingCostsTable', 'productRatesTable', 'newProductPricingTable',
            'customersTable', 'adminExpensesTable', 'diamondRatesTable'],
        FILTER_TABLES: ['ordersTable', 'manufacturingCostsTable'],

        rowCheckboxes(table) {
            if (table.id === 'ordersTable') return [...table.querySelectorAll('tbody .row-checkbox')];
            return [...table.querySelectorAll('tbody td.m-select input[type="checkbox"]')];
        },

        bulkButtons(table) {
            const section = table.closest('.content-section');
            if (!section) return [];
            return [...section.querySelectorAll('button')].filter(b => this.BULK_BUTTON_ID.test(b.id || '') && this.isAvailable(b));
        },

        ensureSelectBar(table) {
            const inModal = !!table.closest('[data-modal]');
            let wrap = table.previousElementSibling;
            if (!wrap || !wrap.classList.contains('m-select-wrap')) {
                // 필터/정렬 줄이 표 바로 앞에 있으면 그 뒤에 둔다
                wrap = document.createElement('div');
                wrap.className = 'm-select-wrap';
                wrap.innerHTML = `<div class="m-select-bar${inModal ? ' m-inline' : ''}">
                    <label><input type="checkbox" class="m-sel-all"> 전체선택</label>
                    <span class="m-sel-count">선택 0건</span>
                    <button type="button" class="btn btn-primary m-sel-actions">선택 작업</button></div>`;
                table.parentNode.insertBefore(wrap, table);
                wrap.querySelector('.m-sel-all').addEventListener('change', (e) => this.selectAll(table, e.target.checked));
                wrap.querySelector('.m-sel-actions').addEventListener('click', () => this.openActionSheet(this.bulkButtons(table)));
            }
            this.updateSelectBar(table, wrap);
        },

        updateSelectBar(table, wrap) {
            const cbs = this.rowCheckboxes(table);
            const domChecked = cbs.filter(cb => cb.checked).length;
            const getter = this.SELECT_COUNT[table.id];
            const n = (getter && Number.isFinite(getter())) ? getter() : domChecked;
            const bar = wrap.querySelector('.m-select-bar');
            const text = `선택 ${n.toLocaleString('ko-KR')}건`;
            const countEl = wrap.querySelector('.m-sel-count');
            if (countEl.textContent !== text) countEl.textContent = text;
            const all = wrap.querySelector('.m-sel-all');
            all.checked = cbs.length > 0 && domChecked === cbs.length;
            all.indeterminate = domChecked > 0 && domChecked < cbs.length;
            const bulk = this.bulkButtons(table);
            bar.classList.toggle('active', n > 0);
            const act = wrap.querySelector('.m-sel-actions');
            act.style.display = n > 0 && bulk.length ? '' : 'none';
            // 원래 일괄 버튼은 바의 '선택 작업'으로 쓴다 (화면 버튼 줄에서는 숨김)
            const section = table.closest('.content-section');
            if (section) section.querySelectorAll('.button-group button').forEach(b => {
                if (this.BULK_BUTTON_ID.test(b.id || '')) b.classList.add('m-bulk-src');
            });
            cbs.forEach(cb => cb.closest('tr')?.classList.toggle('m-checked', cb.checked));
            if (table.id === 'ordersTable') {
                document.querySelectorAll('#ordersCardList .m-order-cb').forEach(c => {
                    const row = cbs.find(x => x.dataset.id === c.dataset.id);
                    if (row && c.checked !== row.checked) c.checked = row.checked;
                    c.closest('.m-card')?.classList.toggle('m-checked', c.checked);
                });
            }
        },

        /** 전체선택: PC 머리글 체크와 같은 동작(모듈 처리 그대로). 머리글 처리 뒤 버튼 갱신을 위해 행 change 를 한 번 더 보낸다 */
        selectAll(table, value) {
            const header = table.tHead?.querySelector('input[type="checkbox"]');
            if (header) {
                header.checked = value;
                header.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const cbs = this.rowCheckboxes(table);
            let sent = false;
            cbs.forEach(cb => {
                if (cb.checked !== value) {
                    cb.checked = value;
                    cb.dispatchEvent(new Event('change', { bubbles: true }));
                    sent = true;
                }
            });
            if (!sent && cbs[0]) cbs[0].dispatchEvent(new Event('change', { bubbles: true }));
            this.queueFitScan();
        },

        sortHeaders(table) {
            return [...(table.tHead?.querySelectorAll('th[data-column], th[data-sort-key]') || [])];
        },

        sortKey(th) { return th.dataset.column || th.dataset.sortKey; },

        sortDirOf(th) {
            const t = th.textContent || '';
            if (t.includes('▲')) return 'asc';
            if (t.includes('▼')) return 'desc';
            return '';
        },

        ensureTools(table) {
            const anchor = (table.previousElementSibling && table.previousElementSibling.classList.contains('m-select-wrap'))
                ? table.previousElementSibling : table;
            let tools = anchor.previousElementSibling;
            if (!tools || !tools.classList.contains('m-tools')) {
                tools = document.createElement('div');
                tools.className = 'm-tools';
                tools.innerHTML = `<select class="m-sort" aria-label="정렬"></select>`
                    + (this.FILTER_TABLES.includes(table.id)
                        ? `<button type="button" class="btn btn-outline m-filter-toggle">필터</button><div class="m-filter-panel"></div>` : '');
                anchor.parentNode.insertBefore(tools, anchor);
                tools.querySelector('.m-sort').addEventListener('change', (e) => this.applySort(table, e.target.value));
                tools.querySelector('.m-filter-toggle')?.addEventListener('click', () => {
                    tools.querySelector('.m-filter-panel').classList.toggle('open');
                });
            }
            // 정렬 선택 상자
            const ths = this.sortHeaders(table);
            const labels = ths.map(th => [this.sortKey(th), this.cleanHeader(th.textContent)]);
            const sig = JSON.stringify(labels);
            const sel = tools.querySelector('.m-sort');
            if (sel.dataset.sig !== sig) {
                sel.dataset.sig = sig;
                sel.innerHTML = '<option value="">정렬 선택</option>' + labels.map(([k, l]) =>
                    `<option value="${escapeHtml(k)}|asc">${escapeHtml(l)} ▲ 오름차순</option><option value="${escapeHtml(k)}|desc">${escapeHtml(l)} ▼ 내림차순</option>`).join('');
            }
            const active = ths.find(th => this.sortDirOf(th));
            const want = active ? `${this.sortKey(active)}|${this.sortDirOf(active)}` : '';
            if (document.activeElement !== sel && sel.value !== want) sel.value = want;
            if (this.FILTER_TABLES.includes(table.id)) this.syncFilterPanel(table, tools);
        },

        applySort(table, value) {
            if (!value) return;
            const [key, dir] = value.split('|');
            const find = () => this.sortHeaders(table).find(th => this.sortKey(th) === key);
            const th = find();
            if (!th) return;
            th.click();
            // 머리글 클릭은 방향을 번갈아 바꾸므로, 원하는 방향이 아니면 한 번 더
            setTimeout(() => {
                const again = find();
                if (again && this.sortDirOf(again) && this.sortDirOf(again) !== dir) again.click();
                this.queueFitScan();
            }, 0);
        },

        filterInputs(table) {
            return [...(table.tHead?.querySelectorAll('[data-filter-column]') || [])];
        },

        syncFilterPanel(table, tools) {
            const panel = tools.querySelector('.m-filter-panel');
            const toggle = tools.querySelector('.m-filter-toggle');
            if (!panel) return;
            const reals = this.filterInputs(table);
            const headerOf = (key) => {
                const th = this.sortHeaders(table).find(h => this.sortKey(h) === key);
                return th ? this.cleanHeader(th.textContent) : key;
            };
            const sig = JSON.stringify(reals.map(r => [r.dataset.filterColumn, r.tagName, headerOf(r.dataset.filterColumn),
                r.tagName === 'SELECT' ? [...r.options].map(o => o.value) : (r.list ? r.list.options.length : 0)]));
            if (panel.dataset.sig !== sig) {
                panel.dataset.sig = sig;
                panel.innerHTML = reals.map((r, i) => {
                    const key = r.dataset.filterColumn;
                    const label = escapeHtml(headerOf(key));
                    if (r.tagName === 'SELECT') {
                        return `<label>${label}<select data-m-filter="${escapeHtml(key)}">${[...r.options].map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.textContent)}</option>`).join('')}</select></label>`;
                    }
                    const opts = r.list ? [...r.list.options].map(o => `<option value="${escapeHtml(o.value)}"></option>`).join('') : '';
                    const listId = `mFilterList_${table.id}_${i}`;
                    return `<label>${label}<input type="text" data-m-filter="${escapeHtml(key)}" ${opts ? `list="${listId}"` : ''} placeholder="${escapeHtml(r.placeholder || '필터')}" autocomplete="off">${opts ? `<datalist id="${listId}">${opts}</datalist>` : ''}</label>`;
                }).join('') + '<button type="button" class="btn btn-outline m-filter-reset">필터 초기화</button>';
                const push = (el) => {
                    const real = this.filterInputs(table).find(r => r.dataset.filterColumn === el.dataset.mFilter);
                    if (!real || real.value === el.value) return;
                    real.value = el.value;
                    real.dispatchEvent(new Event(real.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
                };
                panel.querySelectorAll('[data-m-filter]').forEach(el => {
                    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', (e) => { if (!e.isComposing) push(el); });
                    el.addEventListener('compositionend', () => push(el));
                    el.addEventListener('change', () => push(el));
                });
                panel.querySelector('.m-filter-reset').addEventListener('click', () => {
                    panel.querySelectorAll('[data-m-filter]').forEach(el => { el.value = ''; push(el); });
                });
            }
            // 값 맞추기 (입력 중인 칸은 그대로)
            let active = 0;
            panel.querySelectorAll('[data-m-filter]').forEach(el => {
                const real = reals.find(r => r.dataset.filterColumn === el.dataset.mFilter);
                const v = real ? real.value : '';
                if (v) active++;
                if (document.activeElement !== el && el.value !== v) el.value = v;
            });
            const label = active ? `필터 (${active})` : '필터';
            if (toggle && toggle.textContent !== label) toggle.textContent = label;
        },

        queueFitScan() {
            if (this._fitQueued) return;
            this._fitQueued = true;
            (window.requestAnimationFrame || setTimeout)(() => this.fitScan());
        },

        observeFit() {
            this.queueFitScan();
            if (window.MutationObserver) {
                const observer = new MutationObserver(() => { if (isMobile()) this.queueFitScan(); });
                observer.observe(document.body, { childList: true, subtree: true });
            }
            // 체크가 바뀌면 선택 작업 바를 다시 계산 (모듈 처리 뒤)
            document.addEventListener('change', (e) => {
                if (isMobile() && e.target && e.target.type === 'checkbox') this.queueFitScan();
            }, true);
            // 카드 탭하면 상세 펼치기 (버튼·입력칸·링크를 누른 경우는 제외)
            document.addEventListener('click', (e) => {
                if (!isMobile()) return;
                const tr = e.target.closest('table.m-cardify tbody tr.m-has-more');
                if (!tr || e.target.closest('button, a, input, select, textarea, label')) return;
                tr.classList.toggle('m-open');
            });
        },

        /** 숫자 입력칸에 숫자 키패드가 뜨도록 inputmode 지정 (모바일에서만) */
        observeNumberInputs() {
            const tag = (root) => {
                if (!isMobile() || !root.querySelectorAll) return;
                root.querySelectorAll('input[type="number"]:not([inputmode])').forEach(input => {
                    input.setAttribute('inputmode', 'decimal');
                });
            };
            tag(document);
            if (!window.MutationObserver) return;
            const observer = new MutationObserver(mutations => {
                if (!isMobile()) return;
                for (const m of mutations) {
                    m.addedNodes.forEach(node => {
                        if (node.nodeType !== 1) return;
                        if (node.matches?.('input[type="number"]:not([inputmode])')) node.setAttribute('inputmode', 'decimal');
                        tag(node);
                    });
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
        }
    };

    window.MobileLayout = MobileLayout;
    window.MobileLayout.MOBILE_QUERY = MOBILE_QUERY;

    // window.app 이 만들어진 뒤 붙는다 (app.js 는 firebase 준비 후 생성)
    function attachWhenReady(tries = 0) {
        if (window.app && typeof window.app.handleMenuClick === 'function') {
            MobileLayout.init(window.app);
            return;
        }
        if (tries > 600) return; // 약 60초
        setTimeout(() => attachWhenReady(tries + 1), 100);
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => attachWhenReady());
        else attachWhenReady();
    }
})();
