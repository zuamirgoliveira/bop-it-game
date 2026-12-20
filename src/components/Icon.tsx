import { createElement } from 'react';
import { Emoji } from './a11y';

/*
 * Ícones da interface (proposta, 8.4): SVG de traço arredondado, num só estilo, na cor do
 * texto (currentColor). Os emojis ficam nos bichos dos perfis e, até o redesenho das peças
 * (3.3), nos ícones das ações.
 *
 * Desenhos do Lucide (https://lucide.dev), copiados de lucide-static 1.94.0.
 * ISC License, Copyright (c) 2026 Lucide Icons and Contributors; alguns vêm do Feather,
 * MIT License, Copyright (c) 2013-present Cole Bemis. Os textos completos das licenças
 * vão com o app em public/licencas.txt.
 */
type Node = [string, Record<string, string>];

const ICONS = {
  /** Voltar, Anterior (arrow-left) */
  voltar: [['path', { d: 'm12 19-7-7 7-7' }], ['path', { d: 'M19 12H5' }]],
  /** Próxima, Pular (arrow-right) */
  seguir: [['path', { d: 'M5 12h14' }], ['path', { d: 'm12 5 7 7-7 7' }]],
  /** item de lista que abre outra tela (chevron-right) */
  abrir: [['path', { d: 'm9 18 6-6-6-6' }]],
  /** Jogar, Continuar, Ouvir, Começar (play) */
  jogar: [['path', { d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' }]],
  /** Pausar (pause) */
  pausar: [['rect', { x: '14', y: '3', width: '5', height: '18', rx: '1' }], ['rect', { x: '5', y: '3', width: '5', height: '18', rx: '1' }]],
  /** Recomeçar, Tentar de novo (rotate-ccw) */
  denovo: [['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }], ['path', { d: 'M3 3v5h5' }]],
  /** Início, Sair da partida (house) */
  inicio: [['path', { d: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' }], ['path', { d: 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }]],
  /** Aprender, Treinar (graduation-cap) */
  aprender: [['path', { d: 'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z' }], ['path', { d: 'M22 10v6' }], ['path', { d: 'M6 12.5V16a6 3 0 0 0 12 0v-3.5' }]],
  /** minidesafio (flag) */
  desafio: [['path', { d: 'M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528' }]],
  /** lições com ⭐ (star) */
  estrela: [['path', { d: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z' }]],
  /** recorde, vencedor (trophy) */
  trofeu: [['path', { d: 'M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2' }], ['path', { d: 'M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2' }], ['path', { d: 'M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3' }], ['path', { d: 'M4 22h16' }], ['path', { d: 'M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z' }], ['path', { d: 'M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3' }]],
  /** novo recorde (party-popper) */
  festa: [['path', { d: 'M10 2.015a3 3 0 0 1 .836 3.216' }], ['path', { d: 'M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2' }], ['path', { d: 'M15 2h.01' }], ['path', { d: 'M21 16h.01' }], ['path', { d: 'M22 11.764a3 3 0 0 0-4.246.247' }], ['path', { d: 'M22 7h.01' }], ['path', { d: 'M3.828 15.828 8.13 20.13' }], ['path', { d: 'm5.46 11.462 7.001 7' }], ['path', { d: 'M6 3h.01' }], ['path', { d: 'M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z' }]],
  /** álbum de figurinhas (sticker) */
  figurinha: [['path', { d: 'M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z' }], ['path', { d: 'M15 3v5a1 1 0 0 0 1 1h5' }], ['path', { d: 'M8 13h.01' }], ['path', { d: 'M16 13h.01' }], ['path', { d: 'M10 16s.8 1 2 1c1.3 0 2-1 2-1' }]],
  /** Peça nova (sparkles) */
  novidade: [['path', { d: 'M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z' }], ['path', { d: 'M20 2v4' }], ['path', { d: 'M22 4h-4' }], ['circle', { cx: '4', cy: '20', r: '2' }]],
  /** Mais rápido (fast-forward) */
  rapido: [['path', { d: 'M12 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 12 18z' }], ['path', { d: 'M2 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 2 18z' }]],
  /** as peças trocaram de lugar (shuffle) */
  trocar: [
    ['path', { d: 'm18 14 4 4-4 4' }],
    ['path', { d: 'm18 2 4 4-4 4' }],
    ['path', { d: 'M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22' }],
    ['path', { d: 'M2 6h1.972a4 4 0 0 1 3.6 2.2' }],
    ['path', { d: 'M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45' }],
  ],
  /** vidas (heart) */
  coracao: [['path', { d: 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5' }]],
  /** modo Clássico (speech) */
  classico: [['path', { d: 'M8.8 20v-4.1l1.9.2a2.3 2.3 0 0 0 2.164-2.1V8.3A5.37 5.37 0 0 0 2 8.25c0 2.8.656 3.054 1 4.55a5.8 5.8 0 0 1 .029 2.758L2 20' }], ['path', { d: 'M19.8 17.8a7.5 7.5 0 0 0 .003-10.603' }], ['path', { d: 'M17 15a3.5 3.5 0 0 0-.025-4.975' }]],
  /** modo Ação (zap) */
  acao: [['path', { d: 'M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z' }]],
  /** modo Passa! (users) */
  grupo: [['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }], ['path', { d: 'M16 3.128a4 4 0 0 1 0 7.744' }], ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87' }], ['circle', { cx: '9', cy: '7', r: '4' }]],
  /** Ajustes, Como <nome> joga (settings) */
  ajustes: [['path', { d: 'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915' }], ['circle', { cx: '12', cy: '12', r: '3' }]],
  /** Tema e animações (palette) */
  paleta: [
    ['path', { d: 'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z' }],
    ['circle', { cx: '13.5', cy: '6.5', r: '.5', fill: 'currentColor' }],
    ['circle', { cx: '17.5', cy: '10.5', r: '.5', fill: 'currentColor' }],
    ['circle', { cx: '6.5', cy: '12.5', r: '.5', fill: 'currentColor' }],
    ['circle', { cx: '8.5', cy: '7.5', r: '.5', fill: 'currentColor' }],
  ],
  /** tema Alto contraste (contrast) */
  contraste: [['circle', { cx: '12', cy: '12', r: '10' }], ['path', { d: 'M12 18a6 6 0 0 0 0-12z', fill: 'currentColor' }]],
  /** tema Calmo (leaf) */
  folha: [
    ['path', { d: 'M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20' }],
    ['path', { d: 'M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13' }],
  ],
  /** tema Claro (sun) */
  sol: [
    ['circle', { cx: '12', cy: '12', r: '4' }],
    ['path', { d: 'M12 2v2' }],
    ['path', { d: 'M12 20v2' }],
    ['path', { d: 'm4.93 4.93 1.41 1.41' }],
    ['path', { d: 'm17.66 17.66 1.41 1.41' }],
    ['path', { d: 'M2 12h2' }],
    ['path', { d: 'M20 12h2' }],
    ['path', { d: 'm6.34 17.66-1.41 1.41' }],
    ['path', { d: 'm19.07 4.93-1.41 1.41' }],
  ],
  /** Área dos adultos (lock) */
  cadeado: [['rect', { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' }], ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]],
  /** som ligado, Testar (volume-2) */
  som: [['path', { d: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z' }], ['path', { d: 'M16 9a5 5 0 0 1 0 6' }], ['path', { d: 'M19.364 18.364a9 9 0 0 0 0-12.728' }]],
  /** som desligado (volume-x) */
  mudo: [['path', { d: 'M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z' }], ['path', { d: 'm16.5 14.5 5-5' }], ['path', { d: 'm16.5 9.5 5 5' }]],
  /** Volumes e voz (sliders-horizontal) */
  volumes: [['path', { d: 'M10 5H3' }], ['path', { d: 'M12 19H3' }], ['path', { d: 'M14 3v4' }], ['path', { d: 'M16 17v4' }], ['path', { d: 'M21 12h-9' }], ['path', { d: 'M21 19h-5' }], ['path', { d: 'M21 5h-7' }], ['path', { d: 'M8 10v4' }], ['path', { d: 'M8 12H3' }]],
  /** som suave (moon) */
  suave: [['path', { d: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401' }]],
  /** Acertar o ritmo (target) */
  alvo: [['circle', { cx: '12', cy: '12', r: '10' }], ['circle', { cx: '12', cy: '12', r: '6' }], ['circle', { cx: '12', cy: '12', r: '2' }]],
  /** Ajuste fino do atraso (timer) */
  cronometro: [['line', { x1: '10', x2: '14', y1: '2', y2: '2' }], ['line', { x1: '12', x2: '15', y1: '14', y2: '11' }], ['circle', { cx: '12', cy: '14', r: '8' }]],
  /** Gravar vozes, pré-permissão (mic) */
  microfone: [['path', { d: 'M12 19v3' }], ['path', { d: 'M19 10v2a7 7 0 0 1-14 0v-2' }], ['rect', { x: '9', y: '2', width: '6', height: '13', rx: '3' }]],
  /** Gravar (cheio) (circle) */
  gravar: [['circle', { cx: '12', cy: '12', r: '10' }]],
  /** Parar (cheio) (square) */
  parar: [['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }]],
  /** Sensores (radar) */
  sensores: [['path', { d: 'M19.07 4.93A10 10 0 0 0 6.99 3.34' }], ['path', { d: 'M4 6h.01' }], ['path', { d: 'M2.29 9.62a10 10 0 1 0 19.02-1.27' }], ['path', { d: 'M16.24 7.76a6 6 0 1 0-8.01 8.91' }], ['path', { d: 'M12 18h.01' }], ['path', { d: 'M17.99 11.66a6 6 0 0 1-2.22 5.01' }], ['circle', { cx: '12', cy: '12', r: '2' }], ['path', { d: 'm13.41 10.59 5.66-5.66' }]],
  /** Relatório (chart-column) */
  relatorio: [['path', { d: 'M3 3v16a2 2 0 0 0 2 2h16' }], ['path', { d: 'M18 17V9' }], ['path', { d: 'M13 17V5' }], ['path', { d: 'M8 17v-3' }]],
  /** Exportar (download) */
  exportar: [['path', { d: 'M12 15V3' }], ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['path', { d: 'm7 10 5 5 5-5' }]],
  /** Apagar, Zerar (trash) */
  apagar: [['path', { d: 'M10 11v6' }], ['path', { d: 'M14 11v6' }], ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }], ['path', { d: 'M3 6h18' }], ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }]],
  /** Novo perfil, Novo jogador (plus) */
  mais: [['path', { d: 'M5 12h14' }], ['path', { d: 'M12 5v14' }]],
  /** editar perfil (pencil) */
  editar: [['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }], ['path', { d: 'm15 5 4 4' }]],
  /** fechar diálogo, tirar jogador (x) */
  fechar: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
  /** opção escolhida (check) */
  certo: [['path', { d: 'M20 6 9 17l-5-5' }]],
  /** voz gravada (circle-check) */
  gravada: [['circle', { cx: '12', cy: '12', r: '10' }], ['path', { d: 'm16 9-5.5 5.5L8 12' }]],
  /** cuidado nas lições de sensor (triangle-exclamation-point) */
  aviso: [['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }], ['path', { d: 'M12 9v4' }], ['path', { d: 'M12 17h.01' }]],
  /** Peças e gestos (hand) */
  mao: [['path', { d: 'M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2' }], ['path', { d: 'M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2' }], ['path', { d: 'M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8' }], ['path', { d: 'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15' }]],
  /** tocar junto (Acertar o ritmo) (pointer) */
  toque: [['path', { d: 'M22 14a8 8 0 0 1-8 8' }], ['path', { d: 'M18 11v-1a2 2 0 0 0-2-2 2 2 0 0 0-2 2' }], ['path', { d: 'M14 10V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1' }], ['path', { d: 'M10 9.5V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v10' }], ['path', { d: 'M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15' }]],
  /** espere ouvir o comando (ear) */
  ouvido: [['path', { d: 'M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0' }], ['path', { d: 'M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4' }]],
  /** Tempo extra: Bastante (turtle) */
  tartaruga: [['path', { d: 'm12 10 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a8 8 0 1 0-16 0v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3l2-4z' }], ['path', { d: 'M4.82 7.9 8 10' }], ['path', { d: 'M15.18 7.9 12 10' }], ['path', { d: 'M16.93 10H20a2 2 0 0 1 0 4H2' }]],
  /** Tempo extra: Um pouco (rabbit) */
  coelho: [['path', { d: 'M13 16a3 3 0 0 1 2.24 5' }], ['path', { d: 'M18 12h.01' }], ['path', { d: 'M18 21h-8a4 4 0 0 1-4-4 7 7 0 0 1 7-7h.2L9.6 6.4a1 1 0 1 1 2.8-2.8L15.8 7h.2c3.3 0 6 2.7 6 6v1a2 2 0 0 1-2 2h-1a3 3 0 0 0-3 3' }], ['path', { d: 'M20 8.54V4a2 2 0 1 0-4 0v3' }], ['path', { d: 'M7.612 12.524a3 3 0 1 0-1.6 4.3' }]],
  /** predefinição Começando (sprout) */
  broto: [['path', { d: 'M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3' }], ['path', { d: 'M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4' }], ['path', { d: 'M5 21h14' }]],
  /** predefinição Normal (face-slightly-smiling) */
  sorriso: [['path', { d: 'M15 10V9' }], ['path', { d: 'M16.472 15a6 6 0 0 1-8.943 0' }], ['path', { d: 'M9 10V9' }], ['circle', { cx: '12', cy: '12', r: '10' }]],
  /** predefinição Desafio (flame) */
  chama: [['path', { d: 'M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4' }]],
  /** sem perfil (user) */
  pessoa: [['path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' }], ['circle', { cx: '12', cy: '7', r: '4' }]],
  /** Criar um perfil (user-plus) */
  novoPerfil: [['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }], ['circle', { cx: '9', cy: '7', r: '4' }], ['line', { x1: '19', x2: '19', y1: '8', y2: '14' }], ['line', { x1: '22', x2: '16', y1: '11', y2: '11' }]],
  /** Teclas e acionadores (keyboard) */
  teclado: [['path', { d: 'M10 8h.01' }], ['path', { d: 'M12 12h.01' }], ['path', { d: 'M14 8h.01' }], ['path', { d: 'M16 12h.01' }], ['path', { d: 'M18 8h.01' }], ['path', { d: 'M6 8h.01' }], ['path', { d: 'M7 16h10' }], ['path', { d: 'M8 12h.01' }], ['rect', { width: '20', height: '16', x: '2', y: '4', rx: '2' }]],
} satisfies Record<string, Node[]>;

export type IconName = keyof typeof ICONS;

export const isIcon = (s: string): s is IconName => Object.hasOwn(ICONS, s);

/** Ícone decorativo (o leitor de tela lê o texto ao lado). `filled`: cheio, como a ⭐ ganha. */
export function Icon({ name, filled, className = '' }: { name: IconName; filled?: boolean; className?: string }) {
  return (
    <svg
      className={`icon ${filled ? 'filled' : ''} ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name].map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

/** Ícone da interface ou emoji: para dados que trazem um ou outro (o bicho de um perfil). */
export function Glyph({ icon }: { icon: string }) {
  return isIcon(icon) ? <Icon name={icon} /> : <Emoji>{icon}</Emoji>;
}
