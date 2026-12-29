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
      'Open-source devkit for HydraOne games: your coding agent builds the game, you put a free demo online, and approved studios sell for test ADA.',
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
    roadmap: 'Roadmap',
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
    ask: '“A racing game for my friends. Help me shape it.”',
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
    describeTitle: 'Share your idea',
    pause: 'Pause the animation',
    play: 'Play the animation',
  },
  guide: {
    title: 'Open your agent',
    lead: 'Pick an agent and follow the pictures. After that it types the commands; you say yes and sign in.',
    needsLabel: 'You need',
    needs: ['Your own computer', 'Node.js 22.20+'],
    needsLater: 'Docker comes later, after you approve the plan.',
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
    /** Before anything is installed: the idea becomes a spec that the reader approves. */
    shape: {
      title: 'Shape the idea together',
      lead: 'Your agent asks one easy question at a time and suggests ideas. It shows what Hydra adds:',
      /** In the order of the icons in `render/guide.ts`. */
      adds: ['Players pay for turns and coins at once', 'Winners can get test ADA', 'Your studio earns'],
      noIdea: 'No idea yet?',
      atlas: 'Look at the Gameplay Atlas',
      spec: {
        title: 'Read the spec, then approve',
        hint: 'It writes the gameplay, the economy, the screens and the build plan in docs/game-specs/. No code, nothing installed yet.',
        approved: 'approved',
        alt: 'The folder docs/game-specs/ holds README.md, spec-gameplay-v1.md, spec-economy-v1.md, spec-screens-v1.md and plan-build-v1.md, marked approved.',
      },
      /** The optional lesson of the `learn-hydra` skill. */
      learn: {
        label: 'New to Hydra? Optional',
        hint: 'Your agent offers seven short lessons in pictures, about five minutes. No Docker, no head.',
        then: 'Say yes, open a new chat and ask:',
        ask: 'Teach me Hydra with pictures.',
      },
    },
    head: {
      title: 'Then: your first Hydra head',
      lead: 'A Hydra head is like a local dev server for payments: it keeps test balances on your computer and confirms each payment at once.',
      who: 'Once you approve, your agent prepares your computer: Docker, then Hexcore, the program that runs heads. It asks before installing and says what each command does.',
      /** In the order of the drawings in `render/guide.ts`: the way by hand. */
      steps: [
        { title: 'Open Hexcore', hint: 'Your agent gives you the link. Open it, set a password, press Finish setup and sign in.' },
        { title: 'Create a head', hint: 'Press New Head, name it my-game, press Create head.' },
        { title: 'Copy the address', hint: 'Press Start, then Connect your app. Create a token, copy the WebSocket URL and tell your agent you copied it. It connects your game to it.' },
      ],
      never: 'Never paste it into the chat.',
      /** The build session. Its opening sentence is the agent's to give, so none is shown. */
      build: { title: 'Then it builds, you play', line: 'Your agent gives you the sentence for a new chat. It builds the game from the spec.' },
      /** The second question of a first session: may the agent work in the browser. */
      browser: {
        label: 'Let it use your Chrome?',
        yes: 'Your agent asks once. Yes: it opens Hexcore, creates your head and later fills in your release. It shows you how to allow this (Chrome 144 or newer).',
        warn: 'It can see the open windows of that Chrome. Close what is private.',
        no: 'No: follow the pictures below. Either way, you set the password and sign in.',
      },
      /**
       * Names as Hexcore 2.2.2 shows them, for the drawings. A list is one label
       * on several lines.
       */
      ui: {
        password: 'Password',
        finishSetup: 'Finish setup',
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
        'Check that I have Node.js 22.20 or newer, and help me install it if it is missing. Then add the HydraOne game skill by running: npx skills add Vtechcom/hydraone-game-devkit --skill hydraone-game. I am new to this, so explain what you are doing.',
      askLabel: 'Describe your idea',
      ask: 'I want a racing game for my friends. Help me shape it.',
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
      { name: 'Skill', line: 'Guides your agent, and keeps secrets out of the chat' },
      { name: 'CLI', line: 'Runs and tests your game on your computer' },
      { name: 'Game template', line: 'Turns, coins, shop, matches, deposit and withdraw, ready to change' },
      { name: 'Hydra lessons', line: 'A second skill that teaches you Hydra in pictures' },
    ],
  },
  pay: {
    title: 'How players pay',
    lead: 'In a game that is online. On your own computer, the balance is there from the start.',
    deposit: {
      time: 'About 5 minutes',
      name: 'Deposit',
      line: 'Test ADA from their HydraOne wallet on Cardano into the head',
      cost: 'Fee, currently 1.5 test ADA',
    },
    /** What happens inside the head, where nothing has to be waited for. */
    inside: {
      time: 'At once',
      where: 'In the Hydra head',
      stops: [
        { name: 'Pick a pack', line: '5 turns for 2 test ADA' },
        { name: 'Sign', line: 'With their HydraOne wallet' },
        { name: 'Confirmed', line: 'On the Hydra head' },
        { name: 'Play', line: 'Turns are added once' },
      ],
    },
    withdraw: {
      time: 'A few minutes',
      name: 'Withdraw',
      line: 'What they did not spend goes back to their wallet',
      cost: 'No fee',
    },
    wordsTitle: 'Words explained',
    words: [
      { term: 'Coding agent', meaning: 'An AI program on your computer that reads and writes files and runs commands.' },
      { term: 'Skill', meaning: 'A set of instructions you add to a coding agent.' },
      { term: 'CLI', meaning: 'A program run by typing commands. Your agent types them for you.' },
      { term: 'Terminal', meaning: 'The window where commands are typed. Your agent uses it for you.' },
      { term: 'Wallet', meaning: "Holds money and approves payments. Players use HydraOne's built-in one, signed in by email." },
      { term: 'ADA', meaning: 'The currency of the Cardano blockchain. Test ADA has no value.' },
      { term: 'Spec', meaning: 'The written plan of your game. You approve it before any code is written.' },
      { term: 'Docker', meaning: 'A program that runs your Hydra head on your computer. Not needed until the spec is approved.' },
      { term: 'Hydra head', meaning: 'A small, fast side ledger of Cardano. One runs on your computer; a game online can use the shared one HydraOne runs.' },
      { term: 'Deposit', meaning: 'A player moves test ADA from their Cardano wallet into the Hydra head, to buy in a game.' },
      { term: 'Withdraw', meaning: 'A player takes unspent test ADA out of the head, back to their wallet. In this template, coins do not turn into ADA.' },
      { term: 'Hexcore', meaning: 'A program that runs Hydra heads, with a page in your browser.' },
      { term: 'Preprod', meaning: "One of Cardano's public test networks." },
      { term: 'Studio', meaning: 'Your name as a game maker on HydraOne.' },
    ],
  },
  game: {
    title: 'Neon Racer Arena, two templates',
    facts: ['Dodge and collect', 'Buy turns and coins', 'Solo, or 2 to 4 players', 'Coins buy skins and upgrades'],
    versus: { label: 'In a versus race', facts: ['Items to fight over', 'Cars crash into each other', 'The race speeds up'] },
    artAlt: 'Drawing of three racing cars on a road with coins and obstacles',
    artNote: 'A drawing, not a screenshot.',
    /** By the name given to `hydraone create --template`. */
    templates: {
      payment: 'Sells turns and coins',
      prizes: 'The winner of a versus race is paid in test ADA',
      ask: 'Your agent asks whether winners get ADA, then picks one.',
    },
  },
  /** What a studio gets with the `prizes` template: `references/prizes.md`. */
  earn: {
    title: 'Your studio earns from every sale',
    lead: 'With the prizes template. All amounts in test ADA.',
    sources: [
      { share: '100%', name: 'Coin packs', line: 'A pack for 1 test ADA: you get 1' },
      { share: '100%', name: 'Single runs', line: '10 runs at 1 test ADA: you get 10' },
      { share: '10%', name: 'Versus runs', line: 'The other 90% goes to winners' },
    ],
    example: { label: '100 versus runs at 1 test ADA each', studio: 'Studio: 10', prizes: 'Prizes: 90' },
    auto: {
      name: 'Arrives by itself',
      line: 'Once 1 test ADA has built up, the server sends it to your studio wallet, inside the Hydra head, with no fee. 1 test ADA stays in the prize wallet, one time.',
    },
    rate: {
      name: 'You set the rate',
      line: 'Change the prize in hydraone.json. At 0.8 test ADA per driver you keep 20%.',
    },
  },
  road: {
    title: 'From your computer to HydraOne',
    lead: 'Five steps to your game on HydraOne: 0 USD a month, no server of your own. Then five more so players can pay in test ADA.',
    /** In the order of the drawings in `render/road.ts`. */
    steps: [
      { step: 'Play it on your computer', who: 'together', by: 'You and your agent', hint: 'Your agent starts the game. Open the address it gives and play.' },
      { step: 'Make a free Cloudflare account', who: 'you', by: 'You', hint: 'Cloudflare is a company that runs websites for others. An email and a password are enough to sign up.' },
      { step: 'Put it online', who: 'together', by: 'You and your agent', hint: 'Say yes and your agent deploys. You sign in to Cloudflare and press Allow. Keep your real name out of the address.' },
      { step: 'Share the demo', who: 'you', by: 'You', hint: 'Send the link. Visitors press Try it and play one round alone.' },
      { step: 'Publish on HydraOne', who: 'together', by: 'You, your agent and HydraOne', hint: 'In the Developer Portal. Your agent fills the forms if it may use your Chrome; if not, you do.' },
    ] as (Stage & { hint: string })[],
    /** The two parts of the address, beside step 3. */
    address: {
      game: "game's name",
      account: "your account's name",
      same: 'the same for all your games',
      /** What the drawing shows, for a screen reader. */
      alt: "In https://my-game.my-studio.workers.dev, my-game is the game's name. my-studio is your account's name, the same for all your games.",
    },
    /** What step 5 goes through, and how a later version goes out: `references/release.md`. */
    release: {
      needs: 'Needs a studio HydraOne has approved',
      app: 'Create the app and verify your address',
      submit: 'Fill in the release, then Submit for review. Your agent asks you first.',
      approved: 'HydraOne approves and publishes: beta.hydraone.app/games/my-game',
      next: 'Next version: “New release from the live one”, raise the version number, submit, then “Set live”.',
      alt: 'The release form in the Developer Portal: Version, Entry URL, Name, Banner URL, and the buttons Save and Submit for review.',
    },
    ask: {
      lead: 'Not sure how? Your agent takes you through it.',
      label: 'Paste to your agent',
      text: 'Put my game online and publish it on HydraOne, step by step.',
    },
    /** From the demo to sales through HydraOne's shared head: `references/shared-head.md`. */
    later: {
      title: 'Then: let players pay',
      lead: "Through HydraOne's shared Hydra head, with no server of your own. Do step 5 first: deposits need your app and a release.",
      terms: ['Test ADA only, on preprod', 'No security audit yet', 'HydraOne must approve your studio first', 'HydraOne runs the shared head'],
      /** In the order of the drawings in `render/road.ts`. */
      steps: [
        { step: "Turn on HydraOne's head", who: 'you', by: 'You', hint: "In the Developer Portal, open the page Hydra head and press Use HydraOne's Hydra head. Then switch Allow deposits and withdrawals on for your game." },
        { step: 'Save the token', who: 'agent', by: 'Your agent', hint: "Copy the token and tell your agent. It saves it in your game's .secrets/ folder, outside git." },
        { step: 'Add the addresses', who: 'agent', by: 'Your agent', hint: "Give it the two addresses and your studio's preprod address. It writes them into wrangler.jsonc." },
        { step: 'Deploy again', who: 'together', by: 'You and your agent', hint: 'Your agent shows the summary first. Say yes only if it reads Selling: ON.' },
        { step: 'Try a deposit', who: 'you', by: 'You', hint: "Open your game on HydraOne, signed in with HydraOne's wallet." },
      ] as (Stage & { hint: string })[],
      portal: {
        once: 'shown once',
        alt: 'The page Hydra head shows HYDRA_NODE_URL, BATCHER_URL and HYDRA_NODE_TOKEN. The token is shown once: copy it before you leave the page.',
        keep: 'The token is shown once: copy it before you leave the page.',
      },
      secrets: {
        outside: 'not in git',
        alt: "In your game's folder, .secrets/ holds HYDRA_NODE_TOKEN. The folder is not part of git.",
      },
      settings: {
        fromPortal: '<from the portal>',
        alt: 'In wrangler.jsonc: PAYMENTS is empty, HYDRA_NODE_URL and BATCHER_URL come from the portal, STUDIO_ADDRESS is a preprod address. An address only, never a key.',
        key: 'An address only, never a key or recovery phrase.',
      },
      /** The agent asking, over the summary of `npm run deploy`. */
      deploy: {
        ask: 'Put it online?',
        yes: 'Yes',
        alt: 'Your agent shows the summary, Selling: ON, and asks: put it online?',
      },
      never: 'Never paste the token into the chat.',
      read: 'Read this line',
      /** What to do in the published game, in order. */
      test: ['Press the balance', 'Deposit 3 test ADA or more, sign', 'Wait about 5 minutes', 'Buy a pack, then Withdraw'],
      done: 'Only then say that players can pay.',
      ask: {
        lead: 'Your agent takes you through it. The portal also gives a prompt with your two addresses in it.',
        label: 'Paste to your agent',
        text: "Use the hydraone-game skill to connect my game to HydraOne's shared Hydra head, step by step. Save HYDRA_NODE_TOKEN into .secrets/ from my clipboard; never ask me to paste it into the chat.",
      },
      notes: [
        'Once you sell, the free runs of the demo end. Players keep their data.',
        "Other studios see the transactions of the shared head. HydraOne's policy today is to keep it open for good. It is able to close it; balances then go back to their owners on Cardano.",
      ],
      /** Not in the template: the skill's `references/prizes.md`. */
      prizes: {
        title: 'Want more? Pay winners in test ADA',
        lead: 'The second template has it. Your agent creates it with create --template prizes.',
        facts: [
          'Versus races only: the server decides who won',
          'Prizes come from a wallet of their own. Its key is kept in .secrets/, so back that folder up',
          'One race pays one prize, even if the server restarts',
          'Laws on prize money differ by region: check the ones where your players are',
        ],
        ask: {
          lead: 'Your agent takes you through it, step by step.',
          label: 'Paste to your agent',
          text: 'Use the hydraone-game skill to make my game with create --template prizes, so the winner of a versus race is paid in test ADA, and guide me step by step. Keep PRIZE_WALLET_KEY in .secrets/ and never show it in the chat.',
        },
      },
    },
  },
  /** The stages by the ids the Gameplay Atlas also uses; status and version are in `render/roadmap.ts`. */
  roadmap: {
    title: 'Roadmap: how far can you go?',
    lead: 'Eight stages, from your first Hydra head to smart contracts in real use. Most games need only stages 1 and 2.',
    stage: 'Stage',
    available: 'Available',
    soon: 'Coming soon',
    ready: { learn: 'You learn', build: 'You build' },
    later: { learn: 'You will learn', build: 'You will build' },
    example: 'Example',
    stages: {
      start: {
        name: 'See Hydra',
        line: 'Open a head and move test ADA between two wallets.',
        learn: 'What a Hydra head is, and why a payment inside it is confirmed at once.',
        build: 'A head on your computer with two test wallets.',
        example: 'One wallet sends the other 2 test ADA. Both balances change at once.',
      },
      pay: {
        name: 'Take payments',
        line: 'Sell something, and the goods arrive exactly once.',
        learn: 'How a player signs a payment and your server checks it.',
        build: 'A game that sells turns and coins.',
        example: '5 turns for 2 test ADA, added once even if the page reloads.',
      },
      payout: {
        name: 'Pay out',
        line: "Deposit, withdraw, prizes for winners and the studio's share.",
        learn: 'How money gets into and out of a head, and how your server pays a prize.',
        build: "A game that pays its winner and keeps the studio's share.",
        example: 'Two cars race. The winner is paid in test ADA and your studio keeps 10%.',
      },
      token: {
        name: 'Tokens and NFTs',
        line: 'Items that players own and trade.',
        learn: "How an item on Cardano sits in the player's wallet, not only in your database.",
        build: 'Items your game hands out and players pass to each other.',
        example: 'A car skin that one player sells to another.',
      },
      contract: {
        name: 'The first smart contract',
        line: 'Two players lock test ADA, and the rules pay the winner.',
        learn: 'How to write those rules in Aiken, a language for Cardano contracts.',
        build: 'A contract that holds the stakes of a match.',
        example: 'Each player locks 5 test ADA and the winner gets all 10. No result in time: each takes theirs back.',
      },
      onchain: {
        name: 'Games whose rules run on-chain',
        line: 'Secret choices, shared pools, and every step can be checked.',
        learn: 'How players fix a choice before anybody can see it.',
        build: 'A game where the server cannot change the result.',
        example: "Rock, paper, scissors: neither side can read the other's choice early.",
      },
      data: {
        name: 'Data anybody can check',
        line: 'Public leaderboards, certificates, tickets, and tracing a product to its origin.',
        learn: 'Merkle trees: one short code stands for a long list. And sharding: a fixed number of places in a head serves any number of people.',
        build: 'A page where anybody checks one record against that code.',
        example: 'A leaderboard for 10,000 players, from which nobody can quietly remove a score. Or a batch of coffee: farm, roaster and carrier each sign a step, and the buyer scans a QR code to check it.',
      },
      live: {
        name: 'Running for real',
        line: 'Operating, contracts on the shared head, audits.',
        learn: 'What to watch, what can go wrong and what an audit looks for.',
        build: 'A plan to run your app for people who rely on it.',
        example: 'Practise closing a head of your own while a contract holds money, and check that all of it is back on Cardano.',
      },
    },
    minimal: 'A minimal example for apps that are not games',
    ideas: 'Ideas for every stage: the Gameplay Atlas',
    milestones: 'Follow the coming stages in the GitHub milestones',
    ask: {
      title: 'Do you need a smart contract?',
      line: 'You do not have to know. Tell the agent about your idea; it asks a few plain questions and advises you.',
      what: 'A smart contract is a small program on Cardano that holds money and pays it out by fixed rules.',
      label: 'Paste to your agent',
      /** `{url}` is this section of the page. */
      text: 'Use the hydraone-game skill. Here is my idea: … Tell me which stage of the roadmap ({url}) it needs, and whether it needs a smart contract. Explain it to me simply.',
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
  atlas: {
    meta: {
      title: 'Gameplay Atlas: {total} mechanics for games and apps | HydraOne',
      description:
        'No idea yet? Browse {total} mechanics for a small game or app, see which work today, pick up to three and take them to your coding agent.',
    },
    title: 'Gameplay Atlas',
    /** `{total}` is filled in at build time, here and in `meta`. */
    lead: '{total} mechanics for a small game or app in a browser. Some work today, the rest are coming soon. No idea yet? Start with what you want people to do.',
    stepsLabel: 'How to use it',
    steps: [
      { title: 'Look', line: 'Browse, filter or search. Open a card to see how it plays.' },
      { title: 'Pick up to three', line: 'Press Pick on the ones you like.' },
      { title: 'Copy for your agent', line: 'Paste the message into its chat.' },
    ],
    credit: 'More mechanics, with examples from published games:',
    creditLink: 'Gameplay Atlas by loopyhop',
    json: 'For agents:',
    filtersLabel: 'Filter the mechanics',
    group: 'Group',
    players: 'Players',
    effort: 'Effort',
    search: 'Search',
    all: 'All',
    clear: 'Clear filters',
    /** `{n}` and `{total}` are filled in by the script. */
    count: '{n} of {total} mechanics',
    none: 'Nothing matches. Clear the filters.',
    playersOf: { solo: 'Solo', pair: 'Two players', versus: 'Versus, 2 to 4', many: 'Many people' },
    effortOf: { small: 'Small', medium: 'Medium', large: 'Large' },
    effortTag: { small: 'Small effort', medium: 'Medium effort', large: 'Large effort' },
    apps: 'Not only games',
    status: { label: 'Show', today: 'Works today', soon: 'Coming soon' },
    /** The link from a card to its stage of the roadmap. */
    stage: 'Stage',
    open: 'How it plays',
    loop: 'The loop',
    fun: 'Why it is fun',
    watch: 'Watch out',
    example: 'Example',
    hydra: 'With Hydra',
    turn: 'Turns',
    sell: 'For sale, for coins',
    prize: 'The winner',
    rules: 'What the rules take care of',
    further: 'Further on',
    combines: 'Goes well with',
    words: {
      title: 'Three words you will meet',
      list: [
        { term: 'NFT', line: 'a digital item that one person owns and can pass on.' },
        { term: 'Smart contract', line: 'rules on Cardano that hold money and pay it out by themselves, so the studio does not hold it. “On-chain” means on Cardano, where anyone can check each step.' },
        { term: 'Merkle tree', line: 'one short fingerprint of a long list, so anyone can check that a line is in it.' },
      ],
    },
    hydraNote: 'Works today: players pay with test ADA. The shop sells upgrades and skins, bought once with coins and kept. In a race every driver is equal: upgrades count in solo turns only. With the prizes template the winner can be paid test ADA, only when the server decided who won, never for a score the browser reports. Coins never turn back into ADA.',
    laterNote: 'Coming soon: not ready yet, and the version says which release brings it. You can still talk it over with your agent. Making an app that is not a game? A small example for apps comes in 0.7.0.',
    pick: 'Pick',
    picked: 'Picked',
    bar: {
      title: 'Your picks',
      remove: 'Remove',
      full: 'Three is the most. Remove one to pick another.',
      label: 'For your agent',
      /** `{names}` is filled in by the script, here and in `laterMessage`. */
      notReady: 'Not ready yet: {names}.',
      /** `{names}`, `{ids}`, `{later}` and `{url}` are filled in by the script. */
      message:
        'Use the hydraone-game skill. I like these mechanics from the Gameplay Atlas: {names} ({ids}). Help me shape a game or an app around them.{later} Details: {url}',
      laterMessage: ' These need a later stage of the roadmap: {names}. Tell me what we can build today, and what to leave for later.',
    },
  },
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
