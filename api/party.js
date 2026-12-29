import { serveParty } from '../server/party.js'

export default function handler(req, res) {
  return serveParty(req, res)
}
