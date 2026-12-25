/** English copy. `vi.ts` must have the same shape, which `typecheck` enforces. */
export type Who = 'you' | 'agent' | 'together' | 'hydraone';
interface Stage {
  step: string;
  who: Who;
  by: string;
}

export const en = {
  lang: 'en',
  meta: {
    title: 'Describe a game, your coding agent builds it | HydraOne',
    description:
      'Open-source devkit for HydraOne games: your coding agent builds the game, you try purchases with test ADA, then put a free demo online.',
    ogAlt: 'HydraOne Game Devkit: a drawn racing game beside a race track, with the logos of the supported coding agents',
    ogNote: 'Works with these coding agents',
  },
  nav: {
    skip: 'Skip to content',
    label: 'Sections',
    open: 'Open your agent',
    pay: 'Payments',
    game: 'Game',
    publish: 'Online',
    start: 'Start',
    languageLabel: 'Language',
    logoAlt: 'HydraOne logo',
  },
  hero: {
    titleLead: 'Describe a game.',
    titleAccent: 'Your coding agent builds it.',
    sub: 'A skill, a CLI and a game template. Players pay with test ADA.',
    needTitle: 'Needs a coding agent on your computer',
    needBody: "Chat websites can't do this.",
    start: 'Start building',
    badgeSource: 'Open source',
    badgeMoney: 'Test money only',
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
    skillSmall: 'Your agent knows the steps',
  },
  steps: {
    label: 'Four steps',
    agentTitle: 'Choose an agent',
    agentLegend: 'Coding agent',
    folderTitle: 'Make a folder',
    skillTitle: 'Add the skill',
    describeTitle: 'Describe your game',
    pause: 'Pause the animation',
    play: 'Play the animation',
  },
  guide: {
    title: 'Open your agent',
    lead: 'Pick an agent and follow the pictures. You will also use a terminal, and we show you where it is.',
    needsLabel: 'You need',
    needs: ['Your own computer', 'Node.js 22.20+', 'Docker'],
    notsLabel: 'Will not work',
    nots: ['Chat websites', 'Cloud sessions'],
    pickLabel: 'Which agent?',
    click: 'Click here',
    drawn: 'Drawings, not screenshots. A button may move when an app updates.',
    folder: {
      title: 'Make a folder named my-game',
      hint: 'Right-click, then New folder',
    },
    agents: {
      claude: {
        note: 'Needs a paid Claude plan',
        steps: [
          { title: 'Install Claude', hint: 'Download and sign in' },
          { title: 'Click </>', hint: 'Top left corner' },
          { title: 'Pick your folder', hint: 'Change folder, my-game, Local' },
        ],
      },
      codex: {
        note: 'In the ChatGPT app, not the website',
        steps: [
          { title: 'Install ChatGPT', hint: 'Download and sign in' },
          { title: 'Switch to Codex', hint: 'Menu at the top left' },
          { title: 'New project', hint: 'This computer, Choose project' },
          { title: 'Add the folder', hint: 'my-game, then Create project' },
        ],
      },
      antigravity: {
        note: 'Needs a Google account',
        steps: [
          { title: 'Install Antigravity', hint: 'Sign in with Google' },
          { title: 'New Project', hint: 'Click the name above the box' },
          { title: 'Add the folder', hint: 'This Computer, my-game, Next' },
        ],
      },
      opencode: {
        note: 'Free models, no account needed',
        steps: [
          { title: 'Install OpenCode', hint: 'The desktop app' },
          { title: 'Add project', hint: 'Default Project, Add project' },
          { title: 'Check the name', hint: 'It now says my-game' },
        ],
      },
    },
    download: 'Get the app',
    head: {
      title: 'Open your first Hydra head',
      lead: 'A Hydra head is like a local dev server for payments: it keeps test balances on your computer and confirms each payment at once.',
      who: 'Before it builds your game, your agent walks you through this. Nothing runs hidden.',
      steps: [
        { title: 'Open a terminal', hint: 'Mac: ⌘ + Space, type Terminal. Windows: Start, type Terminal.' },
        { title: 'Start Hexcore', hint: 'It runs the head. Paste each line, press Enter, keep the window open.' },
        { title: 'Create a head', hint: 'Open the link, set a password, finish, sign in. Press New Head, name it my-game, press Create head.' },
        { title: 'Get the address', hint: 'Press Start, then Connect your app. Create a token and copy the WebSocket URL.' },
        { title: 'Connect your game', hint: 'In a new terminal, type cd, a space, drag my-game in, press Enter. Paste the URL here, never in the chat.' },
      ],
      /** The optional lesson of the `learn-hydra` skill. */
      learn: {
        label: 'New to Hydra? Optional',
        hint: 'Seven pictures, about five minutes. No Docker, no head.',
        add: 'Ask your agent to run:',
        then: 'Then ask it:',
        ask: 'Teach me Hydra with pictures.',
      },
      openLink: 'Open this link',
      pasteHere: 'Paste here',
      /**
       * Names as Hexcore 2.2.2 shows them, for the drawings. A list is one label
       * on several lines.
       */
      ui: {
        name: 'Name',
        purpose: 'Purpose',
        tryHere: ['Try it on this', 'machine'],
        cardano: ['Connect to the', 'Cardano network'],
        createHead: 'Create head',
        running: 'Running',
        openNext: ['The head is open.', 'Next: connect your', 'application'],
        console: 'Console',
        connectApp: ['Connect your', 'app'],
        resources: 'Resources',
        connect: 'Connect',
        accessToken: 'Access token',
        createToken: 'Create token',
        wsUrl: 'WebSocket URL',
      },
    },
    paste: {
      title: 'Paste to your agent',
      lead: 'Into its chat box, not a terminal. Send the first. When it is done, send the second in a new chat.',
      installLabel: 'Add the skill',
      install:
        'Check that I have Node.js 22.20 or newer and Docker, and help me install whatever is missing. Then add the HydraOne game skill by running: npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game. I am new to this, so explain what you are doing.',
      askLabel: 'Describe your game',
      ask: 'Make a racing game: 5 turns for 2 ADA.',
      copy: 'Copy',
      copied: 'Copied',
      selected: 'Selected',
      /** Beside the install sentence; the number comes from SKILL.md. */
      version: 'Version',
      changes: 'what changed',
      upgrade: {
        title: 'Already have the skill? Upgrade it',
        lead: 'Paste this to your agent. When it is done, start a new chat: an open one keeps the old text.',
        label: 'Upgrade the skill',
        ask: 'In the folder where I added the HydraOne game skill, run: npx skills update hydraone-game --project. Then tell me which version of the skill is installed now (metadata.version in its SKILL.md), and help me bring the hydraone CLI to the same version.',
        terminal: 'Or type this in a terminal, in that folder:',
        keeps: 'A game you already created keeps its own copy of the template. Upgrading does not change it.',
      },
    },
  },
  parts: {
    title: 'What is inside',
    items: [
      { name: 'Skill', line: 'Guides your agent, and keeps keys out of the chat' },
      { name: 'CLI', line: 'Runs and tests your game on your computer' },
      { name: 'Game template', line: 'Turns, coins, shop and matches, ready to change' },
      { name: 'Hydra lessons', line: 'A second skill that teaches you Hydra in pictures' },
    ],
  },
  pay: {
    title: 'How players pay',
    stops: [
      { name: 'Pick a pack', line: '5 turns for 2 test ADA' },
      { name: 'Sign', line: 'With their HydraOne wallet, signed in by email' },
      { name: 'Confirm', line: 'On a Hydra head' },
      { name: 'Play', line: 'Turns are added once' },
    ],
    wordsTitle: 'Words explained',
    words: [
      { term: 'Coding agent', meaning: 'An AI program on your computer that reads and writes files and runs commands.' },
      { term: 'Skill', meaning: 'A set of instructions you add to a coding agent.' },
      { term: 'CLI', meaning: 'A program run by typing commands. Your agent types most of them.' },
      { term: 'Terminal', meaning: 'The window where you type commands. You need it for your Hydra head.' },
      { term: 'Wallet', meaning: "Holds money and approves payments. Players use HydraOne's built-in one." },
      { term: 'ADA', meaning: 'The currency of the Cardano blockchain. Test ADA has no value.' },
      { term: 'Hydra head', meaning: 'A small, fast side ledger of Cardano. You open one on your own computer.' },
      { term: 'Hexcore', meaning: 'A program that runs Hydra heads, with a page in your browser.' },
      { term: 'Preprod', meaning: "One of Cardano's public test networks." },
      { term: 'Studio', meaning: 'Your name as a game maker on HydraOne.' },
    ],
  },
  game: {
    title: 'First template: Neon Racer Arena',
    facts: ['Dodge and collect', 'Buy turns and coins', 'Solo, or 2 to 4 players', 'No betting, no cashing out coins'],
    artAlt: 'Drawing of three racing cars on a road with coins and obstacles',
    artNote: 'A drawing, not a screenshot.',
  },
  road: {
    title: 'From your computer to HydraOne',
    lead: 'Five steps to a free demo online: 0 USD a month, no server of your own. Then HydraOne\'s shared Hydra head lets players pay in test ADA.',
    /** In the order of the drawings in `render/road.ts`. */
    steps: [
      { step: 'Play it on your computer', who: 'together', by: 'You and your agent', hint: 'Your game runs, and you have tried it.' },
      { step: 'Make a free Cloudflare account', who: 'you', by: 'You', hint: 'Cloudflare is a company that runs websites for others. An email and a password are enough to sign up.' },
      { step: 'Run npm run deploy', who: 'you', by: 'You', hint: "In a terminal, in your game's folder. Choose the address, and leave your real name out of it." },
      { step: 'Share the demo', who: 'you', by: 'You', hint: 'Send the link. Visitors press Try it and play one round alone.' },
      { step: 'See it inside HydraOne', who: 'together', by: 'You and your agent', hint: 'Add your address in the Developer Portal, save a draft, then open the preview.' },
    ] as (Stage & { hint: string })[],
    /** The two parts of the address, beside step 3. */
    address: {
      game: "game's name",
      account: "your account's name",
      same: 'the same for all your games',
      /** What the drawing shows, for a screen reader. */
      alt: "In https://my-game.my-studio.workers.dev, my-game is the game's name. my-studio is your account's name, the same for all your games.",
    },
    /** What step 5 gives, needs, and must not do. */
    preview: {
      only: 'Only your studio sees it',
      with: 'Accounts, free runs, shop and versus',
      needs: 'Needs a studio HydraOne has approved',
      noReview: 'Do not press Submit for review.',
    },
    ask: {
      lead: 'Not sure how? Your agent takes you through it.',
      label: 'Paste to your agent',
      text: 'Put my game online as a free demo, step by step.',
    },
    later: {
      title: 'Then: let players pay',
      items: [
        { step: 'Turn on HydraOne\'s Hydra head', who: 'you', by: 'You, in the Developer Portal' },
        { step: 'Connect the game and deploy again', who: 'together', by: 'You and your agent' },
        { step: 'Send for review, then live on HydraOne beta', who: 'hydraone', by: 'HydraOne approves' },
      ] as Stage[],
      note: 'Open now on preprod, with test ADA only, to studios HydraOne has approved. Players deposit with their HydraOne wallet and pay a deposit fee, currently 1.5 ADA; withdrawing has no fee. The head is shared and HydraOne runs it.',
    },
  },
  finish: {
    /** The banner over the finish line, and the word painted on the road of the drawing. */
    flag: 'Finish!',
    line: 'FINISH',
    title: 'Start your first game',
    github: 'View on GitHub',
  },
  footer: {
    copyright: '© 2026 HydraOne · Open source (Apache-2.0)',
    licenses: 'Licenses',
  },
  /** The page behind the "Licenses" link of the footer. */
  licenses: {
    title: 'Licenses',
    code: 'The code and drawings of this project are open source, under the Apache-2.0 license.',
    logo: 'The HydraOne logo is not covered by that license.',
    fonts: 'Fonts',
    icons: 'Icons',
    fullText: 'Full license text',
    back: 'Back to the home page',
  },
};

export type Content = typeof en;
