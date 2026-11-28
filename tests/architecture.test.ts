import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 用测试代替 ESLint 规则来守住架构边界：
 * 1. epubjs 只能出现在内核适配层；
 * 2. core/ 保持纯 TypeScript（不碰 React、不碰 DOM 组件、不反向依赖 features）。
 * 这类约束一旦被破坏，换内核或做 Node 端测试时会立刻付出代价。
 */

const SRC = join(process.cwd(), 'src')
const ENGINE_FILE = join('features', 'reader', 'engine.ts')

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

const sourceFiles = walk(SRC).filter((file) => /\.(ts|tsx)$/.test(file))

describe('架构约束：内核适配层', () => {
  it('存在唯一的引擎入口', () => {
    expect(sourceFiles.some((file) => file.endsWith(ENGINE_FILE))).toBe(true)
  })

  it('只有 engine.ts 允许 import epubjs', () => {
    const offenders = sourceFiles.filter((file) => {
      if (file.endsWith('.d.ts')) return false
      const content = readFileSync(file, 'utf8')
      return /from\s+['"]epubjs['"]/.test(content) && !file.endsWith(ENGINE_FILE)
    })
    expect(offenders.map((file) => relative(SRC, file))).toEqual([])
  })
})

describe('架构约束：core 保持纯净', () => {
  const coreFiles = sourceFiles.filter((file) => file.includes(`${sep}core${sep}`))

  it('core 目录存在且只有 .ts 文件', () => {
    expect(coreFiles.length).toBeGreaterThan(0)
    expect(coreFiles.filter((file) => file.endsWith('.tsx'))).toEqual([])
  })

  it('core 不依赖 React 或 features 层', () => {
    const offenders = coreFiles.filter((file) => {
      const content = readFileSync(file, 'utf8')
      return /from\s+['"]react['"]|from\s+['"][^'"]*features\//.test(content)
    })
    expect(offenders.map((file) => relative(SRC, file))).toEqual([])
  })
})
