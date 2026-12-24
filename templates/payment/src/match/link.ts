// The WebSocket to the game server. It signs in with the first message, so that the token is
// never part of a URL, and reconnects when the connection drops.
import {
  CLOSE_IDLE,
  CLOSE_REPLACED,
  CLOSE_UNAUTHORIZED,
  SOCKET_PATH,
  type Command,
  type Pong,
  type ServerEvent,
} from './protocol.ts';

const RETRY_MIN_MS = 500;
/** The wait doubles up to this: a server that keeps refusing the socket costs a request every try. */
const RETRY_MAX_MS = 60_000;
/** While a race runs the wait stays short, so that a driver is back before it is over. */
const RACE_RETRY_MAX_MS = 5000;
/** An attempt that has not been welcomed by then is given up: it may never fail by itself. */
const CONNECT_TIMEOUT_MS = 8000;

export interface LinkOptions {
  token(): string | null;
  /** The race to ask about after a reconnect. */
  matchId(): string | null;
  onEvent(event: ServerEvent): void;
  /** `replaced`, `signedOut` and `idle` end the link; after `down` it retries by itself. */
  onClosed(reason: 'down' | 'replaced' | 'signedOut' | 'idle'): void;
}

export interface Link {
  /** Dropped while there is no connection. */
  send(command: Command): void;
  /** Gives up on a connection that has stopped answering, and opens a new one. */
  reset(): void;
  close(): void;
}

export function openLink(options: LinkOptions): Link {
  const url = new URL(SOCKET_PATH, location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  let socket: WebSocket;
  let retry: number | undefined;
  let deadline: number | undefined;
  let delay = RETRY_MIN_MS;
  let closed = false;

  function retryLater(): void {
    const wait = Math.min(delay, options.matchId() === null ? RETRY_MAX_MS : RACE_RETRY_MAX_MS);
    retry = window.setTimeout(connect, wait);
    delay = wait * 2;
    options.onClosed('down');
  }

  function connect(): void {
    socket = new WebSocket(url);
    // A network can swallow the handshake: no error and no close, for minutes.
    deadline = window.setTimeout(() => {
      abandon();
      retryLater();
    }, CONNECT_TIMEOUT_MS);
    socket.onopen = () => {
      const token = options.token();
      if (token === null) return socket.close();
      const matchId = options.matchId();
      socket.send(JSON.stringify({ type: 'hello', token, ...(matchId === null ? {} : { matchId }) }));
    };
    socket.onmessage = (message) => {
      if (closed) return;
      const event = JSON.parse(String(message.data)) as ServerEvent;
      // The server asks whether this page is still there.
      if (event.type === 'ping') return socket.send(JSON.stringify({ type: 'pong', id: event.id } satisfies Pong));
      if (event.type === 'welcome') {
        window.clearTimeout(deadline);
        delay = RETRY_MIN_MS;
      }
      options.onEvent(event);
    };
    socket.onclose = ({ code }) => {
      window.clearTimeout(deadline);
      if (closed) return;
      const ends = { [CLOSE_REPLACED]: 'replaced', [CLOSE_UNAUTHORIZED]: 'signedOut', [CLOSE_IDLE]: 'idle' } as const;
      const reason = ends[code as keyof typeof ends];
      if (reason) {
        closed = true;
        return options.onClosed(reason);
      }
      retryLater();
    };
  }

  /** Stops listening without waiting for a closing handshake, which a dead connection never ends. */
  function abandon(): void {
    window.clearTimeout(deadline);
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
  }

  connect();
  return {
    send(command) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(command));
    },
    reset() {
      if (closed) return;
      window.clearTimeout(retry);
      abandon();
      options.onClosed('down');
      connect();
    },
    close() {
      closed = true;
      window.clearTimeout(retry);
      window.clearTimeout(deadline);
      socket.close();
    },
  };
}
