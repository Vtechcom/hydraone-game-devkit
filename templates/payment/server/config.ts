import { resolve } from 'node:path'

import { parsePaymentAddress } from './address.ts'

export interface Config {
  nodeUrl: string
  nodeToken: string
  studioAddress: string
  hostOrigins: string[]
  sessionSecret: string
  verifyToken: string | undefined
  dataDir: string
  port: number
}

const MIN_SECRET_LENGTH = 16

export class ConfigError extends Error {}

/** Reads and validates the environment. Messages name the variable but never repeat its value. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  // better-sqlite3 needs Node-API 10 and crashes without any message on older releases.
  if (Number(process.versions.napi) < 10) throw new ConfigError('Node.js 22.14 or newer is required.')

  const required = (name: string): string => {
    const value = env[name]?.trim()
    if (!value) throw new ConfigError(`Missing environment variable ${name}.`)
    return value
  }

  const nodeUrl = required('HYDRA_NODE_URL')
  const parsedNodeUrl = URL.canParse(nodeUrl) ? new URL(nodeUrl) : null
  if (!parsedNodeUrl || !['ws:', 'wss:'].includes(parsedNodeUrl.protocol) || parsedNodeUrl.search) {
    throw new ConfigError('HYDRA_NODE_URL must be a ws:// or wss:// URL without a query string.')
  }
  const nodeToken = required('HYDRA_NODE_TOKEN')

  const studioAddress = parsePaymentAddress(required('STUDIO_ADDRESS'))
  if (!studioAddress) {
    throw new ConfigError(
      'STUDIO_ADDRESS must be a testnet (preprod) payment address (addr_test1...), not a stake address. Mainnet is not supported.',
    )
  }

  const hostOrigins = required('HOST_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  for (const origin of hostOrigins) {
    const url = URL.canParse(origin) ? new URL(origin) : null
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      throw new ConfigError('HOST_ORIGINS must be a comma-separated list of origins such as https://example.com.')
    }
    if (env['NODE_ENV'] === 'production' && isLoopback(url.hostname)) {
      throw new ConfigError('HOST_ORIGINS must not contain localhost in production.')
    }
  }
  if (hostOrigins.length === 0) throw new ConfigError('Missing environment variable HOST_ORIGINS.')

  const sessionSecret = required('SESSION_SECRET')
  if (sessionSecret.length < MIN_SECRET_LENGTH) {
    throw new ConfigError(`SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`)
  }

  const port = Number(env['PORT']?.trim() || '3000')
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new ConfigError('PORT must be a port number.')

  return {
    nodeUrl,
    nodeToken,
    studioAddress,
    hostOrigins,
    sessionSecret,
    verifyToken: env['HYDRAONE_VERIFY_TOKEN']?.trim() || undefined,
    dataDir: resolve(env['DATA_DIR']?.trim() || 'data'),
    port,
  }
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.startsWith('127.') ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0'
  )
}
