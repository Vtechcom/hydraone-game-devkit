import { parsePaymentAddress } from './address.ts'

/**
 * What selling needs, or nothing of it. PAYMENTS=off runs the game without a head: nothing is sold,
 * and signed-in players get free runs instead.
 */
type PaymentSettings =
  | { payments: 'on'; nodeUrl: string; nodeToken: string; studioAddress: string }
  | { payments: 'off'; nodeUrl?: undefined; nodeToken?: undefined; studioAddress?: undefined }

/** The settings of a game, the same on Node.js and on Cloudflare. */
export type Config = PaymentSettings & {
  hostOrigins: string[]
  sessionSecret: string
  verifyToken: string | undefined
  /** PUBLIC_ORIGIN, the web address of the game. Required in production. */
  publicOrigin: string | undefined
  /** CLIENT_IP_HEADER, the header a proxy writes the player's address in. Unset: no header is read. */
  clientIpHeader: string | undefined
  /**
   * BATCHER_URL, where the page moves ADA into the head and out of it. The server never calls it.
   * Unset, and always with PAYMENTS=off: the game offers neither.
   */
  batcherUrl: string | undefined
}

const MIN_SECRET_LENGTH = 16
/** In production, where a guessed secret signs any player in. */
const MIN_PRODUCTION_SECRET_LENGTH = 32
const MIN_PRODUCTION_SECRET_CHARACTERS = 8

export class ConfigError extends Error {}

/** Reads and validates the environment. Messages name the variable but never repeat its value. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const required = (name: string): string => {
    const value = env[name]?.trim()
    if (!value) throw new ConfigError(`Missing environment variable ${name}.`)
    return value
  }

  // Off only when it says so: a forgotten variable must not turn a shop into free runs.
  const payments = env['PAYMENTS']?.trim()
  if (payments && payments !== 'off') {
    throw new ConfigError('PAYMENTS must be "off", or not set at all.')
  }
  const head: PaymentSettings = payments === 'off' ? { payments: 'off' } : loadPayments(required)

  const production = env['NODE_ENV'] === 'production'
  const hostOrigins = parseHostOrigins(required('HOST_ORIGINS'), production)

  const sessionSecret = required('SESSION_SECRET')
  if (sessionSecret.length < MIN_SECRET_LENGTH) {
    throw new ConfigError(`SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`)
  }
  if (
    production &&
    (sessionSecret.length < MIN_PRODUCTION_SECRET_LENGTH ||
      new Set(sessionSecret).size < MIN_PRODUCTION_SECRET_CHARACTERS)
  ) {
    throw new ConfigError(
      `SESSION_SECRET must be a random value of at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production, ` +
        'for instance from "openssl rand -hex 32".',
    )
  }

  const publicOrigin = env['PUBLIC_ORIGIN']?.trim() || undefined
  if (publicOrigin === undefined) {
    if (production) throw new ConfigError('Missing environment variable PUBLIC_ORIGIN.')
  } else {
    const url = originOf(publicOrigin)
    if (!url) throw new ConfigError('PUBLIC_ORIGIN must be the origin of the game, such as https://game.example.com.')
    if (production && (url.protocol !== 'https:' || isLoopback(url.hostname))) {
      throw new ConfigError('PUBLIC_ORIGIN must be an https:// origin in production, not localhost.')
    }
  }

  const clientIpHeader = env['CLIENT_IP_HEADER']?.trim() || undefined
  if (clientIpHeader !== undefined && !/^[A-Za-z0-9-]+$/.test(clientIpHeader)) {
    throw new ConfigError('CLIENT_IP_HEADER must be the name of a request header.')
  }

  const batcherUrl = head.payments === 'on' ? parseBatcherUrl(env['BATCHER_URL'], production) : undefined

  return {
    ...head,
    batcherUrl,
    hostOrigins,
    sessionSecret,
    verifyToken: env['HYDRAONE_VERIFY_TOKEN']?.trim() || undefined,
    publicOrigin,
    clientIpHeader,
  }
}

/** The head the payments go through, and where they are paid to. */
function loadPayments(required: (name: string) => string): PaymentSettings {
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
  return { payments: 'on', nodeUrl, nodeToken, studioAddress }
}

/**
 * The settings of a Cloudflare Worker, from its variables and secrets. A Worker is on the
 * Internet, so it counts as production unless NODE_ENV says "development": a forgotten variable
 * cannot loosen a check. It reaches its node across the Internet too, with the token in the URL.
 * Cloudflare itself writes the player's address in CF-Connecting-IP.
 */
export function loadWorkerConfig(bindings: object): Config {
  const env: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(bindings)) if (typeof value === 'string') env[name] = value
  env['NODE_ENV'] = env['NODE_ENV'] === 'development' ? 'development' : 'production'
  env['CLIENT_IP_HEADER'] ||= 'CF-Connecting-IP'
  const config = loadConfig(env)
  if (config.payments === 'off') return config
  const node = new URL(config.nodeUrl)
  if (env['NODE_ENV'] === 'production' && node.protocol !== 'wss:' && !isThisMachine(node.hostname)) {
    throw new ConfigError('HYDRA_NODE_URL must be a wss:// URL, unless the node is on this machine.')
  }
  return config
}

/** BATCHER_URL without a slash at its end, or undefined when it is not set. */
export function parseBatcherUrl(value: string | undefined, production: boolean): string | undefined {
  const written = value?.trim()
  if (!written) return undefined
  const url = URL.canParse(written) ? new URL(written) : null
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.search || url.hash || url.username || url.password) {
    throw new ConfigError('BATCHER_URL must be a http:// or https:// address without a query string.')
  }
  // Players' browsers call it, from a page served over https.
  if (production && (url.protocol !== 'https:' || isLoopback(url.hostname))) {
    throw new ConfigError('BATCHER_URL must be an https:// address in production, not localhost.')
  }
  return url.href.replace(/\/+$/, '')
}

/** HOST_ORIGINS: the pages that may frame the game. */
export function parseHostOrigins(value: string, production: boolean): string[] {
  const hostOrigins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  for (const origin of hostOrigins) {
    const url = originOf(origin)
    if (!url) {
      throw new ConfigError('HOST_ORIGINS must be a comma-separated list of origins such as https://example.com.')
    }
    if (production && isLoopback(url.hostname)) {
      throw new ConfigError('HOST_ORIGINS must not contain localhost in production.')
    }
    if (production && (url.protocol !== 'https:' || url.hostname.includes('*'))) {
      throw new ConfigError('HOST_ORIGINS must list exact https:// origins in production, without wildcards.')
    }
  }
  if (hostOrigins.length === 0) throw new ConfigError('Missing environment variable HOST_ORIGINS.')
  return hostOrigins
}

/** The URL of a web origin written exactly as one, such as https://example.com, or null. */
function originOf(value: string): URL | null {
  const url = URL.canParse(value) ? new URL(value) : null
  return url && ['http:', 'https:'].includes(url.protocol) && url.origin === value ? url : null
}

/** Stricter than isLoopback, which refuses: here "127.example.com" must not pass for this machine. */
function isThisMachine(name: string): boolean {
  const hostname = name.replace(/\.+$/, '')
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    /^127(\.\d+){3}$/.test(hostname) ||
    hostname === '[::1]'
  )
}

function isLoopback(name: string): boolean {
  // "localhost." with a trailing dot is the same host.
  const hostname = name.replace(/\.+$/, '')
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.startsWith('127.') ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0'
  )
}
