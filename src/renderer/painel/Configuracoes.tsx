import type { EstadoDoPainel } from '../../compartilhado/painel'
import { Bloqueados } from './Bloqueados'
import { MensagensDoChat } from './MensagensDoChat'
import type { Pedir } from './Painel'
import { TelaDaRoleta } from './TelaDaRoleta'
import { VersaoDoPrograma } from './VersaoDoPrograma'
import { VolumeDaRoleta } from './VolumeDaRoleta'
import { ZerarRankings } from './ZerarRankings'

export function Configuracoes({ estado, pedir }: { estado: EstadoDoPainel; pedir: Pedir }) {
  const { conta } = estado
  return (
    <main className="configuracoes">
      <MensagensDoChat estado={estado} pedir={pedir} />
      <div className="preparo">
        <TelaDaRoleta tela={estado.tela} pedir={pedir} />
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
        <ZerarRankings desde={estado.rankingsDesde} pedir={pedir} />
        {conta.tipo === 'conectada' && (
          <section>
            <h2>Conta do canal</h2>
            <div className="quem-fala">
              <span>
                Conectado como <strong>{conta.usuario.nome}</strong>.
              </span>
              <button onClick={() => void pedir(window.pokeroleta.desconectarConta('streamer'))}>
                Desconectar
              </button>
            </div>
          </section>
        )}
        <VersaoDoPrograma
          versao={estado.versao}
          atualizacao={estado.atualizacao}
          comBloco={estado.bloco !== null}
          pedir={pedir}
        />
      </div>
    </main>
  )
}
