/* js/pet.js
   Peliharaan: kucing yang bisa dirawat, naik level, dan masuk peringkat kelas.
   Data disimpan di peramban (cadangan) dan di Google Sheet tab "Pet" lewat Apps Script (apps-script/Pet.gs). */

const PET = { d:null, sub:null, buka:false, tickT:null, jalanT:null, rankT:null, simpanT:null, tmpT:null,
              tmp:null, jalan:null, layar:false, x:0, frame:0, serverOff:false, rank:null, gbr:"", sinkron:null, balon:"", balonT:null };
const SPR = n => `assets/pet/${n}.webp`;
const JML_JALAN = 16;                                     // jumlah frame animasi jalan (walk1 sampai walk16)
const NAMA_SPRITE = ["idle1","idle2","idle3","idle4","idle5",...Array.from({ length: JML_JALAN }, (_, i) => "walk" + (i + 1)),"run1","run2","jump1","jump2","jump3",
  "sleep1","sleep2","happy","excited","sad","angry","love","confused","eat"];
const butuhXp = lv => 40 + 20 * lv;                       // XP untuk naik dari level lv ke lv+1
const batas = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));
const kunciPet = () => "kelas_pet_" + session.sub;
const hariIni = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);   // tanggal WIB
const gelar = lv => lv < 3 ? "Anak Kucing" : lv < 6 ? "Kucing Remaja" : lv < 10 ? "Kucing Pintar" : lv < 15 ? "Kucing Dewasa" : "Kucing Legenda";
const ikonGelar = lv => lv < 3 ? "🐱" : lv < 6 ? "😺" : lv < 10 ? "🎓" : lv < 15 ? "⭐" : "👑";
function infoLevel(xp){ let lv = 1, sisa = xp; while(sisa >= butuhXp(lv)){ sisa -= butuhXp(lv); lv++ } return { lv, sisa, perlu: butuhXp(lv) } }
const petBaru = () => ({ nama:"Mochi", xp:0, kenyang:80, senang:80, energi:80, tidur:false, t:Date.now(), hari:"" });

/* ---- KONDISI ---- */
// Nilai turun seiring waktu (juga saat web ditutup). Saat tidur, energi pulih.
function peluruhan(){
  const d = PET.d, m = Math.min(4320, (Date.now() - d.t) / 60000);   // paling lama 3 hari
  if(m <= 0) return;
  d.t = Date.now();
  if(d.tidur){
    d.energi = batas(d.energi + 1.2 * m); d.kenyang = batas(d.kenyang - .15 * m); d.senang = batas(d.senang - .05 * m);
    if(d.energi >= 100){ d.tidur = false; toast(d.nama + " sudah bangun") }
  }else{
    d.kenyang = batas(d.kenyang - .35 * m); d.senang = batas(d.senang - .25 * m); d.energi = batas(d.energi - .2 * m);
  }
}
function suasana(){
  const d = PET.d;
  return d.tidur ? "tidur" : d.kenyang < 25 ? "lapar" : d.energi < 15 ? "capek" : d.senang < 25 ? "bosan" : "baik";
}
const BALON = { tidur:"Zzz...", lapar:"Lapar... 🍖", capek:"Ngantuk... 😴", bosan:"Main, yuk! 🧶", baik:"Meow~ ♡" };
function ketPanjang(s){
  const d = PET.d;
  return { tidur:`${d.nama} sedang tidur nyenyak. Zzz...`, lapar:`${d.nama} kelaparan. Beri makan, yuk!`,
    capek:`${d.nama} sudah mengantuk. Biarkan tidur dulu.`, bosan:`${d.nama} bosan. Ajak main atau elus-elus.`,
    baik: d.senang >= 70 ? `${d.nama} terlihat sangat bahagia hari ini! ♡` : `${d.nama} sedang baik-baik saja.` }[s];
}
// Balon ucapan di atas kucing: teks sementara (saat dirawat) atau sesuai suasana.
function setBalon(t, ms){
  PET.balon = t; clearTimeout(PET.balonT); $("petBalon").textContent = t;
  PET.balonT = setTimeout(() => { PET.balon = ""; $("petBalon").textContent = BALON[suasana()] }, ms);
}

