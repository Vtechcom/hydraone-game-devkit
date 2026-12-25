// Every piece of platform UI text, in one place so it is easy to translate.
// Text that belongs to the game itself is in game/text.ts.

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const text = {
  loading: 'Connecting to HydraOne… Buying needs HydraOne\'s own wallet, signed in with email.',
  retry: 'Try again',
  close: 'Close',

  wallet: {
    waiting: 'Waiting for your wallet…',
    note: 'This can take a few seconds.',
  },

  balance: 'Balance',
  turns: 'Runs left',
  coins: 'Coins',
  unknownBalance: '—',
  loadingBalance: 'Loading…',

  tabs: { race: 'Race', versus: 'Versus', packs: 'Get runs', shop: 'Shop', garage: 'Garage' },

  gate: {
    notInHost: {
      title: 'Open this game inside HydraOne',
      body: 'The game needs HydraOne to reach your wallet. For local development, run "hydraone dev" and open the address it prints.',
    },
    noHost: {
      title: 'HydraOne did not answer',
      body: 'The page around the game did not reply in time. If you host this game, check HOST_ORIGINS.',
    },
    noWallet: {
      title: 'No wallet connected',
      body: 'Sign in to HydraOne: the game goes on by itself once your wallet is there. Buying needs HydraOne\'s own wallet, signed in with email.',
    },
    wrongNetwork: {
      title: 'Wrong network',
      body: 'This game runs on the preprod test network. Switch your wallet to preprod.',
    },
    signRejected: {
      title: 'Sign-in cancelled',
      body: 'You rejected the signature. It only proves the wallet is yours and moves no funds.',
    },
    signFailed: {
      title: 'Sign-in failed',
      body: 'The wallet or the game server could not complete the sign-in. If it fails again, sign in to HydraOne with your email, which uses its own wallet.',
    },
    wrongKey: {
      title: 'Signed with another key',
      body: 'Your wallet did not sign with the payment key of your address, but with another one such as its stake key, so the game cannot tell that the address is yours. Use another wallet, or sign in to HydraOne with your email.',
    },
    serverDown: { title: 'Game server unavailable', body: 'The game server did not answer.' },
    signedOut: { title: 'Signed out', body: 'Your session ended or the wallet changed. Sign in again with your wallet.' },
    dailyLimit: {
      title: 'No free visits left today',
      body: 'This game has used its free visits for today. They come back at 00:00 UTC.',
    },
    signIn: 'Sign in',
  },

  trial: {
    start: 'Try it',
    note: 'The result is not kept. An account, the shop and versus play need HydraOne.',
    /** For a visitor of a deployed game, in place of the developer's hint. */
    invite: 'You can try a race here. Playing with an account, the shop and versus is done in HydraOne.',
    notKept: 'The result is not kept.',
    back: 'Back',
  },

  node: {
    disconnected:
      'The game server has lost its connection to the Hydra head. Buying is paused; you can still race the runs you have.',
    notOpen: (status: string) => `The Hydra head is not open (${status}). Buying is paused.`,
  },

  race: {
    start: 'Start race',
    starting: 'Starting…',
    costsOne: 'A race uses 1 run.',
    resume: 'Resume race',
    resumeNote: 'Starts again from the start line and uses no run.',
    noTurns: 'No runs left',
    noTurnsBody: 'Buy a pack to keep racing.',
    getTurns: 'Get runs',
    freeLeft: (left: number, perDay: number) => `${left} of ${perDay} free runs left today. The day ends at 00:00 UTC.`,
    freeTomorrow: 'New free runs arrive at 00:00 UTC.',
  },

  packs: {
    intro: 'Paid with test ADA from your balance in the Hydra head, with HydraOne\'s own wallet.',
    turns: (amount: number) => plural(amount, 'run', 'runs'),
    coins: (amount: number) => plural(amount, 'coin', 'coins'),
    buy: (price: string) => `Buy for ${price}`,
    belowPrice: 'Your balance is below this price.',
    none: 'No packs are on sale.',
    notOnSale: (perDay: number) =>
      `Sales are not open yet. Every player gets ${plural(perDay, 'free run', 'free runs')} a day.`,
    closed: 'Not on sale yet',
  },

  ada: (amount: string) => `${amount} ADA`,

  openOrder: {
    created: (what: string, price: string) => `Unfinished purchase: ${what} for ${price}.`,
    submitted: (what: string, price: string) => `Payment sent for ${what} (${price}). Waiting for the head to confirm it.`,
    timeLeft: (time: string) => `Expires in ${time}`,
    resume: 'Resume payment',
  },

  purchase: {
    title: 'Purchase',
    summary: (what: string, price: string) => `${what} for ${price}`,
    creating: 'Preparing your order…',
    review: 'Your open order is not what you just pressed. Only one can be open at a time. This is what it buys:',
    reviewPay: (price: string) => `Sign and pay ${price}`,
    reviewLater: 'Not now',
    signing: 'Confirm the payment in your wallet.',
    submitting: 'Sending the payment…',
    confirming: 'Waiting for the head to confirm…',
    confirmed: (what: string) => `Paid. ${what} added to your account.`,
    waiting: 'The head has not confirmed yet. Your purchase is added automatically once it does; you can close this.',
    expired:
      'This order expired before it was paid. If a payment still reaches the head, the purchase is added automatically.',
    rejected: 'The head rejected this payment. Nothing was added.',
    signatureRejected: 'You rejected the signature. Nothing was paid, and the order stays open for a few minutes.',
    signatureTimedOut: 'The wallet did not answer in time. Nothing was paid.',
    signatureFailed: 'The wallet could not sign the payment. Nothing was paid. This game needs a HydraOne wallet: browser extension wallets cannot pay here.',
    insufficientTitle: 'Not enough balance',
    insufficientOffline: 'This is an offline test head: use “Fund test ADA” in the dev host, then try again.',
    insufficientOnline: 'Your balance in the Hydra head is lower than the price.',
    nodeDown: 'The game cannot reach the Hydra head right now. Try again shortly.',
    failed: 'The purchase did not go through.',
  },

  // Deposits and withdrawals, where the server names a batcher (BATCHER_URL). Players know it as
  // "the deposit service".
  money: {
    title: 'Your test ADA',
    open: (balance: string) => `Balance ${balance}. Deposit or withdraw`,
    deposit: 'Deposit',
    withdraw: 'Withdraw',
    balance: 'Balance in the game',
    depositAmount: 'ADA to play with',
    withdrawAmount: 'ADA to withdraw',
    toPlay: 'To play with',
    fee: 'Deposit fee',
    total: 'From your Cardano wallet',
    networkFee: 'Your wallet also pays the small network fee of the Cardano transaction.',
    depositTime: (time: string) => `A deposit takes minutes, not seconds: about ${time} right now. You can keep playing.`,
    withdrawTime: (time: string) => `It reaches your Cardano wallet in about ${time}.`,
    time: (seconds: number) => (seconds < 90 ? 'a minute' : `${Math.round(seconds / 60)} minutes`),
    about: (time: string) => `About ${time}.`,
    keep: 'What stays in the game has to be nothing or at least 1 ADA.',
    everything: 'Everything',
    trust:
      'Once your ADA is in the head, the operator of the head holds it. On HydraOne\'s shared head that is HydraOne. Getting it out again needs them.',
    steps: { preparing: 'Preparing…', signing: 'Confirm in your wallet.', sending: 'Sending…' },
    sent: {
      deposit: 'Deposit sent. It shows in your balance once it is in the head.',
      withdraw: 'Withdrawal sent. The money has left your balance in the game.',
      refund: 'Asked for the money back. It goes to your Cardano wallet.',
    },
    blocked: {
      loading: 'Asking the deposit service…',
      unreachable: 'The deposit service did not answer. Try again in a moment.',
      otherNetwork: 'The deposit service is not on the preprod test network, so nothing can be moved.',
      noHead: 'The game cannot reach the Hydra head right now. Try again shortly.',
      otherHead: 'The deposit service serves another head than this game, so nothing can be moved.',
      noContract: 'Deposits are not available for this head yet: the game has no address of the contract.',
      otherContract: 'The deposit service uses another contract than this game knows, so nothing can be moved.',
      paused: 'The deposit service is paused. Money on its way keeps its place; try again later.',
    },
    problems: {
      invalid: 'Type an amount such as 5 or 2.5.',
      belowMinimum: (minimum: string) => `The smallest deposit is ${minimum}.`,
      aboveMaximum: (maximum: string) => `The largest deposit is ${maximum}.`,
      tooSmall: (minimum: string) => `The smallest withdrawal is ${minimum}.`,
      overBalance: () => 'That is more than your balance.',
      leavesTooLittle: () => 'Leave nothing or at least 1 ADA: take everything, or a little less.',
    },
    list: 'Deposits and withdrawals',
    row: {
      deposit: (amount: string) => `Deposit of ${amount}`,
      withdrawal: (amount: string) => `Withdrawal of ${amount}`,
    },
    status: {
      deposit: {
        created: 'Not signed.',
        submitted: 'Sent to Cardano. Waiting to be included.',
        waiting: 'On Cardano. Waiting to be moved into the head.',
        batched: 'Moving into the head.',
        done: 'In your balance.',
        expired: 'Never reached Cardano. Nothing was taken.',
        refundable: 'Not moved into the head in time. You can take the money back.',
        refunded: 'Back in your Cardano wallet.',
        returned: 'The head did not take it in time. It is back in your Cardano wallet, with the deposit fee.',
        cancelled: 'Cancelled.',
      },
      withdrawal: {
        created: 'Not signed.',
        submitted: 'Sent to the head.',
        waiting: 'Waiting to be paid out.',
        batched: 'On its way to your Cardano wallet.',
        done: 'In your Cardano wallet.',
        expired: 'Never reached the head. Nothing was taken.',
        refundable: 'Not paid out.',
        refunded: 'Back in your balance.',
        returned: 'Back in your balance.',
        cancelled: 'Cancelled. The money is back in your balance.',
      },
    },
    takeBack: 'Take it back',
    takingBack: 'Taking it back…',
    details: 'Details',
    dismiss: 'OK',
    done: {
      deposit: (amount: string) => `${amount} is now in your balance.`,
      withdrawal: (amount: string) => `${amount} arrived in your Cardano wallet.`,
      refunded: (amount: string) => `${amount} is back in your Cardano wallet.`,
      returned: (amount: string) =>
        `The head did not take your deposit in time. ${amount}, the deposit fee included, is back in your Cardano wallet.`,
      cancelled: (amount: string) => `The withdrawal of ${amount} was cancelled. It is back in your balance.`,
      expired: 'A transfer never reached the chain. Nothing was taken.',
    },
    refused: (reason: string) =>
      `The deposit service sent a transaction that is not what this page shows, so nothing was signed. ${reason}`,
    feeChanged: (fee: string) => `The deposit fee is now ${fee}. Check the new total and press Deposit again.`,
    signatureRejected: 'You rejected the signature. Nothing was moved.',
    signatureTimedOut: 'The wallet did not answer in time. Nothing was moved.',
    signatureFailed: 'The wallet could not sign. Nothing was moved.',
    gameDown: 'The game cannot reach the Hydra head right now. Try again shortly.',
    gameNotEnabled: 'Deposits are not available for this game right now. You can still withdraw what you have.',
  },

  shop: {
    intro: 'Spend the coins you collect on the track. No wallet signature needed.',
    price: (coins: number) => plural(coins, 'coin', 'coins'),
    buy: 'Buy',
    owned: 'Owned',
    short: (coins: number) => `Need ${plural(coins, 'more coin', 'more coins')}`,
    none: 'The shop is empty.',
  },

  garage: {
    skins: 'Skins',
    upgrades: 'Upgrades',
    equip: 'Equip',
    equipped: 'Equipped',
    active: 'Active on every race',
    noUpgrades: 'No upgrades yet. Buy them in the shop.',
  },

  run: { saving: 'Saving your result…' },

  result: {
    title: 'Race over',
    score: 'Score',
    collected: 'Coins collected',
    added: 'Coins added',
    total: 'Coins now',
    capped: (max: number) => `A race pays at most ${plural(max, 'coin', 'coins')}.`,
    notSaved: 'Your result could not be saved.',
    again: 'Race again',
    lobby: 'Back to lobby',
  },

  versus: {
    title: 'Versus',
    roomClosed: 'The room was closed because the race did not start.',
    intro: (winnerCoins: number) =>
      `Race 2 to 4 drivers on one track. Bots fill the empty places. The winner gets ${plural(winnerCoins, 'extra coin', 'extra coins')}.`,
    noUpgrades: 'Upgrades do not count here: only your skin shows.',
    cost: 'A race uses 1 run, taken when it starts. Leaving a running race does not return it.',
    rating: (rating: number) => `Your rating: ${rating}`,
    quick: 'Quick match',
    create: 'Create a room',
    code: 'Room code',
    join: 'Join',
    connecting: 'Connecting to the race server…',
    replaced: 'Versus is open in another tab or window with this account.',
    useHere: 'Use it here',
    quickRoom: 'Quick match',
    room: (code: string) => `Room ${code}`,
    share: 'Share this code with the other drivers.',
    you: 'You',
    botName: (number: number) => `Bot ${number}`,
    nameLabel: 'Your name',
    saveName: 'Save',
    /** The server gives these to players who have not chosen a name, one word of each. */
    callsigns: {
      first: [
        'Swift', 'Neon', 'Turbo', 'Rapid', 'Lucky', 'Sly', 'Bold', 'Night', 'Solar', 'Lunar', 'Hyper', 'Iron', 'Red',
        'Blue', 'Gold', 'Vivid', 'Quick', 'Wild', 'Zero', 'Nova', 'Brave', 'Calm', 'Keen', 'Cosmo', 'Dusk', 'Amber',
        'Jade', 'Ruby', 'Onyx', 'Polar', 'Echo', 'Flash',
      ],
      second: [
        'Otter', 'Fox', 'Lynx', 'Hawk', 'Wolf', 'Panda', 'Tiger', 'Falcon', 'Viper', 'Shark', 'Raven', 'Gecko',
        'Bison', 'Cobra', 'Heron', 'Koala', 'Moose', 'Orca', 'Puma', 'Rhino', 'Seal', 'Toad', 'Yak', 'Zebra', 'Crane',
        'Dingo', 'Eagle', 'Ferret', 'Ibis', 'Jackal', 'Lemur', 'Mole',
      ],
    },
    host: 'Host',
    open: 'Open: a bot takes this place',
    start: 'Start race',
    waitingHost: 'Waiting for the host to start the race.',
    startsIn: (seconds: number) => `The race starts in ${seconds}…`,
    leave: 'Leave',
    leaveRace: 'Leave race',
    confirmLeave: 'Give up? The run is not returned',
    reconnecting: 'Reconnecting…',
    finished: 'Finish! Waiting for the others…',
    result: 'Race results',
    place: (place: number) => `#${place}`,
    left: 'Left',
    trackCoins: (coins: number) => plural(coins, 'coin', 'coins'),
    coinsAdded: 'Coins added',
    coinsNow: 'Coins now',
    ratingNow: 'Rating',
    again: 'Back to versus',
    aborted: 'The race was interrupted by the server. Your run was returned.',
    abortedPending: 'The race was stopped by a server problem. Your run will be returned shortly.',
  },

  errors: {
    network: 'The game server did not answer. Check your connection and try again.',
    generic: 'Something went wrong. Try again.',
    dailyLimit: 'This game has used its free visits for today. They come back at 00:00 UTC.',
  },
};
