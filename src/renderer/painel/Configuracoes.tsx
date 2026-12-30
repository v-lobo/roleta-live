import type { EstadoDoPainel } from '../../compartilhado/painel'
import { Bloqueados } from './Bloqueados'
import { MensagensDoChat } from './MensagensDoChat'
import type { Pedir } from './Painel'
import { VolumeDaRoleta } from './VolumeDaRoleta'

export function Configuracoes({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  return (
    <main className="configuracoes">
      <MensagensDoChat estado={estado} pedir={pedir} />
      <div className="preparo">
        <VolumeDaRoleta volume={estado.volume} pedir={pedir} />
        <section>
          <h2>Roleta no OBS</h2>
          <ol className="passos">
            <li>No OBS, adicione uma fonte do tipo Navegador.</li>
            <li>No campo URL, cole o endereço que fica no rodapé desta janela.</li>
            <li>Use 1280 de largura e 720 de altura. Depois, posicione e redimensione à vontade.</li>
            <li>Marque “Controlar áudio via OBS” para o som da roleta entrar no mixer.</li>
          </ol>
        </section>
        <Bloqueados bloqueados={estado.bloqueados} pedir={pedir} />
      </div>
    </main>
  )
}
