// The coin shop. Coins and items never turn back into ADA.
import type { Db } from '../db.ts'
import { ApiError } from '../errors.ts'
import { DEFAULT_SKIN_ID, type ShopItem } from './catalog.ts'
import type { Grants } from './grants.ts'

export function createShop(db: Db, grants: Grants, items: ShopItem[]) {
  const owned = db.prepare<[string], { item: string }>('SELECT item FROM player_items WHERE player = ? ORDER BY item')
  const owns = db.prepare<[string, string]>('SELECT 1 FROM player_items WHERE player = ? AND item = ?')
  const add = db.prepare<[string, string]>('INSERT INTO player_items (player, item) VALUES (?, ?)')
  const equipSkin = db.prepare<[string | null, string]>('UPDATE players SET equipped_skin = ? WHERE address = ?')
  const equipped = db.prepare<[string], { equipped_skin: string | null }>(
    'SELECT equipped_skin FROM players WHERE address = ?',
  )

  const find = (itemId: string) => {
    const item = items.find((candidate) => candidate.id === itemId)
    if (!item) throw new ApiError(404, 'ITEM_NOT_FOUND', 'This item is not in the shop.')
    return item
  }
  const itemsOf = (player: string) => owned.all(player).map((row) => row.item)
  const equippedSkinOf = (player: string) => equipped.get(player)?.equipped_skin ?? null
  const inventory = (player: string) => ({
    coins: grants.coinsOf(player),
    items: itemsOf(player),
    equippedSkin: equippedSkinOf(player),
  })

  // Checking, paying and adding the item happen in one transaction.
  const purchase = db.transaction((player: string, itemId: string) => {
    const item = find(itemId)
    if (owns.get(player, item.id)) throw new ApiError(409, 'ALREADY_OWNED', 'You already own this item.')
    if (!grants.spendCoins(player, item.priceCoins)) {
      throw new ApiError(409, 'NOT_ENOUGH_COINS', 'You do not have enough coins.')
    }
    add.run(player, item.id)
    return inventory(player)
  })

  return {
    itemsOf,
    equippedSkinOf,
    purchase,
    equip(player: string, itemId: string) {
      let skin: string | null = null
      if (itemId !== DEFAULT_SKIN_ID) {
        const item = find(itemId)
        if (item.kind !== 'skin') throw new ApiError(400, 'NOT_A_SKIN', 'Only skins can be equipped.')
        if (!owns.get(player, item.id)) throw new ApiError(409, 'NOT_OWNED', 'Buy this skin first.')
        skin = item.id
      }
      // A player without a row has no skin to reset, so the update can safely do nothing.
      equipSkin.run(skin, player)
      return inventory(player)
    },
  }
}

export type Shop = ReturnType<typeof createShop>
