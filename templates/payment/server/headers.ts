/**
 * What every response carries, from the API and from the built UI alike. With a batcher, the page
 * may call its own server and that one origin, and nothing else.
 */
export const securityHeaders = (hostOrigins: string[], batcherUrl?: string): Record<string, string> => {
  const connect = batcherUrl ? `; connect-src 'self' ${new URL(batcherUrl).origin}` : ''
  return {
    'Content-Security-Policy': `frame-ancestors ${hostOrigins.join(' ')}${connect}`,
    'X-Content-Type-Options': 'nosniff',
  }
}
