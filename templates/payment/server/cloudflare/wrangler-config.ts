// wrangler.jsonc, read and changed without losing its comments, and what "npm run deploy" decides
// from it (deploy-flow.ts). Nothing here talks to anybody.
import { SELLING_SECRETS } from './deploy-extras.ts'

/** Cloudflare's tool, at the version the devkit is tested with. npx fetches it when it is needed. */
export const WRANGLER = 'wrangler@4.176.2'

export interface WranglerConfig {
  name?: string
  account_id?: string
  workers_dev?: boolean
  route?: Route
  routes?: Route[]
  vars?: Record<string, unknown>
}

type Route = string | { pattern: string; custom_domain?: boolean }

/** A value of the file, and where it is written. */
interface Node {
  value: unknown
  start: number
  end: number
  members?: Map<string, Node>
}

/** JSON with comments and trailing commas. */
function parse(text: string): Node {
  // Space and comments are passed over. A string is matched whole, so "//" inside one is no comment.
  const token = /(\s+|\/\/.*|\/\*[\s\S]*?\*\/)|"(?:\\.|[^"\\\n])*"|[{}[\]:,]|[^\s{}[\]:,"/]+/y
  const tokens: { text: string; start: number }[] = []
  while (token.lastIndex < text.length) {
    const start = token.lastIndex
    const match = token.exec(text)
    if (!match) throw new Error('wrangler.jsonc is not valid JSON with comments.')
    if (match[1] === undefined) tokens.push({ text: match[0], start })
  }

  let next = 0
  const take = () => {
    const found = tokens[next++]
    if (!found) throw new Error('wrangler.jsonc ends too early.')
    return found
  }
  const value = (): Node => {
    const first = take()
    const node: Node = { value: undefined, start: first.start, end: first.start + first.text.length }
    if (first.text !== '{' && first.text !== '[') {
      node.value = JSON.parse(first.text) as unknown
      return node
    }
    const close = first.text === '{' ? '}' : ']'
    const items: unknown[] = []
    if (first.text === '{') node.members = new Map()
    while (tokens[next]?.text !== close) {
      if (node.members) {
        const key = JSON.parse(take().text) as string
        if (take().text !== ':') throw new Error(`wrangler.jsonc: expected ":" after "${key}".`)
        node.members.set(key, value())
      } else items.push(value().value)
      if (tokens[next]?.text === ',') next++
      else if (tokens[next]?.text !== close) throw new Error(`wrangler.jsonc: expected "," or "${close}".`)
    }
    node.end = take().start + 1
    node.value = node.members ? Object.fromEntries([...node.members].map(([key, item]) => [key, item.value])) : items
    return node
  }
  return value()
}

export const readWrangler = (text: string): WranglerConfig => parse(text).value as WranglerConfig

/** A setting of "vars" as the server reads it: only a string counts. */
export const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/**
 * The file with `value` at `path`, such as ["vars", "PAYMENTS"]. What is there is replaced where it
 * stands; what is missing is added. Every other byte, comments included, stays.
 */
export function setValue(text: string, path: string[], value: string): string {
  let node = parse(text)
  for (const [depth, key] of path.entries()) {
    const found = node.members?.get(key)
    if (found) {
      node = found
      continue
    }
    if (!node.members) throw new Error(`wrangler.jsonc: cannot add "${path.join('.')}".`)
    // The missing part, such as "vars": { "PAYMENTS": "off" } when there are no vars at all.
    const missing = path.slice(depth + 1).reduceRight<unknown>((inner, name) => ({ [name]: inner }), value)
    return insert(text, node, `${JSON.stringify(key)}: ${JSON.stringify(missing)}`)
  }
  return text.slice(0, node.start) + JSON.stringify(value) + text.slice(node.end)
}

/** `member` as the first line of `object`. */
function insert(text: string, object: Node, member: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const indentAt = (position: number) => /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', position) + 1))![0]
  const first = object.members!.values().next().value
  const after = object.start + 1
  const line = first
    ? `${eol}${indentAt(first.start)}${member},`
    : `${eol}${indentAt(object.start)}  ${member}${eol}${indentAt(object.start)}`
  return text.slice(0, after) + line + text.slice(after)
}

