const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const source = readFileSync(resolve(__dirname, '../chatgpt-long-conversation-dom-optimizer.user.js'), 'utf8');
let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });

const fixture = '<!doctype html><html lang="en"><body><div data-app-action-timeline-scroll style="height:300px;overflow:auto"><div data-thread-find-target="conversation" style="height:4000px"></div></div></body></html>';
async function pageFor(t) {
    const context = await browser.newContext();
    t.after(() => context.close());
    const page = await context.newPage();
    await page.route('https://fixture.test/**', route => route.fulfill({contentType:'text/html', body:fixture}));
    await page.goto('https://fixture.test/c/test');
    await page.evaluate(() => {
        localStorage.setItem('cgpt-lco:config:v2', JSON.stringify({showPanel:false, contentVisibility:true}));
        window.makeTurn = (turnId, labelId, expanded = true, reject = false, second = false) => {
            const turn = document.createElement('div');
            turn.dataset.turnKey = turnId;
            turn.innerHTML = '<div data-content-search-turn-key="msg-' + turnId + '"><div data-talvt-turn-state="complete"><div data-spacing="activity"><div class="group/activity-header"><button aria-expanded="' + expanded + '" aria-labelledby="' + labelId + '"></button><span id="' + labelId + '">Reasoning</span></div><div>activity</div></div>' +
                (second ? '<div data-spacing="activity"><div class="group/activity-header"><button aria-expanded="true" aria-labelledby="' + labelId + '-two"></button><span id="' + labelId + '-two">Reasoning</span></div><div>activity</div></div>' : '') +
                '<div><button aria-expanded="true" aria-labelledby="unrelated-' + labelId + '"></button><span id="unrelated-' + labelId + '">Unrelated</span></div><div>unrelated panel</div></div></div>';
            for (const button of turn.querySelectorAll('button')) {
                button.dataset.clicks = '0';
                button.addEventListener('click', () => {
                    button.dataset.clicks = String(Number(button.dataset.clicks) + 1);
                    if (!reject) button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
                });
            }
            document.querySelector('[data-thread-find-target="conversation"]').append(turn);
            return turn;
        };
    });
    return page;
}
async function start(page) {
    await page.addScriptTag({content:source});
    await page.waitForFunction(() => window.ChatGPTDOMOptimizer?.stats().nativeVirtualization);
}
const selector = id => '[data-turn-key="' + id + '"] [class="group/activity-header"] > button';
async function expanded(page, id, expected, nth = 0) {
    await page.waitForFunction(({sel, expected, nth}) => document.querySelectorAll(sel)[nth]?.getAttribute('aria-expanded') === String(expected), {sel:selector(id), expected, nth});
}
test('native remount defaults to closed without replaying manual opens', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => makeTurn('one','r1',true,false,true));
    await start(p);
    await expanded(p,'one',false);
    await expanded(p,'one',false,1);
    const b = p.locator(selector('one')).first();
    await b.click();
    await expanded(p,'one',true);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
        document.querySelector('[data-turn-key="one"]').remove();
        makeTurn('one','r2',false,false,true);
    });
    await p.waitForTimeout(450);
    await expanded(p,'one',false);
    await expanded(p,'one',false,1);
    assert.equal(await p.locator('[aria-labelledby="unrelated-r2"]').getAttribute('aria-expanded'),'true');
    await p.locator(selector('one')).first().click();
    await expanded(p,'one',true);
    await p.locator(selector('one')).first().click();
    await expanded(p,'one',false);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
        document.querySelector('[data-turn-key="one"]').remove();
        makeTurn('one','r3',true,false,true);
    });
    await expanded(p,'one',false);
    await expanded(p,'one',false,1);
});
test('streaming and pause guard automatic changes; rejected clicks are bounded', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend','<button data-testid="stop-button"></button>');
        makeTurn('one','r1');
    });
    await start(p);
    await p.waitForTimeout(550);
    assert.equal(await p.locator(selector('one')).getAttribute('aria-expanded'),'true');
    await p.evaluate(() => document.querySelector('[data-testid="stop-button"]').remove());
    await expanded(p,'one',false);
    await p.evaluate(() => {
        ChatGPTDOMOptimizer.pause();
        makeTurn('two','r2');
    });
    await p.waitForTimeout(550);
    assert.equal(await p.locator(selector('two')).getAttribute('aria-expanded'),'true');
    await p.evaluate(() => ChatGPTDOMOptimizer.resume());
    await expanded(p,'two',false);
    await p.evaluate(() => makeTurn('three','r3',true,true));
    await p.waitForFunction(sel => document.querySelector(sel)?.dataset.clicks === '2',selector('three'));
    await p.waitForTimeout(1600);
    assert.equal(await p.locator(selector('three')).getAttribute('data-clicks'),'2');
});
test('native optimization never scrolls or applies legacy marks; route changes isolate state', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => makeTurn('one','r1'));
    await start(p);
    await expanded(p,'one',false);
    await p.locator(selector('one')).click();
    await expanded(p,'one',true);
    await p.evaluate(() => {
        const scroller = document.querySelector('[data-app-action-timeline-scroll]');
        scroller.scrollTop = 50;
        ChatGPTDOMOptimizer.optimizeDom();
    });
    assert.equal(await p.evaluate(() => document.querySelector('[data-app-action-timeline-scroll]').scrollTop),50);
    assert.equal(await p.locator(selector('one')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('[data-cgpt-lco-cv], [data-cgpt-lco-hidden]').count(),0);
    await p.evaluate(() => {
        history.pushState({}, '', '/c/other');
        document.querySelector('[data-turn-key="one"]').remove();
        makeTurn('one','r2');
    });
    await expanded(p,'one',false);
    assert.equal(await p.evaluate(() => ChatGPTDOMOptimizer.stats().route),'/c/other');
    await p.evaluate(() => ChatGPTDOMOptimizer.destroy());
    assert.equal(await p.evaluate(() => typeof window.ChatGPTDOMOptimizer),'undefined');
});
test('empty native window is not mistaken for legacy; duplicate startup is harmless', async t => {
    const p = await pageFor(t);
    await start(p);
    assert.equal(await p.evaluate(() => ChatGPTDOMOptimizer.selfCheck()),true);
    await p.evaluate(() => window.originalOptimizer = ChatGPTDOMOptimizer);
    await p.addScriptTag({content:source});
    assert.equal(await p.evaluate(() => window.originalOptimizer === ChatGPTDOMOptimizer),true);
    await p.evaluate(() => makeTurn('one','r1'));
    await expanded(p,'one',false);
});


