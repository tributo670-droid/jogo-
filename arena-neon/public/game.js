'use strict';
const $ = s => document.querySelector(s), cv = $('#c'), g = cv.getContext('2d');
const CHAO = 455;
// Para trocar os nomes, altera esta linha
const NOMES = { jogador:'Pedro Langa', rival:'Inimigo' };
const GOLPES = { soco:{dur:13,a:4,b:7,alc:95,dano:6}, chute:{dur:20,a:7,b:11,alc:120,dano:10}, especial:{dur:32,a:12,b:18,alc:170,dano:22,custo:100},
  fogo:{dur:18,a:8,b:8,alc:0,dano:12,custo:50}, investida:{dur:20,a:3,b:15,alc:90,dano:9,custo:25} };
let tiros = [];
const NIVEIS = { facil:{reac:34,agr:.35,def:.1,mult:1}, medio:{reac:16,agr:.7,def:.45,mult:2} };
const CONQ = { vitoria:'Primeira vitória', perfeito:'Ronda sem sofrer dano', especial:'KO com especial', combo:'Combo de 3 golpes', medio:'Venceu no médio' };
const DESAFIOS = [['chutes',8,'Acerta 8 chutes num combate'],['socos',12,'Acerta 12 socos num combate'],['defesas',5,'Defende 5 golpes num combate']];
const hoje = new Date().toLocaleDateString('sv'), desafio = DESAFIOS[new Date().getDate() % 3];
let dados = { vitorias:0, derrotas:0, pontos:0, conq:{}, desafio:'' };
try { Object.assign(dados, JSON.parse(localStorage.getItem('arena'))); } catch {}
const gravar = () => { try { localStorage.setItem('arena', JSON.stringify(dados)); } catch {} };

let p, ia, nivel, estado = 'menu', tempo, pausaT, ronda, pontos, feitos, combo, ultimo, faiscas = [], tremor = 0, aviso = '', frame = 0;
const teclas = {}, novas = {};

// Som sintetizado: não precisa de ficheiros de áudio
let ac;
function tom(f, d = .1, tipo = 'square', vol = .08, fim = f / 3) {
  if (!ac || !$('#som').checked) return;
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
  o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, fim), t + d);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d);
}
const BAIXO = [55,55,82,55,65,65,98,73];
setInterval(() => { if (estado === 'luta') tom(BAIXO[(frame / 15 | 0) % 8], .2, 'triangle', .1, 50); }, 250);

function evento(e) {
  if ($('#stats').checked && location.protocol.startsWith('http'))
    fetch('/api/evento', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ evento:e }) }).catch(() => {});
}
const novo = (x, face, cor) => ({ x, y:CHAO, vy:0, face, cor, hp:100, en:30, ax:x, acao:'', t:0, acertou:false, anda:0 });
function novaRonda() {
  p = novo(250, 1, '#3de0ff'); p.v = ronda ? ronda.p : 0;
  ia = novo(710, -1, '#ff3d81');
  tempo = 60 * 60; pausaT = 90; combo = 0; ultimo = -999; faiscas = []; tiros = [];
}
let viu = false;
function iniciar(n) {
  if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('landscape')).catch(() => {});
  ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  if (!viu) { viu = true; return historia(() => iniciar(n)); }
  nivel = n; ronda = { p:0, ia:0 }; pontos = 0; feitos = { chutes:0, socos:0, defesas:0 };
  novaRonda(); estado = 'luta'; aviso = 'Ronda 1'; ecra('jogo'); evento('inicio');
}
function ganhar(id) { if (!dados.conq[id]) { dados.conq[id] = 1; gravar(); tom(600, .3, 'sine', .15, 1200); } }

