const express = require('express'), path = require('path');
const app = express(), totais = {}, hits = new Map();
const validos = ['inicio', 'vitoria', 'derrota', 'partilha'];
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; style-src 'self'; img-src 'self' data:"});
  next();
});
app.use(express.json({ limit: '1kb' }));
// Estatísticas anónimas: só conta eventos conhecidos, sem dados pessoais
app.post('/api/evento', (req, res) => {
  const agora = Date.now(), h = hits.get(req.ip);
  const r = h && agora - h.t < 60000 ? h : { t: agora, n: 0 };
  hits.set(req.ip, r);
  if (++r.n > 60) return res.sendStatus(429);
  const e = req.body && req.body.evento;
  if (!validos.includes(e)) return res.sendStatus(400);
  totais[e] = (totais[e] || 0) + 1;
  res.sendStatus(204);
});
app.get('/api/estatisticas', (req, res) => res.json(totais));
app.use(express.static(path.join(__dirname, 'public')));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jogo em http://localhost:' + PORT));
