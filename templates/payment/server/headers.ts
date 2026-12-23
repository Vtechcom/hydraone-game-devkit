/** What every response carries, from the API and from the built UI alike. */
export const securityHeaders = (hostOrigins: string[]): Record<string, string> => ({
  'Content-Security-Policy': `frame-ancestors ${hostOrigins.join(' ')}`,
  'X-Content-Type-Options': 'nosniff',
})