function agir(f, a) {
  if (f.acao && f.acao !== 'defesa') return;
  const c = GOLPES[a].custo;
  if (c) { if (f.en < c) return; f.en -= c; tom(150, .4, 'sawtooth', .12, 900); }
  else tom(a === 'soco' ? 300 : 200, .08, 'triangle');
  f.acao = a; f.t = 0; f.acertou = false;
}
function passo(f, o) {
  if (f.y < CHAO || f.vy < 0) { f.vy += 1.2; f.y = Math.min(CHAO, f.y + f.vy); }
  const m = GOLPES[f.acao];
  if (m) {
    f.t++;
    if (f.acao === 'investida' && f.t >= m.a && f.t <= m.b) f.x += f.face * 13;
    if (f.acao === 'fogo' && f.t === m.a) tiros.push({ x:f.x + f.face * 60, y:f.y - 120, vx:f.face * 14, dono:f });
    if (!f.acertou && f.t >= m.a && f.t <= m.b) {
      const d = (o.x - f.x) * f.face;
      if (d > 0 && d < m.alc && Math.abs(f.y - o.y) < 90) acertar(f, o, m);
    }
    if (f.t >= m.dur) f.acao = '';
  } else if (f.acao === 'dor' && ++f.t > 16) f.acao = '';
  if (!f.acao) f.face = o.x > f.x ? 1 : -1;
  f.x = Math.max(50, Math.min(910, f.x));
}
function acertar(f, o, m) {
  f.acertou = true;
  const defende = o.acao === 'defesa' && o.face === -f.face;
  const dano = m.dano * (defende ? .2 : 1) * (f === ia && nivel === 'facil' ? .7 : 1);
  o.hp = Math.max(0, o.hp - dano);
  f.en = Math.min(100, f.en + 14); o.en = Math.min(100, o.en + 8);
  if (!defende) { o.acao = 'dor'; o.t = 0; o.x += f.face * m.dano * 2; tremor = m.dano; }
  tom(defende ? 500 : 110, .15, 'square', .14);
  for (let i = 0; i < ($('#calmo').checked ? 4 : 18); i++)
    faiscas.push({ x:o.x, y:o.y - 110, vx:Math.random() * 12 - 6, vy:Math.random() * 12 - 8, v:25, cor:defende ? '#fff' : '#ffd23f' });
  const tipo = Object.keys(GOLPES).find(n => GOLPES[n] === m);
  if (f === p) {
    pontos += Math.round(dano * 10) * NIVEIS[nivel].mult;
    if (tipo === 'chute') feitos.chutes++;
    if (tipo === 'soco') feitos.socos++;
    combo = frame - ultimo < 60 ? combo + 1 : 1; ultimo = frame;
    if (combo >= 3) ganhar('combo');
    if (!o.hp && tipo === 'especial') ganhar('especial');
  } else { combo = 0; if (defende) feitos.defesas++; }
}
function cerebro() {
  const n = NIVEIS[nivel], d = Math.abs(p.x - ia.x);
  if (frame % n.reac === 0) {
    ia.anda = 0; if (ia.acao === 'defesa') ia.acao = '';
    if (GOLPES[p.acao] && d < 160 && Math.random() < n.def && !ia.acao) ia.acao = 'defesa';
    else if (d > 260 && ia.en >= 50 && Math.random() < n.agr) agir(ia, 'fogo');
    else if (d > 150 && ia.en >= 25 && Math.random() < n.agr / 2) agir(ia, 'investida');
    else if (d > 105) { ia.anda = Math.sign(p.x - ia.x); if (ia.en >= 100 && d < 165) agir(ia, 'especial'); }
    else if (Math.random() < n.agr) agir(ia, ia.en >= 100 ? 'especial' : Math.random() < .6 ? 'soco' : 'chute');
    else ia.anda = -ia.face;
  }
  if (!ia.acao) ia.x += ia.anda * (nivel === 'facil' ? 3.5 : 6);
}
function actualizar() {
  frame++; tremor *= .85;
  faiscas = faiscas.filter(s => (s.x += s.vx, s.y += s.vy, s.vy += .4, --s.v > 0));
  if (pausaT > 0) { if (--pausaT === 0) { if (p.hp && ia.hp && tempo > 0) aviso = ''; else seguinte(); } return; }
  if (p.acao === 'defesa' && !teclas.defesa) p.acao = '';
  if (teclas.defesa && !p.acao) p.acao = 'defesa';
  p.ax = p.x; ia.ax = ia.x;
  if (!p.acao || p.y < CHAO) p.x += ((teclas.dir ? 1 : 0) - (teclas.esq ? 1 : 0)) * 7.5;
  if (novas.salto && p.y === CHAO) { p.vy = -19; tom(250, .15, 'sine', .08, 500); }
  for (const a in GOLPES) if (novas[a]) agir(p, a);
  cerebro(); passo(p, ia); passo(ia, p);
  tiros = tiros.filter(s => {
    s.x += s.vx; const o = s.dono === p ? ia : p;
    if (Math.abs(s.x - o.x) < 35 && o.y > CHAO - 90) { acertar(s.dono, o, GOLPES.fogo); return false; }
    return s.x > 0 && s.x < 960;
  });
  if (Math.abs(p.x - ia.x) < 60 && Math.abs(p.y - ia.y) < 100) { const s = p.x < ia.x ? -3 : 3; p.x += s; ia.x -= s; }
  if (--tempo <= 0 || !p.hp || !ia.hp) {
    const venceu = p.hp > ia.hp;
    if (venceu) { ronda.p++; pontos += 500 * NIVEIS[nivel].mult; if (p.hp === 100) ganhar('perfeito'); }
    else if (ia.hp > p.hp) ronda.ia++;
    aviso = !p.hp || !ia.hp ? 'KO!' : 'Tempo!'; pausaT = 120;
  }
}
function seguinte() {
  if (ronda.p < 2 && ronda.ia < 2) { novaRonda(); aviso = 'Ronda ' + (ronda.p + ronda.ia + 1); return; }
  const venceu = ronda.p === 2;
  if (venceu) { ganhar('vitoria'); if (nivel === 'medio') ganhar('medio'); }
  let extra = '';
  if (feitos[desafio[0]] >= desafio[1] && dados.desafio !== hoje) { dados.desafio = hoje; pontos += 1000; extra = ' Desafio diário cumprido: +1000.'; }
  dados.pontos = Math.max(dados.pontos, pontos);
  dados[venceu ? 'vitorias' : 'derrotas']++; gravar(); evento(venceu ? 'vitoria' : 'derrota');
  estado = 'fim'; fim = { venceu, t:0, extra }; faiscas = []; ecra('fim');
}
let fim = null;
function ecra(n) {
  $('#menu').hidden = n !== 'menu'; $('#palco').hidden = n === 'menu';
  $('#toque').hidden = n !== 'jogo'; $('#fim').hidden = n !== 'fim';
  if (n === 'menu') painel();
}
function painel() {
  const feito = Object.keys(dados.conq).length;
  $('#cartoes').innerHTML = [['Recorde', dados.pontos], ['Vitórias', dados.vitorias], ['Derrotas', dados.derrotas], ['Conquistas', feito + '/5']]
    .map(([n, v]) => `<div><b>${Number.parseInt(v) || 0}${n === 'Conquistas' ? '/5' : ''}</b>${n}</div>`).join('');
  $('#lista').innerHTML = Object.entries(CONQ).map(([id, n]) => `<li class="${dados.conq[id] ? 'ok' : ''}">${dados.conq[id] ? '✅' : '🔒'} ${n}</li>`).join('');
  $('#desafio').textContent = desafio[2] + (dados.desafio === hoje ? ' (cumprido hoje ✅)' : ' (+1000 pontos)');
}
function explosao(x, y) {
  const cor = `hsl(${Math.random() * 360} 100% 65%)`, n = $('#calmo').checked ? 14 : 70;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = 2 + Math.random() * 6; faiscas.push({ x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, v:55, cor }); }
  tom(90 + Math.random() * 60, .5, 'sawtooth', .1, 30);
}
function festa() {
  const t = ++fim.t;
  if (fim.venceu && t % ($('#calmo').checked ? 60 : 22) === 1) explosao(100 + Math.random() * 760, 70 + Math.random() * 200);
  if (!fim.venceu && t % 2) faiscas.push({ x:Math.random() * 960, y:0, vx:-1, vy:9, v:50, cor:'#7aa8ff' });
  faiscas = faiscas.filter(f => (f.x += f.vx, f.y += f.vy, f.vy += .08, f.vx *= .98, --f.v > 0));
}
function frases(t, y, tam, cor) {
  g.font = `italic 700 ${tam}px sans-serif`;
  let l = '';
  for (const w of t.split(' ')) {
    if (g.measureText(l + w).width > 860) { texto(l, 480, y, tam, 'center', cor); y += tam * 1.3; l = ''; }
    l += w + ' ';
  }
  texto(l, 480, y, tam, 'center', cor);
}
function resultado() {
  const { venceu, t, extra } = fim;
  g.fillStyle = venceu ? '#130b2bee' : '#05070fee'; g.fillRect(0, 0, 960, 540);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const f of faiscas) { g.globalAlpha = Math.min(1, f.v / 30); linha([[f.x, f.y], [f.x - f.vx * 3, f.y - f.vy * 3]], f.cor, venceu ? 5 : 2); }
  g.restore();
  boneco(venceu ? 410 : 480, 1, '#3de0ff');
  if (venceu) boneco(550, -1, '#c084fc');
  texto(venceu ? '♥' : '💔', 480, 275 + Math.sin(t / 10) * 8, 60 + Math.sin(t / 6) * 6, 'center', '#ff3d81');
  texto(venceu ? 'GANHASTE!' : 'PERDESTE!', 480, 90, Math.min(90, 20 + t * 3), 'center', venceu ? '#ffd23f' : '#ff5555');
  frases(venceu ? 'Ganhaste a tua mulher! Tu e a Malaninha vão viver felizes para sempre, com muito amor e carinho.'
    : 'Perdeste esta batalha... mas o amor não desiste. Levanta-te, Pedro, e luta outra vez por ela!', 135, 24, '#fff');
  texto(pontos + ' pontos' + (extra ? ' | ' + extra : ''), 480, 205, 20, 'center', '#3de0ff');
}
function linha(pts, cor, l) {
  g.strokeStyle = cor; g.lineWidth = l; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
}
// Membro com articulação (joelho/cotovelo) calculada por cinemática inversa
function membro(a, b, c, dobra, cor, l) {
  const dx = b[0]-a[0], dy = b[1]-a[1], d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, c*c - d*d/4)) * dobra;
  const j = [a[0]+dx/2 - dy/d*h, a[1]+dy/2 + dx/d*h];
  linha([a, j], cor, l); linha([j, b], cor, l * .75);
}
function lutador(f) {
  const m = GOLPES[f.acao], t = f.t;
  const k = !m ? 0 : t < m.a ? -.3 * t / m.a : t <= m.b ? 1 : 1 - (t - m.b) / (m.dur - m.b);
  const anda = f.x !== f.ax && f.y === CHAO && !m, c = anda ? Math.sin(frame / 3.5) : 0, r = Math.sin(frame / 8) * 3;
  const chute = f.acao === 'chute', soco = m && !chute, def = f.acao === 'defesa', ar = f.y < CHAO;
  const inc = f.acao === 'dor' ? -22 : chute ? -18 * k : soco ? 26 * k : def ? -8 : 6;
  const anca = [0, -78 + Math.abs(c) * 5], ombro = [inc, -132 + r], pele = '#c98a5e', escuro = '#2b1c55';
  g.save(); g.translate(f.x, CHAO + 5);
  g.fillStyle = '#0007'; g.beginPath(); g.ellipse(0, 0, 52, 10, 0, 0, 7); g.fill();
  g.translate(0, f.y - CHAO); g.scale(f.face, 1);
  if (!f.hp) { g.translate(0, -22); g.rotate(-1.5); }
  g.shadowColor = f.cor; g.shadowBlur = $('#calmo').checked ? 0 : 14;
  membro(anca, ar ? [-35,-38] : [-30 + c*30, -Math.max(0, c)*18], 42, -1, escuro, 21);
  membro([ombro[0]-6, ombro[1]], [26 - c*14, -122 + r], 34, 1, escuro, 15);
  membro(anca, chute ? [28 + 88*k, -45 - 70*k] : ar ? [30,-45] : [28 - c*30, -Math.max(0, -c)*18], 44, -1, f.cor, 23);
  linha([anca, ombro], f.cor, 34);
  membro(ombro, def ? [34,-160] : soco ? [42 + 58*k, -130] : [46 + c*10, -132 + r], 36, 1, f.cor, 17);
  g.fillStyle = pele; g.beginPath(); g.arc(inc + 8, -163 + r, 19, 0, 7); g.fill();
  linha([[inc-9,-172+r],[inc+26,-172+r]], '#ffd23f', 7); linha([[inc-9,-172+r],[inc-36,-164-r*3]], '#ffd23f', 5);
  if (f.acao === 'especial' || f.acao === 'investida') { g.fillStyle = f.acao === 'especial' ? '#ffd23f' : f.cor + '66'; g.beginPath(); g.arc(f.acao === 'especial' ? 110 : -20, -120, 40 * Math.max(0, k), 0, 7); g.fill(); }
  g.restore();
}
// História animada de abertura
const CENAS = [
  ['Pedro Langa é um jovem lutador com uma namorada: Malaninha.', 'juntos'],
  ['Ela está loucamente apaixonada por ele...', 'juntos'],
  ['Só pensa nele, só o ama, só vive para ele.', 'juntos'],
  ['Mas um inimigo jurou separá-los, custe o que custar.', 'ameaca'],
  ['Ela grita: "Pedro Langa, não desistas! Luta por mim, contra tudo!"', 'ameaca'],
  ['"Eu sei que tu consegues, meu amor! Vai com tudo, que eu te amo!"', 'juntos'],
  ['"E se ganhares, tenho uma surpresa para ti..."', 'duelo']];
