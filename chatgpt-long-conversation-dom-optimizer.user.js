// ==UserScript==
// @name         ChatGPT Long Conversation DOM Optimizer
// @name:tr      ChatGPT Uzun Sohbet DOM Optimize Edici
// @namespace    https://github.com/Cynrath
// @version      0.8.7
// @description  Optimizes long ChatGPT conversations and safely compacts supported native assistant disclosures.
// @description:tr Uzun ChatGPT sohbetlerini optimize eder ve desteklenen yerel asistan içeriklerini güvenli şekilde daraltır.
// @author       Cynrath
// @homepageURL  https://github.com/Cynrath/chatgpt-long-conversation-dom-optimizer
// @supportURL   https://github.com/Cynrath/chatgpt-long-conversation-dom-optimizer/issues
// @updateURL    https://raw.githubusercontent.com/Cynrath/chatgpt-long-conversation-dom-optimizer/main/chatgpt-long-conversation-dom-optimizer.user.js
// @downloadURL  https://raw.githubusercontent.com/Cynrath/chatgpt-long-conversation-dom-optimizer/main/chatgpt-long-conversation-dom-optimizer.user.js
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @run-at       document-idle
// @noframes
// @license      MIT
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    if (window.top !== window.self || window.ChatGPTDOMOptimizer) return;

    const APP = 'cgpt-lco';
    const STORAGE_KEY = `${APP}:config:v2`;
    const HANDLED_REASONING_KEY = `${APP}:reasoning-state:v2`;
    const LEGACY_SESSION_KEYS = [`${APP}:manual-reasoning:v1`, `${APP}:handled-reasoning:v1`];
    const MAX_REASONING_STATES = 4000;
    const REASONING_VERIFY_MS = 300;
    const DISCLOSURE_RECOVERY_MS = 3000;
    const ACTIVITY_HEADER = '[class~="group/activity-header"]';
    const ACTIVITY_STACK = '[data-spacing="activity"]';
    const MANUAL_SETTLE_MS = 900;
    const MAX_TOGGLE_ATTEMPTS = 2;
    const MODERN_DISCLOSURE = 'button[aria-expanded][aria-labelledby]';
    const COMPACT_TOGGLE = 'button[aria-expanded][aria-controls]';
    const WRITING_SURFACE = '[data-oai-writing-block-surface][data-testid="chatgpt-writing-block"]';
    const CODE_SURFACE = '[data-code-block="true"][data-markdown-copy="code-block"]';
    const COMPACT_SURFACE = WRITING_SURFACE + ', ' + CODE_SURFACE;
    const USER_CONTEXT = '[data-message-author-role="user"], [data-markdown-text-style="user-message"], [data-content-search-unit-key$=":user"], [data-chatgpt-search-unit-key$=":user"]';
    const ASSISTANT_CONTEXT = '[data-message-author-role="assistant"], [data-markdown-text-style="assistant-message"], [data-content-search-unit-key$=":assistant"], [data-response-body]';
    const EXCLUDED_CONTEXT = '[data-chatgpt-composer], [role="dialog"], [role="menu"], [data-agent-activity-file-link]';
    const COMPACT_PREFIX = 'compact:';
    const EDITABLE = '[contenteditable="true"], [contenteditable="plaintext-only"], textarea, input:not([type="hidden"])';
    const FEEDBACK_MS = 2600;
    const HIDDEN_ATTR = `data-${APP}-hidden`;
    const CV_ATTR = `data-${APP}-cv`;
    const LOCK_ATTR = `data-${APP}-activity-lock`;
    const OPEN_ATTR = `data-${APP}-manual-open`;
    const NATIVE_BODY = 'div[class~="overflow-hidden"][class~="motion-reduce:aria-hidden:h-0!"]';
    const ACTIVE_OR_COMPLETE = '[data-talvt-turn-state]:is([data-talvt-turn-state="complete"], [data-talvt-turn-state="in_progress"])';
    const ACTIVITY_ROW_BODY = ':scope > :is([data-spacing="activity"], [data-spacing="item"])';
    const RESPONSE_CONTENT = '[data-chatgpt-assistant-response], [data-response-body], [data-markdown-text-style="assistant-message"]';

    const DOM_MODE = Object.freeze({
        native: 'native-virtualized',
        legacy: 'legacy',
    });

    const SELECTORS = Object.freeze({
        modernConversation: '[data-thread-find-target="conversation"]',
        modernTurn: '[data-turn-key]',
        modernScroller: '[data-app-action-timeline-scroll]',
        legacyThread: '#thread',
        legacyWrapper: '[data-turn-id-container]',
        legacyTurn: 'section[data-testid^="conversation-turn-"][data-turn]',
        streaming: [
            '[data-thread-find-target="conversation"] [role="status"][aria-busy="true"]',
            '[data-thread-find-target="conversation"] [data-response-starting]',
            '[data-testid="stop-button"]',
            '[data-testid="composer-stop-button"]',
            '[data-is-streaming="true"]',
            '[data-streaming="true"]',
        ].join(', '),
    });

    // Selectors must remain valid in real browsers. CSS forbids nesting :has().
    // Use a single relative selector through the row and its header to the button.
    const ACTIVITY_GUARD_SELECTORS = (() => {
        const header = ACTIVITY_HEADER + ':not([' + OPEN_ATTR + '])';
        const button = MODERN_DISCLOSURE + ':not([aria-haspopup]):not([aria-disabled="true"]):not(:disabled)';
        const scope = SELECTORS.modernConversation + '[' + LOCK_ATTR + '="1"] ' +
            ACTIVE_OR_COMPLETE + ' ' + ACTIVITY_STACK + ' ';
        const excluded = USER_CONTEXT + ', ' + EXCLUDED_CONTEXT + ', ' + COMPACT_SURFACE;
        const exclude = ':not(:is(' + excluded + ', :is(' + excluded + ') *))';
        const noResponse = ':not(:has(' + RESPONSE_CONTENT + '))';
        return Object.freeze([
            scope + header + ':has(> ' + button + ') + ' + NATIVE_BODY + noResponse + exclude,
            scope + 'div:has(> ' + header + ' > ' + button + ') + div:has(> :is([data-spacing="activity"], [data-spacing="item"]))' + noResponse + exclude,
        ]);
    })();

    const DEFAULT_CONFIG = Object.freeze({
        keepRecent: 40,
        revealStep: 20,
        autoThreshold: 80,
        autoOptimize: true,
        contentVisibility: false,
        autoCollapseAnalysis: true,
        autoCompactWriting: true,
        autoCompactCode: false,
        keyboardShortcut: true,
        showPanel: true,
        panelCollapsed: false,
    });

    const I18N = {
        en: {
            starting: 'Starting',
            waitingDom: 'Waiting for conversation DOM',
            paused: 'Paused',
            autoOff: 'Automatic optimization off',
            waitingThreshold: (a, b) => `Waiting for threshold (${a}/${b})`,
            scrollDown: 'Will optimize when you scroll down',
            hidden: (n) => `${n} old turns removed from render`,
            nothingToHide: 'No old turns to hide',
            allVisible: 'All turns are visible',
            revealed: (n) => `${n} old turns restored`,
            restoredPaused: 'Full history restored; optimizer paused',
            domWaiting: 'Waiting for DOM',
            turnsMissing: 'Conversation turns not found',
            stats: (all, visible, hidden) => `Turns ${all} | visible ${visible} | hidden ${hidden}`,
            nativeStats: (rendered) => `Native virtualization | rendered ${rendered}`,
            reasoningStats: (handled, open) => `Reasoning handled ${handled} | open ${open}`,
            nativeActive: 'ChatGPT native virtualization active',
            optimize: 'Optimize',
            domOnly: 'DOM only',
            older: (n) => `+${n} older`,
            restore: 'Restore all',
            keepRecent: 'Keep recent turns',
            revealStep: 'Reveal step',
            threshold: 'Auto threshold',
            automatic: 'Automatic',
            reasoning: 'Reasoning',
            compactWriting: 'Compact',
            compactWritingTitle: 'Compact supported native Writing Blocks; never change editable or user content',
            compactCode: 'Code',
            compactCodeTitle: 'Compact code blocks only when a verified native code-body toggle exists',
            compactStats: (count, open) => `Compact ${count} | open ${open}`,
            reasoningTitle: 'Keep active and completed activity bodies closed; manual opens apply to the current mounted block',
            forceOptimizeTitle: 'Optimize DOM and close supported reasoning and enabled compact blocks (Alt+Shift+O)',
            domOnlyTitle: 'Optimize old conversation DOM without changing reasoning blocks',
            shortcut: 'Shortcut',
            shortcutTitle: 'Enable Alt+Shift+O for full Optimize',
            resetReasoning: 'Reset disclosure history',
            feedbackOptimize: (hidden, collapsed) => `Optimized: ${hidden} old turns hidden · ${collapsed} disclosures closed`,
            feedbackOptimizeNative: (collapsed) => `Native virtualization active · ${collapsed} disclosures closed`,
            feedbackDomOnly: (hidden) => `DOM optimized: ${hidden} old turns hidden`,
            feedbackNative: 'ChatGPT already manages long-conversation DOM with native virtualization',
            feedbackReset: (count) => `Disclosure history reset: ${count} entries cleared`,
            safetyPaused: 'Safety pause: ChatGPT DOM structure changed',
            safetyRestored: 'DOM structure check passed; optimizer resumed',
            noConversation: 'Conversation DOM is not ready yet',
            cvTitle: 'Legacy DOM only: unavailable when ChatGPT native virtualization is active',
            numericLegacyTitle: 'Applies to legacy conversations only; no effect while ChatGPT native virtualization is active',
            collapsePanel: 'Collapse panel',
            expandPanel: 'Expand panel',
        },
        tr: {
            starting: 'Başlatılıyor',
            waitingDom: 'Sohbet DOM bekleniyor',
            paused: 'Duraklatıldı',
            autoOff: 'Otomatik optimizasyon kapalı',
            waitingThreshold: (a, b) => `Eşik bekleniyor (${a}/${b})`,
            scrollDown: 'Aşağı kaydırınca optimize edilecek',
            hidden: (n) => `${n} eski turn render dışı`,
            nothingToHide: 'Gizlenecek eski turn yok',
            allVisible: 'Tüm turnler görünür',
            revealed: (n) => `${n} eski turn geri açıldı`,
            restoredPaused: 'Tüm geçmiş geri açıldı; optimizer duraklatıldı',
            domWaiting: 'DOM bekleniyor',
            turnsMissing: 'Sohbet turnleri bulunamadı',
            stats: (all, visible, hidden) => `Turn ${all} | görünür ${visible} | gizli ${hidden}`,
            nativeStats: (rendered) => `Yerel sanallaştırma | render ${rendered}`,
            reasoningStats: (handled, open) => `Reasoning işlendi ${handled} | açık ${open}`,
            nativeActive: 'ChatGPT yerel DOM sanallaştırması aktif',
            optimize: 'Optimize et',
            domOnly: 'Sadece DOM',
            older: (n) => `+${n} eski`,
            restore: 'Tümünü geri aç',
            keepRecent: 'Görünür son turn',
            revealStep: 'Eski açma adımı',
            threshold: 'Otomatik eşik',
            automatic: 'Otomatik',
            reasoning: 'Reasoning',
            compactWriting: 'Compact',
            compactWritingTitle: 'Desteklenen yerel metin bloklarını daralt; düzenlenebilir alanlara ve kullanıcı içeriğine dokunma',
            compactCode: 'Kod',
            compactCodeTitle: 'Yalnızca doğrulanmış yerel kod daraltma düğmesi olan blokları daralt',
            compactStats: (count, open) => `Compact ${count} | açık ${open}`,
            reasoningTitle: 'Devam eden ve tamamlanan analizleri kapalı tutar; manuel açma mevcut blokta geçerlidir',
            forceOptimizeTitle: 'DOM’u optimize et; reasoning ve etkin compact bloklarını kapat (Alt+Shift+O)',
            domOnlyTitle: 'Reasoning bloklarına dokunmadan eski sohbet DOM’unu optimize et',
            shortcut: 'Kısayol',
            shortcutTitle: 'Tam Optimize için Alt+Shift+O kısayolunu etkinleştir',
            resetReasoning: 'Açma/kapatma geçmişini sıfırla',
            feedbackOptimize: (hidden, collapsed) => `Optimize edildi: ${hidden} eski turn gizlendi · ${collapsed} blok kapatıldı`,
            feedbackOptimizeNative: (collapsed) => `Yerel sanallaştırma aktif · ${collapsed} blok kapatıldı`,
            feedbackDomOnly: (hidden) => `DOM optimize edildi: ${hidden} eski turn gizlendi`,
            feedbackNative: 'Uzun sohbet DOM’unu artık ChatGPT yerel sanallaştırmayla yönetiyor',
            feedbackReset: (count) => `Açma/kapatma geçmişi sıfırlandı: ${count} kayıt temizlendi`,
            safetyPaused: 'Güvenlik duraklatması: ChatGPT DOM yapısı değişti',
            safetyRestored: 'DOM yapısı kontrol edildi; optimizer devam ediyor',
            noConversation: 'Sohbet DOM’u henüz hazır değil',
            cvTitle: 'Yalnızca eski DOM: ChatGPT yerel sanallaştırması aktifken kullanılamaz',
            numericLegacyTitle: 'Yalnızca eski sohbet düzeninde geçerli; ChatGPT yerel sanallaştırması aktifken etkisi yoktur',
            collapsePanel: 'Paneli daralt',
            expandPanel: 'Paneli aç',
        },
    };

    const lang = (
        document.documentElement.lang ||
        navigator.language ||
        'en'
    ).toLowerCase().startsWith('tr') ? 'tr' : 'en';

    const t = I18N[lang];

    cleanupLegacyStorage();

    const state = {
        config: loadConfig(),
        handledReasoning: loadHandledReasoning(),
        reasoningNodes: new WeakMap(),
        reversibleCompact: new Set(),
        reasoningTimer: 0,
        lastStreaming: false,
        lastReasoningScan: 0,
        closedActivityKeys: new Set(),
        manualOpenNodes: new WeakMap(),
        routeKey: currentRouteKey(),
        root: null,
        thread: null,
        domMode: null,
        scroller: null,
        observer: null,
        panelHost: null,
        panel: null,
        paused: false,
        revealedExtra: 0,
        applyTimer: 0,
        initTimer: 0,
        settingsTimer: 0,
        feedbackTimer: 0,
        domMismatchCount: 0,
        safetyPaused: false,
        safetyIssue: '',
        lastStatus: t.starting,
        destroyed: false,
    };

    let routeTimer = 0;

    function start() {
        if (state.destroyed || routeTimer) return;
        document.addEventListener('keydown', handleKeyboardShortcut, true);
        document.addEventListener('click', handleManualReasoning, true);
        scheduleInit(350);
        routeTimer = window.setInterval(() => {
            if (state.destroyed) return;
            const routeKey = currentRouteKey();
            if (routeKey !== state.routeKey) {
                clearOurMarks();
                resetObserver();
                state.routeKey = routeKey;
                state.paused = false;
                state.revealedExtra = 0;
                state.domMismatchCount = 0;
                state.safetyPaused = false;
                state.safetyIssue = '';
                scheduleInit(150);
                return;
            }

            const discovered = discoverConversationRoot();
            if (!state.root?.isConnected || discovered?.root !== state.root ||
                discovered?.mode !== state.domMode) {
                clearOurMarks();
                resetObserver();
                scheduleInit(0);
                return;
            }

            injectDocumentStyles();
            createPanel();
            if (!runDomSelfCheck(false)) return;
            syncNativeGuard();
            const streaming = isChatGPTStreaming();
            const streamingEnded = state.lastStreaming && !streaming;
            state.lastStreaming = streaming;
            // The virtualizer can reuse an existing turn without adding a node.
            // Periodic recovery complements the filtered observer, including after
            // a missed hydration/visibility change, without modifying scroll.
            if ((!streaming || state.domMode === DOM_MODE.native) && (streamingEnded ||
                Date.now() - state.lastReasoningScan >= DISCLOSURE_RECOVERY_MS)) {
                scheduleReasoning();
            }
        }, 1500);
    }

    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });

    window.ChatGPTDOMOptimizer = Object.freeze({
        stats: () => collectStats(),
        diagnose: () => collectDisclosureDiagnostics(),
        optimize: () => runFullOptimize(),
        optimizeDom: () => runDomOnlyOptimize(),
        resetReasoning: () => resetReasoningHistory(),
        selfCheck: () => runDomSelfCheck(true),
        revealOlder: (count = state.config.revealStep) =>
            revealOlder(Number(count) || state.config.revealStep),
        restore: () => restoreAll(true),
        collapseAnalyses: () => collapseOpenAnalyses(true, true, true),
        pause: () => {
            state.paused = true;
            restoreAll(false);
            setStatus(t.paused);
            updatePanel();
        },
        resume: () => {
            state.paused = false;
            state.revealedExtra = 0;
            optimizeNow(true);
            scheduleReasoning();
        },
        config: () => Object.freeze({ ...state.config, storageKey: STORAGE_KEY }),
        destroy: () => destroy(),
    });

    function loadConfig() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { ...DEFAULT_CONFIG };
            return sanitizeConfig({ ...DEFAULT_CONFIG, ...JSON.parse(raw) });
        } catch {
            return { ...DEFAULT_CONFIG };
        }
    }

    function sanitizeConfig(config) {
        return {
            keepRecent: clampInt(config.keepRecent, 5, 1000, DEFAULT_CONFIG.keepRecent),
            revealStep: clampInt(config.revealStep, 1, 500, DEFAULT_CONFIG.revealStep),
            autoThreshold: clampInt(config.autoThreshold, 10, 5000, DEFAULT_CONFIG.autoThreshold),
            autoOptimize: Boolean(config.autoOptimize),
            contentVisibility: Boolean(config.contentVisibility),
            autoCollapseAnalysis: config.autoCollapseAnalysis !== false,
            autoCompactWriting: config.autoCompactWriting !== false,
            autoCompactCode: config.autoCompactCode === true,
            keyboardShortcut: config.keyboardShortcut !== false,
            showPanel: config.showPanel !== false,
            panelCollapsed: Boolean(config.panelCollapsed),
        };
    }

    function saveConfig() {
        state.config = sanitizeConfig(state.config);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
        } catch {
            // Storage may be unavailable; retain the in-memory configuration.
        }
    }

    function cleanupLegacyStorage() {
        for (const key of LEGACY_SESSION_KEYS) {
            try {
                sessionStorage.removeItem(key);
            } catch {
            }
        }
    }

    function loadHandledReasoning() {
        try {
            const parsed = JSON.parse(sessionStorage.getItem(HANDLED_REASONING_KEY) || '[]');
            if (!Array.isArray(parsed)) return new Map();
            return new Map(parsed.filter((entry) =>
                Array.isArray(entry) && typeof entry[0] === 'string' &&
                typeof entry[1] === 'boolean'
            ).slice(-MAX_REASONING_STATES));
        } catch {
            return new Map();
        }
    }

    function saveHandledReasoning() {
        try {
            sessionStorage.setItem(HANDLED_REASONING_KEY,
                JSON.stringify(Array.from(state.handledReasoning).slice(-MAX_REASONING_STATES)));
        } catch {
            // The current tab still retains the in-memory choices.
        }
    }

    function getReasoningKey(wrapper, disclosure) {
        const turnId = wrapper.getAttribute('data-turn-key') ||
            wrapper.getAttribute('data-turn-id-container') ||
            wrapper.getAttribute('data-turn-id');
        if (!turnId || !disclosure?.button) return null;
        if (disclosure.kind) return getCompactKey(wrapper, disclosure, turnId);

        const message = disclosure.button.closest('[data-content-search-turn-key]');
        const scope = message && wrapper.contains(message) ? message : wrapper;
        const messageId = scope === wrapper ? '' : scope.getAttribute('data-content-search-turn-key');
        // React-generated aria-labelledby IDs are deliberately not part of the key.
        // A structural address within the completed message distinguishes sibling and
        // nested activity disclosures even when other disclosures are unmounted.
        const path = [];
        for (let node = disclosure.button.parentElement; node && node !== scope; node = node.parentElement) {
            const parent = node.parentElement;
            if (!parent) return null;
            const index = Array.prototype.indexOf.call(parent.children, node);
            if (index < 0) return null;
            path.unshift(node.tagName + index);
        }
        if (!scope.contains(disclosure.button) || !path.length) return null;
        return location.pathname + ':' + turnId + ':' + (messageId || '') + ':' + path.join('/');
    }

    function getCompactKey(wrapper, disclosure, turnId) {
        const { surface, kind } = disclosure;
        const message = surface.closest('[data-dil-message-id], [data-response-body], [data-message-id]');
        const scope = message && wrapper.contains(message) ? message : null;
        const messageId = scope && (scope.getAttribute('data-dil-message-id') ||
            scope.getAttribute('data-response-body') || scope.getAttribute('data-message-id'));
        if (!messageId) return null;
        const selector = kind === 'writing' ? WRITING_SURFACE : CODE_SURFACE;
        const index = Array.from(scope.querySelectorAll(selector)).indexOf(surface);
        if (index < 0) return null;
        const widgetId = surface.closest('[data-client-defined-widget="writing_block"]')?.getAttribute('data-id') || '';
        return location.pathname + ':' + COMPACT_PREFIX + JSON.stringify([kind, turnId, messageId, widgetId, index]);
    }

    function compactEnabled(kind) {
        return kind === 'writing' ? state.config.autoCompactWriting : state.config.autoCompactCode;
    }

    function automationEnabled() {
        return state.config.autoCollapseAnalysis || state.config.autoCompactWriting || state.config.autoCompactCode;
    }

    function getManagedDisclosures(wrapper) {
        return getAnalysisDisclosures(wrapper).concat(getCompactDisclosures(wrapper));
    }

    function getCompactDisclosures(wrapper) {
        const result = [];
        for (const surface of wrapper.querySelectorAll(COMPACT_SURFACE)) {
            if (surface.closest(USER_CONTEXT + ', ' + EXCLUDED_CONTEXT) ||
                !surface.closest(ASSISTANT_CONTEXT)) continue;
            const activity = surface.closest('[data-talvt-turn-state]');
            if (activity && activity.getAttribute('data-talvt-turn-state') !== 'complete') continue;
            const kind = surface.matches(WRITING_SURFACE) ? 'writing' : 'code';
            const candidates = Array.from(surface.querySelectorAll(COMPACT_TOGGLE))
                .filter((button) => validCompactToggle(surface, button, kind));
            // A missing or ambiguous control is not a license to synthesize a click.
            if (candidates.length !== 1) continue;
            const button = candidates[0];
            result.push({ button, surface, kind, open: button.getAttribute('aria-expanded') === 'true' });
        }
        return result;
    }

    function validCompactToggle(surface, button, kind) {
        if (!(button instanceof HTMLButtonElement) || button.disabled ||
            button.getAttribute('aria-disabled') === 'true' || button.hasAttribute('aria-haspopup') ||
            button.closest(COMPACT_SURFACE) !== surface ||
            button.closest(USER_CONTEXT + ', ' + EXCLUDED_CONTEXT)) return false;
        const expanded = button.getAttribute('aria-expanded');
        if (expanded !== 'true' && expanded !== 'false') return false;
        const id = button.getAttribute('aria-controls')?.trim();
        if (!id || /\s/.test(id)) return false;
        const target = document.getElementById(id);
        if (!(target instanceof HTMLElement) || target.closest(COMPACT_SURFACE) !== surface ||
            target.contains(button) || button.contains(target)) return false;
        if (kind === 'writing') {
            // The observed native Show more control is a sibling of the preview.
            return button.parentElement === target.parentElement &&
                Boolean(target.querySelector('[role="textbox"]'));
        }
        // Code is opt-in, and only a native toggle linked to the actual code body
        // qualifies. Copy, download, language menus, and arbitrary disclosures do not.
        return Boolean(button.closest('[data-code-block-controls="true"]')) &&
            (target.matches('pre') || Boolean(target.querySelector('pre')));
    }

    function compactBusy(disclosure) {
        const { surface, button } = disclosure;
        if (!surface) return false;
        if (surface.querySelector(EDITABLE)) return true;
        const active = document.activeElement;
        if (active && active !== button && surface.contains(active)) return true;
        const selection = window.getSelection();
        return Boolean(selection && !selection.isCollapsed &&
            ((selection.anchorNode && surface.contains(selection.anchorNode)) ||
             (selection.focusNode && surface.contains(selection.focusNode))));
    }

    function rememberReasoning(key, open) {
        if (!key || state.handledReasoning.get(key) === open) return false;
        state.handledReasoning.delete(key);
        state.handledReasoning.set(key, open);
        while (state.handledReasoning.size > MAX_REASONING_STATES) {
            state.handledReasoning.delete(state.handledReasoning.keys().next().value);
        }
        return true;
    }

    function nativeActivityBody(disclosure) {
        if (disclosure.kind || state.domMode !== DOM_MODE.native) return null;
        const header = disclosure.button.parentElement;
        if (!header?.matches(ACTIVITY_HEADER) ||
            !header.closest(ACTIVE_OR_COMPLETE) ||
            !header.closest(ACTIVITY_STACK)) return null;
        const nested = header.nextElementSibling;
        if (nested?.matches(NATIVE_BODY)) return nested.querySelector(RESPONSE_CONTENT) ? null : nested;
        const row = header.parentElement;
        const body = row?.nextElementSibling;
        if (body?.matches('div') && body.querySelector(ACTIVITY_ROW_BODY) &&
            !body.querySelector(RESPONSE_CONTENT)) return body;
        return null;
    }

    function hasActivityGuardStyles() {
        try {
            const sheet = document.getElementById(APP + '-style')?.sheet;
            if (!sheet || !ACTIVITY_GUARD_SELECTORS.every(selector =>
                window.CSS?.supports('selector(' + selector + ')'))) return false;
            // CSSOM silently omits invalid rules. Do not activate the one-shot
            // guard or claim it is working unless both rules actually exist.
            const rules = Array.from(sheet.cssRules).filter(rule =>
                rule.selectorText?.includes('[' + LOCK_ATTR + '=') &&
                rule.style?.getPropertyValue('display') === 'none' &&
                rule.style?.getPropertyPriority('display') === 'important');
            return rules.length === ACTIVITY_GUARD_SELECTORS.length;
        } catch {
            return false;
        }
    }

    function syncNativeGuard() {
        if (!state.root?.isConnected) return;
        const enabled = state.domMode === DOM_MODE.native && state.config.autoCollapseAnalysis &&
            !state.paused && !state.safetyPaused && currentRouteKey() === state.routeKey &&
            hasActivityGuardStyles();
        if (enabled) {
            if (state.root.getAttribute(LOCK_ATTR) !== '1') state.root.setAttribute(LOCK_ATTR, '1');
        } else if (state.root.hasAttribute(LOCK_ATTR)) {
            clearNativeGuard();
        }
    }

    function clearNativeGuard() {
        state.manualOpenNodes = new WeakMap();
        state.root?.removeAttribute(LOCK_ATTR);
        state.root?.querySelectorAll('[' + OPEN_ATTR + ']').forEach(el => el.removeAttribute(OPEN_ATTR));
    }

    function guardedDisclosure(disclosure) {
        return state.root?.getAttribute(LOCK_ATTR) === '1' && nativeActivityBody(disclosure);
    }

    function visuallyOpen(disclosure) {
        return disclosure.open && !(guardedDisclosure(disclosure) &&
            !disclosure.button.parentElement.hasAttribute(OPEN_ATTR));
    }

    function clearReusedManualHeaders() {
        for (const header of state.root?.querySelectorAll('[' + OPEN_ATTR + ']') || []) {
            const button = header.querySelector(':scope > ' + MODERN_DISCLOSURE);
            const wrapper = button?.closest(SELECTORS.modernTurn);
            if (!wrapper || state.manualOpenNodes.get(button) !== getReasoningKey(wrapper, {button})) {
                header.removeAttribute(OPEN_ATTR);
            }
        }
    }

    function rememberClosedActivity(key) {
        state.closedActivityKeys.add(key);
        while (state.closedActivityKeys.size > MAX_REASONING_STATES) {
            state.closedActivityKeys.delete(state.closedActivityKeys.values().next().value);
        }
    }

    function handleManualReasoning(event) {
        if (state.destroyed || !event.isTrusted || !state.root?.isConnected ||
            currentRouteKey() !== state.routeKey) return;
        const button = event.target instanceof Element ? event.target.closest('button') : null;
        if (!button || !state.root.contains(button)) return;
        const wrapper = button.closest(state.domMode === DOM_MODE.native
            ? SELECTORS.modernTurn : SELECTORS.legacyWrapper);
        if (!wrapper) return;
        const disclosure = getManagedDisclosures(wrapper).find((item) => item.button === button);
        if (!disclosure || (disclosure.kind && !compactEnabled(disclosure.kind))) return;
        const key = getReasoningKey(wrapper, disclosure);
        if (!key) return;
        const body = guardedDisclosure(disclosure);
        const target = !visuallyOpen(disclosure);
        if (state.domMode === DOM_MODE.native) {
            if (target) state.manualOpenNodes.set(button, key);
            else state.manualOpenNodes.delete(button);
        }
        if (body || disclosure.activeActivity) {
            const header = button.parentElement;
            if (target) header.setAttribute(OPEN_ATTR, '1');
            else header.removeAttribute(OPEN_ATTR);
            // React may already have remounted this disclosure as expanded.
            // Reveal the existing native body without toggling it closed again.
            // This is only a trusted user gesture on a verified activity header.
            if (body && target && disclosure.open) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }
        rememberReasoning(key, target);
        state.reasoningNodes.set(button, {
            key, target, attempts: 0, manualUntil: Date.now() + MANUAL_SETTLE_MS, verifyAt: 0,
        });
        saveHandledReasoning();
        scheduleReasoning(REASONING_VERIFY_MS);
    }

    function scheduleReasoning(delay = 120) {
        if (state.destroyed || state.paused || state.reasoningTimer ||
            !automationEnabled()) return;
        state.reasoningTimer = window.setTimeout(() => {
            state.reasoningTimer = 0;
            if (currentRouteKey() !== state.routeKey || !runDomSelfCheck(false)) return;
            collapseOpenAnalyses(true);
            updatePanel();
        }, delay);
    }

    function resetReasoningHistory() {
        const count = state.handledReasoning.size;
        state.handledReasoning.clear();
        state.reasoningNodes = new WeakMap();
        state.manualOpenNodes = new WeakMap();
        state.closedActivityKeys.clear();
        state.root?.querySelectorAll('[' + OPEN_ATTR + ']').forEach(el => el.removeAttribute(OPEN_ATTR));
        state.reversibleCompact.clear();

        try {
            sessionStorage.removeItem(HANDLED_REASONING_KEY);
        } catch {
        }

        scheduleReasoning();
        updatePanel();
        showFeedback(t.feedbackReset(count));
        return count;
    }

    function handleKeyboardShortcut(event) {
        if (
            state.destroyed ||
            !state.config.keyboardShortcut ||
            event.repeat ||
            event.code !== 'KeyO' ||
            !event.altKey ||
            !event.shiftKey ||
            event.ctrlKey ||
            event.metaKey
        ) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        runFullOptimize();
    }

    function isChatGPTStreaming() {
        return Boolean(document.querySelector(SELECTORS.streaming));
    }

    function clampInt(value, min, max, fallback) {
        const n = Number.parseInt(value, 10);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    }

    function currentRouteKey() {
        return `${location.pathname}${location.search}`;
    }

    function runDomSelfCheck(force = false) {
        if (state.destroyed) return false;

        if (!state.root?.isConnected) {
            if (force) showFeedback(t.noConversation);
            return false;
        }

        let contractOk = false;

        if (state.domMode === DOM_MODE.native) {
            const conversation = document.querySelector(SELECTORS.modernConversation);
            const wrappers = getWrappers();

            contractOk = Boolean(
                conversation &&
                conversation === state.root &&
                wrappers.every((el) =>
                    el instanceof HTMLElement &&
                    el.matches(SELECTORS.modernTurn) &&
                    Boolean(el.getAttribute('data-turn-key'))
                )
            );
        } else if (state.domMode === DOM_MODE.legacy) {
            const thread = document.querySelector(SELECTORS.legacyThread);

            if (thread) {
                const discoveredWrappers = Array.from(
                    thread.querySelectorAll(SELECTORS.legacyWrapper)
                ).filter((el) =>
                    el instanceof HTMLElement &&
                    el.dataset.turnIdContainer !== 'client-created-root'
                );

                const directWrappers = getWrappers();
                contractOk =
                    thread.contains(state.root) &&
                    (discoveredWrappers.length === 0 || directWrappers.length > 0);
            }
        }

        if (contractOk) {
            state.domMismatchCount = 0;

            if (state.safetyPaused) {
                state.safetyPaused = false;
                state.safetyIssue = '';
                setStatus(t.safetyRestored);
                showFeedback(t.safetyRestored);
                updatePanel();
            }

            return true;
        }

        clearOurMarks();
        clearNativeGuard();
        state.domMismatchCount += 1;

        if (force || state.domMismatchCount >= 3) {
            const firstPause = !state.safetyPaused;
            state.safetyPaused = true;
            state.safetyIssue = 'conversation-root';
            setStatus(t.safetyPaused);

            if (firstPause || force) {
                showFeedback(t.safetyPaused);
            }

            updatePanel();
        }

        return false;
    }

    function injectDocumentStyles() {
        const mount = document.head || document.documentElement;
        const existing = document.getElementById(`${APP}-style`);
        if (existing) {
            if (existing.parentNode !== mount) mount.appendChild(existing);
            return;
        }

        const style = document.createElement('style');
        style.id = `${APP}-style`;
        // Separate rules so one invalid selector cannot discard the other.
        style.textContent = `
            ${ACTIVITY_GUARD_SELECTORS.map(selector => selector + ' { display: none !important; }').join('\n')}
            [${HIDDEN_ATTR}="1"] { display: none !important; }
            ${SELECTORS.legacyThread}[${CV_ATTR}="1"] ${SELECTORS.legacyTurn} {
                content-visibility: auto !important;
                contain-intrinsic-size: auto 240px !important;
            }
        `;
        mount.appendChild(style);
    }

    function scheduleInit(delay = 100) {
        window.clearTimeout(state.initTimer);
        state.initTimer = window.setTimeout(init, delay);
    }

    function init() {
        if (state.destroyed) return;
        injectDocumentStyles();
        createPanel();

        const discovered = discoverConversationRoot();
        if (!discovered) {
            setStatus(t.waitingDom);
            updatePanel();
            scheduleInit(700);
            return;
        }

        if (state.root !== discovered.root || state.domMode !== discovered.mode) {
            clearOurMarks();
            resetObserver();
            state.root = discovered.root;
            state.thread = discovered.thread;
            state.domMode = discovered.mode;
            state.scroller = discoverScroller(state.root);
            observeRoot(state.root);
        }

        if (!runDomSelfCheck(false)) return;
        syncNativeGuard();
        applyContentVisibilityFlag();
        state.lastStreaming = isChatGPTStreaming();
        scheduleReasoning();
        updatePanel();

        if (state.config.autoOptimize && !state.paused) {
            scheduleApply(250);
        } else {
            setStatus(state.paused ? t.paused : t.autoOff);
        }
    }

    function discoverConversationRoot() {
        const modernConversation = document.querySelector(SELECTORS.modernConversation);
        if (modernConversation) {
            // An empty virtual window during navigation is not a legacy conversation.
            return { thread: modernConversation, root: modernConversation, mode: DOM_MODE.native };
        }

        const thread = document.querySelector(SELECTORS.legacyThread);
        if (!thread) return null;

        const candidates = Array.from(
            thread.querySelectorAll(SELECTORS.legacyWrapper)
        );
        if (!candidates.length) return null;

        const parentCounts = new Map();
        for (const wrapper of candidates) {
            const parent = wrapper.parentElement;
            if (!parent) continue;
            parentCounts.set(parent, (parentCounts.get(parent) || 0) + 1);
        }

        let root = null;
        let bestCount = 0;
        for (const [parent, count] of parentCounts) {
            if (count > bestCount) {
                root = parent;
                bestCount = count;
            }
        }

        return root ? { thread, root, mode: DOM_MODE.legacy } : null;
    }

    function getWrappers() {
        if (!state.root?.isConnected) return [];

        if (state.domMode === DOM_MODE.native) {
            return Array.from(
                state.root.querySelectorAll(SELECTORS.modernTurn)
            ).filter((el) =>
                el instanceof HTMLElement &&
                Boolean(el.getAttribute('data-turn-key'))
            );
        }

        return Array.from(state.root.children).filter((el) =>
            el instanceof HTMLElement &&
            el.matches(SELECTORS.legacyWrapper) &&
            el.dataset.turnIdContainer !== 'client-created-root'
        );
    }

    function discoverScroller(start) {
        const modernScroller = start?.closest?.(SELECTORS.modernScroller);
        if (modernScroller instanceof HTMLElement) return modernScroller;

        for (let el = start; el && el !== document.body; el = el.parentElement) {
            const overflowY = getComputedStyle(el).overflowY;
            const canScroll = overflowY === 'auto' || overflowY === 'scroll';
            if (canScroll && el.scrollHeight > el.clientHeight + 2) return el;
        }

        return document.scrollingElement || document.documentElement;
    }

    function observeRoot(root) {
        const relevant = [SELECTORS.modernTurn, SELECTORS.legacyWrapper, MODERN_DISCLOSURE, COMPACT_TOGGLE, COMPACT_SURFACE,
            '[data-talvt-turn-state]', ACTIVITY_STACK, ACTIVITY_HEADER,
            '[data-chatgpt-agent-turn-start]', '[data-chatgpt-assistant-response]',
            '[data-response-starting]', 'span.block'].join(', ');
        state.observer = new MutationObserver((records) => {
            if (state.destroyed || state.paused || currentRouteKey() !== state.routeKey) return;
            if (state.domMode === DOM_MODE.legacy &&
                records.some((record) => record.type === 'childList' && record.target === root)) {
                scheduleApply(300);
            }
            if (records.some((record) => record.type === 'attributes' ||
                Array.from(record.addedNodes).concat(Array.from(record.removedNodes)).some((node) =>
                    node instanceof Element && (node.matches(relevant) || node.querySelector(relevant))))) {
                clearReusedManualHeaders();
                scheduleReasoning();
            }
        });
        state.observer.observe(root, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['aria-expanded', 'aria-busy', 'aria-labelledby', 'aria-controls',
                'aria-hidden', 'hidden', 'data-talvt-turn-state', 'data-turn-key',
                'data-content-search-turn-key', 'data-spacing', 'data-chatgpt-assistant-response',
                'data-response-starting', 'data-chatgpt-agent-turn-start'],
        });
    }

    function resetObserver() {
        clearNativeGuard();
        state.observer?.disconnect();
        window.clearTimeout(state.applyTimer);
        window.clearTimeout(state.reasoningTimer);
        state.reasoningTimer = 0;
        state.observer = null;
        state.root = null;
        state.thread = null;
        state.domMode = null;
        state.scroller = null;
    }

    function scheduleApply(delay = 250) {
        window.clearTimeout(state.applyTimer);
        state.applyTimer = window.setTimeout(() => {
            if (!state.destroyed) applyOptimization(false);
        }, delay);
    }

    function runFullOptimize() {
        state.paused = false;
        state.revealedExtra = 0;

        if (!state.root?.isConnected) {
            scheduleInit(0);
            showFeedback(t.noConversation);
            return;
        }

        if (!runDomSelfCheck(true)) return;
        syncNativeGuard();

        const collapsed = collapseOpenAnalyses(true, true);
        optimizeNow(true);

        window.setTimeout(() => {
            const stats = collectStats();
            showFeedback(
                stats.nativeVirtualization
                    ? t.feedbackOptimizeNative(collapsed)
                    : t.feedbackOptimize(stats.hiddenWrappers, collapsed)
            );
        }, 180);
    }

    function runDomOnlyOptimize() {
        state.paused = false;
        state.revealedExtra = 0;

        if (!state.root?.isConnected) {
            scheduleInit(0);
            showFeedback(t.noConversation);
            return;
        }

        if (!runDomSelfCheck(true)) return;

        optimizeNow(true);

        window.setTimeout(() => {
            const stats = collectStats();
            showFeedback(
                stats.nativeVirtualization
                    ? t.feedbackNative
                    : t.feedbackDomOnly(stats.hiddenWrappers)
            );
        }, 180);
    }

    function optimizeNow(scrollToBottomIfNeeded = false) {
        state.paused = false;
        state.revealedExtra = 0;

        if (!state.root?.isConnected) {
            scheduleInit(0);
            return;
        }

        if (state.domMode === DOM_MODE.native) {
            syncNativeGuard();
            applyOptimization(true);
            return;
        }

        const scroller = state.scroller || discoverScroller(state.root);

        if (scrollToBottomIfNeeded && scroller && !isNearBottom(scroller, 1000)) {
            scroller.scrollTop = scroller.scrollHeight;
            requestAnimationFrame(() =>
                requestAnimationFrame(() => applyOptimization(true))
            );
            return;
        }

        applyOptimization(true);
    }

    function applyOptimization(force = false) {
        if (
            state.destroyed ||
            state.paused ||
            state.safetyPaused ||
            currentRouteKey() !== state.routeKey ||
            !state.root?.isConnected || !runDomSelfCheck(false)
        ) return;

        const wrappers = getWrappers();
        if (!wrappers.length) {
            updatePanel();
            return;
        }

        if (state.domMode === DOM_MODE.native) {
            clearOurMarks();
            state.revealedExtra = 0;
            applyContentVisibilityFlag();
            setStatus(t.nativeActive);
            updatePanel();
            return;
        }

        const thresholdReached = wrappers.length >= state.config.autoThreshold;

        if (!force && (!state.config.autoOptimize || !thresholdReached)) {
            restoreAll(false);
            setStatus(
                thresholdReached
                    ? t.autoOff
                    : t.waitingThreshold(wrappers.length, state.config.autoThreshold)
            );
            updatePanel();
            return;
        }

        state.scroller = state.scroller?.isConnected
            ? state.scroller
            : discoverScroller(state.root);

        const scroller = state.scroller;
        if (!force && scroller && !isNearBottom(scroller, 900)) {
            setStatus(t.scrollDown);
            updatePanel();
            return;
        }

        const keep = Math.min(
            wrappers.length,
            state.config.keepRecent + state.revealedExtra
        );
        const hideCount = Math.max(0, wrappers.length - keep);
        const wasNearBottom = scroller ? isNearBottom(scroller, 900) : false;
        const distanceFromBottom = scroller ? getDistanceFromBottom(scroller) : 0;
        const active = document.activeElement;
        let hidden = 0;

        for (let i = 0; i < wrappers.length; i += 1) {
            const wrapper = wrappers[i];
            let shouldHide = i < hideCount;

            if (shouldHide && active && wrapper.contains(active)) {
                shouldHide = false;
            }

            if (shouldHide) {
                wrapper.setAttribute(HIDDEN_ATTR, '1');
                hidden += 1;
            } else {
                wrapper.removeAttribute(HIDDEN_ATTR);
            }
        }

        if (wasNearBottom && scroller) {
            preserveBottomDistance(scroller, distanceFromBottom);
        }

        applyContentVisibilityFlag();
        setStatus(hidden ? t.hidden(hidden) : t.nothingToHide);
        updatePanel();
    }

    function revealOlder(count) {
        if (!state.root?.isConnected) return;

        if (state.domMode === DOM_MODE.native) {
            setStatus(t.nativeActive);
            updatePanel();
            return;
        }

        const wrappers = getWrappers();
        const hidden = wrappers.filter(
            (wrapper) => wrapper.getAttribute(HIDDEN_ATTR) === '1'
        );

        if (!hidden.length) {
            setStatus(t.allVisible);
            updatePanel();
            return;
        }

        const amount = Math.min(
            hidden.length,
            clampInt(count, 1, 500, state.config.revealStep)
        );
        const anchor = wrappers.find(
            (wrapper) => wrapper.getAttribute(HIDDEN_ATTR) !== '1' && wrapper.isConnected
        );
        const beforeTop = anchor?.getBoundingClientRect().top ?? null;
        const scroller = state.scroller || discoverScroller(state.root);

        state.revealedExtra += amount;
        for (const wrapper of hidden.slice(-amount)) {
            wrapper.removeAttribute(HIDDEN_ATTR);
        }

        if (anchor && beforeTop !== null && scroller) {
            const route = state.routeKey;
            requestAnimationFrame(() => {
                if (state.destroyed || currentRouteKey() !== route || !anchor.isConnected || !scroller.isConnected) return;
                const delta = anchor.getBoundingClientRect().top - beforeTop;
                if (Number.isFinite(delta) && Math.abs(delta) > 0.5) {
                    scroller.scrollTop += delta;
                }
                updatePanel();
            });
        } else {
            updatePanel();
        }

        setStatus(t.revealed(amount));
    }

    function restoreAll(pauseAfterRestore = false) {
        for (const wrapper of document.querySelectorAll(`[${HIDDEN_ATTR}="1"]`)) {
            wrapper.removeAttribute(HIDDEN_ATTR);
        }

        state.revealedExtra = 0;

        if (pauseAfterRestore) {
            state.paused = true;
            setStatus(t.restoredPaused);
        }
        if (state.paused) {
            clearOurMarks();
            clearNativeGuard();
            window.clearTimeout(state.reasoningTimer);
            state.reasoningTimer = 0;
        }

        updatePanel();
    }

    function clearOurMarks() {
        for (const el of document.querySelectorAll(`[${HIDDEN_ATTR}], [${CV_ATTR}]`)) {
            el.removeAttribute(HIDDEN_ATTR);
            el.removeAttribute(CV_ATTR);
        }
    }

    function applyContentVisibilityFlag() {
        if (state.domMode !== DOM_MODE.legacy || state.paused || state.safetyPaused) {
            document.querySelectorAll('[' + CV_ATTR + ']').forEach((el) => el.removeAttribute(CV_ATTR));
            return;
        }

        const thread =
            state.thread?.isConnected
                ? state.thread
                : document.querySelector(SELECTORS.legacyThread);

        if (!thread) return;

        if (state.config.contentVisibility) {
            thread.setAttribute(CV_ATTR, '1');
        } else {
            thread.removeAttribute(CV_ATTR);
        }
    }

    function collapseOpenAnalyses(scanAll = false, force = false, reasoningOnly = false) {
        if (state.destroyed || state.safetyPaused || (!force && state.paused) ||
            (!force && !automationEnabled()) ||
            currentRouteKey() !== state.routeKey ||
            !state.root?.isConnected || !runDomSelfCheck(false)) return 0;

        const streaming = isChatGPTStreaming();
        if (streaming && state.domMode !== DOM_MODE.native) return 0;
        state.lastReasoningScan = Date.now();
        const wrappers = getWrappers();
        const targets = streaming
            ? wrappers.filter(wrapper => wrapper.querySelector('[data-talvt-turn-state="in_progress"]'))
            : (scanAll || state.domMode === DOM_MODE.native ? wrappers : wrappers.slice(-12));
        const disclosures = targets.flatMap((wrapper) =>
            (reasoningOnly || streaming ? getAnalysisDisclosures(wrapper) : getManagedDisclosures(wrapper))
                .filter(disclosure => !streaming || disclosure.activeActivity)
                .filter((disclosure) => disclosure.kind
                    ? compactEnabled(disclosure.kind)
                    : force || state.config.autoCollapseAnalysis)
                .map((disclosure) => ({ ...disclosure, key: getReasoningKey(wrapper, disclosure) })));
        // Nested analysis sections are later in document order than their outer
        // activity header. Close the inner controls before the outer header can
        // hide/unmount them. A later reconciliation can restore manual choices.
        disclosures.reverse();
        let requested = 0;
        let changed = false;
        let verify = false;
        const now = Date.now();

        if (force) {
            state.manualOpenNodes = new WeakMap();
            state.root.querySelectorAll('[' + OPEN_ATTR + ']').forEach(el => el.removeAttribute(OPEN_ATTR));
            const prefix = location.pathname + ':';
            // Optimize applies to remembered reasoning in the whole conversation,
            // not only to the current native virtual window.
            for (const [key, open] of Array.from(state.handledReasoning.entries())) {
                if (open && key.startsWith(prefix) && !key.startsWith(prefix + COMPACT_PREFIX)) {
                    changed = rememberReasoning(key, false) || changed;
                }
            }
        }

        for (const disclosure of disclosures) {
            const { button, key } = disclosure;
            if (!key) continue;
            if (disclosure.kind && compactBusy(disclosure)) continue;
            // Explicit Optimize clears manual overrides for all recognized blocks,
            // including ones detached by a preceding parent collapse.
            if (force) {
                state.manualOpenNodes.delete(button);
                button.parentElement.removeAttribute(OPEN_ATTR);
                changed = rememberReasoning(key, false) || changed;
                state.reasoningNodes.delete(button);
                state.closedActivityKeys.delete(key);
            }
            if (!button.isConnected || !state.root.contains(button) ||
                button.closest('[hidden], [aria-hidden="true"], [data-cgpt-lco-hidden="1"], ' + USER_CONTEXT)) continue;
            const open = disclosure.kind || state.domMode === DOM_MODE.native
                ? button.getAttribute('aria-expanded') === 'true' : disclosure.open;
            if (disclosure.kind && open) {
                state.reversibleCompact.add(key);
                while (state.reversibleCompact.size > MAX_REASONING_STATES) {
                    state.reversibleCompact.delete(state.reversibleCompact.values().next().value);
                }
            }
            if (!state.handledReasoning.has(key)) changed = rememberReasoning(key, false) || changed;
            let target = state.handledReasoning.get(key);
            let record = state.reasoningNodes.get(button);
            // Manual opens belong to the mounted control only. Never replay an
            // opening click when a virtualized turn comes back into view.
            if (state.domMode === DOM_MODE.native && target &&
                state.manualOpenNodes.get(button) !== key) {
                changed = rememberReasoning(key, false) || changed;
                target = false;
            }
            const body = guardedDisclosure(disclosure);
            if (body && !target) {
                button.parentElement.removeAttribute(OPEN_ATTR);
                // The stylesheet keeps this exact body visually closed from
                // its first layout. Request a native close once per stable key,
                // not once per React mount, even if the native state resets.
                if (!open) {
                    rememberClosedActivity(key);
                    continue;
                }
                // During a live phase the outer row can acquire ordinary answer
                // content. Guard its verified activity-only body visually, but
                // do not send a native close to the enclosing live row.
                if (disclosure.activeActivity && !body.matches(NATIVE_BODY)) continue;
                if (state.closedActivityKeys.has(key)) continue;
                rememberClosedActivity(key);
                if (!button.disabled && button.isConnected) {
                    button.click();
                    requested += 1;
                }
                continue;
            }
            if (!record || record.key !== key || record.target !== target) {
                record = { key, target, attempts: 0, manualUntil: 0, verifyAt: 0 };
                state.reasoningNodes.set(button, record);
            }
            if (record.manualUntil) {
                if (open === target) {
                    record.manualUntil = 0;
                } else if (now < record.manualUntil) {
                    verify = true;
                    continue;
                } else {
                    // Native handler did not accept the interaction. Do not fight it.
                    changed = rememberReasoning(key, open) || changed;
                    record.target = open;
                    record.manualUntil = 0;
                    target = open;
                }
            }
            if (open === target) {
                record.verifyAt = 0;
                continue;
            }
            // Some Writing Blocks replace their Show more button with an editable
            // surface. Never auto-open such a one-way control on scroll/remount.
            // Restore a manual open only after seeing a reversible native toggle
            // for this exact stable block during this page lifetime.
            if (target && state.domMode === DOM_MODE.native) continue;
            if (disclosure.kind && target && !state.reversibleCompact.has(key)) continue;
            if (record.verifyAt > now) {
                verify = true;
                continue;
            }
            if (record.attempts >= MAX_TOGGLE_ATTEMPTS) continue;
            if (button.disabled || !button.isConnected) continue;
            record.attempts += 1;
            record.verifyAt = now + REASONING_VERIFY_MS;
            button.click();
            requested += open && !target ? 1 : 0;
            verify = true;
        }
        if (changed) saveHandledReasoning();
        if (verify) scheduleReasoning(REASONING_VERIFY_MS);
        return requested;
    }

    function getAnalysisDisclosures(wrapper) {
        if (wrapper.matches(SELECTORS.modernTurn)) {
            return Array.from(
                wrapper.querySelectorAll(MODERN_DISCLOSURE)
            )
                .map((button) => getModernAnalysisDisclosure(button))
                .filter(Boolean);
        }

        const disclosures = [];

        for (const summary of wrapper.querySelectorAll('span.block')) {
            if (!(summary instanceof HTMLElement) || summary.closest(USER_CONTEXT + ', ' + EXCLUDED_CONTEXT)) continue;
            if (summary.closest('[class*="group/tool-message"]')) continue;

            const disclosure = getLegacyAnalysisDisclosure(summary);
            if (disclosure) disclosures.push(disclosure);
        }

        return disclosures;
    }

    function getModernAnalysisDisclosure(button) {
        if (!(button instanceof HTMLButtonElement) || button.disabled) return null;

        const expanded = button.getAttribute('aria-expanded');
        if (expanded !== 'true' && expanded !== 'false') return null;

        const header = button.parentElement;
        const container = header?.parentElement;
        if (!(header instanceof HTMLElement) || !(container instanceof HTMLElement)) {
            return null;
        }

        if (!header.matches(ACTIVITY_HEADER) ||
            Array.from(header.children).filter((el) => el.matches(MODERN_DISCLOSURE)).length !== 1) return null;
        if (button.closest(USER_CONTEXT + ', ' + EXCLUDED_CONTEXT + ', ' + COMPACT_SURFACE) ||
            button.hasAttribute('aria-haspopup') || button.getAttribute('aria-disabled') === 'true') return null;

        const activityTurn = button.closest('[data-talvt-turn-state]');
        const activeActivity = activityTurn?.getAttribute('data-talvt-turn-state') === 'in_progress';
        if (activityTurn && !activityTurn.matches(ACTIVE_OR_COMPLETE)) return null;
        const activityStack = button.closest(ACTIVITY_STACK);
        // The real outer thinking header is inside a separate flex row.
        // Its body is a sibling of that row, not a sibling of the header.
        // Accept the known row/stack contract without relying on open-state
        // siblings, since ChatGPT can keep or detach the body on collapse.
        const rowBody = container.nextElementSibling;
        const nestedBody = header.nextElementSibling;
        const rowHasActivity = Boolean(rowBody &&
            (rowBody.matches(ACTIVITY_STACK) || rowBody.querySelector(ACTIVITY_ROW_BODY)));
        // The live outer header can contain both ordinary answer text and
        // activity. Never collapse that mixed container; its nested native
        // analysis controls are handled independently.
        if (nestedBody?.matches(NATIVE_BODY) && nestedBody.querySelector(RESPONSE_CONTENT)) return null;
        if (!nestedBody?.matches(NATIVE_BODY) && rowHasActivity &&
            rowBody.querySelector(RESPONSE_CONTENT)) return null;
        // Without a verified activity-only body, an active outer header is not
        // a safe native toggle target (the answer may share the same row).
        if (activeActivity && !nestedBody?.matches(NATIVE_BODY) && !rowHasActivity &&
            !state.reasoningNodes.has(button) && !state.manualOpenNodes.has(button)) {
            if (expanded === 'true') return null;
        }
        if (!activityStack && !(activityTurn && rowHasActivity &&
            activityTurn.querySelector('[data-chatgpt-agent-turn-start]'))) return null;

        const labelId = button.getAttribute('aria-labelledby');
        const label = labelId ? document.getElementById(labelId) : null;
        if (!(label instanceof HTMLElement) || !header.contains(label) || button.contains(label)) {
            return null;
        }

        return { button, open: expanded === 'true', activeActivity };
    }

    function getLegacyAnalysisDisclosure(summary) {
        const button = summary.querySelector('button');
        if (!(button instanceof HTMLButtonElement) || button.disabled) return null;

        const content = summary.nextElementSibling;
        if (!(content instanceof HTMLElement)) return null;

        if (isOpenLegacyAnalysisContent(content)) {
            return { button, open: true };
        }

        if (content.getAttribute('data-message-author-role') === 'assistant') {
            return { button, open: false };
        }

        return null;
    }

    function countOpenAnalyses() {
        if (!state.root?.isConnected) return 0;

        let open = 0;

        for (const wrapper of getWrappers()) {
            for (const disclosure of getAnalysisDisclosures(wrapper)) {
                if (visuallyOpen(disclosure)) open += 1;
            }
        }

        return open;
    }

    function handledReasoningForCurrentRoute() {
        const prefix = `${location.pathname}:`;
        let count = 0;

        for (const key of state.handledReasoning.keys()) {
            if (key.startsWith(prefix) && !key.startsWith(prefix + COMPACT_PREFIX)) count += 1;
        }

        return count;
    }

    function collectCompactStats() {
        const result = { writing: 0, code: 0, open: 0, remembered: 0 };
        for (const wrapper of getWrappers()) {
            for (const disclosure of getCompactDisclosures(wrapper)) {
                result[disclosure.kind] += 1;
                if (disclosure.open) result.open += 1;
            }
        }
        const prefix = location.pathname + ':' + COMPACT_PREFIX;
        for (const key of state.handledReasoning.keys()) {
            if (key.startsWith(prefix)) result.remembered += 1;
        }
        return Object.freeze(result);
    }

    function isOpenLegacyAnalysisContent(element) {
        if (
            element.tagName !== 'DIV' ||
            element.hasAttribute('data-message-author-role')
        ) {
            return false;
        }

        const inlineHeight = element.style.height?.trim().toLowerCase() || '';
        if (inlineHeight !== 'auto') return false;
        if (element.querySelector('[data-message-author-role]')) return false;

        return Boolean(element.querySelector('.markdown, pre, [data-start]'));
    }

    function isNearBottom(scroller, tolerance = 700) {
        return getDistanceFromBottom(scroller) <= tolerance;
    }

    function getDistanceFromBottom(scroller) {
        return Math.max(
            0,
            scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
        );
    }

    function preserveBottomDistance(scroller, distance) {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                const target =
                    scroller.scrollHeight -
                    scroller.clientHeight -
                    Math.max(0, distance);
                scroller.scrollTop = Math.max(0, target);
            });
        });
    }

    function collectDisclosureDiagnostics() {
        const result = {
            version: '0.8.7',
            mode: state.domMode,
            activityGuardStylesReady: hasActivityGuardStyles(),
            activityGuardActive: state.root?.getAttribute(LOCK_ATTR) === '1',
            streaming: isChatGPTStreaming(),
            paused: state.paused,
            safetyPaused: state.safetyPaused,
            autoCollapseAnalysis: state.config.autoCollapseAnalysis,
            candidates: 0,
            recognized: 0,
            open: 0,
            hidden: 0,
            manualOpen: 0,
            pendingClose: 0,
            retryExhausted: 0,
            missingKey: 0,
            visuallyLocked: 0,
            nativeOpenButLocked: 0,
            onceClosedKeys: state.closedActivityKeys.size,
        };
        for (const wrapper of getWrappers()) {
            if (state.domMode === DOM_MODE.native) {
                result.candidates += wrapper.querySelectorAll(ACTIVITY_HEADER + ' > ' + MODERN_DISCLOSURE).length;
            }
            for (const disclosure of getAnalysisDisclosures(wrapper)) {
                result.recognized += 1;
                const guardedBody = guardedDisclosure(disclosure);
                if (guardedBody && !disclosure.button.parentElement.hasAttribute(OPEN_ATTR) &&
                    getComputedStyle(guardedBody).display === 'none') {
                    result.visuallyLocked += 1;
                    if (disclosure.open) result.nativeOpenButLocked += 1;
                }
                if (!visuallyOpen(disclosure)) continue;
                result.open += 1;
                const key = getReasoningKey(wrapper, disclosure);
                if (!key) {
                    result.missingKey += 1;
                    continue;
                }
                if (disclosure.button.closest('[hidden], [aria-hidden="true"], [data-cgpt-lco-hidden="1"]')) {
                    result.hidden += 1;
                    continue;
                }
                if (state.handledReasoning.get(key) === true) {
                    result.manualOpen += 1;
                    continue;
                }
                const record = state.reasoningNodes.get(disclosure.button);
                if (record?.key === key && record.attempts >= MAX_TOGGLE_ATTEMPTS) {
                    result.retryExhausted += 1;
                    continue;
                }
                result.pendingClose += 1;
            }
        }
        return Object.freeze(result);
    }

    function collectStats() {
        const wrappers = getWrappers();
        const hidden = wrappers.filter(
            (wrapper) => wrapper.getAttribute(HIDDEN_ATTR) === '1'
        ).length;
        const nativeVirtualization = state.domMode === DOM_MODE.native;
        const rendered = nativeVirtualization
            ? wrappers.length
            : wrappers.filter(
                (wrapper) => wrapper.querySelector(SELECTORS.legacyTurn)
            ).length;

        return Object.freeze({
            route: state.routeKey,
            domMode: state.domMode,
            nativeVirtualization,
            wrappers: wrappers.length,
            visibleWrappers: wrappers.length - hidden,
            hiddenWrappers: hidden,
            renderedTurns: rendered,
            nativeVirtualizedPlaceholders: nativeVirtualization
                ? null
                : wrappers.length - rendered,
            keepRecent: state.config.keepRecent,
            revealedExtra: state.revealedExtra,
            autoThreshold: state.config.autoThreshold,
            autoOptimize: state.config.autoOptimize,
            contentVisibility: state.config.contentVisibility,
            autoCollapseAnalysis: state.config.autoCollapseAnalysis,
            keyboardShortcut: state.config.keyboardShortcut,
            handledReasoning: handledReasoningForCurrentRoute(),
            handledReasoningTotal: state.handledReasoning.size,
            openPreferences: Array.from(state.handledReasoning.values()).filter(Boolean).length,
            version: '0.8.7',
            autoCompactWriting: state.config.autoCompactWriting,
            autoCompactCode: state.config.autoCompactCode,
            compact: collectCompactStats(),
            openReasoning: countOpenAnalyses(),
            streaming: isChatGPTStreaming(),
            safetyPaused: state.safetyPaused,
            safetyIssue: state.safetyIssue,
            paused: state.paused,
            status: state.lastStatus,
        });
    }

    function setStatus(text) {
        state.lastStatus = text;
    }

    function showFeedback(text, duration = FEEDBACK_MS) {
        if (!state.panel?.feedback) return;

        window.clearTimeout(state.feedbackTimer);

        const feedback = state.panel.feedback;
        feedback.textContent = text;
        feedback.classList.remove('show');
        void feedback.offsetWidth;
        feedback.classList.add('show');

        state.feedbackTimer = window.setTimeout(() => {
            feedback.classList.remove('show');
        }, duration);
    }

    function createPanel() {
        if (!state.config.showPanel || state.destroyed) return;

        const mount = document.body;
        if (!mount) return;
        if (state.panelHost) {
            const detached = !state.panelHost.isConnected || state.panelHost.parentNode !== mount;
            if (detached) mount.appendChild(state.panelHost);
            syncPanelTheme();
            if (detached) updatePanel();
            return;
        }

        const host = document.createElement('div');
        host.id = `${APP}-panel-host`;
        host.style.cssText = [
            'all:initial',
            'position:fixed',
            'right:0',
            'bottom:192px',
            'z-index:2147483646',
        ].join(';');

        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = `
            <style>
                :host { all: initial; }
                /* Theme variables follow ChatGPT's active theme (synced onto the
                   host and the box/feedback via .theme-dark in updatePanel()). */
                :host, .box, .feedback, .handle {
                    --panel-bg: rgba(255, 255, 255, .84);
                    --panel-text: #202124;
                    --panel-border: rgba(20, 22, 26, .16);
                    --panel-field: rgba(255, 255, 255, .72);
                    --panel-field-hover: rgba(20, 22, 26, .07);
                    --panel-shadow: 0 8px 30px rgba(0, 0, 0, .18);
                }
                :host(.theme-dark), .box.theme-dark, .feedback.theme-dark, .handle.theme-dark {
                    --panel-bg: rgba(34, 35, 38, .88);
                    --panel-text: #f0f0f0;
                    --panel-border: rgba(255, 255, 255, .18);
                    --panel-field: rgba(255, 255, 255, .09);
                    --panel-field-hover: rgba(255, 255, 255, .14);
                    --panel-shadow: 0 8px 30px rgba(0, 0, 0, .45);
                }
                /* The dock slides off the right edge at rest, leaving only the
                   26px handle visible. Hover/focus-within slides it fully in. */
                .dock {
                    display: flex;
                    align-items: stretch;
                    width: 286px;
                    box-sizing: border-box;
                    transform: translateX(calc(100% - 26px));
                    opacity: .55;
                    transition: transform .28s ease, opacity .28s ease;
                }
                .dock:hover, .dock:focus-within {
                    transform: translateX(0);
                    opacity: 1;
                }
                .dock.is-collapsed { width: auto; }
                .handle {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex: 0 0 26px;
                    box-sizing: border-box;
                    padding: 0;
                    border: 1px solid var(--panel-border);
                    border-right: none;
                    border-radius: 12px 0 0 12px;
                    background: var(--panel-bg);
                    color: var(--panel-text);
                    box-shadow: var(--panel-shadow);
                    backdrop-filter: blur(12px);
                    cursor: pointer;
                    font: 600 14px/1 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
                }
                .handle:hover { background: var(--panel-field-hover); }
                .box {
                    flex: 1;
                    min-width: 0;
                    box-sizing: border-box;
                    border: 1px solid var(--panel-border);
                    border-radius: 12px;
                    background: var(--panel-bg);
                    color: var(--panel-text);
                    color-scheme: light;
                    box-shadow: var(--panel-shadow);
                    backdrop-filter: blur(12px);
                    font: 12px/1.35 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
                    overflow: hidden;
                }
                .box.theme-dark { color-scheme: dark; }
                .dock.is-collapsed .box { flex: none; }
                .head {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    padding: 9px 10px;
                    font-weight: 650;
                    border-bottom: 1px solid var(--panel-border);
                }
                .title {
                    display: inline-flex;
                    align-items: center;
                    padding: 1px 7px;
                    border: 1px solid var(--panel-border);
                    border-radius: 999px;
                    background: var(--panel-field);
                    font-size: 11px;
                    font-weight: 650;
                    white-space: nowrap;
                }
                .title:empty { display: none; }
                .head-actions { display: flex; align-items: center; gap: 5px; margin-left: auto; }
                /* .feedback lives outside .dock so the toast stays on screen
                   even while the panel itself is docked off the right edge. */
                .feedback {
                    position: absolute;
                    right: 0;
                    bottom: calc(100% + 8px);
                    width: 286px;
                    box-sizing: border-box;
                    padding: 8px 10px;
                    border: 1px solid var(--panel-border);
                    border-radius: 10px;
                    background: var(--panel-bg);
                    color: var(--panel-text);
                    color-scheme: light;
                    box-shadow: var(--panel-shadow);
                    backdrop-filter: blur(12px);
                    font: 12px/1.35 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
                    opacity: 0;
                    transform: translateY(5px);
                    pointer-events: none;
                    transition: opacity .16s ease, transform .16s ease;
                }
                .feedback.theme-dark { color-scheme: dark; }
                .feedback.show { opacity: 1; transform: translateY(0); }
                .body { padding: 9px 10px 10px; }
                .stats { opacity: .88; margin-bottom: 3px; }
                .reasoning-stats { opacity: .72; margin-bottom: 6px; }
                .status {
                    opacity: .68;
                    margin-bottom: 9px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .row { display: flex; gap: 6px; margin-top: 6px; }
                button, input[type="number"] {
                    appearance: none;
                    border: 1px solid var(--panel-border);
                    background: var(--panel-field);
                    color: var(--panel-text);
                    border-radius: 8px;
                    font: inherit;
                    padding: 6px 8px;
                }
                button { cursor: pointer; }
                button:hover { background: var(--panel-field-hover); }
                button:disabled { opacity: .45; cursor: default; }
                .grow { flex: 1; }
                .mini { padding: 2px 7px; border-radius: 7px; }
                label { display: flex; align-items: center; gap: 5px; cursor: pointer; }
                input { margin: 0; }
                input[type="number"] { width: 62px; box-sizing: border-box; padding: 6px 7px; }
                .numeric-settings {
                    display: grid;
                    grid-template-columns: 1fr auto;
                    gap: 6px 8px;
                    align-items: center;
                    margin-top: 8px;
                }
                .numeric-settings label { justify-content: space-between; min-width: 0; }
                .numeric-settings span { opacity: .82; }
                .settings {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    margin-top: 8px;
                    flex-wrap: wrap;
                }
                .collapsed .body { display: none; }
                .collapsed { width: auto; min-width: 122px; }
            </style>

            <div class="feedback" role="status" aria-live="polite"></div>
            <div class="dock">
                <button class="handle" type="button" title="${t.forceOptimizeTitle}" aria-label="${t.optimize}">»</button>
            <div class="box">
                <div class="head">
                    <span class="title"></span>
                    <div class="head-actions">
                        <button class="mini quick-optimize" type="button" title="${t.forceOptimizeTitle}">${t.optimize}</button>
                        <button class="mini collapse" type="button" title="${t.collapsePanel}">–</button>
                    </div>
                </div>
                <div class="body">
                    <div class="stats">${t.domWaiting}</div>
                    <div class="reasoning-stats">${t.reasoningStats(0, 0)}</div>
                    <div class="status">${t.starting}</div>

                    <div class="row">
                        <button class="grow optimize" type="button" title="${t.forceOptimizeTitle}">${t.optimize}</button>
                        <button class="grow dom-only" type="button" title="${t.domOnlyTitle}">${t.domOnly}</button>
                    </div>

                    <div class="row">
                        <button class="grow older" type="button">${t.older(DEFAULT_CONFIG.revealStep)}</button>
                        <button class="grow restore" type="button">${t.restore}</button>
                    </div>

                    <div class="numeric-settings">
                        <label>
                            <span>${t.keepRecent}</span>
                            <input class="keep" type="number" min="5" max="1000" step="1" inputmode="numeric" title="${t.numericLegacyTitle}">
                        </label>
                        <label>
                            <span>${t.revealStep}</span>
                            <input class="step" type="number" min="1" max="500" step="1" inputmode="numeric" title="${t.numericLegacyTitle}">
                        </label>
                        <label>
                            <span>${t.threshold}</span>
                            <input class="threshold" type="number" min="10" max="5000" step="1" inputmode="numeric" title="${t.numericLegacyTitle}">
                        </label>
                    </div>

                    <div class="settings">
                        <label><input class="auto" type="checkbox"> ${t.automatic}</label>
                        <label title="${t.cvTitle}"><input class="cv" type="checkbox"> CV</label>
                        <label title="${t.reasoningTitle}"><input class="analysis" type="checkbox"> ${t.reasoning}</label>
                        <label title="${t.compactWritingTitle}"><input class="compact-writing" type="checkbox"> ${t.compactWriting}</label>
                        <label title="${t.compactCodeTitle}"><input class="compact-code" type="checkbox"> ${t.compactCode}</label>
                        <label title="${t.shortcutTitle}"><input class="shortcut" type="checkbox"> ${t.shortcut}</label>
                    </div>

                    <div class="row">
                        <button class="grow reset-reasoning" type="button">${t.resetReasoning}</button>
                    </div>
                </div>
            </div>
            </div>
        `;

        mount.appendChild(host);
        state.panelHost = host;
        state.panel = {
            dock: shadow.querySelector('.dock'),
            handle: shadow.querySelector('.handle'),
            box: shadow.querySelector('.box'),
            feedback: shadow.querySelector('.feedback'),
            title: shadow.querySelector('.title'),
            stats: shadow.querySelector('.stats'),
            reasoningStats: shadow.querySelector('.reasoning-stats'),
            status: shadow.querySelector('.status'),
            optimize: shadow.querySelector('.optimize'),
            quickOptimize: shadow.querySelector('.quick-optimize'),
            domOnly: shadow.querySelector('.dom-only'),
            older: shadow.querySelector('.older'),
            restore: shadow.querySelector('.restore'),
            keep: shadow.querySelector('.keep'),
            step: shadow.querySelector('.step'),
            threshold: shadow.querySelector('.threshold'),
            auto: shadow.querySelector('.auto'),
            cv: shadow.querySelector('.cv'),
            analysis: shadow.querySelector('.analysis'),
            compactWriting: shadow.querySelector('.compact-writing'),
            compactCode: shadow.querySelector('.compact-code'),
            shortcut: shadow.querySelector('.shortcut'),
            resetReasoning: shadow.querySelector('.reset-reasoning'),
            collapse: shadow.querySelector('.collapse'),
        };

        syncPanelInputs();
        syncPanelTheme();
        state.panel.dock?.classList.toggle('is-collapsed', state.config.panelCollapsed);

        // The visible dock handle doubles as a quick full-Optimize action;
        // hovering/focusing it also slides the whole panel in (see .dock CSS).
        state.panel.handle?.addEventListener('click', runFullOptimize);
        state.panel.optimize.addEventListener('click', runFullOptimize);
        state.panel.quickOptimize.addEventListener('click', runFullOptimize);
        state.panel.domOnly.addEventListener('click', runDomOnlyOptimize);
        state.panel.resetReasoning.addEventListener('click', resetReasoningHistory);
        state.panel.older.addEventListener('click', () => revealOlder(state.config.revealStep));
        state.panel.restore.addEventListener('click', () => restoreAll(true));

        const commitNumericSettings = () => {
            state.config.keepRecent = clampInt(
                state.panel.keep.value,
                5,
                1000,
                DEFAULT_CONFIG.keepRecent
            );
            state.config.revealStep = clampInt(
                state.panel.step.value,
                1,
                500,
                DEFAULT_CONFIG.revealStep
            );
            state.config.autoThreshold = clampInt(
                state.panel.threshold.value,
                10,
                5000,
                DEFAULT_CONFIG.autoThreshold
            );

            state.revealedExtra = 0;
            saveConfig();
            syncPanelInputs();
            if (!state.paused) optimizeNow(false);
            updatePanel();
        };

        const scheduleNumericCommit = () => {
            window.clearTimeout(state.settingsTimer);
            state.settingsTimer = window.setTimeout(commitNumericSettings, 350);
        };

        for (const input of [state.panel.keep, state.panel.step, state.panel.threshold]) {
            input.addEventListener('input', scheduleNumericCommit);
            input.addEventListener('change', () => {
                window.clearTimeout(state.settingsTimer);
                commitNumericSettings();
            });
            input.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                window.clearTimeout(state.settingsTimer);
                commitNumericSettings();
                input.blur();
            });
        }

        state.panel.auto.addEventListener('change', () => {
            state.config.autoOptimize = state.panel.auto.checked;
            saveConfig();
            if (state.config.autoOptimize) {
                state.paused = false;
                scheduleApply(0);
            }
            updatePanel();
        });

        state.panel.cv.addEventListener('change', () => {
            state.config.contentVisibility = state.panel.cv.checked;
            saveConfig();
            applyContentVisibilityFlag();
            updatePanel();
        });

        state.panel.analysis.addEventListener('change', () => {
            state.config.autoCollapseAnalysis = state.panel.analysis.checked;
            saveConfig();
            syncNativeGuard();
            if (state.config.autoCollapseAnalysis) scheduleReasoning();
            updatePanel();
        });

        for (const [control, setting] of [[state.panel.compactWriting, 'autoCompactWriting'],
            [state.panel.compactCode, 'autoCompactCode']]) {
            control.addEventListener('change', () => {
                state.config[setting] = control.checked;
                saveConfig();
                if (control.checked) scheduleReasoning();
                updatePanel();
            });
        }

        state.panel.shortcut.addEventListener('change', () => {
            state.config.keyboardShortcut = state.panel.shortcut.checked;
            saveConfig();
            updatePanel();
        });

        if (state.config.panelCollapsed) {
            state.panel.box.classList.add('collapsed');
            state.panel.collapse.textContent = '+';
            state.panel.collapse.title = t.expandPanel;
        }

        state.panel.collapse.addEventListener('click', () => {
            const collapsed = state.panel.box.classList.toggle('collapsed');
            state.config.panelCollapsed = collapsed;
            saveConfig();
            state.panel.collapse.textContent = collapsed ? '+' : '–';
            state.panel.collapse.title = collapsed ? t.expandPanel : t.collapsePanel;
            updatePanel();
        });
    }

    function isDarkTheme() {
        const root = document.documentElement;
        if (root.classList.contains('dark')) return true;
        if (root.classList.contains('light')) return false;
        return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    }

    function syncPanelTheme() {
        if (!state.panelHost) return;
        const dark = isDarkTheme();
        state.panelHost.classList.toggle('theme-dark', dark);
        state.panelHost.dataset.theme = dark ? 'dark' : 'light';
        for (const el of [state.panel?.box, state.panel?.feedback, state.panel?.handle]) {
            el?.classList.toggle('theme-dark', dark);
        }
    }

    function syncPanelInputs() {
        if (!state.panel) return;
        // Never overwrite the numeric field being edited: updatePanel() runs
        // periodically and would otherwise revert a value mid-typing.
        const focused = state.panelHost?.shadowRoot?.activeElement;
        if (focused !== state.panel.keep) state.panel.keep.value = String(state.config.keepRecent);
        if (focused !== state.panel.step) state.panel.step.value = String(state.config.revealStep);
        if (focused !== state.panel.threshold) state.panel.threshold.value = String(state.config.autoThreshold);
        state.panel.auto.checked = state.config.autoOptimize;
        state.panel.cv.checked = state.config.contentVisibility;
        state.panel.analysis.checked = state.config.autoCollapseAnalysis;
        state.panel.compactWriting.checked = state.config.autoCompactWriting;
        state.panel.compactCode.checked = state.config.autoCompactCode;
        state.panel.shortcut.checked = state.config.keyboardShortcut;
    }

    function updatePanel() {
        if (!state.panel) return;

        // Keep the floating panel in step with ChatGPT's active theme even
        // when the theme changes without a page reload.
        syncPanelTheme();
        state.panel.dock?.classList.toggle('is-collapsed', state.config.panelCollapsed);

        const stats = collectStats();
        state.panel.stats.textContent = stats.nativeVirtualization
            ? t.nativeStats(stats.renderedTurns)
            : stats.wrappers
                ? t.stats(stats.wrappers, stats.visibleWrappers, stats.hiddenWrappers)
                : t.turnsMissing;
        state.panel.reasoningStats.textContent = t.reasoningStats(
            stats.handledReasoning,
            stats.openReasoning
        ) + ' · ' + t.compactStats(stats.compact.writing + stats.compact.code, stats.compact.open);
        state.panel.status.textContent = state.lastStatus;
        // No fixed panel title: only a small hidden-turns badge, and nothing
        // (not even stray spacing) when no turns are hidden.
        state.panel.title.textContent = stats.hiddenWrappers > 0
            ? `${stats.hiddenWrappers}↓`
            : '';
        state.panel.older.textContent = t.older(state.config.revealStep);
        state.panel.domOnly.disabled = stats.nativeVirtualization;
        state.panel.older.disabled =
            stats.nativeVirtualization || stats.hiddenWrappers === 0;
        state.panel.restore.disabled =
            stats.nativeVirtualization ||
            (stats.hiddenWrappers === 0 && !state.paused);

        // The legacy numeric settings stay editable even while ChatGPT native
        // virtualization is active: the values persist and apply whenever a
        // legacy conversation is shown (their tooltips say they have no
        // effect under native virtualization). Disabling them here made the
        // panel numbers impossible to click or edit.

        syncPanelInputs();
    }

    function destroy() {
        if (state.destroyed) return;
        state.destroyed = true;

        window.clearInterval(routeTimer);
        window.clearTimeout(state.applyTimer);
        window.clearTimeout(state.initTimer);
        window.clearTimeout(state.settingsTimer);
        window.clearTimeout(state.feedbackTimer);

        resetObserver();
        clearOurMarks();
        document.removeEventListener('keydown', handleKeyboardShortcut, true);
        document.removeEventListener('click', handleManualReasoning, true);
        window.removeEventListener('load', start);
        document.getElementById(`${APP}-style`)?.remove();
        state.panelHost?.remove();
        state.panelHost = null;
        state.panel = null;

        try {
            delete window.ChatGPTDOMOptimizer;
        } catch {
        }
    }
})();
