import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 部署配置的护栏。
 *
 * 之前 Cloudflare 构建挂在 "Deploying"：它跑 `npx wrangler deploy`，
 * 但仓库里没有 wrangler 配置，wrangler 找不到要发布的入口。
 * 这个配置把 dist 声明为静态资源目录，测试锁住这三项关键设置。
 */

const ROOT = process.cwd()

function readWranglerConfig(): unknown {
  return JSON.parse(readFileSync(join(ROOT, 'wrangler.json'), 'utf8'))
}

describe('wrangler 配置', () => {
  it('配置文件存在且是合法 JSON', () => {
    expect(existsSync(join(ROOT, 'wrangler.json'))).toBe(true)
    expect(() => readWranglerConfig()).not.toThrow()
  })

  it('名字与 Cloudflare 项目一致', () => {
    const config = readWranglerConfig() as { name?: string }
    expect(config.name).toBe('mark-reader')
  })

  it('声明 dist 为静态资源目录', () => {
    const config = readWranglerConfig() as { assets?: { directory?: string } }
    expect(config.assets?.directory).toBe('./dist')
  })

  it('未知路径回退到 index.html，保证 /read/xxx 可直接访问', () => {
    const config = readWranglerConfig() as {
      assets?: { not_found_handling?: string }
    }
    expect(config.assets?.not_found_handling).toBe('single-page-application')
  })

  it('没有声明 Worker 脚本入口（本项目是纯静态站点）', () => {
    const config = readWranglerConfig() as { main?: string }
    expect(config.main).toBeUndefined()
  })

  it('同时保留 Pages 的 SPA 回退规则（两种托管都能用）', () => {
    const redirects = join(ROOT, 'public', '_redirects')
    expect(existsSync(redirects)).toBe(true)
    expect(readFileSync(redirects, 'utf8')).toMatch(/^\s*\/\*\s+\/index\.html\s+200\s*$/m)
  })
})
