export const head = {
  url: process.env['HYDRA_NODE_URL'] ?? '',
  token: process.env['HYDRA_NODE_TOKEN'] ?? '',
  nodeKeyPath: process.env['NODE_CARDANO_SK'] ?? '',
}

export const missingVariables = ['HYDRA_NODE_URL', 'HYDRA_NODE_TOKEN', 'NODE_CARDANO_SK'].filter(
  (name) => !process.env[name],
)
