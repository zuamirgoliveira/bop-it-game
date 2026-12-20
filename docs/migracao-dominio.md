# Migração para um novo domínio (plano, ainda não executado)

**Situação:** recomendação registrada em 20/12/2026, a pedido do dono. Hoje o jogo está em `https://bpit.raiamantasi.com.br`. O destino pode ser `bate.raiamantasi.com.br` ou um domínio próprio. Escolha o endereço final antes de começar: migrar uma vez só.

## O risco: os dados, não o acesso

Para o Chrome, o app instalado e tudo o que ele guarda pertencem à **origem** (protocolo, domínio e porta). Num endereço novo, o jogo abre como outro app, vazio:
- `localStorage`, com todas as chaves `bopit.*`: perfis, recordes, estrelas, figurinhas, peças aprendidas, ajustes, relatório (ver "Persistência" no CLAUDE.md);
- IndexedDB `bopit` (store `voices`): as vozes gravadas;
- o PWA instalado, que continua abrindo o endereço antigo;
- a permissão do microfone, que precisa ser dada de novo.

Um redirecionamento 301 direto leva a pessoa ao endereço novo **sem os dados dela**. Por isso ele fica para o fim.

## O que os grandes fazem

1. Mantêm o domínio antigo para sempre (favoritos, links, apps instalados).
2. Migram em fases: os dois endereços no ar, um aviso e um prazo longo.
3. Quando os dados ficam presos à origem, a mudança é uma ação do usuário: o próprio app o leva ao endereço novo, com os dados.

## O plano

### 1. Endereço novo no ar (nada muda para quem joga)
- DNS no Cloudflare, com o proxy laranja, como o atual.
- Em [deploy/docker-compose.yml](../deploy/docker-compose.yml), a regra do Traefik responde aos dois hosts: ``Host(`bpit…`) || Host(`novo…`)``, com o certificado `le-dns`.
- O mesmo build serve os dois. O [nginx.conf](../nginx.conf) não muda.
- Conferir no endereço novo: HTTPS, sensores, microfone e instalação.

### 2. Levar os dados (uma versão nova do app)
- **No endereço antigo:** um aviso "O Bate! mudou de endereço", com o botão **"Levar meus dados"**. O toque abre o endereço novo (`window.open('https://novo/#importar')`). A janela nova avisa que está pronta (`postMessage`). A antiga manda as chaves `bopit.*` e as vozes (o PCM como `ArrayBuffer`, que passa por `postMessage`). Confira sempre `event.origin` dos dois lados: só os dois endereços conhecidos.
- **No endereço novo:** importa, confirma ("Pronto! Seus perfis e recordes vieram junto") e sugere instalar o app de novo e apagar o ícone antigo.
- **Se o importador achar dados no endereço novo:** perguntar antes de sobrescrever.
- **Reserva:** "Baixar meus dados" (um arquivo JSON, com as vozes em base64), e "Abrir arquivo" no endereço novo. A Área dos adultos já exporta o relatório; dá para usar o mesmo caminho.
- **O que não funciona:** um iframe escondido do endereço antigo dentro do novo. O Chrome separa o armazenamento de um iframe pelo site de cima, e o iframe veria um armazenamento vazio. A transferência precisa começar com a página antiga aberta como a página principal.
- **Testes:** abrir os dois endereços no Chrome sem cabeça, como em `scripts/capturas.mjs`. Criar um perfil, recordes e uma voz no antigo, transferir e conferir tudo no novo.

### 3. Os dois no ar (alguns meses)
- O aviso fica mais visível com o tempo, por exemplo no menu e depois como cartão na abertura.
- Quem não abre o app nesse período também não perde nada: o endereço antigo continua funcionando.

### 4. Redirecionar
- Só depois do período, o endereço antigo passa a redirecionar com 301, por uma regra no Cloudflare ou no Traefik. O certificado e o DNS do antigo continuam ativos para sempre.
- Antes do 301, publicar uma última versão no endereço antigo cujo service worker não sirva mais o app do cache. Senão o app instalado continua abrindo a versão guardada, sem ver o redirecionamento.
- Quem não migrou perde só os dados locais, depois de meses de aviso.

## Depois da migração
- Atualizar o CLAUDE.md (o domínio em "Produção" e em "Deploy") e o `deploy.yml`, se ele citar o host.
- Ícone e manifest: o nome do app instalado pode mudar junto (`name`/`short_name` no [vite.config.ts](../vite.config.ts)).
- A API experimental do Chrome para migrar o app instalado entre origens não foi considerada: ainda não estava garantida no Android.
