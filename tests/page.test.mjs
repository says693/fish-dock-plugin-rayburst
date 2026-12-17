import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { JSDOM } from 'jsdom'

const html = fs.readFileSync(new URL('../page.html', import.meta.url), 'utf8')
const bridge = fs.readFileSync(new URL('../sdk/browser/bridge.js', import.meta.url), 'utf8')
const utils = fs.readFileSync(new URL('../page-utils.js', import.meta.url), 'utf8')
const script = fs.readFileSync(new URL('../page.js', import.meta.url), 'utf8')
const gid = letter => letter.repeat(16)

function snapshot() {
  return {
    connected: true,
    fetchedAt: Date.now(),
    engine: { product: 'aria2-next', version: '1.37.0', rpcVersion: 4 },
    stat: { downloadSpeed: 2048, uploadSpeed: 128, numActive: 1, numWaiting: 1, numStopped: 1, numStoppedTotal: 1 },
    truncated: { waiting: false, stopped: false },
    tasks: [
      { gid: gid('a'), name: '系统镜像.iso', status: 'active', totalLength: 2048, completedLength: 1024, downloadSpeed: 2048, uploadSpeed: 0, connections: 4, dir: 'D:\\ISO', filePath: 'D:\\ISO\\系统镜像.iso' },
      { gid: gid('b'), name: '季度报告.pdf', status: 'paused', totalLength: 100, completedLength: 20, downloadSpeed: 0, uploadSpeed: 0, connections: 0, dir: 'D:\\Docs', filePath: '' },
      { gid: gid('c'), name: '旧文件.zip', status: 'complete', totalLength: 100, completedLength: 100, downloadSpeed: 0, uploadSpeed: 0, connections: 0, dir: 'D:\\Archive', filePath: 'D:\\Archive\\旧文件.zip' },
    ],
  }
}

