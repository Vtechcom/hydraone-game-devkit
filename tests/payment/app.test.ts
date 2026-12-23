// What the API takes from the headers of a request, and what only from the configuration.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, describe, expect, it, vi } from 'vitest'

import { createApp, type Services } from '../../templates/payment/server/app.ts'
import { createSessions } from '../../templates/payment/server/auth/session.ts'
import { openDb } from '../../templates/payment/server/db-node.ts'
import { createWallet } from './support/wallet.ts'

const dataDir = mkdtempSync(join(tmpdir(), 'app-test-'))
const db = openDb(dataDir)

afterAll(() => {
  db.close()
  rmSync(dataDir, { recursive: true, force: true })
})

/** An app with only what signing in needs. Every request comes from one connection. */
function app(config: { publicOrigin?: string; clientIpHeader?: string }) {
  return createApp({
    config: { hostOrigins: ['https://host.example'], ...config },
    sessions: createSessions(db, 'test-only-session-secret', 'payment-game'),
    remoteAddress: () => '203.0.113.1',
  } as unknown as Services)
}

const { address } = createWallet()
const challenge = async (server: ReturnType<typeof app>, headers: Record<string, string>) =>
  server.request('/api/auth/challenge', {
    method: 'POST',
    headers: { host: 'proxy.internal', 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ address }),
  })

/** How many of 300 sign-ins, each naming another address in `header`, are refused. */
async function refusedOf(server: ReturnType<typeof app>, header: string): Promise<number> {
  const answers = await Promise.all(
    Array.from({ length: 300 }, (_, i) => challenge(server, { [header]: `198.51.${i >> 8}.${i & 255}` })),
  )
  return answers.filter((answer) => answer.status === 429).length
}

describe('a statement that fails because the daily allowance is used up', () => {
  it('is answered as such, and any other failure as before', async () => {
    const answerTo = async (message: string) => {
      const server = createApp({
        config: { hostOrigins: ['https://host.example'] },
        sessions: {
          challenge: () => {
            throw new Error(message)
          },
        },
        remoteAddress: () => '203.0.113.1',
      } as unknown as Services)
      const answer = await challenge(server, {})
      return [answer.status, ((await answer.json()) as { error: { code: string } }).error.code]
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await answerTo('Exceeded allowed rows written in Durable Objects free tier.')).toEqual([503, 'DAILY_LIMIT'])
    expect(await answerTo('database or disk is full')).toEqual([500, 'INTERNAL_ERROR'])
    vi.restoreAllMocks()
  })
})

describe('request headers', () => {
  it('limits by a forwarding header only when CLIENT_IP_HEADER names it', async () => {
    expect(await refusedOf(app({}), 'x-forwarded-for')).toBeGreaterThan(0)
    expect(await refusedOf(app({ clientIpHeader: 'CF-Connecting-IP' }), 'x-forwarded-for')).toBeGreaterThan(0)
    expect(await refusedOf(app({ clientIpHeader: 'CF-Connecting-IP' }), 'cf-connecting-ip')).toBe(0)
  })

  it('names PUBLIC_ORIGIN in the sign-in message, and the Host header only without it', async () => {
    const messageOf = async (server: ReturnType<typeof app>) =>
      ((await (await challenge(server, {})).json()) as { message: string }).message

    expect(await messageOf(app({ publicOrigin: 'https://game.example.com' }))).toContain(
      '\nWeb address: game.example.com\n',
    )
    expect(await messageOf(app({}))).toContain('\nWeb address: proxy.internal\n')
  })
})
