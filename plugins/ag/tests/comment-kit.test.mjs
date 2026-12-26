// Checks on scripts/comment-kit.mjs: one copy bar per page, and the order of the copied lines; and on
// scripts/dictation.mjs: speaking into a page's fields.
// Run: node --test plugins/ag/tests
// The page checks run in headless Chrome or Edge over the DevTools protocol (no packages);
// without a browser they are skipped. CHROME_PATH picks the browser.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { injectCommentKit } from '../scripts/comment-kit.mjs'
import { injectDictation } from '../scripts/dictation.mjs'
import { addIdea, emptyList, renderIdeas, renderResearch } from '../scripts/ideas.mjs'
import { parsePlan, renderPlan } from '../scripts/plan-page.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const template = fs.readFileSync(path.join(root, 'templates', 'review', 'review.html'), 'utf8')
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(root, ...p), 'utf8'))
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-kit-test-'))
after(() => { try { fs.rmSync(work, { recursive: true, force: true }) } catch {} })

const count = (s, re) => (s.match(re) || []).length

// The review page as review-page.ps1 writes it: the data goes in place of /*REVIEW_DATA*/.
function reviewPage(data) {
  const json = JSON.stringify(data).replaceAll('</', '<\\/').replaceAll('<!--', '<\\u0021--')
  return template.replace('/*REVIEW_DATA*/', json)
}
const REVIEW = {
  id: 'kit-test', title: 'Kit test',
  items: [
    { title: 'First screen', look: ['the header'], copy: [{ where: 'Button', before: 'Go', after: 'Start' }] },
    { title: 'Second screen', look: ['the footer'] },
    { title: 'Links', answer: 'none', look: ['read this first'], note: 'For reference.' },
  ],
  questions: [{ q: 'Which colour?', options: ['A', 'B'] }],
}

test('the kit goes in once, between its markers, however often it runs', () => {
  const once = injectCommentKit('<html><body><main><h2>1 A</h2></main></body></html>')
  const twice = injectCommentKit(once, { header: 'Plan: x.md' })
  assert.equal(count(twice, /<!-- comment-kit -->/g), 1)
  assert.equal(count(twice, /<!-- \/comment-kit -->/g), 1)
  assert.match(twice, /window\.CMT_HEADER=window\.CMT_HEADER\|\|"Plan: x\.md"/)
})

test('the review, ideas, research and plan pages mark their dock as the one bar', () => {
  const { data, idea } = (() => { const d = emptyList('AgentsPlugin'); return { data: d, idea: addIdea(d, readJson('skills', 'idea', 'draft.example.json'), '2026-11-15') } })()
  const plan = parsePlan(fs.readFileSync(path.join(root, 'skills', 'plan', 'plan.example.md'), 'utf8'), 'plan.md')
  const pages = {
    review: reviewPage(REVIEW),
    ideas: renderIdeas(data, {}),
    research: renderResearch(readJson('skills', 'idea-research', 'research.example.json'), idea, 'Test'),
    plan: renderPlan(plan, { rel: 'plans/x/plan.md', generated: '2026-11-15' }),
  }
  for (const [name, html] of Object.entries(pages)) {
    const withKit = injectCommentKit(html)
    assert.equal(count(withKit, /class="dock" data-cmt-bar/g), 1, name + ': one marked dock')
    assert.equal(count(withKit, /<!-- dictation -->/g), 1, name + ': dictation once')
    if (name !== 'review') assert.equal(count(html, /<!-- dictation -->/g), 1, name + ': dictation without the kit too')
    assert.equal(count(withKit, /id="copy"[^>]*data-cmt-copy/g), 1, name + ': the copy button is marked')
    assert.match(withKit, /window\.CMT_EXTRA\s*=/, name + ': the page gives its own lines')
    assert.match(withKit, /if ?\(window\.CMT\) ?return/, name + ': the page leaves the copy to the kit')
  }
})

// ---- a small DevTools-protocol driver, no packages ----

