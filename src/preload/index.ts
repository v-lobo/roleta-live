import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  CANAL_DE_ACAO,
  CANAL_DE_CONSULTA,
  CANAL_DO_ESTADO,
  NOMES_DAS_ACOES,
  NOMES_DAS_CONSULTAS,
  type Acoes,
  type Consultas,
  type EstadoDoPainel,
  type PonteDoPainel
} from '../compartilhado/painel'

const criarPedidos = (canal: string, nomes: readonly string[]) =>
  Object.fromEntries(
    nomes.map((nome) => [nome, (...dados: unknown[]) => ipcRenderer.invoke(canal, nome, dados)])
  )

const ponte: PonteDoPainel = {
  ...(criarPedidos(CANAL_DE_ACAO, NOMES_DAS_ACOES) as unknown as Acoes),
  ...(criarPedidos(CANAL_DE_CONSULTA, NOMES_DAS_CONSULTAS) as unknown as Consultas),
  aoMudar: (ouvinte) => {
    const repassar = (_evento: IpcRendererEvent, estado: EstadoDoPainel): void => ouvinte(estado)
    ipcRenderer.on(CANAL_DO_ESTADO, repassar)
    return () => ipcRenderer.off(CANAL_DO_ESTADO, repassar)
  }
}

contextBridge.exposeInMainWorld('pokeroleta', ponte)