async function compactFixture(page, options = {}) {
    await page.evaluate((options) => {
        const config = JSON.parse(localStorage.getItem('cgpt-lco:config:v2'));
        Object.assign(config, {autoCollapseAnalysis:false, ...options});
        localStorage.setItem('cgpt-lco:config:v2', JSON.stringify(config));
        window.addCompact = (id, token, {kind='writing', open=true, user=false, editable=false, oneWay=false, noToggle=false}={}) => {
            const turn = document.createElement('div');
            turn.dataset.turnKey = id;
            const context = document.createElement('div');
            context.dataset.contentSearchUnitKey = id + ':2:' + (user ? 'user' : 'assistant');
            context.dataset.responseBody = 'msg-' + id;
            context.dataset.markdownTextStyle = user ? 'user-message' : 'assistant-message';
            const surface = document.createElement('div');
            if (kind === 'writing') {
                surface.setAttribute('data-oai-writing-block-surface','');
                surface.setAttribute('data-testid','chatgpt-writing-block');
                surface.innerHTML = '<div><div id="' + token + '"><div role="textbox" contenteditable="' + editable + '">Prompt</div></div>' +
                    (noToggle ? '' : '<button aria-expanded="' + open + '" aria-controls="' + token + '">Toggle</button>') +
                    '<button data-action="copy">Copy</button></div>';
            } else {
                surface.setAttribute('data-code-block','true');
                surface.setAttribute('data-markdown-copy','code-block');
                surface.innerHTML = '<div data-code-block-controls="true"><button data-action="copy">Copy</button>' +
                    (noToggle ? '' : '<button aria-expanded="' + open + '" aria-controls="' + token + '">Toggle</button>') +
                    '<button aria-expanded="true" aria-controls="' + token + '-menu" aria-haspopup="menu">Menu</button></div><pre id="' + token + '">let x = 1;</pre><div id="' + token + '-menu">Menu</div>';
            }
            for (const button of surface.querySelectorAll('button')) {
                button.dataset.clicks = '0';
                button.addEventListener('click', () => {
                    button.dataset.clicks = String(Number(button.dataset.clicks) + 1);
                    if (!button.hasAttribute('aria-expanded') || button.hasAttribute('aria-haspopup')) return;
                    if (oneWay) {
                        surface.querySelector('[role="textbox"]').setAttribute('contenteditable','true');
                        button.remove();
                    } else {
                        button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
                    }
                });
            }
            context.append(surface);
            turn.append(context);
            document.querySelector('[data-thread-find-target="conversation"]').append(turn);
        };
    }, options);
}
const compactSelector = id => '[data-turn-key="' + id + '"] button[aria-controls]:not([aria-haspopup])';
async function compactExpanded(p,id,expected) {
    await p.waitForFunction(({sel,expected}) => document.querySelector(sel)?.getAttribute('aria-expanded') === String(expected),{sel:compactSelector(id),expected});
}
test('writing controls use native toggles, preserve manual choices and exclude user content', async t => {
    const p = await pageFor(t);
    await compactFixture(p);
    await p.evaluate(() => {
        addCompact('writing','w1');
        addCompact('user','u1',{user:true});
        addCompact('editing','e1',{editable:true});
        addCompact('code','c1',{kind:'code'});
        addCompact('plain','p1',{kind:'writing',noToggle:true});
    });
    await start(p);
    await compactExpanded(p,'writing',false);
    assert.equal(await p.locator(compactSelector('user')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator(compactSelector('editing')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator(compactSelector('code')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('[data-action="copy"][data-clicks="0"]').count(),5);
    await p.locator(compactSelector('writing')).click();
    await compactExpanded(p,'writing',true);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
        document.querySelector('[data-turn-key="writing"]').remove();
        addCompact('writing','w2',{open:false});
    });
    await p.waitForTimeout(450);
    await compactExpanded(p,'writing',false);
    await p.evaluate(() => ChatGPTDOMOptimizer.optimize());
    await compactExpanded(p,'writing',false);
    assert.equal(await p.locator(compactSelector('user')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator(compactSelector('editing')).getAttribute('aria-expanded'),'true');
    const stats = await p.evaluate(() => ChatGPTDOMOptimizer.stats());
    assert.equal(stats.version,'0.8.7');
    assert.equal(stats.handledReasoning,0);
    assert.equal(stats.compact.writing,2);
    assert.equal(stats.compact.code,1);
    assert.equal(stats.autoCompactCode,false);
});
test('one-way Show more is never replayed after remount; code is independently opt-in', async t => {
    const p = await pageFor(t);
    await compactFixture(p,{autoCompactCode:true});
    await p.evaluate(() => {
        addCompact('oneway','ow1',{open:false,oneWay:true});
        addCompact('code','cc1',{kind:'code'});
        addCompact('copyonly','co1',{kind:'code',noToggle:true});
    });
    await start(p);
    await compactExpanded(p,'code',false);
    await p.locator(compactSelector('oneway')).click();
    assert.equal(await p.locator('[data-turn-key="oneway"] [contenteditable="true"]').count(),1);
    await p.evaluate(() => {
        document.querySelector('[data-turn-key="oneway"]').remove();
        addCompact('oneway','ow2',{open:false,oneWay:true});
    });
    await p.waitForTimeout(600);
    await compactExpanded(p,'oneway',false);
    assert.equal(await p.locator(compactSelector('oneway')).getAttribute('data-clicks'),'0');
    assert.equal(await p.locator('[data-action="copy"][data-clicks="0"]').count(),3);
    assert.equal(await p.locator('[aria-haspopup="menu"][data-clicks="0"]').count(),2);
    await p.evaluate(() => ChatGPTDOMOptimizer.collapseAnalyses());
    await compactExpanded(p,'oneway',false);
});


// Sanitized structural fixture based on the November 27 DOM snapshot.
// The outer header and its activity body are in different sibling rows.
// No conversation content or generated React IDs are copied.
async function nestedActivityFixture(page, id='activity', hidden=false) {
    await page.evaluate(({id,hidden}) => {
        const turn = document.createElement('div');
        turn.dataset.turnKey = id;
        turn.hidden = hidden;
        turn.innerHTML = '<div data-content-search-turn-key="message-' + id + '"><div data-talvt-turn-state="complete"><div data-spacing="activity"><div><span hidden data-chatgpt-agent-turn-start></span><div><div><div class="row"><div class="group/activity-header"><span>Icon</span><button aria-expanded="true" aria-labelledby="outer-' + id + '"></button><span id="outer-' + id + '">Activity</span></div></div><div class="row-body"><div data-spacing="activity"><div><div class="group/activity-header"><button aria-expanded="true" aria-labelledby="inner-' + id + '"></button><span id="inner-' + id + '"><span aria-live="polite">Analysis</span></span></div><div class="overflow-hidden motion-reduce:aria-hidden:h-0!" style="height:auto"><div style="height:600px">Body</div></div></div></div></div></div></div></div></div></div></div>';
        const outer = turn.querySelector('button[aria-labelledby="outer-' + id + '"]');
        const inner = turn.querySelector('button[aria-labelledby="inner-' + id + '"]');
        window.activityOrder ||= [];
        outer.addEventListener('click', () => {
            window.activityOrder.push('outer');
            const open = outer.getAttribute('aria-expanded') !== 'true';
            outer.setAttribute('aria-expanded',String(open));
            turn.querySelector('.row-body').hidden = !open;
        });
        inner.addEventListener('click', () => {
            window.activityOrder.push('inner');
            inner.setAttribute('aria-expanded',String(inner.getAttribute('aria-expanded') !== 'true'));
        });
        document.querySelector('[data-thread-find-target="conversation"]').append(turn);
    },{id,hidden});
}
test('real row-wrapped outer header and nested analysis close in inner-first order', async t => {
    const p = await pageFor(t);
    await nestedActivityFixture(p);
    await start(p);
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="outer-activity"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await p.locator('[aria-labelledby="inner-activity"]').getAttribute('aria-expanded'),'false');
    assert.deepEqual(await p.evaluate(() => window.activityOrder),['inner','outer']);
    const diagnostic = await p.evaluate(() => ChatGPTDOMOptimizer.diagnose());
    assert.equal(diagnostic.recognized,2);
    assert.equal(diagnostic.open,0);
});
test('visibility transition reconciles reused activity without new turn nodes', async t => {
    const p = await pageFor(t);
    await nestedActivityFixture(p,'reused',true);
    await start(p);
    await p.waitForTimeout(450);
    assert.equal(await p.locator('[aria-labelledby="outer-reused"]').getAttribute('aria-expanded'),'true');
    await p.evaluate(() => document.querySelector('[data-turn-key="reused"]').hidden = false);
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="outer-reused"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await p.locator('[aria-labelledby="inner-reused"]').getAttribute('aria-expanded'),'false');
});
test('full Optimize clears remembered opens for unmounted reasoning in this route', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => makeTurn('remembered','initial'));
    await start(p);
    await expanded(p,'remembered',false);
    await p.locator(selector('remembered')).click();
    await expanded(p,'remembered',true);
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => ChatGPTDOMOptimizer.diagnose().manualOpen),1);
    await p.evaluate(() => {
        document.querySelector('[data-turn-key="remembered"]').remove();
        ChatGPTDOMOptimizer.optimize();
        makeTurn('remembered','remount');
    });
    await expanded(p,'remembered',false);
    assert.equal(await p.evaluate(() => ChatGPTDOMOptimizer.diagnose().manualOpen),0);
});


