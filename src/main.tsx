import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyLook } from './look';
import { installNarrator } from './narrate';
import './styles.css';

// o tema antes do primeiro desenho: a tela já abre com as cores escolhidas
applyLook();
// menus narrados: segurar um botão fala o nome dele (se a opção estiver ligada)
installNarrator();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