function findBrowser() {
  const c = [process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  return c.find((p) => p && fs.existsSync(p)) || null
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function launch(exe) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-kit-browser-'))
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const wsUrl = await new Promise((res, rej) => {
    let buf = ''
    const t = setTimeout(() => rej(new Error('the browser gave no DevTools address')), 30000)
    proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]) } })
    proc.on('exit', () => rej(new Error('the browser exited')))
  })
  const port = new URL(wsUrl).port
  let target
  for (let i = 0; i < 50 && !target; i++) {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page')
    if (!target) await sleep(100)
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result) }
  }
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) })
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  const open = async (name, html, width = 1440) => {
    const file = path.join(work, name)
    fs.writeFileSync(file, html)
    const url = pathToFileURL(file).href
    // A headless window has no focus, and then a page gets no focus events.
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
    const load = async () => {
      for (let i = 0; i < 200; i++) {
        try { if (await evaluate(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'&&!!window.CMT`)) return } catch {}
        await sleep(50)
      }
      throw new Error('the page did not load: ' + name)
    }
    // file:// pages share one localStorage: start each page with nothing saved.
    await send('Page.navigate', { url })
    await load()
    await evaluate('localStorage.clear();true')
    await send('Page.navigate', { url: 'about:blank' })
    await send('Page.navigate', { url })
    await load()
  }
  const close = () => { try { ws.close() } catch {} proc.kill(); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }) } catch {} }, 500) }
  return { evaluate, open, close }
}

// In the page: how many fixed or sticky bars hold a copy button; a clipboard that records.
const PROBE = `window.__bars=()=>[...document.querySelectorAll('body *')].filter((e)=>{const p=getComputedStyle(e).position;
  return (p==='fixed'||p==='sticky')&&[...e.querySelectorAll('button')].some((b)=>/copy/i.test(b.textContent))}).length;
window.__nbars=0;window.__copied=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:(t)=>{window.__copied.push(t);return Promise.resolve()}}});
window.__type=(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))};
window.__kit=(id)=>document.querySelector('.cmt-box textarea[aria-label="Comment on '+id+'"]');
window.__copy=async()=>{window.__nbars=__bars();window.__text=window.CMT.text();(document.querySelector('[data-cmt-bar] [data-cmt-copy]')||document.querySelector('[data-cmt-bar] button')).click();await new Promise((r)=>setTimeout(r,80));return window.__copied};true`

const exe = findBrowser()
let browser
const getBrowser = async () => (browser ||= await launch(exe))
after(() => browser?.close())

test('a review page with the kit has one bar; Copy answer gives the answers, then the comments', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const b = await getBrowser()
  for (const width of [1440, 390]) {
    await b.open(`review-${width}.html`, injectCommentKit(reviewPage(REVIEW)), width)
    const r = await b.evaluate(`(async()=>{${PROBE}
      const own=document.querySelectorAll('section.item .cmt-box').length-document.querySelectorAll('#i .cmt-box').length;
      document.querySelector('#i1 .choice.ok').click();
      __type(document.querySelector('#i2 .ans textarea'),'bigger text');
      document.querySelector('#i3 .choice[data-v="B"]').click();
      __type(__kit('info1'),'add the docs link');
      const copied=await __copy();
      return {bars:__nbars,text:__text,kitBars:document.querySelectorAll('.cmt-bar').length,own,copied,
        preview:document.querySelector('#answer').textContent,count:document.querySelector('#count').textContent,
        label:document.querySelector('#copy').textContent}})()`)
    assert.equal(r.bars, 1, width + ': one bar')
    assert.equal(r.kitBars, 0, width + ': no kit bar')
    assert.equal(r.own, 0, width + ': items with their own note field get no kit box')
    const want = '1 ok\n2: bigger text\n3 B\ninfo1: add the docs link (on "Links")'
    assert.deepEqual(r.copied, ['Kit test\n' + want], width + ': one clipboard write, the title, the answers, then the comments')
    assert.equal(r.preview, want, width + ': the dock shows the comments too')
    assert.match(r.count, /3 of 3 answered · 1 comment$/)
    assert.equal(r.label, 'Copied ✓')
  }
})

