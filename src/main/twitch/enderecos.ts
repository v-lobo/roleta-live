/** Público por definição: identifica o cadastro do PokeRoleta e não dá acesso a nenhuma conta. */
export const CLIENT_ID = '6b7ppjzm22o036smsstntlboklxv29'

export interface EnderecosDaTwitch {
  login: string
  api: string
  eventos: string
}

export const TWITCH: EnderecosDaTwitch = {
  login: 'https://id.twitch.tv/oauth2',
  api: 'https://api.twitch.tv/helix',
  eventos: 'wss://eventsub.wss.twitch.tv/ws'
}

/** Ler o chat, conferir seguidores e listar quem está no chat. */
export const PERMISSOES_DO_STREAMER = [
  'user:read:chat',
  'moderator:read:followers',
  'moderator:read:chatters'
]
