import { describe, expect, it } from 'vitest'
import { computeBookId, fallbackBookId, fnv1a, sha256Hex } from '../../src/core/hash'

const encoder = new TextEncoder()

function asBuffer(text: string): ArrayBuffer {
  const view = encoder.encode(text)
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer
}

describe('sha256Hex', () => {
  it('空字节输出标准向量', async () => {
    expect(await sha256Hex(new ArrayBuffer(0))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })

  it('"abc" 输出标准向量', async () => {
    expect(await sha256Hex(asBuffer('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})

describe('computeBookId', () => {
  const meta = { name: 'book.epub', size: 10, lastModified: 1 }

  it('内容相同则 id 相同', async () => {
    const a = await computeBookId(asBuffer('same content'), meta)
    const b = await computeBookId(asBuffer('same content'), meta)
    expect(a).toBe(b)
  })

  it('内容不同则 id 不同', async () => {
    const a = await computeBookId(asBuffer('book one'), meta)
    const b = await computeBookId(asBuffer('book two'), meta)
    expect(a).not.toBe(b)
  })
})

describe('fallbackBookId', () => {
  it('对同样的元数据稳定输出', () => {
    const meta = { name: 'a.epub', size: 123, lastModified: 456 }
    expect(fallbackBookId(meta)).toBe(fallbackBookId(meta))
    expect(fallbackBookId(meta)).toMatch(/^fb-[0-9a-f]{8}$/)
  })

  it('元数据变化则 id 变化', () => {
    const base = { name: 'a.epub', size: 123, lastModified: 456 }
    expect(fallbackBookId(base)).not.toBe(fallbackBookId({ ...base, size: 124 }))
  })
})

describe('fnv1a', () => {
  it('已知向量', () => {
    expect(fnv1a('')).toBe('811c9dc5')
    expect(fnv1a('a')).toBe('e40c292c')
  })
})
