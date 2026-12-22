/** English copy. `vi.ts` must have the same shape, which `typecheck` enforces. */
export type RowState = 'open' | 'building' | 'planned' | 'unsupported';
interface Row {
  item: string;
  state: RowState;
}

export const en = {
  lang: 'en',
  meta: {
    title: 'HydraOne Game Devkit: describe a game, your coding agent builds it',
    description:
      'A skill, a CLI and a payment template for games where players buy turns or coins with test money. Needs a coding agent on your own computer. Early development, not published yet.',
    ogAlt: 'A race track seen from above around a drawn racing game',
  },
  nav: {
    skip: 'Skip to content',
    label: 'Sections',
    open: 'Open your agent',
    start: 'Before you start',
    pay: 'Payments',
    status: 'Status',
    languageLabel: 'Language',
    logoAlt: 'HydraOne logo',
  },
  hero: {
    titleLead: 'Describe a game.',
    titleAccent: 'Your coding agent builds it.',
    sub: 'A skill, a CLI and a payment template. Players buy turns or coins with test money, on your own computer.',
    needTitle: 'You need a coding agent on your own computer.',
    needBody: "An AI chat website like ChatGPT or claude.ai can't do this.",
    follow: 'Follow on GitHub',
    statusLine1: 'Early development.',
    statusLine2: 'Not published yet.',
  },
  screen: {
    description:
      'Drawing of the sample game Neon Racer Arena: a car on a three-lane road collects coins and avoids obstacles. Below it, a button offers 5 turns for 2 test ADA.',
    note: 'A drawing, not a screenshot',
    ask: '“Make a racing game: 5 turns for 2 ADA.”',
    turns: 'TURNS 5',
    coins: 'COINS 0',
    money: 'Test money on your machine',
    buy: 'Buy 5 turns · 2 test ADA',
    ready: 'Your agent is ready.',
    readySmall: 'No game yet',
    folderSmall: 'An empty folder, only for this game',
    skillSmall: 'The agent now knows the steps and the limits (coming soon)',
  },
  steps: {
    label: 'Four steps',
    agentTitle: 'Choose your agent',
    agentLegend: 'Coding agent',
    folderTitle: 'Make a folder',
    folderBody: 'Call it my-game, like any folder. Then open it in your agent.',
    skillTitle: 'Install the skill',
    soon: 'coming soon',
    skillBody: 'Paste one sentence. Your agent does the installing.',
    pictures: 'Show me with pictures',
    describeTitle: 'Describe your game',
    describeBody: 'The agent asks at most three things, builds it, then you play it with test money.',
  },
  guide: {
    title: 'Open your agent',
    lead: 'Claude Code, Codex and Antigravity are apps you install and click, so they need no terminal. OpenCode runs in a terminal, a window where you type commands. Pick yours and follow the pictures.',
    pickLabel: 'Which agent?',
    click: 'Click here',
    type: 'Type here',
    ready: 'You are in',
    drawn: 'Drawn to show where to click, not a screenshot. Apps change, so a button may move.',
    folder: {
      title: 'First, make an empty folder',
      body: 'On your desktop or in Documents, right-click, choose New folder and call it my-game. The game will live there.',
    },
    agents: {
      claude: {
        note: 'Needs a paid Claude plan (Pro or higher).',
        steps: [
          { title: 'Install the Claude app', body: 'Download it, open it and sign in.' },
          { title: 'Click the </> button', body: 'At the top left are two small buttons side by side, a chat bubble and </>. Click </>.' },
          { title: 'Choose your folder', body: 'Click New. Under the message box, click the folder name, choose Change folder and pick my-game. It should say Local.' },
        ],
      },
      codex: {
        note: 'Codex lives inside the ChatGPT app for computers. The ChatGPT website cannot do this.',
        steps: [
          { title: 'Install the ChatGPT app', body: 'Download the app for your computer, open it and sign in.' },
          { title: 'Switch to Codex', body: 'Click the name at the top left and choose Codex (Build, debug, and ship).' },
          { title: 'Start a new project', body: 'Above the message box, check it says This computer. Click Choose project, then New project.' },
          { title: 'Add your folder', body: 'Type the name my-game, click Add and pick the my-game folder, then click Create project.' },
        ],
      },
      antigravity: {
        note: 'Made by Google. You sign in with a Google account.',
        steps: [
          { title: 'Install Antigravity', body: 'Download it, open it and sign in with Google.' },
          { title: 'Start a new project', body: 'Above the message box, click the project name (it may say No Project), then New Project.' },
          { title: 'Add your folder', body: 'Keep This Computer. Click Add Folder, choose my-game, then Next. If asked for a mode, choose Local.' },
        ],
      },
      opencode: {
        note: 'Open source, with some free models, so you can start without an account. These steps use the terminal version.',
        steps: [
          { title: 'Open a terminal', body: 'On a Mac, press Command and Space, type Terminal and press Enter. On Windows, open Start, type Terminal and press Enter.' },
          { title: 'Install and start OpenCode', body: 'Paste the line for your computer and press Enter. On Windows, install Node.js from nodejs.org first. Then type opencode and press Enter.' },
          { title: 'Choose your folder', body: 'Type /cd, press Enter and pick my-game.' },
        ],
      },
    },
    download: 'Download page',
    paste: {
      title: 'Last, paste these into the message box',
      lead: 'Send the first one and wait. When it is done, start a new chat in the same folder and send the second one.',
      installLabel: 'Add the skill',
      install: 'Check that I have Node.js 22.14 or newer and Docker, and help me install whatever is missing. Then add the HydraOne game skill by running: npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game. I am new to this, so explain what you are doing.',
      askLabel: 'Describe your game',
      ask: 'Make a racing game: 5 turns for 2 ADA.',
      copy: 'Copy',
      copied: 'Copied',
      selected: 'Selected',
    },
  },
  start: {
    title: 'Before you start',
    lead: 'The devkit works on files and programs on your computer, so it needs an agent that can reach them.',
    worksTitle: 'These can do it',
    works: ['Claude Code', 'Codex', 'OpenCode', 'Antigravity'],
    worksNote: 'Installed on your own computer, where they can run programs and read your files.',
    cannotTitle: "These can't",
    cannot: [
      { name: 'AI chat websites', detail: "chatgpt.com, claude.ai and the like in a browser. They can't run programs on your computer." },
      { name: 'Cloud sessions', detail: 'They have a terminal, but it is not your computer, so the local head has nowhere to run.' },
    ],
    alsoTitle: 'Also on the list',
    also: [
      { name: 'Node.js 22.14 or newer', detail: 'Runs the CLI and the game.' },
      { name: 'Docker', detail: 'Runs the local Hydra head.' },
      { name: 'A new folder', detail: 'Only for this game. Not your home folder, not another project.' },
    ],
  },
  parts: {
    title: 'What you get',
    lead: 'Three parts, being built now. They travel together, so their versions stay in step.',
    items: [
      {
        name: 'Skill',
        detail: 'Tells your agent the order of work, the limits and when to stop and ask you. It keeps keys and passwords out of the chat.',
      },
      {
        name: 'CLI',
        detail: 'Commands that run the local Hydra head, the test wallets and a preview screen where you try the game.',
      },
      {
        name: 'Payment template',
        detail: 'A starter game where buying turns and coins is already wired up. Your agent changes the gameplay and leaves the payment code alone.',
      },
    ],
  },
  pay: {
    title: 'How a player will pay',
    lead: 'This is how the template is designed to take a payment. It is still being built.',
    stops: [
      { name: 'Pick a pack', detail: 'In the game, the player picks turns or coins, for example 5 turns for 2 test ADA.' },
      { name: 'Sign', detail: 'The game server writes the payment. The player approves it with their wallet.' },
      { name: 'Confirm', detail: 'The payment goes into a Hydra head, which confirms it without waiting for the main blockchain.' },
      { name: 'Play', detail: 'The server adds the turns, once per payment.' },
    ],
    wordsTitle: 'Words you will meet',
    words: [
      { term: 'Coding agent', meaning: 'An AI program on your computer that reads and writes files and runs commands.' },
      { term: 'Skill', meaning: 'A set of instructions you add to a coding agent.' },
      { term: 'CLI', meaning: 'A program you run by typing commands in a terminal.' },
      { term: 'Terminal', meaning: 'A window where you type commands. You only open it yourself for OpenCode; otherwise the agent runs the commands.' },
      { term: 'Wallet', meaning: 'The app or key that holds money and approves payments.' },
      { term: 'ADA', meaning: "The currency of the Cardano blockchain. Test ADA looks the same and has no value." },
      { term: 'Hydra head', meaning: 'A small, fast side ledger of Cardano. Here it runs on your own computer, offline.' },
      { term: 'Preprod', meaning: "One of Cardano's public test networks." },
    ],
  },
  game: {
    title: 'The sample game: Neon Racer Arena',
    lead: 'Top-down racing. Change lanes, dodge obstacles, pick up coins. Each race costs one turn.',
    facts: [
      { name: 'Turns and coins', detail: 'Sold in packs for test ADA.' },
      { name: 'Shop', detail: 'Coins buy car upgrades and new paint.' },
      { name: 'One way only', detail: "Coins, items and ranking can't be turned back into ADA. No betting." },
      { name: 'Opponents', detail: 'Races against bots first. Player against player is planned.' },
    ],
    artAlt: 'Drawing of three racing cars on a road with coins and obstacles',
    artNote: 'A drawing, not a screenshot.',
  },
  status: {
    title: 'Where the project is',
    lead: 'Early development. Nothing to install yet.',
    itemHeading: 'Part',
    stateHeading: 'State',
    states: { open: 'Open', building: 'Being built', planned: 'Not yet', unsupported: 'Not supported' },
    rows: [
      { item: 'Public repository, Apache-2.0 license', state: 'open' },
      { item: 'CLI and local Hydra head', state: 'building' },
      { item: 'Payment template and Neon Racer Arena', state: 'building' },
      { item: 'Skill you can install, npm package', state: 'planned' },
      { item: 'Publishing your game to HydraOne', state: 'planned' },
      { item: 'Player against player', state: 'planned' },
      { item: 'Real money (mainnet). Test networks only.', state: 'unsupported' },
    ] as Row[],
  },
  finish: {
    title: 'Follow the build',
    lead: 'Watch the repository to see when the skill can be installed.',
    guide: 'How to open your agent',
  },
  footer: {
    license: 'Open source under Apache-2.0. Test money only.',
    mark: 'The HydraOne logo is a mark of HydraOne and is not covered by the Apache-2.0 license.',
    fonts: 'Fonts: Saira and Barlow, SIL Open Font License.',
    fontLicences: ['Saira license', 'Barlow license'],
  },
};

export type Content = typeof en;
