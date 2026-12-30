import { autoUpdater, CancellationToken, type ProgressInfo } from 'electron-updater'
import type { Distribuidor } from './atualizador'

/** Busca as versões no endereço que o electron-builder.yml grava dentro do programa instalado. */
export class DistribuidorDeInstaladores implements Distribuidor {
  constructor() {
    autoUpdater.autoDownload = false
    autoUpdater.logger = null
  }

  async procurar(): Promise<string | null> {
    const resultado = await autoUpdater.checkForUpdates()
    return resultado?.isUpdateAvailable ? resultado.updateInfo.version : null
  }

  async baixar(aoAvancar: (porcento: number) => void, interrupcao: AbortSignal): Promise<void> {
    const cancelamento = new CancellationToken()
    const cancelar = () => cancelamento.cancel()
    const avancar = ({ percent }: ProgressInfo) => aoAvancar(Math.floor(percent))
    interrupcao.addEventListener('abort', cancelar)
    autoUpdater.on('download-progress', avancar)
    try {
      await autoUpdater.downloadUpdate(cancelamento)
    } finally {
      interrupcao.removeEventListener('abort', cancelar)
      autoUpdater.off('download-progress', avancar)
    }
  }

  permitirAoFechar(permitido: boolean): void {
    autoUpdater.autoInstallOnAppQuit = permitido
  }

  instalarAgora(): void {
    // Com a janela do instalador à vista, o streamer sabe por que o programa sumiu por um instante.
    autoUpdater.quitAndInstall(false, true)
  }
}