// The 1.15.0 review template (an unmarked dock, its own copy handler), from git history.
function oldTemplate() {
  try { return execFileSync('git', ['show', 'cb32d9e:plugins/ag/templates/review/review.html'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return null }
}
const old = oldTemplate()

test('a 1.15.0 review page with an unmarked dock: the kit uses the dock, one bar, one clipboard write', { skip: (!exe && 'no Chrome or Edge') || (!old && 'no git history') }, async () => {
  const b = await getBrowser()
  assert.doesNotMatch(old, /data-cmt-bar|window\.CMT/)
  const json = JSON.stringify(REVIEW).replaceAll('</', '<\\/').replaceAll('<!--', '<\\u0021--')
  await b.open('old-review.html', injectCommentKit(old.replace('/*REVIEW_DATA*/', json)))
  const r = await b.evaluate(`(async()=>{${PROBE}
    document.querySelector('#i1 .choice.ok').click();
    const box=document.querySelector('.cmt-box textarea');
    __type(box,'note');
    const copied=await __copy();
    return {bars:__nbars,kitBars:document.querySelectorAll('.cmt-bar').length,copied,id:box.getAttribute('aria-label').replace('Comment on ','')}})()`)
  assert.equal(r.bars, 1)
  assert.equal(r.kitBars, 0)
  assert.equal(r.copied.length, 1, 'one clipboard write')
  const lines = r.copied[0].split('\n')
  assert.deepEqual(lines.slice(0, 2), ['Page: Kit test', '1 ok'])
  assert.match(lines[2], new RegExp('^' + r.id.replace(/[.+]/g, '\\$&') + ': note \\(on '))
  assert.equal(lines.length, 3)
})

test('the research page: one bar; the decision, then the comments', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const b = await getBrowser()
  const d = emptyList('AgentsPlugin')
  const idea = addIdea(d, readJson('skills', 'idea', 'draft.example.json'), '2026-11-15')
  await b.open('research.html', injectCommentKit(renderResearch(readJson('skills', 'idea-research', 'research.example.json'), idea, 'Test')))
  const r = await b.evaluate(`(async()=>{${PROBE}
    const own=document.querySelectorAll('#decide .cmt-box').length;
    document.querySelector('[data-pick="decision"][data-v="go"]').click();
    __type(__kit('value'),'good point');
    const copied=await __copy();
    return {bars:__nbars,text:__text,kitBars:document.querySelectorAll('.cmt-bar').length,own,copied,title:document.title,preview:document.querySelector('#out').textContent}})()`)
  assert.equal(r.bars, 1)
  assert.equal(r.kitBars, 0)
  assert.equal(r.own, 0, 'Decide has its own fields')
  const want = `${idea.id} decision go\nvalue: good point (on "How it brings value")`
  assert.deepEqual(r.copied, [r.title + '\n' + want], 'the title first')
  assert.equal(r.preview, r.title + '\n' + want, 'the preview is what Copy answer gives')
})

test('the ideas and plan pages: one bar, no second box on cards and steps, the plan line first', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const b = await getBrowser()
  const d = emptyList('AgentsPlugin')
  const idea = addIdea(d, readJson('skills', 'idea', 'draft.example.json'), '2026-11-15')
  await b.open('ideas.html', injectCommentKit(renderIdeas(d, {})))
  let r = await b.evaluate(`(async()=>{${PROBE}
    __type(document.querySelector('textarea[data-note="${idea.id}"]'),'more');
    const copied=await __copy();
    return {bars:__nbars,text:__text,boxes:document.querySelectorAll('article .cmt-box').length,copied,title:document.title}})()`)
  assert.equal(r.bars, 1)
  assert.equal(r.boxes, 0)
  assert.deepEqual(r.copied, [r.title + `\n${idea.id}: more`], 'the title first')

  const plan = parsePlan(fs.readFileSync(path.join(root, 'skills', 'plan', 'plan.example.md'), 'utf8'), 'plan.md')
  await b.open('plan.html', injectCommentKit(renderPlan(plan, { rel: 'plans/x/plan.md', generated: '2026-11-15' })))
  r = await b.evaluate(`(async()=>{${PROBE}
    document.querySelector('[data-pick="PLAN"][data-v="ok"]').click();
    const p=window.CMT.points[0];if(p)__type(__kit(p.id),'intro note');
    const copied=await __copy();
    return {bars:__nbars,text:__text,boxes:document.querySelectorAll('section.card .cmt-box').length,copied,first:p&&p.id}})()`)
  assert.equal(r.bars, 1)
  assert.equal(r.boxes, 0, 'steps and sections keep their own Comment box')
  const lines = r.copied[0].split('\n')
  assert.equal(r.copied.length, 1)
  assert.deepEqual(lines.slice(0, 2), ['Plan: plans/x/plan.md', 'PLAN ok'])
  if (r.first) assert.match(lines[2], new RegExp('^' + r.first.replace(/[.+]/g, '\\$&') + ': intro note'))
})

// Stands in for the browser's speech recognition: __say(words, final) speaks, __end() ends the run.
const SPEECH = `<script>window.__runs=[];window.SpeechRecognition=class{constructor(){this.res=[];__runs.push(this)}
start(){this.going=true}stop(){this.end()}abort(){this.end()}end(){if(this.going){this.going=false;this.onend&&this.onend()}}
say(t,final){const at=this.res.length&&!this.res.at(-1).isFinal?this.res.length-1:this.res.length;this.res[at]=Object.assign([{transcript:t}],{isFinal:!!final});this.onresult({results:this.res})}
fail(error){this.onerror({error});this.end()}};
window.__say=(t,f)=>__runs.at(-1).say(t,f);</script>`

