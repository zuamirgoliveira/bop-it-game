// Build de teste, só para as capturas: no Ação, todas as peças liberadas desde o primeiro
// comando, para ver as 15 juntas no tabuleiro (o jogo libera uma a cada 10 pontos).
// Uso: npm run capturas:galeria (o build sai em dist-galeria/, fora do git).
import base from '../vite.config';

base.plugins!.push({
  name: 'galeria-todas-as-pecas',
  enforce: 'pre',
  transform(code: string, id: string) {
    if (!id.endsWith('/src/engine/actions.ts')) return;
    const novo = code.replace('Math.floor(score / UNLOCK_EVERY)', 'order.length');
    if (novo === code) throw new Error('galeria: actionModePool mudou; ajuste scripts/galeria.config.ts');
    return novo;
  },
});
base.build = { ...base.build, outDir: 'dist-galeria', emptyOutDir: true };

export default base;