test('real activity body stays visually closed across repeated remounts without new native clicks', async t => {
    const p = await pageFor(t);
    await nestedActivityFixture(p,'stable');
    await start(p);
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="outer-stable"]').getAttribute('aria-expanded') === 'false');
    assert.deepEqual(await p.evaluate(() => window.activityOrder),['inner','outer']);
    for (let i = 0; i < 5; i++) {
        await p.evaluate(() => document.querySelector('[data-turn-key="stable"]').remove());
        await nestedActivityFixture(p,'stable');
        const measurements = await p.evaluate(() => {
            const turn = document.querySelector('[data-turn-key="stable"]');
            return {
                outer: getComputedStyle(turn.querySelector('.row-body')).display,
                inner: getComputedStyle(turn.querySelector('.overflow-hidden')).display,
                height: turn.querySelector('.row-body').getBoundingClientRect().height
            };
        });
        assert.deepEqual(measurements,{outer:'none',inner:'none',height:0});
        await p.waitForTimeout(180);
    }
    await p.waitForTimeout(3200);
    assert.deepEqual(await p.evaluate(() => window.activityOrder),['inner','outer']);
    const d = await p.evaluate(() => ChatGPTDOMOptimizer.diagnose());
    assert.equal(d.activityGuardStylesReady,true);
    assert.equal(d.activityGuardActive,true);
    assert.equal(d.open,0);
    assert.equal(d.nativeOpenButLocked,2);
    assert.equal(d.onceClosedKeys,2);
    await p.locator('[aria-labelledby="outer-stable"]').click();
    assert.notEqual(await p.locator('.row-body').evaluate(el => getComputedStyle(el).display),'none');
    assert.deepEqual(await p.evaluate(() => window.activityOrder),['inner','outer']);
    await p.locator('[aria-labelledby="outer-stable"]').click();
    assert.equal(await p.locator('.row-body').evaluate(el => getComputedStyle(el).display),'none');
    assert.deepEqual(await p.evaluate(() => window.activityOrder),['inner','outer','outer']);
    await p.evaluate(() => ChatGPTDOMOptimizer.pause());
    assert.equal(await p.locator('[data-cgpt-lco-activity-lock]').count(),0);
    await p.evaluate(() => ChatGPTDOMOptimizer.resume());
    assert.equal(await p.locator('[data-cgpt-lco-activity-lock]').count(),1);
    await p.evaluate(() => ChatGPTDOMOptimizer.destroy());
    assert.equal(await p.locator('[data-cgpt-lco-activity-lock], [data-cgpt-lco-manual-open]').count(),0);
});


