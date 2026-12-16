// Giriş kapısı: tuş takımından sekiz rakam yazılır. Doğruysa rakamlar ışığa dönüp toplanır, örtü o ışıktan dışa doğru erir
// ve sahne.js'e 'sana:acildi' olayı gider (açılış orkidesi o anda atılır).
// Not: bu bir tören kilididir, gerçek koruma değildir; içerik sayfanın içindedir.
(function () {
  'use strict';
  var kok = document.documentElement, kapi = document.getElementById('kapi');
  if (!kapi) return;
  if (!kok.classList.contains('kilitli')) { kapi.remove(); return; }   // bu sekmede daha önce açılmış

  var ANAHTAR = 'sana-acik', OZET = '1vx2028.42bogx', ADET = 8;
  var SAKIN = kok.classList.contains('sakin');
  var haneler = [].slice.call(kapi.querySelectorAll('.hane')), ayraclar = [].slice.call(kapi.querySelectorAll('.ayrac'));
  var satir = kapi.querySelector('.haneler'), durum = kapi.querySelector('.kapi-durum');
  var ortu = kapi.querySelector('.kapi-ortu'), isik = kapi.querySelector('.kapi-isik');
  var ana = document.querySelector('main'), dal = document.querySelector('.dal');
  var yazilan = '', mesgul = false, bitti = false;

  // Tuzlu küçük özet: tarih kodda düz durmasın diye. Denemeyle bulunabilir; amaç yalnızca göze batmaması.
  function ozet(s) {
    var t = 'dal:' + s + ':tomurcuk', a = 0x811c9dc5, b = 0x9e3779b9, i, c, d;
    for (d = 0; d < 4; d++) for (i = 0; i < t.length; i++) {
      c = t.charCodeAt(i) + d * 131;
      a = Math.imul(a ^ c, 0x01000193); a ^= a >>> 15;
      b = Math.imul(b + c, 0x85ebca6b); b ^= b >>> 13;
    }
    return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
  }

  function kilitle(kapali) {
    [ana, dal].forEach(function (el) { if (!el) return; if (kapali) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
  }

  function ciz() {
    haneler.forEach(function (h, i) {
      h.textContent = yazilan.charAt(i);
      h.classList.toggle('siradaki', i === yazilan.length);
    });
    satir.setAttribute('aria-label', 'Şifre: ' + yazilan.length + ' / ' + ADET + ' hane');
  }

  function rakam(r) {
    if (mesgul || yazilan.length >= ADET) return;
    if (durum.textContent) durum.textContent = '';
    yazilan += r; ciz();
    if (yazilan.length === ADET) { mesgul = true; setTimeout(denetle, 220); }
  }
  function sil() {
    if (mesgul || !yazilan) return;
    yazilan = yazilan.slice(0, -1); ciz();
  }

  function denetle() {
    if (ozet(yazilan) === OZET) { ac(); return; }
    var temizle = function () {
      satir.classList.remove('yanlis');
      yazilan = ''; ciz();
      durum.textContent = 'Olmadı, bir daha dene.';
      mesgul = false;
    };
    if (SAKIN) { setTimeout(temizle, 260); return; }
    satir.classList.add('yanlis');
    setTimeout(temizle, 460);
  }

  // Kilidi kaldırır: sayfa kaydırılabilir olur, başlık yükselir, sahne açılış fişeğini atar
  function serbest() {
    kapi.classList.add('aciliyor');
    kok.classList.remove('kilitli');
    kilitle(false);
    document.dispatchEvent(new CustomEvent('sana:acildi'));
  }
  function bitir() {
    if (bitti) return; bitti = true;
    document.removeEventListener('keydown', tus);
    kapi.remove();
    if (ana) { ana.setAttribute('tabindex', '-1'); try { ana.focus({ preventScroll: true }); } catch (e) { /* odak verilemezse de sayfa açık */ } }
  }

  function ac() {
    try { sessionStorage.setItem(ANAHTAR, '1'); } catch (e) { /* saklanamazsa bir dahaki yenilemede yine sorulur */ }
    if (SAKIN) { serbest(); kapi.classList.add('eriyor'); setTimeout(bitir, 700); return; }
    kapi.classList.add('dogru');
    setTimeout(topla, 420);
  }
  // Rakamlar satırın ortasındaki ışığa akar
  function topla() {
    var s = satir.getBoundingClientRect(), h = haneler[0].getBoundingClientRect();
    var mx = s.left + s.width / 2, my = h.top + h.height * 0.2;
    haneler.concat(ayraclar).forEach(function (el) {
      var k = el.getBoundingClientRect();
      el.style.setProperty('--dx', (mx - (k.left + k.width / 2)).toFixed(1) + 'px');
    });
    isik.style.left = mx.toFixed(1) + 'px'; isik.style.top = my.toFixed(1) + 'px';
    ortu.style.setProperty('--mx', mx.toFixed(1) + 'px'); ortu.style.setProperty('--my', my.toFixed(1) + 'px');
    kapi.classList.add('toplan');
    setTimeout(function () { erit(mx, my); }, 700);
  }
  // Örtü ışığın olduğu yerden dışa doğru erir
  function erit(mx, my) {
    var w = window.innerWidth, y = window.innerHeight, SURE = 1450;
    var hedef = (Math.sqrt(Math.pow(Math.max(mx, w - mx), 2) + Math.pow(Math.max(my, y - my), 2)) + 34) / 0.62;
    var bas = 0;
    serbest();
    function adim(simdi) {
      if (bitti) return;
      if (!bas) bas = simdi;
      var t = Math.min(1, (simdi - bas) / SURE), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      ortu.style.setProperty('--r', (e * hedef).toFixed(1) + 'px');
      if (t > 0.6) ortu.style.opacity = (1 - (t - 0.6) / 0.4).toFixed(3);   // maske desteklenmiyorsa da örtü kalkar
      if (t < 1) requestAnimationFrame(adim); else bitir();
    }
    requestAnimationFrame(adim);
    setTimeout(bitir, SURE + 1600);   // sekme arkadaysa kare gelmez; kapı yine de kalkar
  }

  function parla(dugme) {
    if (!dugme) return;
    dugme.classList.add('basili');
    setTimeout(function () { dugme.classList.remove('basili'); }, 150);
  }
  function tus(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.key >= '0' && e.key <= '9' && e.key.length === 1) { e.preventDefault(); parla(kapi.querySelector('.tus[data-r="' + e.key + '"]')); rakam(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); parla(kapi.querySelector('.tus.sil')); sil(); }
  }

  kapi.querySelector('.tuslar').addEventListener('click', function (e) {
    var d = e.target.closest('.tus');
    if (!d) return;
    if (d.classList.contains('sil')) sil(); else rakam(d.getAttribute('data-r'));
  });
  document.addEventListener('keydown', tus);
  kilitle(true);
  ciz();
  try { kapi.focus({ preventScroll: true }); } catch (e) { /* odaksız da çalışır */ }
})();
