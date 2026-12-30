# Arena Neon

## Jogar sem internet (mais simples)
Extrai o ZIP e abre `public/index.html` no navegador. Não precisa de instalar nada.

## Com servidor (Node 18+)
    npm install --omit=dev
    npm start
Abre http://localhost:3000. Estatísticas anónimas: /api/estatisticas

## Telefone
Publica num alojamento com HTTPS, abre o link e escolhe "Adicionar ao ecrã principal". Depois funciona offline.

## Testes (instala o Puppeteer)
    npm install
    npm test

## Estrutura
    server.js           servidor Express
    public/index.html   ecrãs e botões
    public/style.css    aspecto responsivo
    public/game.js      luta, IA, gráficos, som, conquistas
    public/sw.js        modo offline
    public/manifest.json, icon.svg
    tests/smoke.js      teste automático
