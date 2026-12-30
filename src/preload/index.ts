import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  CANAL_DE_ACAO,
  CANAL_DO_ESTADO,
  CANAL_LER_ESTADO,
  type Acoes,
  type EstadoDoPainel,
  type PonteDoPainel,
  type Resposta
} from '../compartilhado/painel'

const pedir = (nome: keyof Acoes, ...dados: unknown[]): Promise<Resposta> =>
  ipcRenderer.invoke(CANAL_DE_ACAO, nome, dados) as Promise<Resposta>

const ponte: PonteDoPainel = {
  lerEstado: () => ipcRenderer.invoke(CANAL_LER_ESTADO) as Promise<EstadoDoPainel>,
  aoMudar: (ouvinte) => {
    const repassar = (_evento: IpcRendererEvent, estado: EstadoDoPainel): void => ouvinte(estado)
    ipcRenderer.on(CANAL_DO_ESTADO, repassar)
    return () => ipcRenderer.off(CANAL_DO_ESTADO, repassar)
  },
  conectarConta: () => pedir('conectarConta'),
  cancelarLogin: () => pedir('cancelarLogin'),
  desconectarConta: () => pedir('desconectarConta'),
  abrirPaginaDeLogin: () => pedir('abrirPaginaDeLogin'),
  copiar: (texto) => pedir('copiar', texto),
  abrirSorteio: (configuracao) => pedir('abrirSorteio', configuracao),
  girar: () => pedir('girar'),
  encerrarSorteio: () => pedir('encerrarSorteio')
}

contextBridge.exposeInMainWorld('pokeroleta', ponte)