test('activity guard selectors are accepted by CSSOM and exclude user content', async t => {
    const p = await pageFor(t);
    await nestedActivityFixture(p,'css');
    await p.evaluate(() => {
        const user = document.querySelector('[data-turn-key="css"]').cloneNode(true);
        user.dataset.turnKey = 'user-css';
        user.setAttribute('data-message-author-role','user');
        for (const el of user.querySelectorAll('[id]')) el.id += '-user';
        for (const el of user.querySelectorAll('[aria-labelledby]')) {
            el.setAttribute('aria-labelledby',el.getAttribute('aria-labelledby') + '-user');
        }
        document.querySelector('[data-thread-find-target="conversation"]').append(user);
    });
    await start(p);
    const r = await p.evaluate(() => {
        const sheet = document.querySelector('#cgpt-lco-style').sheet;
        const rules = Array.from(sheet.cssRules).filter(rule => rule.selectorText?.includes('[data-cgpt-lco-activity-lock='));
        const bodies = [...document.querySelectorAll('[data-turn-key="user-css"] .row-body, [data-turn-key="user-css"] .overflow-hidden')];
        return {count:rules.length, supported:rules.every(rule => CSS.supports('selector(' + rule.selectorText + ')')), userDisplays:bodies.map(el => getComputedStyle(el).display), diagnostic:ChatGPTDOMOptimizer.diagnose()};
    });
    assert.equal(r.count,2);
    assert.equal(r.supported,true);
    assert.deepEqual(r.userDisplays,['block','block']);
    assert.equal(r.diagnostic.activityGuardStylesReady,true);
    assert.equal(r.diagnostic.activityGuardActive,true);
    await p.evaluate(() => {
        const sheet = document.querySelector('#cgpt-lco-style').sheet;
        const idx = Array.from(sheet.cssRules).findIndex(rule => rule.selectorText?.includes('[data-cgpt-lco-activity-lock='));
        sheet.deleteRule(idx);
    });
    await p.waitForFunction(() => !ChatGPTDOMOptimizer.diagnose().activityGuardActive);
    assert.equal(await p.evaluate(() => ChatGPTDOMOptimizer.diagnose().activityGuardStylesReady),false);
});


