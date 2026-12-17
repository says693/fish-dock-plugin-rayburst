import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { build } from '../scripts/build.mjs'
import { engine, verifyAsset } from '../scripts/prepare-engine.mjs'

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)))
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex')

test('发行包只包含声明资源，所有 SHA-256 与宿主契约一致', async () => {
  const metadata = await build()
  const bytes = fs.readFileSync(path.join(root, 'dist/rayburst.atoll-plugin'))
  assert.equal(digest(bytes), metadata.package.sha256)
  const files = unzipSync(bytes)
  const manifest = JSON.parse(Buffer.from(files['plugin.json']).toString('utf8'))
  assert.equal(manifest.schema, 1)
  assert.equal(manifest.hostApi, 1)
  assert.deepEqual(manifest.behaviors, { autostart: false })
  assert.equal(manifest.id, 'says693.rayburst')
  assert.deepEqual(manifest.capabilities, ['storage', 'network', 'services'])
  assert.deepEqual(Object.keys(files).sort(), ['plugin.json', ...Object.keys(manifest.files)].sort())
  for (const [name, expected] of Object.entries(manifest.files)) {
    assert.ok(files[name], `缺少 ${name}`)
    assert.equal(digest(files[name]), expected, `${name} 摘要不符`)
    assert.ok(files[name].length <= 128 * 1024 * 1024)
  }
  verifyAsset(files[engine.executable], engine.binary)
  verifyAsset(fs.readFileSync(path.join(root, 'dist', metadata.engineSource.file)), engine.source)
  assert.ok(files[engine.licenses], '安装包缺少内核许可')
  assert.ok(files['README.md'])
  assert.ok(files['LICENSE'])
  assert.ok(files['sdk/LICENSE.txt'])
  assert.ok(files['package.json'], 'npm 安装通道要求 package.json 出现在资源清单里')
  assert.equal(JSON.parse(Buffer.from(files['package.json']).toString('utf8')).version, manifest.version)
  assert.equal(Object.keys(files).some(name => name.includes('node_modules') || name.includes('tests/')), false)
  const html = Buffer.from(files['page.html']).toString('utf8')
  assert.equal(/(?:src|href)=["']https?:\/\//i.test(html), false)
  assert.equal(/<script(?![^>]*\bsrc=)/.test(html), false)
  assert.equal(/<script\b[^>]*\bsrc=["'][^"']*bridge\.js["']/i.test(html), false, 'page.html 不应重复加载宿主注入的 bridge.js')
  const pageJs = Buffer.from(files['page.js']).toString('utf8')
  assert.equal(/\bFishDock\b/.test(pageJs), false, 'page.js 不应保留 FishDock 引用')
  assert.match(pageJs, /\bAtoll\.call\(/)
  const bridgeJs = Buffer.from(files['sdk/browser/bridge.js']).toString('utf8')
  assert.match(bridgeJs, /Object\.defineProperty\(window,\s*'Atoll'/)
  assert.equal(/['"]fish:/.test(bridgeJs), false)
  const source = unzipSync(fs.readFileSync(path.join(root, 'dist/rayburst-atoll-plugin-source.zip')))
  assert.ok(source['tests/service.test.mjs'])
  assert.ok(source['scripts/build.mjs'])
  assert.equal(Object.keys(source).some(name => name.startsWith('node_modules/') || name.startsWith('dist/')), false)
})


test('npm 包名符合 Atoll 3.0 第三方插件发现规则', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'))
  assert.equal(packageJson.name, 'atoll-plugin-rayburst')
  assert.match(packageJson.name, /^(?:@[a-z0-9][a-z0-9._-]*\/)?atoll-plugin-[a-z0-9][a-z0-9._-]*$/)
  assert.equal(lock.name, packageJson.name)
  assert.equal(lock.packages[''].name, packageJson.name)
  assert.equal(lock.version, packageJson.version)
  assert.equal(lock.packages[''].version, packageJson.version)
})

test('npm 包可按发布形状被宿主商店发现', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(packageJson.private, undefined, 'private 包无法被宿主商店发现')
  assert.deepEqual(packageJson.os, ['win32'])
  assert.equal(packageJson.repository.url, 'git+https://github.com/says693/fish-dock-plugin-rayburst.git')
  assert.equal(packageJson.engines.node, '>=24.0.0')
  const covered = name => packageJson.files.some(entry => entry === name || (entry.endsWith('/') && name.startsWith(entry)))
  for (const name of ['plugin.json', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'backend.mjs', 'rayburst-service.mjs', 'bundled-engine.mjs', 'page.html', 'page.css', 'page.js', 'page-utils.js', 'sdk/node/plugin.mjs', 'sdk/browser/bridge.js', 'sdk/LICENSE.txt', engine.executable, engine.licenses]) {
    assert.ok(covered(name), `npm files 未覆盖 ${name}`)
  }
})
