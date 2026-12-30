/** Um pedido que as regras não permitem. A mensagem é mostrada ao streamer. */
export class RegraViolada extends Error {
  override name = 'RegraViolada'
}
