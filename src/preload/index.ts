import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  CANAL_DE_ACAO,
  CANAL_DO_ESTADO,
  CANAL_LER_ESTADO,
  NOMES_DAS_ACOES,
  type Acoes,
  type EstadoDoPainel,
  type PonteDoPainel
} from '../compartilhado/painel'

const acoes = Object.fromEntries(
  NOMES_DAS_ACOES.map((nome) => [
    nome,
    (...dados: unknown[]) => ipcRenderer.invoke(CANAL_DE_ACAO, nome, dados)
  ])
) as unknown as Acoes

const ponte: PonteDoPainel = {
  ...acoes,
  lerEstado: () => ipcRenderer.invoke(CANAL_LER_ESTADO) as Promise<EstadoDoPainel>,
  aoMudar: (ouvinte) => {
    const repassar = (_evento: IpcRendererEvent, estado: EstadoDoPainel): void => ouvinte(estado)
    ipcRenderer.on(CANAL_DO_ESTADO, repassar)
    return () => ipcRenderer.off(CANAL_DO_ESTADO, repassar)
  }
}

contextBridge.exposeInMainWorld('pokeroleta', ponte)
