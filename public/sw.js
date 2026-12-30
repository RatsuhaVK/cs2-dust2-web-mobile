const CACHE_NAME = 'cs12-dust2-rigged-v22-pc';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/manifest.webmanifest',
  '/vendor/three.module.js',
  '/vendor/addons/loaders/GLTFLoader.js',
  '/vendor/addons/utils/SkeletonUtils.js',
  '/vendor/addons/utils/BufferGeometryUtils.js',
  '/vendor/addons/postprocessing/EffectComposer.js',
  '/vendor/addons/postprocessing/RenderPass.js',
  '/vendor/addons/postprocessing/UnrealBloomPass.js',
  '/vendor/addons/postprocessing/ShaderPass.js',
  '/vendor/addons/postprocessing/OutputPass.js',
  '/vendor/addons/postprocessing/Pass.js',
  '/vendor/addons/shaders/CopyShader.js',
  '/vendor/addons/shaders/LuminosityHighPassShader.js',
  '/vendor/addons/shaders/OutputShader.js',
  '/models/t_soldier.glb',
  '/assets/characters/gign.glb',
  '/assets/characters/sas.glb',
  '/assets/characters/sas2.glb',
  '/assets/characters/707.glb',
  '/assets/characters/carrie.glb',
  '/assets/characters/karachenko.glb',
  '/assets/characters/lincoln.glb',
  '/assets/arsenal/glb/ak47.glb',
  '/assets/arsenal/glb/m4a1s.glb',
  '/assets/arsenal/glb/glock.glb',
  '/assets/arsenal/glb/usps.glb',
  '/assets/arsenal/glb/knife.glb',
  '/assets/arsenal/glb/awp.glb',
  '/assets/arsenal/glb/deagle.glb',
  '/assets/arsenal/glb/c4.glb',
  '/assets/arsenal/glb/he.glb',
  '/assets/arsenal/glb/mp5.glb',
  '/assets/operators/gign.jpg',
  '/assets/operators/sas.jpg',
  '/assets/operators/sas2.jpg',
  '/assets/operators/707.jpg',
  '/assets/operators/carrie.jpg',
  '/assets/operators/karachenko.jpg',
  '/assets/operators/lincoln.jpg',
  '/js/audio.js',
  '/js/physics-weapons.js',
  '/js/weapon-icons.js',
  '/js/fx-pool.js',
  '/js/operators.js',
  '/js/map-fx.js',
  '/js/map-dust2.js',
  '/js/models.js',
  '/js/bots.js',
  '/js/hud-editor.js',
  '/js/game.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return;

  // Cache-First for heavy binary 3D models, operator portraits & immutable Three.js vendor bundles -> instant boot & zero repeat downloads
  if (url.pathname.startsWith('/models/') || url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-First with cache fallback for HTML/JS/CSS so updates apply immediately while staying offline-ready
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