/* ---- GAMBAR ---- */
function pilihGambar(){
  const f = PET.frame, s = suasana();
  if(PET.tmp) return PET.tmp[(f >> 1) % PET.tmp.length];
  if(PET.jalan) return PET.jalan.lari ? "run" + (1 + (f >> 1) % 2) : "walk" + (1 + f % JML_JALAN);
  if(s === "tidur") return (f >> 4) % 2 ? "sleep2" : "sleep1";
  if(s === "lapar") return "sad";
  if(s === "capek") return "idle5";
  if(s === "bosan") return (f >> 3) % 3 === 2 ? "idle4" : "confused";
  return ["idle1","idle1","idle2","idle1","idle3","idle1","idle4"][(f >> 3) % 7];
}
function gambarkan(){
  const img = $("petImg"), n = pilihGambar(), j = PET.jalan;
  const balik = j ? (j.lari ? j.kiri : !j.kiri) : false;           // sprite jalan menghadap kiri, sprite lari menghadap kanan
  const kunci = n + balik;
  if(kunci === PET.gbr) return;
  PET.gbr = kunci; img.src = SPR(n); img.style.setProperty("--f", balik ? -1 : 1);
}
function efek(e){
  const s = document.createElement("span");
  s.className = "pet-efek"; s.textContent = e; s.style.left = (Math.random() * 90 - 45) + "px";
  $("petBox").appendChild(s); setTimeout(() => s.remove(), 1500);
}
function animasi(urut, ms, em, teks){
  berhenti(); clearTimeout(PET.tmpT); if(teks) setBalon(teks, ms);
  PET.tmp = urut; gambarkan();
  (em || []).forEach((e, i) => setTimeout(() => efek(e), i * 350));
  PET.tmpT = setTimeout(() => { PET.tmp = null; gambarkan() }, ms);
}
// Menghentikan gerak jalan di posisi sekarang (saat pengguna merawat kucing).
function berhenti(){
  if(!PET.jalan) return;
  const box = $("petBox"), st = $("petStage");
  PET.x = box.getBoundingClientRect().left - st.getBoundingClientRect().left - box.offsetLeft;
  box.style.transition = "none"; box.style.transform = `translateX(${PET.x}px)`;
  PET.jalan = null;
}
function jalanAcak(){
  PET.jalanT = setTimeout(jalanAcak, 5000 + Math.random() * 5000);
  const st = $("petStage");
  if(!PET.buka || document.hidden || PET.tmp || PET.jalan || !["baik","bosan"].includes(suasana())) return;
  const kr = document.querySelector(".pt-kanan"), bebas = getComputedStyle(kr).position === "absolute" ? kr.getBoundingClientRect().left : st.clientWidth;   // lebar area kucing (landscape: tanpa panel kanan)
  const maks = Math.max(0, bebas / 2 - 100), tujuan = (Math.random() * 2 - 1) * maks, jarak = Math.abs(tujuan - PET.x);
  if(jarak < 40) return;
  const lari = jarak > 160, dur = jarak / (lari ? 150 : 75), box = $("petBox");
  PET.jalan = { lari, kiri: tujuan < PET.x };
  box.style.transition = `transform ${dur}s linear`; box.style.transform = `translateX(${tujuan}px)`;
  PET.x = tujuan;
  const j = PET.jalan;
  setTimeout(() => { if(PET.jalan === j){ PET.jalan = null; gambarkan() } }, dur * 1000);
}

/* ---- TAMPILAN ---- */
function render(){
  const d = PET.d, L = infoLevel(d.xp), s = suasana();
  $("petNama").textContent = d.nama; $("petGelar").textContent = ikonGelar(L.lv) + " " + gelar(L.lv);
  $("petLv").textContent = "Lv. " + L.lv; $("petLvMini").textContent = "⭐ Lv. " + L.lv; $("petMahkota").hidden = L.lv < 15;
  $("petXpBar").style.width = (L.sisa / L.perlu * 100) + "%";
  $("petXpTxt").textContent = `${L.sisa} / ${L.perlu} XP`;
  $("petMenuju").textContent = `Menuju Level ${L.lv + 1} ✨`;
  $("petKet").textContent = ketPanjang(s);
  if(!PET.balon) $("petBalon").textContent = BALON[s];
  [["Kenyang", d.kenyang], ["Senang", d.senang], ["Energi", d.energi]].forEach(([k, v]) => {
    $("st" + k).style.width = v + "%"; $("pc" + k).textContent = Math.round(v) + "%";
    $("st" + k).closest(".pt-st").classList.toggle("rendah", v < 25);
  });
  $("petBox").style.setProperty("--k", (0.62 + 0.038 * Math.min(L.lv, 10)).toFixed(3));   // makin tinggi level, makin besar
  $("lblTidur").textContent = d.tidur ? "Bangunkan" : "Tidurkan";
  $("petInfo").textContent = !adaToken() ? "Keluar lalu masuk lagi agar penyimpanan online dan peringkat aktif."
    : PET.serverOff ? "Data pet tersimpan di perangkat ini. Peringkat aktif setelah server diperbarui admin."
    : PET.sinkron === true ? "Tersimpan online ke akunmu."
    : PET.sinkron === null ? "Menyimpan ke akunmu..."
    : `Belum tersimpan online (kode: ${PET.sinkron}). Data aman di perangkat ini dan dicoba lagi otomatis.`;
  renderRank(); gambarkan();
}
const MEDALI = ["🥇","🥈","🥉"];
function renderRank(){
  const ol = $("petRank");
  if(!PET.rank){ ol.innerHTML = `<li class="pt-kosong">${PET.serverOff || !adaToken() ? "Peringkat belum aktif." : "Memuat peringkat..."}</li>`; return }
  ol.innerHTML = PET.rank.length ? PET.rank.map((r, i) =>
    `<li class="${r.saya ? "saya" : ""}"><b class="pt-no">${MEDALI[i] || i + 1}</b><span class="pt-nm">${esc(r.nama)}<small>${esc(r.pet)}</small></span><span class="pt-lvl">Lv ${esc(r.level)}</span></li>`).join("")
    : '<li class="pt-kosong">Belum ada yang memelihara kucing.</li>';
}

