import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { Blob as NodeBlob } from 'node:buffer'
import { webcrypto } from 'node:crypto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom 只提供 crypto.getRandomValues，没有 SubtleCrypto；
// 测试里用 Node 的实现补上，保证 SHA-256 路径能被真实覆盖。
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  })
}

// fake-indexeddb 用 Node 的 structuredClone 存值，而 jsdom 的 Blob 无法被它克隆
// （存进去会变成空对象）。换成 Node 的 Blob 实现，让「书籍字节存取」能被真实覆盖。
globalThis.Blob = NodeBlob as unknown as typeof Blob

afterEach(() => {
  cleanup()
})