test('dictation: the words show in the field you are in, are kept as typed ones, and stop with the field', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const b = await getBrowser()
  await b.open('dictate.html', injectCommentKit(reviewPage(REVIEW).replace('<head>', '<head>' + SPEECH)))
  const r = await b.evaluate(`(async()=>{${PROBE}
    const mic=()=>document.querySelector('.dct'),wait=(ms)=>new Promise((r)=>setTimeout(r,ms)),o={};
    o.before=!mic();
    const f=document.querySelector('#i2 .ans textarea');f.focus();
    o.shown=!mic().hidden;o.label=mic().getAttribute('aria-label');
    const a=f.getBoundingClientRect(),m=mic().getBoundingClientRect();o.inside=m.right<=a.right&&m.left>a.left&&m.top>=a.top&&m.bottom<=a.bottom;
    mic().click();o.on=mic().getAttribute('aria-pressed');o.lang=__runs[0].lang;
    __say('make it',false);o.live=f.value;
    __say('make the title bigger',true);__say(' and the picture',true);o.first=f.value;
    __runs.at(-1).end();o.goesOn=__runs.length===2&&__runs[1].going;
    __say('please',true);o.second=f.value;
    f.setSelectionRange(0,0);__type(f,'Yes. '+f.value);f.setSelectionRange(5,5);f.dispatchEvent(new Event('input',{bubbles:true}));
    __say('really',true);o.typed=f.value;
    const g=document.querySelector('#i1 .ans textarea');g.focus();o.stopped=!__runs.some((x)=>x.going);o.off=mic().getAttribute('aria-pressed');
    mic().click();__runs.at(-1).fail('not-allowed');o.tip=document.querySelector('.dct-tip').textContent;o.offAgain=mic().getAttribute('aria-pressed');
    g.blur();await wait(250);o.hidden=mic().hidden;
    o.copied=await __copy();return o})()`)
  assert.ok(r.before && r.shown && r.inside, 'the microphone shows inside the field with the focus only')
  assert.equal(r.label, 'Dictate (Alt+M)')
  assert.equal(r.on, 'true')
  assert.match(r.lang, /^en/)
  assert.equal(r.live, 'Make it', 'words show while speaking')
  assert.equal(r.first, 'Make the title bigger and the picture')
  assert.ok(r.goesOn, 'goes on when the browser ends a run by itself')
  assert.equal(r.second, 'Make the title bigger and the picture please')
  assert.equal(r.typed, 'Yes. Really Make the title bigger and the picture please', 'typed text stays; new words go in at the cursor')
  assert.ok(r.stopped && r.off === 'false', 'another field ends the run')
  assert.match(r.tip, /microphone is blocked/)
  assert.equal(r.offAgain, 'false')
  assert.ok(r.hidden, 'gone when no field has the focus')
  assert.deepEqual(r.copied, ['Kit test\n2: Yes. Really Make the title bigger and the picture please'], 'Copy answer has the words')
})

test('dictation: one copy however often it runs; none where the browser has no speech recognition', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const plain = '<!doctype html><html lang="en"><head><title>P</title></head><body><textarea></textarea></body></html>'
  assert.equal(count(injectDictation(injectDictation(plain)), /<!-- dictation -->/g), 1)
  const b = await getBrowser()
  const none = '<script>window.CMT={};window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined</script>'
  await b.open('no-speech.html', injectDictation(plain.replace('<head>', '<head>' + none)))
  assert.equal(await b.evaluate(`document.querySelector('textarea').focus();!document.querySelector('.dct')`), true)
})

test('a page with no dock keeps the kit\'s own bar', { skip: !exe && 'no Chrome or Edge' }, async () => {
  const b = await getBrowser()
  await b.open('plain.html', injectCommentKit('<!doctype html><html><head><title>Plain</title></head><body><main><h2>1 Intro</h2><ul><li>first</li></ul></main></body></html>'))
  const r = await b.evaluate(`(async()=>{${PROBE}
    __type(__kit('1a'),'why');
    const copied=await __copy();
    return {bars:__nbars,text:__text,kitBars:document.querySelectorAll('.cmt-bar').length,copied}})()`)
  assert.equal(r.bars, 1)
  assert.equal(r.kitBars, 1)
  assert.deepEqual(r.copied, ['Page: Plain\n1a: why (on "first")'])
})