/**
 * Where players will find the game. A custom domain in wrangler.jsonc wins; then an address of the
 * user's own in PUBLIC_ORIGIN; then workers.dev, which needs the subdomain of the account.
 */
export type Address = { kind: 'own'; origin: string } | { kind: 'workers.dev' }

export function chooseAddress(config: WranglerConfig): Address {
  const written = textOf(config.vars?.['PUBLIC_ORIGIN'])
  const routes = [...(config.route ? [config.route] : []), ...(config.routes ?? [])]
  const domains = routes.flatMap((route) => (typeof route === 'object' && route.custom_domain ? [route.pattern] : []))
  if (domains.length > 0) {
    const origins = domains.map((domain) => `https://${domain}`)
    return { kind: 'own', origin: origins.includes(written) ? written : origins[0]! }
  }
  if (written && !/\.workers\.dev$/i.test(written)) return { kind: 'own', origin: written }
  // wrangler leaves workers.dev off for a Worker that has routes.
  if (config.workers_dev === false || (routes.length > 0 && config.workers_dev !== true)) {
    throw new Error(
      'wrangler.jsonc does not publish the game on workers.dev. Set PUBLIC_ORIGIN in its "vars" to the address players use.',
    )
  }
  return { kind: 'workers.dev' }
}

const EXTRA_SECRETS = SELLING_SECRETS.map(({ name }) => name)
const SECRETS = ['SESSION_SECRET', 'HYDRA_NODE_TOKEN', ...EXTRA_SECRETS]
/** Stands for a secret of the Worker, whose value nobody can read back. */
const STORED = 'stored-as-a-secret-of-the-worker-0123456789'

/**
 * Why this deployment would be refused, or nothing: the server must be able to start with these
 * settings. `secrets` are the names of the secrets the Worker has, or gets from this deployment, and
 * `worker` is its name.
 */
export async function settingsProblem(
  vars: Record<string, unknown>,
  secrets: string[],
  worker = 'game',
): Promise<string | undefined> {
  const written = (name: string) => textOf(vars[name]) !== ''
  const inFile = SECRETS.filter(written)
  if (inFile.length > 0) {
    return `${inFile.join(' and ')} must not be in "vars" of wrangler.jsonc, which is not secret. Remove it from the file.`
  }

  const selling = textOf(vars['PAYMENTS']) !== 'off'
  const sellingNeeds = ['HYDRA_NODE_URL', 'HYDRA_NODE_TOKEN', 'STUDIO_ADDRESS', ...EXTRA_SECRETS]
  const needed = ['HOST_ORIGINS', ...(selling ? sellingNeeds : [])]
  const missing = needed.filter((name) => (SECRETS.includes(name) ? !secrets.includes(name) : !written(name)))
  if (missing.length > 0) {
    const lines = [`Missing: ${missing.join(', ')}.`]
    if (missing.includes('HYDRA_NODE_TOKEN')) {
      lines.push(`HYDRA_NODE_TOKEN is a secret: store it with "npx ${WRANGLER} secret put HYDRA_NODE_TOKEN".`)
    }
    for (const { name, howTo } of SELLING_SECRETS) if (missing.includes(name)) lines.push(howTo(WRANGLER, worker))
    if (missing.some((name) => !SECRETS.includes(name))) lines.push('Other settings go in "vars" of wrangler.jsonc.')
    if (selling) {
      lines.push(
        'PAYMENTS is not "off", so the game sells through a Hydra head and needs them. To sell nothing, set "PAYMENTS": "off".',
      )
    }
    return lines.join('\n')
  }

  // Everything else is what the server itself checks when it starts. Loaded here and not at the top:
  // it needs the packages of the game, which may not be installed when the command starts.
  const { loadWorkerConfig } = await import('../config.ts')
  try {
    loadWorkerConfig({ ...vars, SESSION_SECRET: STORED, HYDRA_NODE_TOKEN: STORED })
  } catch (error) {
    return (error as Error).message
  }
  return undefined
}
