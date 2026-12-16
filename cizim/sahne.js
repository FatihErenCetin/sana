/* Sana: şenlik gecesi. Gök, fişekler, yakamoz, mektup ve orkide dalı burada yönetilir. */
(() => {
  'use strict';

  const kok = document.documentElement;
  const SAKIN = kok.classList.contains('sakin');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const sinirla = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ara = (a, b, t) => a + (b - a) * t;
  const dilim = (p, a, b) => sinirla((p - a) / (b - a));
  const rast = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const yum = {
    cik: (t) => 1 - Math.pow(1 - t, 3),
    gir: (t) => t * t * t,
    ikisi: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  };

  const sahne = $('.sahne');
  const cv = $('.ates'), cx = cv.getContext('2d');
  const yv = $('.yansima'), yx = yv.getContext('2d');
  const sv = $('.yildizlar'), sx = sv.getContext('2d');
  const iv = $('.isiklar'), ivx = iv.getContext('2d');
  const bl = document.createElement('canvas'), bx = bl.getContext('2d');   // ışık halesi için küçültülmüş kopya
  const dal = $('.dal');
  const oyunBlok = $('.oyun .blok');
  const UFUK = 0.66;

  let W = 0, H = 0, UF = 0, D = 1, vh = 0;
  let kalite = 1;

  /* ---------- Renkler: tek kaynak stil.css ---------- */
  const oku = (ad) => getComputedStyle(kok).getPropertyValue(ad).trim();
  const R = { oz: '#fff6e0', gumus: '#e6ecff', mavi: '#4f7dff', turkuaz: '#6fd2ff', beyaz: '#ffffff', lacivert: '#2f52e0' };
  function renkleriOku() {
    R.tac = oku('--f-tac'); R.tac2 = oku('--f-tac-2'); R.canak = oku('--f-canak');
    R.dudak = oku('--f-dudak'); R.dudak2 = oku('--f-dudak-2'); R.altin = oku('--f-altin');
  }
  function saydam(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  const resimler = new Map();
  function resim(anahtar, duraklar) {
    let c = resimler.get(anahtar);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [konum, renk] of duraklar) gr.addColorStop(konum, renk);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    resimler.set(anahtar, c);
    return c;
  }
  // kıvılcım: beyaz özlü; hale: yumuşak ışık; duman: patlamadan kalan pus
  const benek = (renk) => resim('b' + renk, [[0, 'rgba(255,255,255,1)'], [0.1, 'rgba(255,255,255,.9)'], [0.26, saydam(renk, 1)], [0.58, saydam(renk, 0.42)], [1, saydam(renk, 0)]]);
  const hale = (renk) => resim('h' + renk, [[0, saydam(renk, 0.85)], [0.35, saydam(renk, 0.34)], [1, saydam(renk, 0)]]);
  const dumanResmi = () => resim('duman', [[0, 'rgba(176,160,214,.5)'], [0.5, 'rgba(150,136,196,.22)'], [1, 'rgba(150,136,196,0)']]);

  /* ---------- Ölçü ---------- */
  let yildizlar = [];
  function boyut() {
    const w = window.innerWidth, h = sahne.clientHeight || window.innerHeight;
    vh = window.innerHeight;
    if (w === W && Math.abs(h - H) < 2) return false;
    W = w; H = h; UF = H * UFUK;
    D = Math.min(window.devicePixelRatio || 1, 2);
    if (W * H * D * D > 2.6e6) D = Math.sqrt(2.6e6 / (W * H));
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    yv.width = Math.round(W); yv.height = Math.round(H - UF);
    sv.width = Math.round(W * D); sv.height = Math.round(H * D);
    iv.width = sv.width; iv.height = sv.height;
    bl.width = Math.ceil(cv.width / 6); bl.height = Math.ceil(cv.height / 6);
    const ay = $('.ay').getBoundingClientRect();
    AYX = ay.width ? ay.left + ay.width / 2 : W * 0.76;
    kiyiKur(); yildizCiz(); isikCiz(); dalgaKur();
    return true;
  }

  /* ---------- Manzara: yıldızlar, bulutlar, karşı kıyı, sudaki kıpırtı ---------- */
  let AYX = 0, kasabalar = [], sirtYakin = () => 4, dalgalar = [];
  function tohum(s) {
    return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const yum3 = (t) => t * t * (3 - 2 * t);
  // değer gürültüsü: tek boyutlu (sırtlar için) ve x yönünde yinelenen iki boyutlu (bulutlar için)
  function gurultu1(rs) {
    const g = []; for (let i = 0; i < 256; i++) g.push(rs());
    return (x) => { const xi = Math.floor(x), f = yum3(x - xi); return ara(g[xi & 255], g[(xi + 1) & 255], f); };
  }
  function gurultu2(P, rs) {
    const Q = 64, g = new Float32Array(P * Q); for (let i = 0; i < g.length; i++) g[i] = rs();
    const al = (xi, yi) => g[(((yi % Q) + Q) % Q) * P + (((xi % P) + P) % P)];
    return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = yum3(x - xi), fy = yum3(y - yi);
      return ara(ara(al(xi, yi), al(xi + 1, yi), fx), ara(al(xi, yi + 1), al(xi + 1, yi + 1), fx), fy); };
  }
  function yildizCiz() {
    sx.setTransform(D, 0, 0, D, 0, 0); sx.clearRect(0, 0, W, H);
    yildizlar = [];
    const tavan = UF - 48;   // dağların üstü: yıldızlar sırtların önüne geçmez
    // samanyolu: göğü çapraz geçen soluk bir kuşak
    sx.save(); sx.beginPath(); sx.rect(0, 0, W, tavan); sx.clip();
    sx.translate(W * 0.36, UF * 0.3); sx.rotate(-0.62);
    const sam = sx.createLinearGradient(0, -UF * 0.17, 0, UF * 0.17);
    sam.addColorStop(0, 'rgba(190,180,255,0)'); sam.addColorStop(0.5, 'rgba(190,180,255,.075)'); sam.addColorStop(1, 'rgba(190,180,255,0)');
    sx.fillStyle = sam; sx.fillRect(-W * 1.4, -UF * 0.17, W * 2.8, UF * 0.34); sx.restore();
    // çok sayıda soluk, az sayıda parlak yıldız; ufka doğru pus içinde solarlar
    const n = Math.round((W * UF) / 760);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W, y = Math.pow(Math.random(), 1.25) * tavan, buyuk = Math.pow(Math.random(), 7), b = 0.35 + buyuk * 1.5;
      sx.globalAlpha = Math.min(1, (0.16 + 0.84 * Math.pow(Math.random(), 2.2) + buyuk * 0.3) * (1 - (y / UF) * 0.6));
      sx.fillStyle = i % 9 === 0 ? '#ffe2b8' : i % 5 === 0 ? '#cfe0ff' : '#ffffff';
      sx.beginPath(); sx.arc(x, y, b, 0, 6.2832); sx.fill();
      if (b > 1.25) { sx.globalAlpha = 0.15; sx.beginPath(); sx.arc(x, y, b * 3.2, 0, 6.2832); sx.fill(); yildizlar.push([x, y]); }
    }
    sx.globalAlpha = 1;
  }
  // karşı kıyı: uzakta puslu dağ sırası, önde iki kasabasıyla alçak bir sırt
  function kiyiKur() {
    const rs = tohum(7 + Math.round(W)), n1 = gurultu1(rs), n2 = gurultu1(rs), svg = $('.karsi-kiyi');
    svg.setAttribute('viewBox', '0 0 ' + Math.round(W) + ' 60');
    const uzak = (x) => 9 + 30 * (0.6 * n1(x / 210 + 3) + 0.3 * n1(x / 70 + 9) + 0.1 * n1(x / 24));
    const ham = (x) => 3 + 13 * (0.65 * n2(x / 160 + 5) + 0.35 * n2(x / 46 + 2));
    kasabalar = [W * 0.2, W * 0.66];
    const evler = [];
    for (const k of kasabalar) for (let i = 0; i < 26; i++) { const x0 = k + (rs() + rs() - 1) * Math.min(150, W * 0.22); evler.push([x0, x0 + 3 + rs() * 7, 2 + rs() * 6]); }
    sirtYakin = (x) => { let h = ham(x); for (const e of evler) if (x >= e[0] && x <= e[1]) h = Math.max(h, ham((e[0] + e[1]) / 2) + e[2]); return h; };
    const yol = (fn, adim) => { let d = 'M0,60 V' + (44 - fn(0)).toFixed(1); for (let x = adim; x <= W + adim; x += adim) d += ' L' + x + ',' + (44 - fn(x)).toFixed(1); return d + ' V60 Z'; };
    $('.dag.uzak', svg).setAttribute('d', yol(uzak, 6));
    $('.dag.yakin', svg).setAttribute('d', yol(sirtYakin, 1.5));
  }
  // kasabaların ışıkları, sırtın yüzünde ve kıyı boyunca; sudaki izleriyle
  function isikCiz() {
    ivx.setTransform(D, 0, 0, D, 0, 0); ivx.clearRect(0, 0, W, H);
    const rs = tohum(41 + Math.round(W));
    for (const k of kasabalar) {
      const adet = Math.round(sinirla(W / 9, 30, 90));
      for (let i = 0; i < adet; i++) {
        const x = k + (rs() + rs() + rs() - 1.5) * Math.min(170, W * 0.26);
        if (x < 0 || x > W) continue;
        const y = UF - rs() * (sirtYakin(x) + 1) - 0.5, b = 0.5 + rs() * 0.9, renk = ['#ffd9a0', '#ffe9c4', '#ffc98a', '#f1cf7a', '#dfe8ff'][i % 5];
        ivx.globalAlpha = 0.55 + rs() * 0.45; ivx.fillStyle = renk; ivx.beginPath(); ivx.arc(x, y, b, 0, 6.2832); ivx.fill();
        ivx.globalAlpha = 0.12; ivx.beginPath(); ivx.arc(x, y, b * 3.4, 0, 6.2832); ivx.fill();
        if (i % 2 === 0) {
          const boy = 6 + rs() * 26, gr = ivx.createLinearGradient(0, UF, 0, UF + boy);
          gr.addColorStop(0, saydam(renk, 0.3)); gr.addColorStop(1, saydam(renk, 0));
          ivx.globalAlpha = 1; ivx.fillStyle = gr; ivx.fillRect(x - b * 0.7, UF + 1, b * 1.4, boy);
        }
      }
    }
    ivx.globalAlpha = 1;
  }
  // bulut dokusu: bir kez üretilir, CSS ile ağır ağır kaydırılır. Koyu hali gövde, ışıklı hali alttan vuran ışık.
  function bulutKur() {
    const G = 512, Y = 176, rs = tohum(20261216), kat = [6, 12, 24, 48].map((P) => gurultu2(P, rs));
    const koyu = document.createElement('canvas'), isik = document.createElement('canvas');
    koyu.width = isik.width = G; koyu.height = isik.height = Y;
    const kx = koyu.getContext('2d'), ix = isik.getContext('2d'), kd = kx.createImageData(G, Y), id = ix.createImageData(G, Y);
    for (let y = 0; y < Y; y++) {
      const v = y / Y, kusak = Math.pow(Math.sin(Math.PI * v), 0.8);
      for (let x = 0; x < G; x++) {
        let n = 0, g = 0.5, top = 0;
        // dikeyde sık, yatayda seyrek örneklenir: bulutlar ince ve uzun olur
        for (let k = 0; k < 4; k++) { const P = 6 << k; n += g * kat[k]((x / G) * P, (y / G) * P * 5.2); top += g; g *= 0.5; }
        n /= top;
        const d = sinirla((n * (0.6 + 0.52 * kusak) - 0.5) / 0.17), yog = d * d * (3 - 2 * d), m = (y * G + x) * 4;
        kd.data[m] = 24; kd.data[m + 1] = 15; kd.data[m + 2] = 50; kd.data[m + 3] = yog * 190;
        id.data[m] = 255; id.data[m + 1] = 170 + n * 40; id.data[m + 2] = 152 + v * 40; id.data[m + 3] = yog * yog * (24 + 170 * v);
      }
    }
    kx.putImageData(kd, 0, 0); ix.putImageData(id, 0, 0);
    $('.bulut.koyu').style.backgroundImage = 'url(' + koyu.toDataURL() + ')';
    $('.bulut.isikli').style.backgroundImage = 'url(' + isik.toDataURL() + ')';
  }
  // sudaki kıpırtı: gökten ışık yakalayıp sönen küçük çizgiler; ayın altında sıklaşıp ışık yolu olur
  function dalgaKur() {
    dalgalar = [];
    const adet = Math.round(sinirla(W / 3.4, 90, 260) * (kalite < 0.75 ? 0.6 : 1));
    for (let i = 0; i < adet; i++) {
      const v = Math.pow(Math.random(), 1.3), ayda = i % 3 === 0;
      const x = ayda ? sinirla(AYX + ((Math.random() + Math.random() + Math.random() - 1.5) / 1.5) * (0.03 + v * 0.2) * W, 4, W - 4) : Math.random() * W;
      dalgalar.push({ x, y: UF + 3 + v * (H - UF - 6), boy: 3 + v * 15, ayda, faz: Math.random() * 6.28, hiz: rast(0.9, 2.4) });
    }
  }
  function dalgaCiz(simdi, cizgi) {
    if (S.safak >= 0.6) return;
    const t = simdi / 1000, ayGor = (0.5 + S.gece * 0.5) * (1 - sinirla(S.safak * 1.5));
    const renk = S.gece > 0.5 ? '#b9b2e6' : '#ffc9a8';
    for (const d of dalgalar) {
      const kirp = Math.sin(t * d.hiz + d.faz);
      if (kirp <= 0) continue;
      const a = kirp * (d.ayda ? 0.62 * ayGor : 0.2) + kirp * F * 0.7;
      if (a < 0.12) continue;
      cizgi(d.ayda ? '#fff3d6' : renk, a > 0.66 ? 2 : a > 0.33 ? 1 : 0, d.x - d.boy / 2, d.y, d.x + d.boy / 2, d.y);
    }
  }

  /* ---------- Fişek motoru ---------- */
  const MAKS = 3200;
  const parcalar = [];
  const roketler = [];
  const dumanlar = [];
  let F = 0, sonF = -1;

  // Patlamanın ışığı sahneye vurur: başlık ve kâğıt bu renkle aydınlanır
  function parlat(renk, guc) {
    if (guc < F * 0.8) return;
    F = Math.max(F, guc);
    kok.style.setProperty('--pr', renk);
  }
  function koy(p) { if (parcalar.length < MAKS) parcalar.push(p); }
  const duran = (x, y, im, renk, boy, omur, am) => ({ x, y, vx: 0, vy: 0, s: 0, g: 0, gd: 0, tut: 9, yas: 0, omur, boy, im, renk, pir: 0, faz: 0, iz: 0, izSay: 0, isin: null, am: am || 1, _a: 0 });
  // Sürtünmeyle yavaşlayan parça hedefe "v0 / s" uzaklıkta durur: hız = hedef × s
  function parca(x, y, hx, hy, renk, o) {
    const s = o.s || 2.8;
    koy({ x, y, vx: hx * s, vy: hy * s, s, g: o.g || 0, gd: o.gd === undefined ? 60 : o.gd, tut: o.tut === undefined ? 1.4 : o.tut,
      yas: 0, omur: o.omur || 3, boy: o.boy || 3, im: benek(renk), renk, pir: o.pir || 0, faz: Math.random() * 6.28,
      iz: o.iz || 0, izSay: 0, isin: o.isin ? { x, y } : null, am: 1, _a: 0, kor: true });
  }
  const BZ = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  // Bir çanak ya da taç yaprağın kenarındaki nokta (a: yön, L: boy, G: en, u: uçtan uca 0-1, yan: -1/0/+1)
  function yaprakNoktasi(a, L, G, u, yan) {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), h = G / 2;
    const x = BZ(0, 0.12 * L, 0.98 * L, L, u), y = yan * BZ(0, 1.3 * h, 1.28 * h, 0, u);
    return [x * c - y * s, x * s + y * c];
  }
  const YAPRAKLAR = [
    { a: -90, L: 0.94, G: 0.5, tur: 'canak' }, { a: 128, L: 0.9, G: 0.48, tur: 'canak' }, { a: 52, L: 0.9, G: 0.48, tur: 'canak' },
    { a: 197, L: 1.04, G: 1.0, tur: 'tac' }, { a: -17, L: 1.04, G: 1.0, tur: 'tac' },
  ];

  // Orkidenin kıvılcım kalıbı: üç çanak yaprak, iki geniş taç yaprak, üç loblu dudak ve sütun
  const ORKIDE = (() => {
    const n = [];
    for (const t of YAPRAKLAR) {
      const adet = t.tur === 'tac' ? 22 : 13;
      for (let yan = -1; yan <= 1; yan += 2) for (let i = 1; i <= adet; i++) { const p = yaprakNoktasi(t.a, t.L, t.G, i / adet, yan); n.push({ x: p[0], y: p[1], tur: t.tur }); }
      for (const k of t.tur === 'tac' ? [-0.62, -0.3, 0, 0.3, 0.62] : [-0.4, 0, 0.4]) for (let j = 1; j <= 7; j++) { const p = yaprakNoktasi(t.a, t.L, t.G, j / 8.5, k); n.push({ x: p[0], y: p[1], tur: 'damar' }); }
    }
    // dudak: dolu orta lob, yukarı kıvrılan iki yan lob, uçta iki bıyık
    for (const [yaricap, adet] of [[0.2, 13], [0.125, 8], [0.05, 4]]) for (let i = 0; i < adet; i++) {
      const q = (i / adet) * 6.2832; n.push({ x: Math.cos(q) * yaricap * 0.9, y: 0.3 + Math.sin(q) * yaricap * 1.15, tur: yaricap < 0.1 ? 'dudak' : 'dudak2' });
    }
    for (let yan = -1; yan <= 1; yan += 2) {
      for (let i = 0; i < 6; i++) { const q = -0.5 + i * 0.42; n.push({ x: yan * (0.1 + Math.cos(q) * 0.17), y: 0.09 - Math.sin(q) * 0.13, tur: 'dudak2' }); }
      n.push({ x: yan * 0.09, y: 0.56, tur: 'dudak2' }, { x: yan * 0.17, y: 0.62, tur: 'dudak2' });
    }
    for (let i = 0; i < 6; i++) { const q = (i / 6) * 6.2832; n.push({ x: Math.cos(q) * 0.05, y: Math.sin(q) * 0.06, tur: 'oz' }); }
    return n;
  })();

  function ozParla(x, y, Rr, renk) {
    koy(duran(x, y, hale(R.oz), renk, Rr * 0.4, 0.36));
    koy(duran(x, y, hale(renk), renk, Rr * 2.4, 1.05, 0.22));
    // patlamadan kalan duman rüzgârla ağır ağır sürüklenir, sonraki patlamanın ışığında görünür
    if (dumanlar.length < 16 && Rr > 46) for (let i = 0; i < 3; i++) dumanlar.push({ x: x + rast(-0.4, 0.4) * Rr, y: y + rast(-0.35, 0.35) * Rr, r: Rr * rast(0.5, 0.95), yas: 0, omur: rast(6, 9.5), vx: rast(3, 12), vy: rast(-7, -1) });
    parlat(renk, sinirla(Rr / 150, 0.25, 0.8));
  }

  function patlaOrkide(x, y, Rr) {
    const d = rast(-0.14, 0.14), c = Math.cos(d), s = Math.sin(d), olcek = sinirla(Rr / 150, 0.55, 1.25);
    const renk = { tac: R.tac, canak: R.canak, damar: R.tac2, dudak: R.dudak, dudak2: R.dudak2, oz: R.oz };
    ORKIDE.forEach((n, i) => {
      if (n.tur === 'damar' && kalite < 0.75 && i % 2) return;
      const kenar = n.tur === 'tac' || n.tur === 'canak', dudak = n.tur === 'dudak' || n.tur === 'dudak2';
      parca(x, y, (n.x * c - n.y * s) * Rr + rast(-1.2, 1.2), (n.x * s + n.y * c) * Rr + rast(-1.2, 1.2), renk[n.tur], {
        s: rast(2.5, 2.9), omur: rast(3.9, 5.1), tut: rast(2, 2.6), g: 4, gd: rast(40, 72),
        boy: (kenar ? 3.9 : dudak ? 4.3 : n.tur === 'damar' ? 2.4 : 4.4) * olcek, pir: n.tur === 'damar' ? rast(7, 13) : dudak ? 0 : rast(3, 6), isin: kenar,
      });
    });
    const toz = Math.round(46 * kalite);
    for (let i = 0; i < toz; i++) {
      const q = Math.random() * 6.2832, m = Math.sqrt(Math.random()) * Rr * 0.95;
      parca(x, y, Math.cos(q) * m, Math.sin(q) * m, R.oz, { s: rast(2.2, 3.4), omur: rast(1, 2.2), tut: 0.6, gd: 40, boy: 1.5 * olcek, pir: rast(10, 18) });
    }
    ozParla(x, y, Rr, R.tac);
  }

  // Küre biçimli fişek. Kasımpatı iz bırakır, şakayık iki renklidir, söğüt ve altın yağmuru sarkar.
  function patlaKure(x, y, Rr, o) {
    const adet = Math.round((o.adet || 120) * kalite), olcek = sinirla(Rr / 130, 0.6, 1.3);
    for (let i = 0; i < adet; i++) {
      const u = Math.random() * 2 - 1, q = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), m = Rr * rast(0.93, 1);
      parca(x, y, Math.cos(q) * r * m, Math.sin(q) * r * m, o.renk, {
        s: o.s || rast(2.2, 2.6), omur: rast(o.omur || 2.7, (o.omur || 2.7) + 1), tut: o.tut === undefined ? 1 : o.tut,
        g: o.g || 7, gd: o.gd || 48, boy: (o.boy || 2.9) * olcek, pir: o.pir || rast(4, 9), iz: o.iz || 0,
      });
    }
    if (o.renk2) {
      const ic = Math.round(adet * 0.42);
      for (let i = 0; i < ic; i++) {
        const u = Math.random() * 2 - 1, q = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), m = Rr * 0.46 * rast(0.9, 1);
        parca(x, y, Math.cos(q) * r * m, Math.sin(q) * r * m, o.renk2, { s: rast(2.6, 3), omur: rast(2.2, 3.1), tut: 1.1, g: 7, gd: 46, boy: 3.2 * olcek, pir: rast(5, 9) });
      }
    }
    ozParla(x, y, Rr, o.renk);
  }
  // Nazar boncuğu: iç içe halkalar
  function patlaNazar(x, y, Rr) {
    const olcek = sinirla(Rr / 130, 0.6, 1.25);
    // halkalar sık dizilir ki patlar patlamaz iç içe çemberler olarak okunsun
    for (const [oran, adet, renk, boy] of [[1, 84, R.mavi, 3.8], [0.72, 60, R.beyaz, 3.4], [0.46, 38, R.turkuaz, 3.4], [0.2, 18, R.lacivert, 4], [0.08, 7, R.lacivert, 4]]) {
      const sayi = Math.round(adet * (kalite < 0.75 ? 0.75 : 1)), kayma = Math.random() * 6.28;
      for (let i = 0; i < sayi; i++) {
        const q = kayma + (i / sayi) * 6.2832;
        parca(x, y, Math.cos(q) * Rr * oran, Math.sin(q) * Rr * oran, renk, { s: rast(2.7, 3), omur: rast(3.6, 4.5), tut: rast(2.2, 2.6), g: 3, gd: rast(38, 66), boy: boy * olcek, pir: rast(3, 6) });
      }
    }
    ozParla(x, y, Rr, R.turkuaz);
  }
  // Fişek türleri: orkide, kasımpatı (iz bırakır), şakayık (iki renk), söğüt ve altın yağmuru (sarkar), nazar boncuğu
  const TURLER = {
    orkide: patlaOrkide,
    kasimpati: (x, y, Rr) => patlaKure(x, y, Rr, { renk: R.altin, adet: 110, omur: 2.9, iz: 0.07, boy: 2.6 }),
    sakayik: (x, y, Rr) => patlaKure(x, y, Rr, { renk: R.tac, renk2: R.oz, adet: 96, boy: 3.4 }),
    sogut: (x, y, Rr) => patlaKure(x, y, Rr, { renk: R.altin, adet: 64, s: 1.5, omur: 4.1, tut: 0.2, g: 18, gd: 30, iz: 0.05, boy: 2.3, pir: 14 }),
    yagmur: (x, y, Rr) => patlaKure(x, y, Rr, { renk: R.altin, renk2: R.oz, adet: 120, s: 1.35, omur: 4.6, tut: 0.3, g: 15, gd: 28, iz: 0.045, boy: 2.5, pir: 16 }),
    nazar: patlaNazar,
  };

  // Fişeği yerden hedefe yollar; varınca patlar
  function at(o) {
    if (SAKIN) { sakinPatla(o); return; }
    const x0 = o.x0 === undefined ? o.x + rast(-30, 30) : o.x0, y0 = o.y0 === undefined ? H + 10 : o.y0;
    roketler.push({ x0, y0, x: x0, y: y0, tx: o.x, ty: o.y, t: 0, sure: o.sure || sinirla((y0 - o.y) / 560, 0.6, 1.25), o });
  }
  function patla(o) {
    (TURLER[o.tur] || TURLER.kasimpati)(o.x, o.y, o.R);
  }

  /* ---------- Yakamoz: kıvılcımlar suya iner, su ışıldar; sonra ışıklar toplanıp zarfın çizgilerini örer ---------- */
  const S = { gece: 0, safak: 0, yakamoz: 0, toplan: 0, ykAlfa: 1 };
  const B = {};
  const mek = { hazir: false };
  let YK = [];
  function yakamozKur() {
    YK = [];
    if (!mek.hazir) return;
    const adet = Math.round(sinirla(W / 2.6, 130, 280) * (kalite < 0.75 ? 0.7 : 1));
    // zarfın çizgileri: dış çerçeve ve kapağın iki kenarı
    const sol = W / 2 - mek.zw / 2, ust = mek.zt, sag = sol + mek.zw, alt = ust + mek.zh, ux = W / 2, uy = ust + mek.zh * 0.6;
    const yollar = [[sol, ust, sag, ust], [sag, ust, sag, alt], [sag, alt, sol, alt], [sol, alt, sol, ust], [sol, ust, ux, uy], [ux, uy, sag, ust]];
    const boy = yollar.map((y) => Math.hypot(y[2] - y[0], y[3] - y[1])), toplam = boy.reduce((a, b) => a + b, 0);
    const toplanan = Math.round(adet * 0.62);
    // ışıklar ipucu yazısının üstüne düşmesin
    const ip = $('.dal-ipucu').getBoundingClientRect();
    const yazida = (x, y) => x > ip.left - 14 && x < ip.right + 14 && y > ip.top - 8 && y < ip.bottom + 8;
    for (let i = 0; i < adet; i++) {
      let v = 0, x = 0, y = 0, deneme = 0;
      do {
        v = Math.pow(Math.random(), 1.5);
        // ışıklar ayın altında, ufukta dar, kıyıya doğru genişleyen bir yol tutar
        x = sinirla(AYX + ((Math.random() + Math.random() + Math.random() - 1.5) / 1.5) * (0.05 + v * 0.36) * W, 6, W - 6);
        y = UF + 5 + v * (H - UF - 12);
      } while (yazida(x, y) && ++deneme < 10);
      const d = { x, y, boy: 4 + v * 15,
        renk: i % 9 === 0 ? R.oz : i % 4 === 0 ? R.tac : R.altin, esik: Math.random() * 0.75, faz: Math.random() * 6.28, hiz: rast(1.4, 3.2), kalir: i >= toplanan };
      if (!d.kalir) {
        let m = ((i + 0.5) / toplanan) * toplam, k = 0;
        while (k < boy.length - 1 && m > boy[k]) { m -= boy[k]; k++; }
        const yol = yollar[k], t = m / boy[k];
        let egim = Math.atan2(yol[3] - yol[1], yol[2] - yol[0]);
        if (egim > Math.PI / 2) egim -= Math.PI; else if (egim <= -Math.PI / 2) egim += Math.PI;
        d.hx = ara(yol[0], yol[2], t); d.hy = ara(yol[1], yol[3], t); d.egim = egim; d.hb = (toplam / toplanan) * 0.94; d.gecikme = Math.random() * 0.4;
      }
      YK.push(d);
    }
  }
  function yakamozCiz(simdi, cizgi) {
    const siddet = S.yakamoz;
    if (siddet <= 0.001 || !YK.length || S.safak >= 0.5) return;
    const t = simdi / 1000, gunduz = 1 - sinirla(S.safak * 2);
    for (const d of YK) {
      const gor = dilim(siddet, d.esik, d.esik + 0.22);
      if (gor <= 0) continue;
      const k = d.kalir ? 0 : yum.ikisi(dilim(S.toplan, d.gecikme, d.gecikme + 0.56));
      const kirp = ara(0.4 + 0.6 * Math.max(0, Math.sin(t * d.hiz + d.faz)), 1, k);
      const a = gor * kirp * (d.kalir ? 0.8 * gunduz : S.ykAlfa);
      if (a < 0.04) continue;
      const x = d.kalir ? d.x : ara(d.x, d.hx, k), y = d.kalir ? d.y : ara(d.y, d.hy, k);
      const yari = (d.kalir ? d.boy : ara(d.boy, d.hb, k)) / 2, c = d.kalir ? 1 : Math.cos(d.egim * k), s = d.kalir ? 0 : Math.sin(d.egim * k);
      cizgi(d.renk, a > 0.66 ? 2 : a > 0.33 ? 1 : 0, x - c * yari, y - s * yari, x + c * yari, y + s * yari);
    }
  }

  const isinlar = {}, cizgiler = {};
  // Hareket azaltılmışken: patlamayı görünmeden ileri sar, açılmış halini tek karede çiz
  let sakinZaman = 0, sakinCiz = null, sakinOyun = false;
  function sakinPatla(o) {
    parcalar.length = 0; dumanlar.length = 0;
    patla(o);
    for (let adim = 0; adim < 50; adim++) for (const p of parcalar) {
      const k = Math.exp(-p.s * 0.03); p.vx *= k; p.vy *= k; p.x += p.vx * 0.03; p.y += p.vy * 0.03;
    }
    cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 1;
    for (const p of parcalar) if (p.omur > 1 && p.y < UF) cx.drawImage(p.im, p.x - p.boy, p.y - p.boy, p.boy * 2, p.boy * 2);
    parcalar.length = 0; dumanlar.length = 0; F = 0;
    sakinOyun = true;
    clearTimeout(sakinZaman);
    sakinZaman = setTimeout(() => { sakinOyun = false; if (sakinCiz) sakinCiz(true); }, 3200);
  }

  let son = 0, kareSay = 0, kareTop = 0, yavas = 0;
  function kare(simdi) {
    requestAnimationFrame(kare);
    if (document.hidden) { son = simdi; return; }
    const dt = Math.min(0.034, (simdi - son) / 1000 || 0.016);
    kareTop += simdi - son; kareSay++;
    son = simdi;
    if (kareSay === 50) {
      if (kareTop / 50 > 27) { if (++yavas >= 2 && kalite > 0.5) { kalite = Math.max(0.5, kalite - 0.25); yavas = 0; } } else yavas = 0;
      kareSay = 0; kareTop = 0;
    }

    kaydirGuncelle();
    tomurcukGuncelle(simdi);
    gosteri(dt);

    cx.setTransform(D, 0, 0, D, 0, 0);
    cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, W, H);

    // duman: patlamadan kalan pus, sonraki patlamanın ışığıyla aydınlanır
    const pus = dumanResmi();
    for (let i = dumanlar.length - 1; i >= 0; i--) {
      const d = dumanlar[i]; d.yas += dt;
      if (d.yas >= d.omur) { dumanlar.splice(i, 1); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt;
      const u = d.yas / d.omur, r = d.r * (1 + u * 0.7);
      cx.globalAlpha = Math.min(1, (0.13 + F * 0.75) * Math.min(1, d.yas / 0.8) * (1 - u));
      cx.drawImage(pus, d.x - r, d.y - r, r * 2, r * 2);
    }

    cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round';
    const cizgi = (renk, kova, x1, y1, x2, y2) => (cizgiler[renk] || (cizgiler[renk] = [[], [], []]))[kova].push(x1, y1, x2, y2);
    dalgaCiz(simdi, cizgi);
    yakamozCiz(simdi, cizgi);

    // yükselen fişekler
    for (let i = roketler.length - 1; i >= 0; i--) {
      const r = roketler[i]; r.t += dt;
      const u = Math.min(1, r.t / r.sure), e = yum.cik(u), ex = r.x, ey = r.y;
      r.x = ara(r.x0, r.tx, e) + Math.sin(u * 9) * 3 * (1 - u); r.y = ara(r.y0, r.ty, e);
      if (r.t > dt) cizgi(R.altin, 2, ex + (ex - r.x) * 2.5, ey + (ey - r.y) * 2.5, r.x, r.y);
      for (let k = 0; k < 2; k++) koy({ x: r.x + rast(-1.5, 1.5), y: r.y + rast(0, 6), vx: rast(-14, 14), vy: rast(10, 50), s: 1.5, g: 40, gd: 40, tut: 9,
        yas: 0, omur: rast(0.25, 0.6), boy: 1.7, im: benek(R.altin), renk: R.altin, pir: 0, faz: 0, iz: 0, izSay: 0, isin: null, roket: true, am: 1, _a: 0 });
      cx.globalAlpha = 1; cx.drawImage(benek(R.oz), r.x - 5, r.y - 5, 10, 10);
      if (u >= 1) { roketler.splice(i, 1); patla(r.o); }
    }

    // kıvılcımlar: önce hesapla, kuyrukları ve ışınları topla
    for (let i = parcalar.length - 1; i >= 0; i--) {
      const p = parcalar[i];
      p.yas += dt;
      if (p.yas >= p.omur) { parcalar[i] = parcalar[parcalar.length - 1]; parcalar.pop(); continue; }
      if (p.s) { const k = Math.exp(-p.s * dt); p.vx *= k; p.vy *= k; }
      p.vy += (p.yas > p.tut ? p.gd : p.g) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.roket && p.y > UF - 1) { parcalar[i] = parcalar[parcalar.length - 1]; parcalar.pop(); continue; }
      let a = p.yas < 0.05 ? p.yas / 0.05 : 1;
      const kalan = 1 - p.yas / p.omur;
      if (kalan < 0.35) a *= kalan / 0.35;
      if (p.pir) a *= 0.62 + 0.38 * Math.sin(p.yas * p.pir + p.faz);
      p._a = a * p.am; p._k = kalan;
      if (p.iz && kalite > 0.6) {
        p.izSay += dt;
        if (p.izSay > p.iz && parcalar.length < MAKS * 0.82) {
          p.izSay = 0;
          parcalar.push({ x: p.x, y: p.y, vx: rast(-5, 5), vy: rast(-2, 8), s: 0, g: 16, gd: 16, tut: 9, yas: 0, omur: rast(0.45, 0.95), boy: p.boy * 0.55,
            im: p.im, renk: p.renk, pir: rast(14, 22), faz: Math.random() * 6.28, iz: 0, izSay: 0, isin: null, am: 1, _a: 0 });
        }
      }
      if (a < 0.04) continue;
      const kova = a > 0.66 ? 2 : a > 0.33 ? 1 : 0;
      // kuyruk: hızı kadar uzun
      if (p.vx * p.vx + p.vy * p.vy > 160) cizgi(p.renk, kova, p.x - p.vx * 0.15, p.y - p.vy * 0.15, p.x, p.y);
      // patlamanın merkezinden uca ışın
      if (p.isin) (isinlar[p.renk] || (isinlar[p.renk] = [[], [], []]))[kova].push(ara(p.isin.x, p.x, 0.16), ara(p.isin.y, p.y, 0.16), p.x, p.y);
    }
    const ciz = (kume, genislik, saydamlik) => {
      cx.lineWidth = genislik;
      for (const k in kume) for (let v = 0; v < 3; v++) {
        const n = kume[k][v];
        if (!n.length) continue;
        cx.strokeStyle = k; cx.globalAlpha = saydamlik[v]; cx.beginPath();
        for (let j = 0; j < n.length; j += 4) { cx.moveTo(n[j], n[j + 1]); cx.lineTo(n[j + 2], n[j + 3]); }
        cx.stroke(); n.length = 0;
      }
    };
    ciz(isinlar, 1.1, [0.09, 0.22, 0.38]);
    ciz(cizgiler, 1.5, [0.16, 0.34, 0.58]);
    // kıvılcımlar: doğarken ak, sönerken kor rengi
    const korResmi = benek('#ff9a55'), akResmi = benek('#ffffff');
    for (let i = 0; i < parcalar.length; i++) {
      const p = parcalar[i], b = p.boy * (0.55 + 0.45 * Math.min(1, p._a / p.am));
      const im = !p.kor ? p.im : p.yas < 0.14 ? akResmi : p._k < 0.2 ? korResmi : p.im;
      cx.globalAlpha = p._a; cx.drawImage(im, p.x - b, p.y - b, b * 2, b * 2);
    }
    cx.globalAlpha = 1;

    // ışık halesi: sahnenin küçültülmüş kopyası üstüne eklenir, parlak yerler çevresine taşar
    if (parcalar.length || roketler.length || S.yakamoz > 0.02) {
      bx.globalCompositeOperation = 'copy'; bx.drawImage(cv, 0, 0, bl.width, bl.height);
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.42;
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
      cx.drawImage(bl, 0, 0, cv.width, cv.height);
      cx.setTransform(D, 0, 0, D, 0, 0); cx.globalAlpha = 1;
    }

    // yıldız kırpışması
    if (S.gece > 0.6 && S.safak < 0.2 && yildizlar.length && Math.random() < 0.3) {
      const y = yildizlar[(Math.random() * yildizlar.length) | 0];
      koy(duran(y[0], y[1], benek(R.gumus), R.gumus, 3.2, 0.7));
    }

    yansit(simdi / 1000);

    if (F > 0.004) { F *= Math.exp(-dt * 2.6); } else F = 0;
    const fy = Math.round(F * 60) / 60;
    if (fy !== sonF) { sonF = fy; kok.style.setProperty('--f', (fy * 0.5).toFixed(3)); }
  }

  // Gökteki her şeyin sudaki dalgalı yansıması
  let yansimaBos = true;
  function yansit(t) {
    if (!parcalar.length && !roketler.length && !dumanlar.length) {
      if (!yansimaBos) { yx.clearRect(0, 0, yv.width, yv.height); yansimaBos = true; }
      return;
    }
    yansimaBos = false;
    yx.clearRect(0, 0, yv.width, yv.height);
    const SR = kalite > 0.6 ? 2 : 4, sira = Math.ceil((H - UF) / SR);
    for (let i = 0; i < sira; i++) {
      const kaynak = UF - (i + 1) * SR * 1.45;
      if (kaynak < 0) break;
      // dalgalı suda yansıma düz bir ayna değildir: titrer, yer yer kesilir
      const dalga = 0.5 + 0.5 * Math.sin(i * 0.9 + t * 2.2) * Math.sin(i * 0.23 - t * 1.1);
      yx.globalAlpha = 0.62 * (1 - (i / sira) * 0.6) * (0.72 + 0.28 * dalga);
      yx.drawImage(cv, 0, kaynak * D, W * D, SR * 1.45 * D, Math.sin(i * 0.47 + t * 1.7) * (1.5 + i * 0.11), i * SR, W, SR);
    }
  }

  /* ---------- Kaydırma: gecenin saati, bölümler ---------- */
  let sonY = -1, olcumGecersiz = true;
  function olc() {
    for (const id of ['acilis', 'gece', 'parla', 'mektup', 'oyun', 'safak']) {
      const el = document.getElementById(id), r = el.getBoundingClientRect();
      B[id] = { el, ust: r.top + window.scrollY, boy: r.height };
    }
    olcumGecersiz = false; sonY = -1;
  }
  const tetikler = [];
  function tetik(yFn, is) { tetikler.push({ yFn, is, oldu: false }); }
  function yaz(el, ad, deger) { const k = el.__d || (el.__d = {}); if (k[ad] !== deger) { k[ad] = deger; el.style.setProperty(ad, deger); } }

  function kaydirGuncelle() {
    if (olcumGecersiz) olc();
    const y = window.scrollY;
    if (y === sonY) return;
    sonY = y;
    const g = sinirla((y - (B.gece.ust - vh)) / (vh * 0.95));
    // gün, oyun bölümünün sonunda ağarır; şafak yazısı göründüğünde gök aydınlanmış olur
    const sf = sinirla((y - (B.safak.ust - vh * 1.8)) / (vh * 0.82));
    if (Math.abs(g - S.gece) > 0.002) { S.gece = g; kok.style.setProperty('--gece', g.toFixed(3)); }
    if (Math.abs(sf - S.safak) > 0.002 || (sf === 0) !== (S.safak === 0)) { S.safak = sf; kok.style.setProperty('--safak', sf.toFixed(3)); safakGuncelle(sf); }
    // yakamoz: bölüm boyunca su ışıldar, sonunda ışıklar zarfın yerinde toplanır
    const iz = Math.max(1, B.parla.boy - vh), pp = (y - B.parla.ust) / iz, ea = mek.hazir ? mek.evre.a : vh * 0.5;
    S.yakamoz = dilim(pp, 0.06, 0.42);
    S.toplan = sinirla((y - (B.parla.ust + iz * 0.72)) / (B.mektup.ust + ea * 0.7 - (B.parla.ust + iz * 0.72)));
    S.ykAlfa = 1 - dilim((y - B.mektup.ust) / ea, 0.72, 1);
    yaz(B.parla.el, '--pg', (dilim(pp, 0.4, 0.58) * (1 - dilim(pp, 0.86, 0.98))).toFixed(3));
    yaz(kok, '--yk', (S.yakamoz * (1 - S.toplan) * (1 - sinirla(sf * 2))).toFixed(2));
    for (const t of tetikler) {
      const ty = t.yFn();
      if (!t.oldu && y >= ty) { t.oldu = true; if (y < ty + vh * 1.2) t.is(); }
      else if (t.oldu && y < ty - vh * 0.3) t.oldu = false;
    }
    if (!SAKIN) mektupGuncelle(y);
  }

  /* ---------- Gösteri: sahne hiç boş kalmasın; seyrek ve ağır ---------- */
  let sayac = 0.5, tur = 0;
  let kilitli = kok.classList.contains('kilitli');   // giriş kapısı (giris.js) açılana kadar gök bekler
  const RB = () => Math.min(W * 0.38, UF * 0.27);
  const acilisYeri = () => [W < 760 ? W * 0.5 : W * 0.63, UF * (W < 760 ? 0.34 : 0.38)];
  // Kapı açılırken açılış orkidesi hemen atılır; gösteri oradan sürer
  document.addEventListener('sana:acildi', () => {
    kilitli = false;
    if (SAKIN || !W) return;
    const [ax, ay] = acilisYeri();
    at({ x: ax, y: ay, R: RB(), tur: 'orkide' });
    tur = 1; sayac = 4.2;
  });
  function gosteri(dt) {
    if (SAKIN || kilitli) return;
    sayac -= dt;
    if (sayac > 0) return;
    if (parcalar.length > MAKS * 0.55 || S.safak > 0.3) { sayac = 1; return; }
    const y = window.scrollY, rb = RB();
    const yan = () => (tur % 2 ? rast(0.1, 0.3) : rast(0.7, 0.9)) * W;
    tur++;
    if (y < vh * 0.55) {
      // açılış: orkide hep gökte
      const [ax, ay] = acilisYeri();
      if (tur % 2) { at({ x: ax, y: ay, R: rb, tur: 'orkide' }); sayac = 4.2; }
      else { at({ x: yan(), y: UF * rast(0.14, 0.4), R: rb * rast(0.26, 0.38), tur: ['kasimpati', 'sogut', 'sakayik'][(tur / 2) % 3 | 0] }); sayac = 3.6; }
    } else if (y > B.parla.ust - vh * 0.35 && y < B.parla.ust + B.parla.boy - vh * 0.2) {
      // su ışıldarken gök sakin kalır
      sayac = 1;
    } else if (y > B.mektup.ust - vh * 0.2 && y < B.mektup.ust + B.mektup.boy - vh) {
      // mektup okunurken: kenarlarda, seyrek
      at({ x: yan(), y: UF * rast(0.12, 0.36), R: rb * rast(0.34, 0.5), tur: ['kasimpati', 'sogut', 'sakayik', 'kasimpati'][tur % 4] }); sayac = rast(4, 6.5);
    } else if (y > B.oyun.ust - vh * 0.5) {
      // oyun: yazıdan uzakta, küçük ve seyrek
      at({ x: (W < 760 ? rast(0.12, 0.88) : rast(0.08, 0.5)) * W, y: UF * rast(0.52, 0.78), R: rb * rast(0.22, 0.3), tur: ['sogut', 'kasimpati'][tur % 2] }); sayac = rast(5.5, 8.5);
    } else {
      // gece: yazı solda ortada durur, fişekler üstte ve sağda açar
      at({ x: rast(0.3, 0.9) * W, y: UF * rast(0.12, 0.34), R: rb * rast(0.4, 0.7), tur: ['kasimpati', 'sakayik', 'sogut', 'orkide', 'yagmur'][tur % 5] }); sayac = rast(2.4, 3.8);
    }
  }

  /* ---------- Mektup: zarf, kapak, katlar ---------- */
  function mektupKur() {
    const bolum = document.getElementById('mektup'), igne = $('.igne', bolum), kagit = $('.kagit', bolum), metin = $('.metin', kagit);
    $$('.kat, .golge', kagit).forEach((e) => e.remove());
    const pinH = igne.clientHeight || vh, zw = Math.min(W * 0.86, 432), zh = zw / 1.44;
    const kw = Math.min(W - 28, 480);
    kagit.style.setProperty('--kw', kw + 'px'); kagit.style.setProperty('--kh', 'auto');
    // boyu ve satır aralarını ölçmek için metnin görünmez bir kopyası (offset ölçüleri dönüşümden etkilenmez)
    const olcu = metin.cloneNode(true);
    olcu.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:' + kw + 'px;height:auto;padding:58px 30px 40px;overflow:visible;clip-path:none';
    kagit.appendChild(olcu);
    const kh = Math.ceil(olcu.offsetHeight);
    // kat izleri satırın üstünden geçmesin: üçte birlere en yakın satır ya da paragraf arası seçilir
    const adaylar = [], satirlar = Array.from(olcu.children);
    satirlar.forEach((p, i) => {
      const cs = getComputedStyle(p), ls = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
      const adet = Math.max(1, Math.round(p.offsetHeight / ls));
      // satır arası: üst satırın kuyruklarına değil, iki satırın ortasına düşsün diye biraz aşağıda
      for (let k = 1; k < adet; k++) adaylar.push({ y: p.offsetTop + (k * p.offsetHeight) / adet + ls * 0.1, bosluk: false });
      if (i < satirlar.length - 1) adaylar.push({ y: (p.offsetTop + p.offsetHeight + satirlar[i + 1].offsetTop) / 2, bosluk: true });
    });
    olcu.remove();
    // paragraf arası, satır arasına yeğlenir
    const sec = (hedef) => adaylar.reduce((en, a) => { const m = Math.abs(a.y - hedef) - (a.bosluk ? kh * 0.07 : 0); return m < en.m ? { m, y: a.y } : en; }, { m: 1e9, y: hedef }).y;
    let y1 = Math.round(sec(kh / 3)), y2 = Math.round(sec((kh * 2) / 3));
    if (y2 - y1 < kh * 0.2 || y1 < kh * 0.2 || y2 > kh * 0.8) { y1 = Math.round(kh / 3); y2 = Math.round((kh * 2) / 3); }
    const boylar = [y1, y2 - y1, kh - y2], ustler = [0, y1, y2];
    kagit.style.setProperty('--kh', kh + 'px');
    ['ust', 'orta', 'alt'].forEach((ad, i) => {
      const kat = document.createElement('div');
      kat.className = 'kat ' + ad; kat.setAttribute('aria-hidden', 'true');
      // orta kat, komşularının altına birer piksel taşar: kat yerinde arkadaki gök çizgi gibi görünmesin
      const tasan = i === 1 ? 1 : 0, ustu = ustler[i] - tasan;
      kat.style.top = ustu + 'px'; kat.style.height = boylar[i] + tasan * 2 + 'px';
      const on = document.createElement('div'); on.className = 'yuz on';
      const dl = document.createElement('div'); dl.className = 'dilim'; dl.style.transform = 'translateY(' + -ustu + 'px)';
      dl.appendChild(metin.cloneNode(true)); on.appendChild(dl);
      const arka = document.createElement('div'); arka.className = 'yuz arka';
      kat.appendChild(on); kat.appendChild(arka); kagit.appendChild(kat);
    });
    const golge = document.createElement('div'); golge.className = 'golge'; golge.setAttribute('aria-hidden', 'true'); kagit.appendChild(golge);
    // katlıyken kâğıdın kapladığı yer
    const paketUst = y1 - Math.max(0, boylar[2] - boylar[1]), paketAlt = Math.max(y2, y1 + boylar[0]);
    const paketOrta = (paketUst + paketAlt) / 2, paketBoy = paketAlt - paketUst;
    kagit.style.setProperty('--km', paketOrta + 'px');
    const s0 = Math.min((zw - 30) / kw, (zh * 0.76) / paketBoy), zt = pinH * 0.5 - zh * 0.36;
    const tasma = Math.max(0, kh + 44 - pinH);
    const evre = { a: vh * 0.5, b: vh * 0.36, c: vh * 0.42, d: vh * 0.72, e: vh * 0.5 + tasma };
    const toplam = evre.a + evre.b + evre.c + evre.d + evre.e;
    bolum.style.height = toplam + pinH + 'px';
    igne.style.setProperty('--zw', zw + 'px'); igne.style.setProperty('--zh', zh + 'px'); igne.style.setProperty('--zt', zt + 'px');
    Object.assign(mek, { hazir: true, bolum, igne, kagit, pinH, zw, zh, zt, kw, kh, y1, y2, boylar, paketUst, paketOrta, paketBoy, s0, tasma, evre, toplam,
      katlar: $$('.kat', kagit), golge, kapak: $('.zarf-kapak', bolum), disarda: false });
    yakamozKur();
    olcumGecersiz = true;
  }
  function mektupGuncelle(y) {
    if (!mek.hazir) return;
    const q = y - B.mektup.ust, E = mek.evre;
    const icinde = q > -vh * 0.2 && q < mek.toplam + vh * 0.2;
    dal.classList.toggle('gizli', q > E.a * 0.3 && q < mek.toplam + vh * 0.35);
    if (!icinde && mek.disarda) return;
    mek.disarda = !icinde;
    const a = sinirla(q / E.a), b = sinirla((q - E.a) / E.b), c = sinirla((q - E.a - E.b) / E.c),
      d = sinirla((q - E.a - E.b - E.c) / E.d), e = sinirla((q - E.a - E.b - E.c - E.d) / E.e);
    const ig = mek.igne, pinH = mek.pinH, h0 = mek.boylar[0], h2 = mek.boylar[2];
    // zarf: sudan toplanan ışıkların çizdiği yerde belirir; mektup çıkınca aşağı çekilir
    const belir = dilim(a, 0.68, 0.98), git = yum.gir(dilim(c, 0.3, 1));
    yaz(ig, '--zs', (0.975 + 0.025 * yum.cik(belir)).toFixed(4)); yaz(ig, '--zo', belir.toFixed(2));
    yaz(ig, '--zy', (git * (pinH - mek.zt + mek.zh * 0.8 + 30)).toFixed(1) + 'px');
    // mühür kalkar, kapak açılır
    const mp = dilim(b, 0, 0.3);
    yaz(ig, '--ms', (1 + Math.sin(mp * Math.PI) * 0.18 - dilim(b, 0.16, 0.34) * 0.6).toFixed(3));
    yaz(ig, '--mo', (dilim(a, 0.86, 1) * (1 - dilim(b, 0.16, 0.34))).toFixed(2));
    const ka = yum.ikisi(dilim(b, 0.22, 1)) * 180;
    yaz(ig, '--ka', ka.toFixed(1) + 'deg'); mek.kapak.classList.toggle('acik', ka > 90);
    // kâğıt: zarfın içinde katlı durur, yukarı çıkar, okuma yerine gelirken açılır
    const icY = mek.zt + mek.zh * 0.16 + (mek.paketBoy * mek.s0) / 2;
    const cikY = icY - mek.zh * 0.96;
    const okuY = (mek.tasma > 0 ? 22 : (pinH - mek.kh) / 2) + mek.paketOrta;
    const dd = yum.ikisi(d);
    let merkez = c < 1 ? icY - yum.ikisi(c) * mek.zh * 0.96 : ara(cikY, okuY, dd);
    merkez -= yum.ikisi(e) * mek.tasma;
    yaz(mek.kagit, '--ky', (merkez - mek.paketOrta).toFixed(1) + 'px'); yaz(mek.kagit, '--ks', ara(mek.s0, 1, dd).toFixed(4));
    const ust = -180 * (1 - yum.ikisi(dilim(d, 0.06, 0.56))), alt = 180 * (1 - yum.ikisi(dilim(d, 0.42, 0.96)));
    const kU = mek.katlar[0], kA = mek.katlar[2];
    yaz(kU, '--a', ust.toFixed(1) + 'deg'); kU.classList.toggle('cevrik', ust < -90); yaz(kU, '--g', (Math.sin((-ust * Math.PI) / 180) * 0.5).toFixed(2));
    yaz(kA, '--a', alt.toFixed(1) + 'deg'); kA.classList.toggle('cevrik', alt > 90); yaz(kA, '--g', (Math.sin((alt * Math.PI) / 180) * 0.5).toFixed(2));
    // gölge, kâğıdın o an kapladığı yere göre uzar
    let gUst = mek.y1 - Math.max(0, Math.cos((ust * Math.PI) / 180)) * h0, gAlt = mek.y2 + Math.max(0, Math.cos((alt * Math.PI) / 180)) * h2;
    if (alt > 90) gUst = Math.min(gUst, mek.paketUst);
    if (ust < -90) gAlt = Math.max(gAlt, mek.y1 + h0);
    yaz(mek.golge, 'top', gUst.toFixed(1) + 'px'); yaz(mek.golge, 'height', (gAlt - gUst).toFixed(1) + 'px');
    yaz(mek.kagit, 'visibility', a >= 0.985 ? 'visible' : 'hidden');
  }

  /* ---------- Dal: tomurcuklar ve şafakta açan çiçekler ---------- */
  const tomurcuklar = $$('.tomurcuk').map((dugme) => ({ dugme, n: +dugme.dataset.n, cizim: $('.dal-cizim [data-n="' + dugme.dataset.n + '"]'), basili: 0, dolu: 0 }));
  const tomurcukN = (n) => tomurcuklar.find((t) => t.n === n);
  const cicekler = $$('.cicek');
  function tomurcukYeri(t) {
    const r = t.dugme.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  // Patlama ekrana sığsın ve oyun yazısının üstüne açmasın
  function hedefSec(bx, guc) {
    let Rr = ara(62, Math.min(W * 0.42, UF * 0.3), guc), ust = Rr + 10, alt = UF * 0.6, sagPay = 0;
    const b = oyunBlok.getBoundingClientRect();
    if (b.bottom > 0 && b.top < UF) {
      if (W >= 760) sagPay = W - b.left;                       // geniş ekranda yazı sağda: patlama solunda kalır
      else if (b.top > UF - b.bottom) alt = Math.min(alt, b.top - Rr * 0.85 - 8);   // yazı aşağıdaysa üstünde açar
      else {
        // telefonda yazı yukarıda durur: patlama yazının altında, ufkun üstünde açar; fişek yazının içinden geçmez
        Rr = Math.max(40, Math.min(Rr, (UF - b.bottom - 14) / 2.05));
        ust = b.bottom + Rr * 0.98 + 8; alt = Math.max(ust, UF - Rr * 1.02);
      }
    }
    const sol = Rr + 8, sag = W - Rr - 8 - (sagPay ? sagPay - Rr * 0.25 : 0);
    const hx = sol <= sag ? sinirla(bx + rast(-0.2, 0.2) * W, sol, sag) : W / 2;
    const hy = sinirla(ara(UF * 0.56, UF * 0.3, guc) + rast(-12, 12), ust, Math.max(ust, alt));
    return [hx, hy, Rr];
  }
  function tomurcukBas(t, simdi) { if (!t.basili && !t.dugme.disabled) { t.basili = simdi || performance.now(); } }
  function tomurcukBirak(t, iptal) {
    if (!t.basili) return;
    const guc = 0.34 + 0.66 * sinirla((performance.now() - t.basili) / 1300);
    t.basili = 0; t.dolu = 0;
    t.dugme.style.setProperty('--dolu', 0); t.cizim.style.setProperty('--dolu', 0);
    if (iptal) return;
    const yer = tomurcukYeri(t), hedef = hedefSec(yer[0], guc);
    at({ x: hedef[0], y: hedef[1], x0: yer[0], y0: yer[1], R: hedef[2], tur: t.dugme.dataset.tur });
    t.cizim.classList.add('atildi');
    setTimeout(() => t.cizim.classList.remove('atildi'), 1500);
    kok.classList.add('oynadi');
    sayac = Math.max(sayac, 7.5);   // onun fişeği açarken kendiliğinden fişek araya girmesin
  }
  function tomurcukGuncelle(simdi) {
    for (const t of tomurcuklar) {
      if (!t.basili) continue;
      const dolu = sinirla((simdi - t.basili) / 1300);
      if (Math.abs(dolu - t.dolu) > 0.01) { t.dolu = dolu; t.dugme.style.setProperty('--dolu', dolu.toFixed(2)); t.cizim.style.setProperty('--dolu', dolu.toFixed(2)); }
    }
  }
  for (const t of tomurcuklar) {
    const d = t.dugme;
    d.addEventListener('pointerdown', (e) => { e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (_) { /* yakalanamazsa da çalışır */ } tomurcukBas(t); });
    d.addEventListener('pointerup', () => tomurcukBirak(t, false));
    d.addEventListener('pointercancel', () => tomurcukBirak(t, true));
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tomurcukBas(t); } });
    d.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tomurcukBirak(t, false); } });
    d.addEventListener('blur', () => tomurcukBirak(t, true));
    d.addEventListener('click', (e) => e.stopPropagation());
  }
  function safakGuncelle(sf) {
    cicekler.forEach((c, i) => {
      c.style.setProperty('--ac', yum.cik(dilim(sf, 0.28 + i * 0.1, 0.78 + i * 0.07)).toFixed(3));
      tomurcukN(i).cizim.style.setProperty('--boy', (1 - dilim(sf, 0.28 + i * 0.1, 0.46 + i * 0.1)).toFixed(3));
    });
    const kapali = sf > 0.2;
    for (const t of tomurcuklar) if (t.dugme.disabled !== kapali) t.dugme.disabled = kapali;
  }

  // Boş göğe dokununca da küçük bir fişek
  document.addEventListener('click', (e) => {
    if (SAKIN || kilitli || S.safak > 0.2 || e.target.closest('button, a, .kagit, .zp, .kapi')) return;
    const Rr = rast(54, 80), x = sinirla(e.clientX, Rr + 6, W - Rr - 6), y = sinirla(e.clientY, UF * 0.1, UF * 0.78);
    at({ x, y, R: Rr, tur: ['sakayik', 'kasimpati', 'sogut'][(Math.random() * 3) | 0], sure: 0.6 });
  });

  /* ---------- Kurulum ---------- */
  function tetikleriKur() {
    // gece çökerken: yazı solda, fişekler üstte ve sağda
    tetik(() => B.gece.ust - vh * 0.62, () => at({ x: W * 0.34, y: UF * 0.2, R: RB() * 0.7, tur: 'kasimpati' }));
    tetik(() => B.gece.ust - vh * 0.3, () => at({ x: W * 0.76, y: UF * 0.24, R: RB() * 0.64, tur: 'sakayik' }));
    tetik(() => B.gece.ust + vh * 0.05, () => at({ x: W * 0.72, y: UF * 0.44, R: RB() * 0.8, tur: 'sogut' }));
    // son fişek: altın yağmuru suya iner, su ışıldamaya başlar
    tetik(() => B.parla.ust - vh * 0.35, () => at({ x: W * 0.5, y: UF * 0.2, R: RB() * 1.1, tur: 'yagmur' }));
    // oyun bölümüne ilk girişte bir tomurcuk kendiliğinden atılır: nasıl oynandığını gösterir
    let gosterildi = false;
    tetik(() => B.oyun.ust - vh * 0.04, () => {
      if (gosterildi || kok.classList.contains('oynadi')) return;
      gosterildi = true;
      const t = tomurcukN(1);
      tomurcukBas(t);
      setTimeout(() => { tomurcukBirak(t, false); kok.classList.remove('oynadi'); }, 1000);
    });
  }

  function sakinKur() {
    // Hareket azaltılmışsa: açılışta durağan bir orkide; gök ve su yine kaydırmayla değişir
    let cizilen = '';
    const ciz = (zorla) => {
      const hangi = window.scrollY < vh * 0.7 ? 'orkide' : 'bos';
      if (sakinOyun || (!zorla && hangi === cizilen)) return;
      cizilen = hangi;
      cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
      if (hangi === 'orkide') {
        const yer = acilisYeri(), x = yer[0], y = yer[1], Rr = RB();
        const renk = { tac: R.tac, canak: R.canak, damar: R.tac2, dudak: R.dudak, dudak2: R.dudak2, oz: R.oz };
        cx.lineWidth = 1;
        for (const n of ORKIDE) {
          const px = x + n.x * Rr, py = y + n.y * Rr, b = n.tur === 'damar' ? 2 : 3.2;
          if (n.tur === 'tac' || n.tur === 'canak') { cx.globalAlpha = 0.3; cx.strokeStyle = renk[n.tur]; cx.beginPath(); cx.moveTo(ara(x, px, 0.16), ara(y, py, 0.16)); cx.lineTo(px, py); cx.stroke(); }
          cx.globalAlpha = 1; cx.drawImage(benek(renk[n.tur]), px - b, py - b, b * 2, b * 2);
        }
      }
      yansimaBos = false; yx.clearRect(0, 0, yv.width, yv.height);
      for (let i = 0; i < Math.ceil((H - UF) / 3); i++) {
        const kaynak = UF - (i + 1) * 5.7; if (kaynak < 0) break;
        yx.globalAlpha = 0.5 * (1 - (i / ((H - UF) / 3)) * 0.8);
        yx.drawImage(cv, 0, kaynak * D, W * D, 5.7 * D, Math.sin(i * 0.55) * (1.2 + i * 0.1), i * 3, W, 3);
      }
    };
    ciz(true); sakinCiz = ciz;
    const kay = () => { olcumGecersiz = true; kaydirGuncelle(); ciz(false); };
    window.addEventListener('scroll', kay, { passive: true });
    window.addEventListener('resize', () => { boyut(); kay(); ciz(true); });
    kay();
  }

  function basla() {
    renkleriOku();
    bulutKur();
    boyut();
    if (SAKIN) { olc(); sakinKur(); return; }
    kok.classList.add('canli');
    mektupKur();
    olc();
    tetikleriKur();
    const gozcu = (marj, esik) => new IntersectionObserver((kayitlar) => {
      for (const k of kayitlar) if (k.isIntersecting) k.target.classList.add('gorundu');
    }, { rootMargin: marj, threshold: esik });
    // şafak yazısı, açan dalın üstüne çıkınca belirir: çiçeklerin önünden geçmez
    const olagan = gozcu('0px 0px -18% 0px', 0.08), gec = gozcu('0px 0px -82% 0px', 0);
    $$('.bolum').forEach((b) => (b.id === 'safak' ? gec : olagan).observe(b));
    let bekle = 0;
    window.addEventListener('resize', () => {
      clearTimeout(bekle);
      bekle = setTimeout(() => { const genislik = W; boyut(); if (W !== genislik) mektupKur(); else yakamozKur(); olcumGecersiz = true; }, 160);
    });
    son = performance.now();
    requestAnimationFrame(kare);
  }

  // Mektubun ölçüsü yazı tipine bağlı; yazı tipleri gelmeden başlama (en çok 1,5 sn bekle)
  const yazi = document.fonts && document.fonts.load
    ? Promise.race([Promise.all([document.fonts.load('italic 600 32px "Bodoni Moda"', 'Sevgilim ğışİ'), document.fonts.load('400 18px Alegreya', 'Sevgilim ğışİ')]), new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  yazi.then(basla, basla);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (mek.hazir) mektupKur(); });
})();
