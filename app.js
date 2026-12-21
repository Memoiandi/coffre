const $ = s => document.querySelector(s);
const attendre = ms => new Promise(r => setTimeout(r, ms));
let cle, contenu, urls = [], pile = [], suite, derniere = null, pinOk = false;

for (let i = 0; i < 12; i++) {
  const r = document.createElement('i'), a = i * Math.PI / 6;
  r.style.left = 50 + 43 * Math.cos(a) + '%'; r.style.top = 50 + 43 * Math.sin(a) + '%';
  $('#rivets').append(r);
}

async function lire(nom) {
  const r = await fetch('coffre/' + nom, {cache:'no-cache'});
  if (!r.ok) throw new Error('absent');
  return r;
}

$('#form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = $('#form'), etat = $('#etat');
  f.classList.remove('refus'); $('#ok').disabled = true; etat.textContent = 'Analyse cryptographique…';
  try {
    if (location.protocol === 'file:') throw new Error('local');
    if (!window.crypto?.subtle) throw new Error('https');
    const meta = await (await lire('coffre.json')).json();
    cle = await Coffre.key($('#mdp').value, Coffre.unb64(meta.salt), meta.iter);
    contenu = JSON.parse(Coffre.td.decode(await Coffre.open(cle, Coffre.unb64(meta.box))));
  } catch (err) {
    // seul un échec de déchiffrement (OperationError) désigne le mot de passe
    etat.textContent = err.name === 'OperationError' ? 'ACCÈS REFUSÉ'
      : err.message === 'local' ? 'Fichier ouvert en local : passe par l’adresse https du site'
      : err.message === 'absent' ? 'Coffre introuvable (dossier « coffre » manquant)'
      : err.message === 'https' ? 'Connexion https requise'
      : 'Coffre illisible : ' + err.message;
    void f.offsetWidth; f.classList.add('refus'); $('#ok').disabled = false;
    navigator.vibrate?.([80, 60, 80]); return;
  }
  etat.textContent = 'ACCÈS AUTORISÉ'; $('.led').style.cssText = 'background:#3f7;box-shadow:0 0 10px #3f7';
  $('#mdp').blur();
  const prochaines = tirer();
  $('#volant').classList.add('tourne'); await attendre(1300);
  $('#porte').classList.add('ouvre'); await attendre(1500);
  $('#forteresse').classList.add('part'); $('#flash').classList.add('on'); await attendre(750);
  $('#forteresse').hidden = true; document.body.classList.add('ouvert');
  $('#titre').textContent = $('#menu-titre').textContent = contenu.titre; $('#message').textContent = contenu.message;
  suite = prochaines; suite.catch(() => {}); chargerProgramme();
  $('#menu').hidden = false; coeurs(); $('#flash').classList.remove('on');
});

