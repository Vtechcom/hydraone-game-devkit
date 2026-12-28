// What a game adds to "npm run deploy". This template adds nothing; a game that pays prizes in ADA
// replaces this file.

/** A secret the Worker needs once it sells, and what to tell the maker who has not stored it. */
export interface SellingSecret {
  name: string
  howTo: (wrangler: string, worker: string) => string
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
