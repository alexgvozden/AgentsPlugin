// Checks on scripts/open-page.mjs: a page gets a lasting address on this computer, and nothing else is given out.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const work = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'ag-open-test-')))
process.env.AG_PAGES_HOME = path.join(work, 'home')
const { fileAt, register, serve } = await import('../scripts/open-page.mjs')
after(() => fs.rmSync(work, { recursive: true, force: true }))

const site = path.join(work, 'my pages')
fs.mkdirSync(path.join(site, 'pics'), { recursive: true })
fs.writeFileSync(path.join(site, 'a page.html'), '<p>hello</p>')
fs.writeFileSync(path.join(site, 'pics', 'x.png'), 'png')
fs.writeFileSync(path.join(site, '.env'), 'KEY=1')
fs.writeFileSync(path.join(site, 'notes.json'), '{}')
fs.writeFileSync(path.join(work, 'other.html'), 'not yours')

test('a page has the same address every time; pictures beside it work, other files do not', () => {
  const [first] = register([path.join(site, 'a page.html')])
  assert.deepEqual(register([path.join(site, 'a page.html')]), [first])
  assert.match(first, /^\/[\w-]{24}\/a%20page\.html$/)
  const base = first.slice(0, first.lastIndexOf('/'))
  assert.equal(fileAt(first), path.join(site, 'a page.html'))
  assert.equal(fileAt(`${base}/pics/x.png`), path.join(site, 'pics', 'x.png'))
  for (const no of ['/.env', '/notes.json', '/../other.html', '/%2e%2e/other.html', '/..%2fother.html', '/..%5cother.html', '/pics', '/', '', '/gone.html', '/%'])
    assert.equal(fileAt(base + no), null, no)
  assert.equal(fileAt('/000000000000000000000000/a%20page.html'), null, 'a guessed folder')
  assert.equal(fileAt('/__proto__/a.html'), null)
})

test('a page in a repository can use the pictures of the whole repository', () => {
  const repo = path.join(work, 'repo')
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true })
  execFileSync('git', ['init', '-q', repo])
  fs.writeFileSync(path.join(repo, 'docs', 'plan.html'), 'plan')
  fs.writeFileSync(path.join(repo, 'shot.png'), 'png')
  const [plan] = register([path.join(repo, 'docs', 'plan.html')])
  assert.match(plan, /^\/[\w-]{24}\/docs\/plan\.html$/)
  assert.equal(fileAt(plan.replace('docs/plan.html', 'shot.png')), path.join(repo, 'shot.png'))
})

test('the server answers this computer by its own name only', async () => {
  const server = serve(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { address, port } = server.address()
  assert.equal(address, '127.0.0.1')
  await new Promise((resolve) => server.close(resolve))

  const real = serve(port)
  await new Promise((resolve) => real.once('listening', resolve))
  const [page] = register([path.join(site, 'a page.html')])
  const get = (host, method = 'GET', at = page) => new Promise((resolve, reject) => {
    http.request({ host: '127.0.0.1', port, path: at, method, headers: { host } }, (response) => {
      let text = ''
      response.on('data', (part) => { text += part }).on('end', () => resolve({ status: response.statusCode, text, type: response.headers['content-type'], cors: response.headers['access-control-allow-origin'] }))
    }).on('error', reject).end()
  })
  assert.deepEqual(await get(`localhost:${port}`), { status: 200, text: '<p>hello</p>', type: 'text/html; charset=utf-8', cors: undefined })
  assert.equal((await get('evil.example')).status, 403, 'a website that points its name here')
  assert.equal((await get(`localhost:${port}`, 'POST')).status, 403)
  assert.equal((await get(`localhost:${port}`, 'GET', '/nope/x.html')).status, 404)
  real.close()
})