test('active nested activities close immediately; manual opens survive streaming and completion', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend','<button data-testid="stop-button"></button>');
        makeTurn('previous','prev');
        const turn = document.createElement('div');
        turn.dataset.turnKey = 'multi-phase';
        turn.innerHTML = '<div data-talvt-turn-state="in_progress"><div data-spacing="activity"></div></div>';
        const stack = turn.querySelector('[data-spacing="activity"]');
        window.addActivityPhase = id => {
            const row = document.createElement('div');
            row.innerHTML = '<span hidden data-chatgpt-agent-turn-start></span><div data-spacing="item"><div><div class="group/activity-header"><button aria-expanded="true" aria-labelledby="' + id + '"></button><span id="' + id + '"><span aria-live="polite">Activity</span></span></div><div class="overflow-hidden motion-reduce:aria-hidden:h-0!" style="height:auto">Body</div></div></div>';
            const button = row.querySelector('button');
            button.dataset.clicks = '0';
            button.addEventListener('click', () => {
                button.dataset.clicks = String(Number(button.dataset.clicks) + 1);
                const open = button.getAttribute('aria-expanded') !== 'true';
                button.setAttribute('aria-expanded', String(open));
                button.parentElement.nextElementSibling.style.display = open ? '' : 'none';
            });
            stack.append(row);
        };
        window.appendAssistantPhase = () => {
            const row = document.createElement('div');
            row.innerHTML = '<div data-chatgpt-assistant-response>Partial answer</div>';
            stack.append(row);
        };
        addActivityPhase('earlier');
        document.querySelector('[data-thread-find-target="conversation"]').append(turn);
    });
    await start(p);
    await p.waitForTimeout(450);
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="earlier"]').getAttribute('aria-expanded') === 'false');
    await p.evaluate(() => {
        appendAssistantPhase();
        addActivityPhase('current');
        document.querySelector('[data-turn-key="multi-phase"] [data-spacing="activity"]').insertAdjacentHTML('beforeend','<div><span data-response-starting role="status">Pending</span></div>');
    });
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="earlier"]').getAttribute('aria-expanded') === 'false');
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="current"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await p.locator('[aria-labelledby="prev"]').getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('[aria-labelledby="earlier"]').getAttribute('data-clicks'),'1');
    await p.locator('[aria-labelledby="earlier"]').click();
    await p.waitForTimeout(400);
    assert.equal(await p.locator('[aria-labelledby="earlier"]').getAttribute('aria-expanded'),'true');
    await p.evaluate(() => {
        document.querySelector('[aria-labelledby="earlier"]').parentElement.nextElementSibling.append(document.createElement('p'));
        addActivityPhase('new-live');
    });
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="new-live"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await p.locator('[aria-labelledby="earlier"]').getAttribute('aria-expanded'),'true');
    await p.evaluate(() => {
        document.querySelector('[data-testid="stop-button"]').remove();
        document.querySelector('[data-response-starting]').remove();
        document.querySelector('[data-turn-key="multi-phase"] [data-talvt-turn-state]').setAttribute('data-talvt-turn-state','complete');
    });
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="current"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await p.locator('[aria-labelledby="earlier"]').getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('[aria-labelledby="earlier"]').evaluate(button => getComputedStyle(button.parentElement.nextElementSibling).display),'block');
});

