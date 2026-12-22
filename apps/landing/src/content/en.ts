/** English copy. `vi.ts` must have the same shape, which `typecheck` enforces. */
export type Who = 'you' | 'agent' | 'together' | 'hydraone';
interface Row {
  step: string;
  who: Who;
  by: string;
}

export const en = {
  lang: 'en',
  meta: {
    title: 'HydraOne Game Devkit: describe a game, your coding agent builds it',
    description:
      'A skill, a CLI and a game template for games where players buy turns or coins with test money. Describe the game to the coding agent on your computer, try it, then publish it to HydraOne.',
    ogAlt: 'A race track seen from above around a drawn racing game',
  },
  nav: {
    skip: 'Skip to content',
    label: 'Sections',
    open: 'Open your agent',
    start: 'Before you start',
    pay: 'Payments',
    publish: 'Publishing',
    languageLabel: 'Language',
    logoAlt: 'HydraOne logo',
  },
  hero: {
    titleLead: 'Describe a game.',
    titleAccent: 'Your coding agent builds it.',
    sub: 'A skill, a CLI and a game template. Players buy turns or coins with test money. Try your game on your own computer, then publish it to HydraOne.',
    needTitle: 'You need a coding agent on your own computer.',
    needBody: "An AI chat website like ChatGPT or claude.ai can't do this.",
    start: 'Start building',
    badgeLine1: 'Open source, Apache-2.0.',
    badgeLine2: 'Test money only.',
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
    skillSmall: 'The agent now knows the steps and the limits',
  },
  steps: {
    label: 'Four steps',
    agentTitle: 'Choose your agent',
    agentLegend: 'Coding agent',
    folderTitle: 'Make a folder',
    folderBody: 'Call it my-game, like any folder. Then open it in your agent.',
    skillTitle: 'Install the skill',
    skillBody: 'Paste one sentence. Your agent does the installing.',
    pictures: 'Show me with pictures',
    describeTitle: 'Describe your game',
    describeBody: 'The agent asks at most three things, builds it, then you play it with test money.',
  },
  guide: {
    title: 'Open your agent',
    lead: 'No terminal needed. Each of these has an app you install and click, like any other program. Pick yours and follow the pictures.',
    pickLabel: 'Which agent?',
    click: 'Click here',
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
        note: 'Open source. It comes with some free models, so you can start without an account.',
        steps: [
          { title: 'Install OpenCode Desktop', body: 'Download the desktop app, open it and you see a message box.' },
          { title: 'Add your folder', body: 'Under the message box, click Default Project, then Add project, and choose my-game.' },
          { title: 'Check the folder name', body: 'Under the message box it now says my-game. You are ready to type.' },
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
    lead: 'Three parts that travel together, so their versions stay in step.',
    items: [
      {
        name: 'Skill',
        detail: 'Tells your agent the order of work, the limits and when to stop and ask you. It keeps keys and passwords out of the chat.',
      },
      {
        name: 'CLI',
        detail: 'Creates the project, runs the local Hydra head and test wallets, opens a preview of your game inside HydraOne, tests a purchase from start to finish, then checks and publishes.',
      },
      {
        name: 'Game template',
        detail: 'The first one is Neon Racer Arena, with turns, coins, a shop and player matches already wired to payments. Your agent changes the gameplay and leaves the payment code alone.',
      },
    ],
  },
  pay: {
    title: 'How a player pays',
    lead: 'This is how the template takes a payment.',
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
      { term: 'Terminal', meaning: 'A window where you type commands. With the apps above you do not need it; the agent runs the commands.' },
      { term: 'Wallet', meaning: 'The app or key that holds money and approves payments.' },
      { term: 'ADA', meaning: "The currency of the Cardano blockchain. Test ADA looks the same and has no value." },
      { term: 'Hydra head', meaning: 'A small, fast side ledger of Cardano. Here it runs on your own computer, offline.' },
      { term: 'Preprod', meaning: "One of Cardano's public test networks." },
      { term: 'Demeter', meaning: 'A service that connects to Cardano for you. Only needed to try deposits and withdrawals.' },
      { term: 'Studio', meaning: 'Your name as a game maker on HydraOne.' },
    ],
  },
  game: {
    title: 'The first template: Neon Racer Arena',
    lead: 'Top-down racing. Change lanes, dodge obstacles, pick up coins. Each race costs one turn.',
    facts: [
      { name: 'Turns and coins', detail: 'Sold in packs for test ADA. Coins buy upgrades and new paint in the shop.' },
      { name: 'Alone or together', detail: 'Race against bots, or 2 to 4 players in a room you join by code or quick match. Bots fill empty places.' },
      { name: 'Fair matches', detail: 'With other players every car is equal; coins only change looks. The winner gets coins and ranking points.' },
      { name: 'One way only', detail: "Coins, items and ranking can't be turned back into ADA. No betting." },
    ],
    artAlt: 'Drawing of three racing cars on a road with coins and obstacles',
    artNote: 'A drawing, not a screenshot.',
  },
  road: {
    title: 'From your computer to HydraOne',
    lead: 'Your agent does most of the work. This is the road, and who drives each part.',
    stepHeading: 'Step',
    whoHeading: 'Who does it',
    rows: [
      { step: 'Describe the game and try it on your computer', who: 'together', by: 'You and your agent' },
      { step: "Try deposits and withdrawals on Cardano's preprod network, with a free Demeter account and a test wallet", who: 'together', by: 'You and your agent' },
      { step: 'Register a studio with your wallet, once', who: 'you', by: 'You' },
      { step: 'Put the game online with a server that stays on. If it stops, payments stop.', who: 'together', by: 'You choose, your agent sets it up' },
      { step: 'Check the game is ready to publish', who: 'agent', by: 'Your agent' },
      { step: 'Send it for review, after you say yes', who: 'together', by: 'You approve, your agent sends' },
      { step: 'Review it, then show it on HydraOne beta', who: 'hydraone', by: 'HydraOne' },
    ] as Row[],
  },
  finish: {
    title: 'Start your first game',
    lead: 'Open your agent, paste the two sentences and play.',
    github: 'View on GitHub',
  },
  footer: {
    license: 'Open source under Apache-2.0. Test money only.',
    mark: 'The HydraOne logo is a mark of HydraOne and is not covered by the Apache-2.0 license.',
    fonts: 'Fonts: Saira and Barlow, SIL Open Font License.',
    fontLicences: ['Saira license', 'Barlow license'],
  },
};

export type Content = typeof en;
