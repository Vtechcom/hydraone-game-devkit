// The browser build of cardano-message-signing, for a Worker: a Worker takes WebAssembly by import
// only and instantiates it itself. wrangler.jsonc puts this file in place of the Node.js package.
import * as bindings from '@emurgo/cardano-message-signing-browser/cardano_message_signing_bg.js'
import wasm from '@emurgo/cardano-message-signing-browser/cardano_message_signing_bg.wasm'

const instance = new WebAssembly.Instance(wasm, { './cardano_message_signing_bg.js': bindings })
bindings.__wbg_set_wasm(instance.exports)

export * from '@emurgo/cardano-message-signing-browser/cardano_message_signing_bg.js'
