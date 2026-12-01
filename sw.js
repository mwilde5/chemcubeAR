/* ChemCube AR offline support.
   After the first visit the viewer works without a connection (or on patchy school Wi-Fi):
   - pages, molecules.json and lib/ code: network first, so updates show straight away, with the saved copy as a fallback
   - libraries in vendor/, the logo and molecule models: served from the saved copy, refreshed in the background */
const CACHE = 'chemcube-v14';
const SHELL = [
  './', 'index.html', 'privacy.html', 'molecules.json', 'assets/uop-logo.png',
  'lib/cube.js?v=13', 'lib/showcase.js?v=13',
  'vendor/js-aruco2/cv.js', 'vendor/js-aruco2/aruco.js', 'vendor/js-aruco2/dictionaries/apriltag_36h11.js',
  'vendor/three/build/three.module.js',
  'vendor/three/examples/jsm/loaders/GLTFLoader.js', 'vendor/three/examples/jsm/loaders/DRACOLoader.js',
  'vendor/three/examples/jsm/utils/BufferGeometryUtils.js', 'vendor/three/examples/jsm/libs/meshopt_decoder.module.js',
  'vendor/three/examples/jsm/environments/RoomEnvironment.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const networkFirst = async req => {
  const cache = await caches.open(CACHE);
  try{ const res = await fetch(req); if(res.ok) cache.put(req, res.clone()); return res; }
  catch(e){ const hit = await cache.match(req, {ignoreSearch: req.mode === 'navigate'}); if(hit) return hit; throw e; }
};
const cacheFirst = async (req, event) => {
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  const refresh = fetch(req).then(res => { if(res.ok) cache.put(req, res.clone()); return res; });
  if(hit){ event.waitUntil(refresh.catch(() => {})); return hit; }
  return refresh;
};

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname;
  if(/\/(vendor|models|assets)\//.test(path)) e.respondWith(cacheFirst(req, e));
  else e.respondWith(networkFirst(req));
});