test('live mixed outer activity never hides partial answers; nested analysis remains collapsible', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend','<button data-testid="stop-button"></button>');
        const turn = document.createElement('div');
        turn.dataset.turnKey = 'mixed-live';
        turn.innerHTML = '<div data-talvt-turn-state="in_progress"><div data-spacing="activity"><div><span hidden data-chatgpt-agent-turn-start></span><div><div><div class="row"><div class="group/activity-header"><button aria-expanded="true" aria-labelledby="mixed-outer"></button><span id="mixed-outer"><span data-response-starting>Thinking</span></span></div></div><div class="row-body"><div data-spacing="item"><div><div data-chatgpt-assistant-response>Visible partial answer</div></div><div><div class="group/activity-header"><button aria-expanded="true" aria-labelledby="mixed-inner"></button><span id="mixed-inner">Activity</span></div><div class="overflow-hidden motion-reduce:aria-hidden:h-0!" style="height:auto">Analysis</div></div></div></div></div></div></div></div></div>';
        for (const button of turn.querySelectorAll('button')) {
            button.dataset.clicks = '0';
            button.addEventListener('click', () => {
                button.dataset.clicks = String(Number(button.dataset.clicks) + 1);
                const open = button.getAttribute('aria-expanded') !== 'true';
                button.setAttribute('aria-expanded', String(open));
                const body = button.parentElement.nextElementSibling || button.parentElement.parentElement.nextElementSibling;
                if (body) body.style.display = open ? '' : 'none';
            });
        }
        document.querySelector('[data-thread-find-target="conversation"]').append(turn);
    });
    await start(p);
    const outer = p.locator('[aria-labelledby="mixed-outer"]');
    const inner = p.locator('[aria-labelledby="mixed-inner"]');
    await p.waitForFunction(() => document.querySelector('[aria-labelledby="mixed-inner"]').getAttribute('aria-expanded') === 'false');
    assert.equal(await outer.getAttribute('data-clicks'),'0');
    assert.equal(await p.locator('[data-chatgpt-assistant-response]').isVisible(),true);
    await inner.click();
    await p.waitForTimeout(500);
    assert.equal(await inner.getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('.overflow-hidden').isVisible(),true);
    await p.evaluate(() => ChatGPTDOMOptimizer.collapseAnalyses());
    assert.equal(await inner.getAttribute('aria-expanded'),'false');
    assert.equal(await outer.getAttribute('data-clicks'),'0');
    assert.equal(await p.locator('[data-chatgpt-assistant-response]').isVisible(),true);
});

