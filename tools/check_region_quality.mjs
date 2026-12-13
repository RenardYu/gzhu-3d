// Read-only checks for the hand-maintained regional ledger. No image scoring.
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = new URL('../', import.meta.url)
const ledger = new URL('docs/REGION_QUALITY.md', root)
const text = await readFile(ledger, 'utf8')
const errors = []
const regions = new Set()
const index = new Set()
const owners = new Map()

// The two table formats start with “A01 名称” and “A01” respectively.
for (const [number, line] of text.split('\n').entries()) {
  if (!line.startsWith('|')) continue
  const cells = line.slice(1).replace(/\|\s*$/, '').split('|').map(cell => cell.trim())
  const code = cells[0].split(/\s+/)[0]
  if (!/^[A-Z]\d{2}$/.test(code)) continue
  const isIndex = cells[0] === code
  const group = isIndex ? index : regions
  const where = `REGION_QUALITY.md:${number + 1} ${code}`
  if (group.has(code)) errors.push(`${where} 重复区域`)
  group.add(code)
  if (cells.length !== (isIndex ? 3 : 10) || cells.some(cell => !cell)) {
    errors.push(`${where} 列数不符或存在空字段`)
  }
  if (!isIndex) continue
  for (const [, id] of (cells[1] ?? '').matchAll(/`([^`]+)`/g)) {
    if (owners.has(id)) errors.push(`${where} 导览点 ${id} 已归属 ${owners.get(id)}`)
    owners.set(id, code)
  }
}

for (const code of regions) if (!index.has(code)) errors.push(`${code} 缺复拍索引`)
for (const code of index) if (!regions.has(code)) errors.push(`${code} 缺质量记录`)

// Load the same registry as npm run geo without regenerating any files.
const server = await createServer({
  root: fileURLToPath(root), configFile: false, appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
try {
  const { BUILDING_REGISTRY } = await server.ssrLoadModule('/src/data/buildingRegistry.ts')
  const ids = new Set(BUILDING_REGISTRY.map(site => site.id))
  if (!ids.size || ids.size !== BUILDING_REGISTRY.length) errors.push('导览登记表为空或存在重复 ID')
  for (const id of ids) if (!owners.has(id)) errors.push(`${id} 未归入台账`)
  for (const [id, code] of owners) if (!ids.has(id)) errors.push(`${code} 未知导览点 ${id}`)
} finally {
  await server.close()
}

const links = new Set(Array.from(text.matchAll(/\]\(([^)]+)\)/g), match => match[1]))
for (const link of links) {
  if (/^https?:/.test(link)) continue
  const [path, fragment] = link.split('#')
  if (!path && fragment && !text.includes(`\n## ${fragment}\n`)) errors.push(`缺少章节 ${link}`)
  const files = path ? [path] : []
  if (path === 'comparison/index.html' && fragment) {
    const photo = fragment.startsWith('photo/')
    const view = fragment.replace(/^photo\//, '')
    files.push(`comparison/${photo ? 'photos' : 'before'}/${view}.jpg`, `comparison/after/${view}.jpg`)
  }
  for (const file of files) {
    const info = await stat(new URL(file, ledger)).catch(() => null)
    if (!info?.isFile() || !info.size) errors.push(`缺失或空文件 ${file}`)
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`台账检查通过，${regions.size} 个区域，${owners.size} 个导览点。仅检查记录和本地引用。`)
}