/* ---- AKSI PERAWATAN ---- */
function tambahXp(n){
  const d = PET.d, sebelum = infoLevel(d.xp).lv;
  d.xp += n;
  const sesudah = infoLevel(d.xp).lv;
  if(sesudah > sebelum){
    toast(`${d.nama} naik ke level ${sesudah}!`);
    setTimeout(() => animasi(["excited","happy"], 2600, ["⭐","✨","⭐","✨"], "Naik level! ⭐"), 2400);
  }
}
const AKSI = {
  makan(d){
    if(d.tidur) return toast("Sedang tidur, jangan diganggu dulu.");
    if(d.kenyang >= 90) return toast(d.nama + " masih kenyang.");
    d.kenyang = batas(d.kenyang + 30); d.senang = batas(d.senang + 3); tambahXp(8);
    animasi(["eat"], 2200, ["🍖","😋"], "Nyam nyam! 😋"); return true;
  },
  main(d){
    if(d.tidur) return toast("Sedang tidur, jangan diganggu dulu.");
    if(d.energi < 15) return toast(d.nama + " terlalu capek untuk main.");
    d.senang = batas(d.senang + 25); d.energi = batas(d.energi - 12); d.kenyang = batas(d.kenyang - 5); tambahXp(10);
    animasi(["jump1","jump2","jump3","jump2"], 2400, ["🧶","⭐","🧶"], "Seru banget! 🧶"); return true;
  },
  elus(d){
    if(d.tidur) return toast("Sedang tidur, jangan diganggu dulu.");
    if(d.senang >= 95){ animasi(["love"], 1500, ["💕"], "Purr~ 💕"); return }
    d.senang = batas(d.senang + 10); tambahXp(3); animasi(["love"], 1800, ["💕","💖"], "Purr~ 💕"); return true;
  },
  tidur(d){
    d.tidur = !d.tidur; PET.tmp = null; berhenti();
    toast(d.tidur ? "Selamat tidur, " + d.nama : d.nama + " sudah bangun"); return true;
  }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pet]");
  if(!b || !PET.d) return;
  peluruhan();
  if(AKSI[b.dataset.pet](PET.d)) simpan();
  render();
});
$("petGanti").onclick = () => {
  const v = (prompt("Nama untuk peliharaanmu (maksimal 14 huruf):", PET.d.nama) || "").trim().replace(/\s+/g, " ");
  if(!v) return;
  if(!/^[\p{L}\p{N} ]{1,14}$/u.test(v)) return toast("Gunakan huruf atau angka saja, maksimal 14 karakter.");
  PET.d.nama = v; simpan(); render();
};

/* ---- PENYIMPANAN DAN PERINGKAT ---- */
const ringkas = () => { const d = PET.d; return { nama:d.nama, xp:d.xp, kenyang:Math.round(d.kenyang), senang:Math.round(d.senang), energi:Math.round(d.energi), tidur:d.tidur } };
function simpan(){
  store.set(kunciPet(), PET.d);
  clearTimeout(PET.simpanT); PET.simpanT = setTimeout(kirimServer, 4000);
}
async function kirimServer(){
  if(!PET.d || !adaToken() || PET.serverOff) return;
  try{
    const r = await api("petSimpan", { pet: ringkas() });
    if(r.ok){
      PET.sinkron = true;
      if(r.pet && r.pet.xp < PET.d.xp){ PET.d.xp = r.pet.xp; store.set(kunciPet(), PET.d) }
      render(); muatPeringkat();
    }else if(r.galat === "aksi_salah"){ PET.serverOff = true; render() }
    else{ PET.sinkron = r.galat || "gagal"; render() }
  }catch(err){ PET.sinkron = "jaringan"; render() }
}
async function muatPeringkat(){
  if(!adaToken() || PET.serverOff) return;
  try{
    const r = await api("petPeringkat", {});
    if(r.ok){ PET.rank = r.daftar; renderRank() }
    else if(r.galat === "aksi_salah"){ PET.serverOff = true; render() }
  }catch(err){ /* diabaikan */ }
}
async function muatServer(){
  if(!adaToken() || PET.serverOff) return;
  try{
    const r = await api("petAmbil", {});
    if(r.galat === "aksi_salah"){ PET.serverOff = true; return render() }
    if(!r.ok) return;
    if(r.pet && r.pet.xp > PET.d.xp){                       // data server lebih maju (mis. dari perangkat lain)
      Object.assign(PET.d, r.pet, { t: r.pet.t || Date.now(), hari: PET.d.hari });
      peluruhan(); store.set(kunciPet(), PET.d); render();
    }else kirimServer();
  }catch(err){ /* pakai data lokal */ }
}

