/** Fixa de propósito: o endereço fica salvo na fonte de navegador do OBS. */
export const PORTA_DA_ROLETA = 47900

// O IP evita que "localhost" seja resolvido para IPv6, onde o servidor não escuta.
export const ORIGEM_DA_ROLETA = `http://127.0.0.1:${PORTA_DA_ROLETA}`
export const ENDERECO_DA_ROLETA = `${ORIGEM_DA_ROLETA}/roleta`
