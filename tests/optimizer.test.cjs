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
test('native remount restores closed and manually opened states independently of React IDs', async t => {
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
    await expanded(p,'one',true);
    await expanded(p,'one',false,1);
    assert.equal(await p.locator('[aria-labelledby="unrelated-r2"]').getAttribute('aria-expanded'),'true');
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
    await compactExpanded(p,'writing',true);
    await p.evaluate(() => ChatGPTDOMOptimizer.optimize());
    await compactExpanded(p,'writing',false);
    assert.equal(await p.locator(compactSelector('user')).getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator(compactSelector('editing')).getAttribute('aria-expanded'),'true');
    const stats = await p.evaluate(() => ChatGPTDOMOptimizer.stats());
    assert.equal(stats.version,'0.8.1');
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
