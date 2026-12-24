// Reads of the head by many callers at once. A Worker on the Free plan may make 50 outgoing
// requests per invocation, and every refused transaction asks for the head.
import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'

import { describe, expect, it } from 'vitest'

import { HydraNode } from '../../templates/payment/server/payments/node.ts'

describe('reading the head', () => {
  it('shares one read among callers, and never one that began before they asked', async () => {
    let reads = 0
    const server = createServer((_request, response) => {
      // Each read sees what the head holds when it begins.
      const seen = `${String(++reads).padStart(64, '0')}#0`
      setTimeout(() => {
        response.writeHead(200, { 'content-type': 'application/json' })
        response.end(JSON.stringify({ [seen]: { address: '', value: { lovelace: 1 } } }))
      }, 50)
    })
    await once(server.listen(0, '127.0.0.1'), 'listening')
    const node = new HydraNode(`ws://127.0.0.1:${(server.address() as AddressInfo).port}`, 'token')
    const readOf = async () => Number([...(await node.snapshot()).txIds][0])

    const first = [readOf(), readOf()]
    await sleep(20)
    // The first read is under way: whoever asks now gets the next one.
    const later = Array.from({ length: 20 }, readOf)

    expect(await Promise.all(first)).toEqual([1, 1])
    expect(new Set(await Promise.all(later))).toEqual(new Set([2]))
    expect(reads).toBe(2)
    server.close()
  })
})