/* ---- LAYAR PENUH DAN LANDSCAPE ---- */
// Dipanggil dari klik menu Peliharaan: layar penuh + kunci landscape (Android/Chrome). iPhone tidak mendukung
// layar penuh dan kunci putar, jadi di sana halaman tetap menutupi seluruh web dan pengguna memutar HP sendiri.
function layarPenuh(){
  document.body.classList.add("pet-mode");
  const el = document.documentElement, minta = el.requestFullscreen || el.webkitRequestFullscreen;
  if(document.fullscreenElement || !minta) return;
  try{
    Promise.resolve(minta.call(el, { navigationUI: "hide" })).then(() => {
      PET.layar = true;
      if(screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {});
    }).catch(() => {});
  }catch(err){ /* peramban menolak: tetap tampil menutupi halaman */ }
}
function keluarLayar(){
  document.body.classList.remove("pet-mode");
  $("peliharaan").classList.remove("rk-buka");
  if(!PET.layar) return;                                     // hanya menutup layar penuh yang dibuka oleh pet
  PET.layar = false;
  try{ if(screen.orientation && screen.orientation.unlock) screen.orientation.unlock() }catch(err){}
  try{ if(document.fullscreenElement) Promise.resolve(document.exitFullscreen()).catch(() => {}) }catch(err){}
}
$("petKeluar").onclick = () => { keluarLayar(); go("beranda") };
$("petBtnRk").onclick = () => $("peliharaan").classList.toggle("rk-buka");
$("petRkTutup").onclick = () => $("peliharaan").classList.remove("rk-buka");
window.addEventListener("resize", () => {                    // layar diputar: kucing kembali ke tengah area
  if(!PET.buka) return;
  berhenti(); PET.x = 0; $("petBox").style.transition = "none"; $("petBox").style.transform = "translateX(0)";
});

/* ---- BUKA DAN TUTUP HALAMAN ---- */
function petBuka(){
  if(!session) return;
  PET.buka = true; layarPenuh();
  if(PET.sub !== session.sub){                                // pengguna berbeda: muat ulang data
    PET.sub = session.sub; PET.d = Object.assign(petBaru(), store.get(kunciPet(), {}));
    PET.x = 0; PET.rank = null; PET.serverOff = false; PET.jalan = PET.tmp = null;
    $("petBox").style.transition = "none"; $("petBox").style.transform = "translateX(0)";
    NAMA_SPRITE.forEach(n => { new Image().src = SPR(n) });
  }
  peluruhan();
  if(PET.d.hari !== hariIni()){ PET.d.hari = hariIni(); tambahXp(15); toast("Bonus harian: +15 XP") }
  simpan(); render();
  petTutupTimer();
  PET.tickT = setInterval(() => {
    if(!session) return petTutup();
    if(document.hidden) return;
    PET.frame++;
    if(PET.frame % 66 === 0){ peluruhan(); store.set(kunciPet(), PET.d); render() }
    if(PET.frame % 200 === 0 && PET.sinkron !== true) kirimServer();          // coba lagi kalau belum tersimpan online
    if(PET.d.tidur && PET.frame % 16 === 0) efek("💤");
    gambarkan();
  }, 150);                                                      // 150 ms per frame supaya jalan terlihat mulus
  PET.jalanT = setTimeout(jalanAcak, 3000);
  PET.rankT = setInterval(() => { if(!document.hidden) muatPeringkat() }, 60000);
  muatServer().then(muatPeringkat);
}
function petTutupTimer(){ clearInterval(PET.tickT); clearTimeout(PET.jalanT); clearInterval(PET.rankT) }
function petTutup(){
  keluarLayar();
  if(!PET.buka) return;
  PET.buka = false; petTutupTimer();
  if(PET.d && session){ store.set(kunciPet(), PET.d); clearTimeout(PET.simpanT); kirimServer() }
}
document.addEventListener("visibilitychange", () => {
  if(document.hidden && PET.buka && PET.d && session){ peluruhan(); store.set(kunciPet(), PET.d); kirimServer() }
});