// Tirage au hasard sans répétition tant que la photothèque n'est pas épuisée
async function tirer() {
  const choix = [], n = Math.min(5, contenu.photos.length);
  while (choix.length < n) {
    if (!pile.length) {
      pile = contenu.photos.filter(p => !choix.includes(p));
      for (let i = pile.length - 1; i > 0; i--) {
        const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
    }
    choix.push(pile.pop());
  }
  return Promise.all(choix.map(async nom => {
    const octets = await Coffre.open(cle, new Uint8Array(await (await lire(nom)).arrayBuffer()));
    const img = new Image(); img.alt = 'Souvenir';
    img.src = URL.createObjectURL(new Blob([octets], {type:'image/jpeg'}));
    await img.decode(); return img;
  }));
}

// Positions : x, y en fraction de la zone ; z en px ; rotations en degrés
const HAUT = [[-.24,-.31,-40,16,-7],[.24,-.28,-80,-16,8],[0,0,90,0,-2],[-.24,.30,0,14,6],[.24,.32,-30,-14,-6]];
const LARGE = [[-.37,-.08,-120,32,-9],[-.2,.14,-20,18,4],[0,-.05,100,0,-1],[.2,.15,-20,-18,-4],[.37,-.08,-120,-32,9]];
function placer() {
  const g = $('#galerie'), W = g.clientWidth, H = g.clientHeight, etroit = W < H * 1.1;
  g.querySelectorAll('.carte').forEach((c, i) => {
    const [x, y, z, ry, r] = (etroit ? HAUT : LARGE)[i], centre = i === 2;
    const mw = W * (etroit ? (centre ? .56 : .39) : (centre ? .28 : .21));
    const mh = H * (etroit ? (centre ? .36 : .29) : (centre ? .68 : .5));
    const s = c.style;
    s.setProperty('--mw', mw + 'px'); s.setProperty('--mh', mh + 'px');
    s.setProperty('--x', x * W + 'px'); s.setProperty('--y', y * H + 'px');
    s.setProperty('--z', z + 'px'); s.setProperty('--ry', ry + 'deg'); s.setProperty('--r', r + 'deg');
  });
}
async function montrer(images) {
  derniere = images;
  const g = $('#galerie'); g.innerHTML = '';
  urls.filter(u => !images.some(i => i.src === u)).forEach(u => URL.revokeObjectURL(u)); urls = images.map(i => i.src);
  // la 3e carte est celle du centre
  images.forEach(img => { const c = document.createElement('div'); c.className = 'carte'; c.append(img); g.append(c);
    c.onclick = () => pleinEcran(img.src);
  });
  placer(); void g.offsetWidth;
  [...g.children].forEach((c, i) => setTimeout(() => { c.classList.add('la'); eclat(); }, 200 + i * 380));
}
function pleinEcran(src) {
  const vue = document.createElement('div'), img = new Image();
  vue.className = 'plein'; img.src = src; img.alt = 'Souvenir en grand';
  vue.append(img); vue.onclick = () => vue.remove(); document.body.append(vue);
}
addEventListener('keydown', e => { if (e.key === 'Escape') $('.plein')?.remove(); });
addEventListener('resize', placer);
addEventListener('pointermove', e => $('#galerie').style.setProperty('--px', (e.clientX / innerWidth - .5) * 16 + 'deg'));
$('#encore').onclick = async e => {
  e.stopPropagation(); const b = e.currentTarget; b.disabled = true;
  try {
    const suite = tirer();
    document.querySelectorAll('.carte').forEach(c => { c.classList.remove('la'); });
    await attendre(800); montrer(await suite);
  } catch { $('#message').textContent = 'Connexion perdue, réessaie ♥'; }
  b.disabled = false;
};

// Cœurs en vraie 3D
let eclat = () => {};
function coeurs() {
  let rendu;
  try { rendu = new THREE.WebGLRenderer({canvas:$('#ciel'), alpha:true, antialias:true}); } catch { return; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .1, 200); cam.position.z = 30;
  const f = new THREE.Shape();
  f.moveTo(0,-1.4); f.bezierCurveTo(-.3,-.9,-1.7,-.2,-1.7,.65); f.bezierCurveTo(-1.7,1.65,-.45,1.9,0,.95);
  f.bezierCurveTo(.45,1.9,1.7,1.65,1.7,.65); f.bezierCurveTo(1.7,-.2,.3,-.9,0,-1.4);
  const geo = new THREE.ExtrudeGeometry(f, {depth:.35, bevelEnabled:true, bevelSize:.22, bevelThickness:.3, bevelSegments:5, curveSegments:20});
  geo.center();
  const mats = [0xff2d75, 0xff6fa5, 0xd1004b, 0xffb0cc].map(c => new THREE.MeshPhongMaterial({color:c, shininess:110, specular:0xffffff, emissive:c, emissiveIntensity:.18}));
  scene.add(new THREE.AmbientLight(0xffffff, .55));
  const l = new THREE.DirectionalLight(0xffffff, .9); l.position.set(5,8,12); scene.add(l);
  const h = Math.random, flot = [], burst = [];
  const neuf = i => { const m = new THREE.Mesh(geo, mats[i % 4]); scene.add(m); return m; };
  for (let i = 0; i < 38; i++) {
    const m = neuf(i); m.position.set((h()-.5)*50, (h()-.5)*44, -h()*30 - 2);
    m.scale.setScalar(.25 + h()*.65); m.userData = {v:1 + h()*2.2, s:h()*6}; flot.push(m);
  }
  eclat = () => { for (let i = 0; i < 12; i++) {
    const m = neuf(i), a = h()*Math.PI*2, v = 7 + h()*14; m.scale.setScalar(.2 + h()*.4);
    m.userData = {x:Math.cos(a)*v, y:Math.sin(a)*v + 3, z:(h()-.2)*14, vie:1.8}; burst.push(m);
  }};
  const taille = () => { rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix(); };
  addEventListener('resize', taille); taille();
  let avant = performance.now();
  rendu.setAnimationLoop(t => {
    const dt = Math.min((t - avant)/1000, .05); avant = t;
    for (const m of flot) {
      const u = m.userData; m.position.y += u.v*dt; m.position.x += Math.sin(t/900 + u.s)*dt;
      m.rotation.y = t/1000*u.v*.6 + u.s; m.rotation.z = Math.sin(t/1300 + u.s)*.25;
      if (m.position.y > 28) m.position.y = -28;
    }
    for (let i = burst.length - 1; i >= 0; i--) {
      const m = burst[i], u = m.userData; u.vie -= dt; u.y -= 9*dt;
      m.position.x += u.x*dt; m.position.y += u.y*dt; m.position.z += u.z*dt; m.rotation.y += 5*dt;
      if (u.vie < .5) m.scale.multiplyScalar(.9);
      if (u.vie <= 0) { scene.remove(m); burst.splice(i, 1); }
    }
    rendu.render(scene, cam);
  });
}

// ---------- menu et navigation ----------
function aller(nom) { ['menu', 'tresor', 'programme'].forEach(v => $('#' + v).hidden = v !== nom); }
document.querySelectorAll('[data-retour]').forEach(b => b.onclick = e => { e.stopPropagation(); aller('menu'); });

let premiere = true;
$('#t-photos').onclick = async () => {
  aller('tresor');
  try {
    // 1re entrée : le lot déjà préparé pendant l'ouverture ; ensuite, nouveau tirage à chaque fois
    const lot = premiere ? suite : tirer(); premiere = false;
    $('#galerie').innerHTML = ''; await montrer(await lot);
  } catch { $('#message').textContent = 'Connexion perdue, réessaie ♥'; }
};

// Code du chantier (réglable dans config.js ; pin vide = pas de code)
const PIN = (typeof CONFIG !== 'undefined' && CONFIG.pin) ? String(CONFIG.pin) : '';
$('#t-prog').onclick = () => {
  if (!PIN || pinOk) return versProgramme();
  $('#pin-champ').value = ''; $('#pin-etat').textContent = ''; $('#pin').hidden = false;
  setTimeout(() => $('#pin-champ').focus(), 60);
};
$('#pin').addEventListener('click', e => { if (e.target.id === 'pin') $('#pin').hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') $('#pin').hidden = true; });
$('#pin-form').addEventListener('submit', e => {
  e.preventDefault(); const f = e.currentTarget;
  if ($('#pin-champ').value.trim() === PIN) { pinOk = true; $('#pin').hidden = true; versProgramme(); return; }
  $('#pin-etat').textContent = 'Code incorrect';
  f.classList.remove('refus'); void f.offsetWidth; f.classList.add('refus'); navigator.vibrate?.(80);
});

// ---------- programme du 24 décembre ----------
// Contenu chiffré (coffre/programme.bin + images .bin), lu avec la même clé que les photos.
const STOCK = 'coffre-amani:programme:v1';
let prog = null, progPromesse = null, choisis = {}, ouvertes = new Set(), ctxDetail = null;
const imgsProg = new Map();
const lireChoix = () => { try { return JSON.parse(localStorage.getItem(STOCK)) || {}; } catch { return {}; } };
const ecrireChoix = () => { try { localStorage.setItem(STOCK, JSON.stringify(choisis)); } catch {} };

function chargerProgramme() {
  return progPromesse = (async () => {
    try {
      const r = await lire('programme.bin');
      return JSON.parse(Coffre.td.decode(await Coffre.open(cle, new Uint8Array(await r.arrayBuffer()))));
    } catch { return null; }   // pas encore de programme : la page « chantier » reste affichée
  })();
}
function imageProg(nom) {
  if (!imgsProg.has(nom)) imgsProg.set(nom, lire(nom).then(async r =>
    URL.createObjectURL(new Blob([await Coffre.open(cle, new Uint8Array(await r.arrayBuffer()))], {type:'image/jpeg'})))
    .catch(e => { imgsProg.delete(nom); throw e; }));
  return imgsProg.get(nom);
}
async function versProgramme() {
  aller('programme');
  prog = await (progPromesse || chargerProgramme());
  const ok = !!(prog && prog.etapes && prog.etapes.length);
  $('#prog-vide').hidden = ok; $('#frise').hidden = !ok;
  if (!ok) return;
  choisis = lireChoix();
  try { await dessinerFrise(); } catch { $('#frise').textContent = 'Connexion perdue, réessaie ♥'; }
}
const trait = () => Object.assign(document.createElement('div'), {className:'trait'});
const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt) x.textContent = txt; return x; };

async function dessinerFrise() {
  const f = $('#frise'), haut = f.scrollTop; f.innerHTML = '';
  for (const e of prog.etapes) {
    const bloc = el('div', 'etape'), c = e.choix.find(x => x.id === choisis[e.id]);
    bloc.append(el('div', 'heure', e.heure), trait());
    if (c && !ouvertes.has(e.id)) {
      // choix validé : le choix disparaît, il reste la miniature
      const w = el('div', 'mini-bloc'), b = await carte(e, c, 0, c, true);
      b.append(el('span', 'coche', '✓'));
      b.onclick = () => { ouvertes.add(e.id); dessinerFrise(); };
      w.append(b, el('p', 'astuce', 'touche pour changer')); bloc.append(w);
    } else {
      const g = el('div', 'choix');
      for (const [k, x] of e.choix.entries()) g.append(await carte(e, x, k, c, false));
      bloc.append(g);
      if (c) {
        const gar = el('button', 'garder', 'Garder « ' + c.titre + ' »'); gar.type = 'button';
        gar.onclick = () => { ouvertes.delete(e.id); dessinerFrise(); }; bloc.append(gar);
      }
    }
    bloc.append(trait()); f.append(bloc);
    if (!c) break; // l'étape suivante n'apparaît qu'une fois celle-ci validée
  }
  const tout = prog.etapes.length && prog.etapes.every(e => choisis[e.id] && e.choix.some(x => x.id === choisis[e.id]));
  if (tout && prog.fin) {
    const fin = el('div', 'fin'); fin.append(el('div', 'fin-coeur', '♥'), el('h2', 'fin-titre', prog.fin.titre), el('p', 'fin-texte', prog.fin.texte));
    f.append(fin);
  } else f.append(el('div', 'suite', '?'), el('p', 'suite-txt', 'la suite se prépare…'));
  f.scrollTop = haut;
}
async function carte(e, x, k, courant, mini) {
  const b = el('button', 'carte-choix' + (mini ? ' mini' : '') + (!mini && courant && courant.id === x.id ? ' choisi' : ''));
  b.type = 'button';
  const im = new Image(); im.alt = ''; im.src = await imageProg(x.mini); im.style.objectPosition = x.pos || '50% 50%';
  b.append(im);
  if (!mini) { b.append(el('span', 'num', 'Choix ' + (k + 1))); if (courant && courant.id === x.id) b.append(el('span', 'coche', '✓')); }
  b.append(el('span', 'nom', x.titre));
  if (!mini) b.onclick = () => ouvrirDetail(e, x.id);
  return b;
}

// fiche détaillée d'un choix : photo, commentaire, Valider / Voir l'autre choix
function ouvrirDetail(e, id) { ctxDetail = {e, id}; $('#detail').hidden = false; remplirDetail(); }
function fermerDetail() { $('#detail').hidden = true; ctxDetail = null; }
async function remplirDetail() {
  const {e, id} = ctxDetail, i = e.choix.findIndex(x => x.id === id), c = e.choix[i];
  const ia = (i + 1) % e.choix.length;
  const d = $('#detail'), img = d.querySelector('.d-photo img');
  d.querySelector('.d-etiq').textContent = 'Choix ' + (i + 1) + ' · ' + e.heure;
  d.querySelector('.d-titre').textContent = c.titre; d.querySelector('.d-texte').textContent = c.texte;
  const deja = choisis[e.id] === id;
  $('#d-valider').textContent = deja ? 'Ton choix ✓' : 'Valider ♥'; $('#d-valider').disabled = deja;
  $('#d-autre').hidden = e.choix.length < 2; $('#d-autre').textContent = 'Voir le choix ' + (ia + 1);
  img.style.objectPosition = c.pos || '50% 50%';
  try { img.src = await imageProg(c.photo); } catch { img.removeAttribute('src'); }
  d.querySelectorAll('.d-photo, .d-corps').forEach(n => { n.classList.remove('ent'); void n.offsetWidth; n.classList.add('ent'); });
}
$('#d-autre').onclick = () => { const {e, id} = ctxDetail, i = e.choix.findIndex(x => x.id === id); ctxDetail.id = e.choix[(i + 1) % e.choix.length].id; remplirDetail(); };
$('#d-valider').onclick = () => {
  const {e, id} = ctxDetail; choisis[e.id] = id; ecrireChoix(); ouvertes.delete(e.id);
  fermerDetail(); eclat(); dessinerFrise();
};
$('#detail .fermer').onclick = fermerDetail;
addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#detail').hidden) fermerDetail(); });