let cena = 0, depois = null;
function historia(fim) { depois = fim; cena = 0; estado = 'historia'; ecra('historia'); $('#saltar').hidden = false; }
function fimHistoria() { $('#saltar').hidden = true; estado = 'menu'; if (depois) depois(); else ecra('menu'); }
function boneco(x, face, cor) { lutador({ x, ax:x, y:CHAO, face, cor, hp:100, acao:'', t:0 }); }
function filme() {
  const i = cena / 360 | 0; if (i >= CENAS.length) return fimHistoria();
  const [frase, tipo] = CENAS[i], q = cena % 360;
  if (++cena % 68 === 0) tom([262,330,392,330][(cena / 68) % 4], .9, 'sine', .08, 250);
  if (tipo === 'duelo') { boneco(230 + q/2, 1, '#3de0ff'); boneco(730 - q/2, -1, '#ff3d81'); }
  else {
    boneco(330, 1, '#3de0ff'); boneco(470, -1, '#c084fc');
    linha([[458,-182+CHAO],[446,-130+CHAO]], '#1a0b12', 14);
    if (tipo === 'juntos') texto('♥', 400, 210 + Math.sin(q/12)*10, 70, 'center', '#ff3d81');
    else boneco(880 - Math.min(q, 200), -1, '#ff3d81');
  }
  g.fillStyle = '#000c'; g.fillRect(0, 0, 960, 110);
  g.font = 'italic 700 26px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff5e6';
  const corte = frase.length > 55 ? frase.lastIndexOf(' ', 55) : frase.length;
  g.fillText(frase.slice(0, corte), 480, 45); g.fillText(frase.slice(corte), 480, 82);
}
function texto(t, x, y, tam, al = 'center', cor = '#fff5e6') {
  g.font = `italic 900 ${tam}px Impact, sans-serif`; g.textAlign = al; g.fillStyle = cor; g.fillText(t, x, y);
}
function desenhar() {
  const ceu = g.createLinearGradient(0, 0, 0, CHAO);
  ceu.addColorStop(0, '#130b2b'); ceu.addColorStop(.6, '#5b1a6e'); ceu.addColorStop(1, '#ff7a45');
  g.fillStyle = ceu; g.fillRect(0, 0, 960, 540);
  g.save(); if (!$('#calmo').checked) g.translate((Math.random() - .5) * tremor, (Math.random() - .5) * tremor);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(480, 270, 90, 0, 7); g.fill();
  for (let i = 0; i < 16; i++) {
    const h = 90 + (i * 73) % 150;
    g.fillStyle = '#1d1040'; g.fillRect(i * 62, CHAO - h, 55, h);
    g.fillStyle = '#3de0ff88'; for (let y = CHAO - h + 12; y < CHAO - 20; y += 24) if ((y + i) % 5 > 1) g.fillRect(i * 62 + 10, y, 8, 10);
  }
  g.fillStyle = '#0d0720'; g.fillRect(-10, CHAO, 980, 100);
  for (let i = -6; i <= 6; i++) linha([[480 + i * 60, CHAO], [480 + i * 140, 540]], '#ff3d8166', 2);
  linha([[0, CHAO], [960, CHAO]], '#3de0ff', 4);
  if (estado === 'historia') filme();
  else if (estado === 'fim') resultado();
  else if (p) {
    lutador(p); lutador(ia);
    for (const s of tiros) { g.fillStyle = s.dono.cor; g.beginPath(); g.arc(s.x, s.y, 18 + frame % 4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, 8, 0, 7); g.fill(); }
    for (const s of faiscas) { g.fillStyle = s.cor; g.fillRect(s.x, s.y, 6, 6); }
    [[p, 30, NOMES.jogador, ronda.p], [ia, 550, NOMES.rival, ronda.ia]].forEach(([f, x, nome, v]) => {
      g.fillStyle = '#000a'; g.fillRect(x, 25, 380, 26);
      g.fillStyle = f.hp > 30 ? f.cor : '#ff5533'; g.fillRect(x, 25, 3.8 * f.hp, 26);
      g.fillStyle = f.en >= 100 ? '#ffd23f' : '#a78bfa'; g.fillRect(x, 56, 2 * f.en, 9);
      texto(nome + '  ' + '★'.repeat(v), x, 92, 24, 'left');
    });
    texto(Math.ceil(tempo / 60), 480, 55, 40);
    texto(pontos + ' pts', 480, 85, 18);
    if (combo > 1 && frame - ultimo < 60) texto(combo + 'x combo', 40, 140, 34, 'left', '#ffd23f');
    if (aviso) texto(aviso, 480, 230, 80, 'center', aviso.startsWith('Ronda') ? '#fff' : '#ffd23f');
    if (estado === 'pausa') texto('Pausa', 480, 300, 70);
  }
  g.restore();
}
let antes = 0, acum = 0;
function ciclo(t) {
  acum += Math.min(100, t - antes); antes = t;
  while (acum >= 16.67) { if (estado === 'historia') frame++; if (estado === 'fim') { frame++; festa(); } if (estado === 'luta') { actualizar(); for (const k in novas) delete novas[k]; } acum -= 16.67; }
  desenhar(); requestAnimationFrame(ciclo);
}
requestAnimationFrame(ciclo);

