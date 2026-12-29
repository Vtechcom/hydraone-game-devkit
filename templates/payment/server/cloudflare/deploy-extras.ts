// What a game adds to "npm run deploy". This template adds nothing; a game that pays prizes in ADA
// replaces this file.

/** A secret of this template that a selling Worker needs, and that "npm run deploy" makes when it has none. */
export interface SellingSecret {
  name: string
  /** The file of .secrets/ with the value for the Worker of this name. */
  file: (worker: string) => string
  make: () => string
  /** What a value of that file has to be, and whether this one is. */
  rule: string
  valid: (value: string) => boolean
}

export const SELLING_SECRETS: SellingSecret[] = []

/**
 * What stops this deployment beside the settings of the server, or else the lines to add to what is
 * shown before the question. `vars` are those of wrangler.jsonc as they are about to be deployed.
 */
export const deployExtras: (
  directory: string,
  vars: Record<string, unknown>,
) => { problem?: string; summary: string[] } = () => ({ summary: [] })
