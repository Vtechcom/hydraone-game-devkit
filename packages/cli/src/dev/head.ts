// The head that "dev" and "test" run the game against. Neither of them ever creates one.
import { CliError } from '../cli.js';
import { HEXCORE_INSTALL, HEXCORE_START } from '../hexcore/config.js';
import { requireOpenOfflineHead } from '../hexcore/connect.js';
import { up } from '../hexcore/heads.js';
import { openProject, readConnection } from '../hexcore/project.js';
import { readHeadConnection } from '../hydra/store.js';
import type { HeadConnection } from '../hydra/types.js';

const NO_HEAD = `A Hydra Head is where the game takes its test payments. Open one in Hexcore:
  1. Install it:                    ${HEXCORE_INSTALL}
  2. Start it in its own terminal:  ${HEXCORE_START}
     Open the link it prints and choose "Offline" in the setup.
  3. Create a head: type a name, press "Create head", then "Start".
  4. Press "Connect your app", then "Create token", and copy the "WebSocket URL".
  5. Back in this folder:           hydraone head connect
Or let hydraone do all of it, in a Hexcore of its own: hydraone head up`;

/** The head recorded in the project. Without one, nothing is installed or created. */
export async function savedHead(directory: string): Promise<HeadConnection> {
  const connection = await readConnection(await openProject(directory));
  if (!connection) throw new CliError('This project has no Hydra Head yet, so nothing was started.', NO_HEAD);
  return connection;
}

/**
 * Makes sure the saved head is open. A head the user connected is only asked; a head made by
 * "head up" is started again, as before.
 */
export async function openSavedHead(
  directory: string,
  saved: HeadConnection,
  progress: (message: string) => void,
): Promise<HeadConnection> {
  if (saved.managedBy === 'user') await requireOpenOfflineHead(saved);
  else await up(directory, progress);
  return readHeadConnection(directory);
}