const MAPA = { KeyA:'esq', ArrowLeft:'esq', KeyD:'dir', ArrowRight:'dir', KeyW:'salto', ArrowUp:'salto', KeyS:'defesa', ArrowDown:'defesa', KeyJ:'soco', KeyK:'chute', KeyL:'especial', KeyP:'pausa', Escape:'pausa', KeyU:'fogo', KeyI:'investida' };
function premir(k, on) {
  if (k === 'pausa') { if (on && (estado === 'luta' || estado === 'pausa')) estado = estado === 'luta' ? 'pausa' : 'luta'; $('#fim').hidden = estado !== 'pausa'; return; }
  if (on && !teclas[k]) novas[k] = true;
  teclas[k] = on;
}
for (const [ev, on] of [['keydown', true], ['keyup', false]]) addEventListener(ev, e => {
  const k = MAPA[e.code]; if (!k || estado === 'menu') return;
  e.preventDefault(); if (!e.repeat) premir(k, on);
});
document.querySelectorAll('[data-k]').forEach(b => {
  b.onpointerdown = e => { e.preventDefault(); premir(b.dataset.k, true); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => { if (b.dataset.k !== 'pausa') premir(b.dataset.k, false); };
  b.oncontextmenu = e => e.preventDefault();
});
addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; if (estado === 'luta') estado = 'pausa'; });
document.querySelectorAll('[data-nivel]').forEach(b => b.onclick = () => { b.blur(); iniciar(b.dataset.nivel); });
$('#saltar').onclick = fimHistoria;
$('#verHistoria').onclick = () => { ac = ac || new AudioContext(); historia(null); };
$('#ajuda').onclick = () => $('#info').textContent = 'Teclado: A/D andar, W saltar, S defender, J soco, K chute, L especial, U bola de fogo (50% de energia), I investida (25%), P pausa. No telefone usa os botões. Dica: acerta golpes para encher a barra de energia e usar o especial.';
$('#denovo').onclick = e => { e.target.blur(); iniciar(nivel); };
$('#voltar').onclick = () => { estado = 'menu'; ecra('menu'); };
$('#partilhar').onclick = async () => {
  const t = `Fiz ${dados.pontos} pontos no Arena Neon. Consegues fazer melhor?`; evento('partilha');
  try { if (navigator.share) await navigator.share({ text:t }); else { await navigator.clipboard.writeText(t); $('#info').textContent = 'Texto copiado. Cola-o na tua rede social.'; } }
  catch { $('#info').textContent = t; }
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
ecra('menu');
