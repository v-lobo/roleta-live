import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import { PORTA_DA_ROLETA } from './src/compartilhado/enderecos'

/** O Vite injeta um script na página em desenvolvimento. O programa pronto não precisa dessa permissão. */
const liberarScriptDoVite: Plugin = {
  name: 'liberar-script-do-vite',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
}

export default defineConfig({
  main: {
    build: { rollupOptions: { input: resolve(__dirname, 'src/main/index.ts') } }
  },
  preload: {
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/preload/index.ts'),
        // Um preload em sandbox só pode ser CommonJS.
        output: { format: 'cjs', entryFileNames: 'index.cjs' }
      }
    }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    plugins: [react(), liberarScriptDoVite],
    server: {
      // Em desenvolvimento a roleta vem do Vite, mas os dados continuam vindo do programa.
      proxy: {
        '/eventos': `http://127.0.0.1:${PORTA_DA_ROLETA}`,
        '/monstros': `http://127.0.0.1:${PORTA_DA_ROLETA}`
      }
    },
    build: {
      // Versões do OBS anteriores à 31 ainda usam este navegador por dentro.
      target: 'chrome103',
      rollupOptions: {
        input: {
          painel: resolve(__dirname, 'src/renderer/painel.html'),
          roleta: resolve(__dirname, 'src/renderer/roleta.html')
        }
      }
    }
  }
})
