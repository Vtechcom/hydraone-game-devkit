// The browser build of cardano-serialization-lib, for a Worker: a Worker takes WebAssembly by
// import only and instantiates it itself. wrangler.jsonc puts this file in place of the package.
import * as bindings from '@emurgo/cardano-serialization-lib-browser/cardano_serialization_lib_bg.js'
import wasm from '@emurgo/cardano-serialization-lib-browser/cardano_serialization_lib_bg.wasm'

const instance = new WebAssembly.Instance(wasm, { './cardano_serialization_lib_bg.js': bindings })
bindings.__wbg_set_wasm(instance.exports)

export * from '@emurgo/cardano-serialization-lib-browser/cardano_serialization_lib_bg.js'