async function waitFor(predicate, message = '页面状态未就绪') {
  for (let index = 0; index < 100; index += 1) {
    if (predicate()) return
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.fail(message)
}

async function fixture(t, mode = 'external') {
  const dom = new JSDOM(html, { url: 'http://atoll-plugin.localhost/' + 'a'.repeat(64) + '/page.html', runScripts: 'outside-only', pretendToBeVisual: true })
  const calls = []
  let followed = false
  let settings = { mode, port: 29100, pollMs: 10000, hasSecret: mode === 'external' }
  const atoll = {
    setLayout() {},
    theme: {
      current: () => null,
      onChange: () => () => {},
      follow(enabled = true) { followed = enabled !== false },
    },
    call: async (method, params) => {
      calls.push({ method, params })
      if (method === 'rayburst.settings') return settings
      if (method === 'rayburst.saveSettings') {
        settings = { ...settings, mode: params.mode, port: params.port ?? settings.port, pollMs: params.pollMs }
        return settings
      }
      if (method === 'rayburst.snapshot') return snapshot()
      if (method === 'rayburst.test') return { ok: true, product: 'aria2-next', version: '3.1.5' }
      if (method === 'rayburst.add') return { added: params.urls.length, failed: 0, results: params.urls.map((url, index) => ({ index, ok: true, gid: gid('d') })) }
      if (method === 'rayburst.pauseAll') return { ok: true }
      if (method === 'rayburst.resumeAll') return { resumed: 1, failed: 0, blocked: 0 }
      return { ok: true }
    },
  }
  Object.defineProperty(dom.window, 'Atoll', { value: atoll })
  dom.window.eval(utils)
  dom.window.eval(script)
  await waitFor(() => dom.window.document.querySelectorAll('.task').length === 3)
  assert.equal(followed, true)
  t.after(() => dom.window.close())
  return { dom, calls, document: dom.window.document }
}

test('页面渲染真实统计、任务与引擎信息，密钥不回显', async t => {
  const { document } = await fixture(t)
  assert.equal(document.getElementById('down-speed').textContent, '2.00 KB/s')
  assert.equal(document.querySelectorAll('.task').length, 3)
  assert.match(document.getElementById('engine-version').textContent, /aria2-next 1.37.0/)
  assert.equal(document.getElementById('secret').value, '')
  assert.match(document.getElementById('secret-state').textContent, /留空保持不变/)
})

test('状态筛选和文件名搜索只操作本地视图', async t => {
  const { document, calls } = await fixture(t)
  const before = calls.length
  document.getElementById('filter').value = 'waiting'
  document.getElementById('filter').dispatchEvent(new document.defaultView.Event('change'))
  assert.equal(document.querySelectorAll('.task').length, 1)
  assert.match(document.querySelector('.task h3').textContent, /季度报告/)
  document.getElementById('filter').value = 'all'
  document.getElementById('filter').dispatchEvent(new document.defaultView.Event('change'))
  document.getElementById('search').value = '旧文件'
  document.getElementById('search').dispatchEvent(new document.defaultView.Event('input'))
  assert.equal(document.querySelectorAll('.task').length, 1)
  assert.equal(calls.length, before)
})

test('移除任务必须二次确认，调用不包含删除文件参数', async t => {
  const { document, calls } = await fixture(t)
  const selector = `[data-gid="${gid('a')}"] [data-action="remove"]`
  document.querySelector(selector).click()
  assert.equal(calls.some(row => row.method === 'rayburst.action'), false)
  const confirm = document.querySelector(selector)
  assert.equal(confirm.textContent, '确认移除')
  confirm.click()
  await waitFor(() => calls.some(row => row.method === 'rayburst.action'))
  const action = calls.find(row => row.method === 'rayburst.action')
  assert.deepEqual(JSON.parse(JSON.stringify(action.params)), { gid: gid('a'), action: 'remove' })
  assert.equal(Object.hasOwn(action.params, 'deleteFiles'), false)
  await waitFor(() => document.getElementById('status').textContent.includes('文件未删除'))
})

test('添加下载发送逐行链接并在成功后清空表单', async t => {
  const { document, calls } = await fixture(t)
  document.getElementById('add-toggle').click()
  document.getElementById('add-submit').click()
  assert.equal(calls.some(row => row.method === 'rayburst.add'), false)
  document.getElementById('urls').value = 'https://example.com/a.zip\nhttps://example.com/b.zip'
  document.getElementById('add-submit').click()
  await waitFor(() => calls.some(row => row.method === 'rayburst.add'))
  const added = calls.find(row => row.method === 'rayburst.add')
  assert.deepEqual(JSON.parse(JSON.stringify(added.params.urls)), ['https://example.com/a.zip', 'https://example.com/b.zip'])
  await waitFor(() => document.getElementById('status').textContent === '已添加 2 个下载任务')
  assert.equal(document.getElementById('add-panel').hidden, true)
})

test('保存设置发送端口与刷新间隔，空密钥表示保留', async t => {
  const { document, calls } = await fixture(t)
  document.getElementById('settings-toggle').click()
  await waitFor(() => !document.getElementById('settings-panel').hidden)
  document.getElementById('port').value = '29102'
  document.getElementById('poll').value = '5000'
  document.getElementById('secret').value = ''
  document.getElementById('port').dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await waitFor(() => calls.some(row => row.method === 'rayburst.saveSettings'))
  const saved = calls.find(row => row.method === 'rayburst.saveSettings')
  assert.deepEqual(JSON.parse(JSON.stringify(saved.params)), { mode: 'external', port: 29102, pollMs: 5000, secret: '', clearSecret: false })
  assert.equal(document.getElementById('secret').value, '')
  await waitFor(() => document.getElementById('status').getAttribute('aria-busy') === 'false')
  assert.equal(document.getElementById('poll-label').textContent, '5')
})

test('内置模式隐藏 RPC 字段，保存时不发送端口或密钥', async t => {
  const { document, calls } = await fixture(t, 'bundled')
  assert.match(document.getElementById('engine-version').textContent, /内置引擎/)
  document.getElementById('settings-toggle').click()
  await waitFor(() => !document.getElementById('settings-panel').hidden)
  const external = document.getElementById('external-settings')
  assert.equal(external.hidden && external.disabled, true)
  const mode = document.getElementById('mode')
  mode.value = 'external'
  mode.dispatchEvent(new document.defaultView.Event('change'))
  assert.equal(external.hidden || external.disabled, false)
  mode.value = 'bundled'
  mode.dispatchEvent(new document.defaultView.Event('change'))
  document.getElementById('settings-save').click()
  await waitFor(() => calls.some(row => row.method === 'rayburst.saveSettings'))
  const { params } = calls.find(row => row.method === 'rayburst.saveSettings')
  assert.deepEqual(JSON.parse(JSON.stringify(params)), { mode: 'bundled', pollMs: 10000 })
  await waitFor(() => document.getElementById('status').getAttribute('aria-busy') === 'false')
})

test('打开设置后焦点进入输入框，不禁用整个页面', async t => {
  const { document } = await fixture(t)
  const toggle = document.getElementById('settings-toggle')
  toggle.focus()
  toggle.click()
  await waitFor(() => !document.getElementById('settings-panel').hidden)
  assert.equal(document.activeElement.id, 'mode')
  assert.equal(document.getElementById('filter').disabled, false)
})

test('移除确认可以通过 Escape 取消并恢复焦点', async t => {
  const { document, calls } = await fixture(t)
  const selector = `[data-gid="${gid('a')}"] [data-action="remove"]`
  document.querySelector(selector).focus()
  document.querySelector(selector).click()
  assert.equal(document.activeElement.textContent, '确认移除')
  document.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(document.activeElement.textContent, '移除')
  assert.equal(calls.some(row => row.method === 'rayburst.action'), false)
})

test('真实 Atoll 3.0 浏览器桥通过 atoll:* 消息完成握手、液态玻璃主题联动与业务调用', async t => {
  const ticket = 'b'.repeat(64)
  const dom = new JSDOM(html, { url: `http://atoll-plugin.localhost/${ticket}/page.html`, runScripts: 'outside-only', pretendToBeVisual: true })
  t.after(() => dom.window.close())
  const posted = []
  const reply = data => {
    dom.window.dispatchEvent(new dom.window.MessageEvent('message', { data, source: dom.window }))
  }
  dom.window.postMessage = msg => {
    posted.push(msg)
    if (msg?.type === 'atoll:ready') {
      queueMicrotask(() => reply({
        type: 'atoll:theme',
        ticket,
        mode: 'dark',
        dockMode: 'glass',
        colors: { '--dock-glass-card': 'rgba(28, 30, 42, 0.22)', '--dock-accent': '#5e9bff' },
        appearance: { glass: { enabled: true, cardOp: 22, cardBlur: 16 } },
      }))
    } else if (msg?.type === 'atoll:call') {
      const result = msg.method === 'rayburst.settings'
        ? { mode: 'bundled', port: 29100, pollMs: 10000, hasSecret: false }
        : msg.method === 'rayburst.snapshot'
          ? snapshot()
          : { ok: true }
      queueMicrotask(() => reply({ type: 'atoll:result', ticket, id: msg.id, result }))
    }
  }
  dom.window.eval(bridge)
  assert.equal(typeof dom.window.Atoll?.call, 'function')
  assert.equal(typeof dom.window.Atoll?.theme?.follow, 'function')
  assert.equal(dom.window.FishDock, undefined)
  dom.window.eval(utils)
  dom.window.eval(script)
  await waitFor(() => dom.window.document.querySelectorAll('.task').length === 3)
  assert.equal(posted.filter(msg => msg?.type === 'atoll:ready').length, 1)
  assert.equal(posted.some(msg => msg?.type === 'atoll:call' && msg.method === 'rayburst.snapshot'), true)
  assert.equal(dom.window.document.documentElement.dataset.dockTheme, 'dark')
  assert.equal(dom.window.document.documentElement.dataset.dockMode, 'glass')
  assert.equal(dom.window.document.documentElement.dataset.dockGlass, '1')
  assert.equal(dom.window.document.documentElement.style.getPropertyValue('--dock-glass-card-blur'), '16px')
  assert.ok(dom.window.document.querySelector('style[data-atoll-follow="1"]'))
})
