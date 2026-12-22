// The WebSocket to the game server. It signs in with the first message, so that the token is
// never part of a URL, and reconnects when the connection drops.
import { CLOSE_REPLACED, CLOSE_UNAUTHORIZED, SOCKET_PATH, type Command, type ServerEvent } from './protocol.ts';

const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 5000;

export interface LinkOptions {
  token(): string | null;
  /** The race to ask about after a reconnect. */
  matchId(): string | null;
  onEvent(event: ServerEvent): void;
  /** `replaced` and `signedOut` end the link; after `down` it retries by itself. */
  onClosed(reason: 'down' | 'replaced' | 'signedOut'): void;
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
  let delay = RETRY_MIN_MS;
  let closed = false;

  function connect(): void {
    socket = new WebSocket(url);
    socket.onopen = () => {
      const token = options.token();
      if (token === null) return socket.close();
      const matchId = options.matchId();
      socket.send(JSON.stringify({ type: 'hello', token, ...(matchId === null ? {} : { matchId }) }));
    };
    socket.onmessage = (message) => {
      if (closed) return;
      const event = JSON.parse(String(message.data)) as ServerEvent;
      if (event.type === 'welcome') delay = RETRY_MIN_MS;
      options.onEvent(event);
    };
    socket.onclose = ({ code }) => {
      if (closed) return;
      if (code === CLOSE_REPLACED || code === CLOSE_UNAUTHORIZED) {
        closed = true;
        return options.onClosed(code === CLOSE_REPLACED ? 'replaced' : 'signedOut');
      }
      retry = window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, RETRY_MAX_MS);
      options.onClosed('down');
    };
  }

  /** Stops listening without waiting for a closing handshake, which a dead connection never ends. */
  function abandon(): void {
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
      socket.close();
    },
  };
}
