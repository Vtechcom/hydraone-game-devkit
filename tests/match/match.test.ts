// The rooms of versus play, on Node.js. No head and no Cloudflare: each case is quick.
import { describe } from 'vitest'

import { roomCases } from './rooms.ts'

describe('versus rooms over WebSocket', () => roomCases('node'))
