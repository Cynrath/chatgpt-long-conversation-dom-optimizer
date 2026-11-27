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
