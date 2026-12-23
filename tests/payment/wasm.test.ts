// A Worker loads the browser builds of the two Cardano libraries, Node.js their Node.js builds.
// They have to be the same version, or the two runtimes would not read and sign alike.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { describe, expect, it } from 'vitest'

interface Package {
  version: string
  dependencies: Record<string, string>
}

const read = (path: string | URL) => JSON.parse(readFileSync(path, 'utf8')) as Package
const templateFile = new URL('../../templates/payment/package.json', import.meta.url)
const template = read(templateFile)
/** Resolves as the template does. */
const fromTemplate = createRequire(templateFile)
/** The Node.js build of cardano-serialization-lib comes with this package, not with the template. */
const wrapperFile = fromTemplate.resolve('@hydra-sdk/cardano-wasm/package.json')
const wrapper = read(wrapperFile)

describe('the Cardano libraries of the two runtimes', () => {
  it.each([
    ['@emurgo/cardano-serialization-lib', wrapper.dependencies, createRequire(wrapperFile)],
    ['@emurgo/cardano-message-signing', template.dependencies, fromTemplate],
  ])('%s is one version on both', (name, declared, nodeRequire) => {
    const version = declared[`${name}-nodejs`]
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(template.dependencies[`${name}-browser`]).toBe(version)
    expect(read(fromTemplate.resolve(`${name}-browser/package.json`)).version).toBe(version)
    expect(read(nodeRequire.resolve(`${name}-nodejs/package.json`)).version).toBe(version)
  })
})