test('floating panel docks at the right edge, opens on hover/focus and follows the theme', async t => {
    const p = await pageFor(t);
    await p.evaluate(() => {
        const config = JSON.parse(localStorage.getItem('cgpt-lco:config:v2'));
        config.showPanel = true;
        config.panelCollapsed = false;
        localStorage.setItem('cgpt-lco:config:v2', JSON.stringify(config));
    });
    await start(p);
    await p.waitForFunction(() => document.querySelector('#cgpt-lco-panel-host')?.shadowRoot?.querySelector('.dock'));
    await p.waitForTimeout(300);
    const panel = () => p.evaluate(() => {
        const host = document.querySelector('#cgpt-lco-panel-host');
        const root = host.shadowRoot;
        const dock = root.querySelector('.dock');
        const matrix = getComputedStyle(dock).transform;
        const tx = matrix === 'none' ? 0 : Number(matrix.match(/matrix\(([^)]+)\)/)?.[1].split(',')[4]);
        return {
            right: getComputedStyle(host).right,
            bottom: getComputedStyle(host).bottom,
            title: root.querySelector('.title').textContent,
            feedbackOutsideDock: !dock.contains(root.querySelector('.feedback')),
            tx,
            theme: host.dataset.theme,
            themeDark: host.classList.contains('theme-dark'),
        };
    });
    let state = await panel();
    assert.equal(state.right,'0px');
    assert.equal(state.bottom,'192px');
    assert.equal(state.title,'');
    assert.equal(state.feedbackOutsideDock,true);
    assert.ok(state.tx > 200, `expected docked panel to be slid off-screen, tx=${state.tx}`);

    await p.locator('.handle').hover();
    await p.waitForTimeout(600);
    state = await panel();
    assert.equal(state.tx,0);

    await p.mouse.move(10,10);
    await p.waitForTimeout(600);
    state = await panel();
    assert.ok(state.tx > 200, `expected panel to dock again after mouse leaves, tx=${state.tx}`);

    // Numeric settings stay editable under native virtualization.
    const numeric = await p.evaluate(() => {
        const root = document.querySelector('#cgpt-lco-panel-host').shadowRoot;
        return {
            keepDisabled: root.querySelector('.keep').disabled,
            stepDisabled: root.querySelector('.step').disabled,
            thresholdDisabled: root.querySelector('.threshold').disabled,
            keepTitle: root.querySelector('.keep').title.length > 0,
        };
    });
    assert.equal(numeric.keepDisabled,false);
    assert.equal(numeric.stepDisabled,false);
    assert.equal(numeric.thresholdDisabled,false);
    assert.equal(numeric.keepTitle,true);
    await p.evaluate(() => {
        document.querySelector('#cgpt-lco-panel-host').shadowRoot.querySelector('.keep').focus();
    });
    await p.waitForTimeout(500);
    state = await panel();
    assert.equal(state.tx,0);
    await p.evaluate(() => {
        const keep = document.querySelector('#cgpt-lco-panel-host').shadowRoot.querySelector('.keep');
        keep.value = '55';
        keep.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForFunction(() => ChatGPTDOMOptimizer.config().keepRecent === 55);

    await p.evaluate(() => {
        document.documentElement.classList.add('dark');
        ChatGPTDOMOptimizer.pause();
    });
    state = await panel();
    assert.equal(state.theme,'dark');
    assert.equal(state.themeDark,true);
});
