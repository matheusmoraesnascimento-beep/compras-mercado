const CACHE = 'compras-v4';
const ARQUIVOS = [
  './',
  'index.html',
  'styles.css',
  'src/app.js',
  'src/logic.js',
  'src/store.js',
  'src/scanner.js',
  'src/vendor/zxing.js',
  'src/vendor/ts-custom-error.js',
  'data/compras.json',
  'manifest.webmanifest',
  'icon.svg',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c)))),
  );
});

self.addEventListener('fetch', (evento) => {
  evento.respondWith(fetch(evento.request).catch(() => caches.match(evento.request)));
});
