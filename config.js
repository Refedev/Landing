/* ============ BURAYI KENDİNE GÖRE DÜZENLE ============ */
window.CFG = {
  name: 'refe33d',
  status: 'yeni bir şeyler kurcalıyorum',
  roles: ['Sisteme bakıyorum', 'projeler geliştiriyorum', 'bir şeyleri bozup yeniden yapıyorum', 'kararlıyım'],
  bio: 'Merhaba, ben refe33d. Sistemleri kurcalıyor, bozuyor ve daha sağlam şekilde yeniden kuruyorum.',
  email: 'me@refe33d.space',
  tape: ['disiplin', 'sadece kod', 'refe33d.space', 'boz', 'yeniden yap'],

  /* Cloudflare Worker API kök adresi (yerelde file:// açılırsa otomatik apiFallback'e düşer) */
  apiBase: '',
  apiFallback: 'https://www.refe33d.space',

  /* GitHub kullanıcı adını yazarsan repoların otomatik kart olur. Boş bırakırsan kapalı kalır. */
  github: { user: 'Refedev', limit: 4 },

  projects: [
    { tag: 'web', title: 'Proje Bir', desc: 'Projenin ne yaptığını tek cümleyle anlat.', details: 'Bu proje henüz hazırlanıyor. Yayına alındığında canlı bağlantısı ve kısa teknik notları burada olacak.', stack: ['HTML', 'CSS', 'JS'], url: '#' },
    { tag: 'araç', title: 'Proje 2', desc: 'Hangi sorunu çözdüğünü yaz.', details: 'Küçük ama iş bitiren araçlar için detay notlarını buraya ekleyebilirsin.', stack: ['CLI', 'Otomasyon'], url: '#' },
    { tag: 'oyun', title: 'Proje Üç', desc: 'Kısa ve net bir açıklama ekle.', details: 'Tarayıcıda çalışan ufak oyun denemeleri ve mekanik testleri.', stack: ['Canvas', 'Web Audio'], url: '#' },
    { tag: 'deney', title: 'Proje Dört', desc: 'Burası yeni denemelerin için.', details: 'Bozup yeniden yaparken ortaya çıkan fikirler ve prototipler.', stack: ['Deney'], url: '#' }
  ],

  /* Diğer hizmetler / alt alan adları — çevrim içi durumu Cloudflare Worker (/api/status) üzerinden kontrol edilir. */
  statusApi: '/api/status',
  statusFallback: 'https://www.refe33d.space/api/status',
  services: [
    { name: 'needit', host: 'needit.refe33d.space', desc: 'Tüm ihtiyaçlarını tek yerden takip et.', descEn: 'Track everything you need in one place.', url: 'https://needit.refe33d.space' }
  ],

  stack: [
    { name: 'HTML / CSS', cat: 'web', note: 'Tek dosyada bile sıfırdan arayüz kurmayı severim.', noteEn: 'I love crafting interfaces from scratch, even in a single file.' },
    { name: 'JavaScript', cat: 'dil', note: 'Bağımlılıksız, hızlı ve canlı etkileşimler.', noteEn: 'Zero-dependency, fast, playful interactions.' },
    { name: 'Node.js', cat: 'backend', note: 'CLI araçları ve pratik otomasyonlar.', noteEn: 'CLI tools and practical automations.' },
    { name: 'Python', cat: 'dil', note: 'Hızlı prototipler ve scriptler.', noteEn: 'Rapid prototypes and scripts.' },
    { name: 'Git & GitHub', cat: 'araç', note: 'Açık kaynak denemeler ve sürüm kontrolü.', noteEn: 'Open-source experiments and version control.' },
    { name: 'Canvas & Audio', cat: 'deney', note: 'Tarayıcı içi mini oyunlar ve ses sentezleri.', noteEn: 'In-browser mini games and synth audio.' }
  ],

  socials: [
    { name: 'github', handle: '@Refedev', url: 'https://github.com/Refedev' },
    { name: 'instagram', handle: '@refe33d', url: 'https://instagram.com/refe33d' },
    { name: 'mail', handle: '[EMAIL_ADDRESS]', url: 'mailto:[EMAIL_ADDRESS]' }
  ],

  thanks: [
    { name: 'Berkay Özdemir', role: 'Araştırma, Ekonomik', roleEn: 'Research, Economic', note: 'Araştırma-geliştirme desteği, ekonomik yardım.', noteEn: 'Research-development support, financial aid.', url: 'https://github.com/berkayozdmr21' },
    { name: 'Seher Gümüşay', role: 'Moda Tasarım, Kozmetik', roleEn: 'Fashion Design, Cosmetic', note: 'Kozmetik ve Moda Tasarım.', noteEn: 'Cosmetic and Fashion Design.', url: 'https://github.com/seherg' }
  ],
  thanksNote: 'Ek olarak buraya uğrayıp birkaç dakikanı ayırdığın için sana.',

  /* İngilizce karşılıklar */
  en: {
    status: 'tinkering with something new',
    roles: ['inspecting the system', 'building projects', 'breaking and rebuilding things', 'staying relentless'],
    bio: 'Hi, I am refe33d. I inspect systems, break things apart, and rebuild them stronger.',
    tape: ['discipline', 'just code', 'refe33d.space', 'break', 'rebuild'],
    thanksNote: 'And to you, for stopping by and spending a few minutes here.'
  }
};
