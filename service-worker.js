// =============================================================
// service-worker.js — Shell statica in cache per installabilità PWA.
// I dati (Supabase, CDN esterni) passano sempre dalla rete: qui si
// mette in cache solo l'involucro dell'app (HTML/CSS/JS/icone locali).
//
// Strategia: NETWORK-FIRST, non più cache-first. La cache serve solo
// come fallback per l'offline, mai come fonte primaria — così se in
// cache finisce mai una versione rotta o vecchia di un file, non resta
// "incollata" lì per sempre: appena la rete è disponibile la richiesta
// successiva la sovrascrive da sola, senza bisogno di cancellare
// manualmente i dati del sito da Chrome.
//
// Librerie esterne (CDN): l'app le carica da fuori (Supabase, Tailwind,
// lettore codici, icone...). Finché c'è rete il service worker NON le
// tocca: le richiede il browser, come sempre. Ne salva solo una copia in
// background, per poterle servire quando il dispositivo è offline. Se il
// salvataggio non riesce (es. la CSP non consente al SW di scaricarle),
// non succede nulla di grave: semplicemente niente copia offline.
// =============================================================

const CACHE_NAME = 'mate-demo-v349';
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './desktop.css',
  './social.css',
  './chat.css',
  './desktop.js',
  './tailwind.config.js',
  './manifest.json',
  './app.js',
  './auth.js',
  './camera.js',
  './hold-repeat.js',
  './scanner.js',
  './scanner-desktop.js',
  './scanner-shared.js',
  './scanner-camera.js',
  './scanner-search.js',
  './scanner-result.js',
  './scanner-punti.js',
  './scanner-testa.js',
  './scanner-transaction.js',
  './scanner-idle.js',
  './products.js',
  './products-shared.js',
  './login-gear.js',
  './products-list.js',
  './products-table.js',
  './products-data.js',
  './products-detail.js',
  './dashboard.js',
  './toast.js',
  './supabase.js',
  './supabase-client.js',
  './demo-seed.js',
  './manuale-cf20.pdf',
  './manuale-e2.pdf',
  './ricambi-cf20.pdf',
  './supabase-auth.js',
  './supabase-products.js',
  './supabase-machines.js',
  './supabase-prestiti.js',
  './supabase-shelves.js',
  './supabase-shelf-photos.js',
  './supabase-manuals.js',
  './supabase-transactions.js',
  './supabase-activity.js',
  './supabase-push.js',
  './supabase-passkey.js',
  './push.js',
  './push-invite.js',
  './passkey.js',
  './picker.js',
  './testa-picker.js',
  './users.js',
  './activity-log.js',
  './push-settings.js',
  './passkey-settings.js',
  './machines.js',
  './shelves.js',
  './movements.js',
  './prestiti.js',
  './lifespan-due.js',
  './low-stock.js',
  './low-stock-unseen.js',
  './ui-modal.js',
  './ui-select.js',
  './feedback.js',
  './input-clear.js',
  './ui-utils.js',
  './html-utils.js',
  './offline-queue.js',
  './nav-history.js',
  './global-search.js',
  './search-dock.js',
  './pdf-cache.js',
  './history-admin.js',
  './interventi.js',
  './interventi-shared.js',
  './interventi-photo.js',
  './interventi-list.js',
  './interventi-unseen.js',
  './interventi-new.js',
  './interventi-ricambi.js',
  './interventi-previsti.js',
  './social.js',
  './social-config.js',
  './social-store.js',
  './social-actions.js',
  './social-bar.js',
  './social-sheet.js',
  './social-inbox.js',
  './social-fx.js',
  './social-tour.js',
  './chat.js',
  './supabase-social.js',
  './supabase-chat.js',
  './social-demo.js',
  './interventi-detail.js',
  './interventi-desktop.js',
  './interventi-operatori-pick.js',
  './inventory.js',
  './label-print.js',
  './inventory-camera.js',
  './shelf-photos.js',
  './photo-cropper.js',
  './excel-style.js',
  './fit-text.js',
  './label-pdf.js',
  './shelf-photo-viewer.js',
  './supabase-inventory.js',
  './verbi-passato.js',
  './interventi-pdf-sheet.js',
  './interventi-pdf-todo.js',
  './interventi-data.js',
  './interventi-pdf.js',
  './interventi-rapidi.js',
  './punti-utilizzo.js',
  './testa-macchine.js',
  './time-picker.js',
  './manuals.js',
  './manuals-browser.js',
  './manuals-shared.js',
  './manuals-list.js',
  './manuals-icon.js',
  './manuals-detail.js',
  './manuals-desktop.js',
  './manuals-external.js',
  './manuals-groups.js',
  './manuals-spare.js',
  './manuals-reorder.js',
  './manuals-section-modal.js',
  './manuals-data.js',
  './manuals-search.js',
  './login-video.js',
  './login-mascotte.js',
  './mascotte.png',
  './lifespan.js',
  './date-range-modal.js',
  './logo-mate.png',
  './logo-m.png',
  './logo-gear.png',
  './logo-text.png',
  './logo-sub.png',
  './badge-scorta.png',
  './badge-intervento.png',
  './badge-social.png',
  './badge-chat.png',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  './favicon.ico',
  './favicon-16.png',
  './favicon-32.png',
];

// Host esterni da cui l'app carica librerie e font: solo questi vengono
// salvati in cache, tutto il resto (Supabase API, ecc.) passa sempre dalla rete.
const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
];

/** Salva in cache solo risposte utili (anche "opaque" dei tag <script> cross-origin), mai i contenuti parziali (206). */
function isCacheable(response) {
  return response && response.status !== 206 && (response.ok || response.type === 'opaque');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // Promise.allSettled invece di cache.addAll: se un singolo file manca o
      // fallisce (es. 404), non deve compromettere la cache di tutti gli altri.
      Promise.allSettled(
        APP_SHELL.map((url) =>
          cache.add(url).catch((err) => console.warn('[SW] impossibile mettere in cache', url, err))
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // La cache dei manuali PDF (pdf-cache.js) è dell'utente: sopravvive agli aggiornamenti dell'app
      Promise.all(keys.filter((key) => key !== CACHE_NAME && !key.startsWith('magazzino-manuali-pdf')).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // Il video (20 MB) lo gestisce il browser da solo, a pezzi (richieste Range): mai intercettato né salvato in cache
  if (request.destination === 'video' || request.headers.has('range')) return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isCdn = CDN_HOSTS.includes(url.hostname);

  // Solo la shell statica dell'app e le librerie/font dei CDN elencati.
  // Tutto il resto (Supabase, POST/RPC, altri domini) va sempre in rete, mai intercettato.
  if (!isSameOrigin && !isCdn) return;

  if (isCdn) {
    if (self.navigator.onLine === false) {
      // Offline: si serve la copia salvata, se c'è
      event.respondWith(caches.match(request).then((cached) => cached || Response.error()));
    } else {
      // Online: nessuna intercettazione, la richiesta la fa il browser. Il SW
      // si limita a salvare una copia in background (solo la prima volta).
      event.waitUntil(saveCdnCopy(request));
    }
    return;
  }

  event.respondWith(
    // Rete come prima scelta: qualsiasi risposta valida aggiorna subito la
    // cache, cosí un file rotto o vecchio non può mai restare "bloccato"
    // come fonte primaria — solo l'offline reale ripiega sulla cache.
    fetchAndCache(request).catch(() =>
      caches.match(request).then((cached) => {
        if (cached) return cached;
        // Nulla in cache e rete assente: per una navigazione di pagina,
        // ripiega sulla shell dell'app (index.html) così l'app si apre
        // comunque invece di mostrare una schermata di errore.
        if (request.mode === 'navigate') {
          return caches.match('./index.html').then((fallback) => fallback || Response.error());
        }
        return Response.error();
      })
    )
  );
});

/** Salva in background una copia di una risorsa CDN per l'uso offline; non fa mai danni se fallisce. */
async function saveCdnCopy(request) {
  try {
    const cache = await caches.open(CACHE_NAME);
    if (await cache.match(request)) return; // già salvata
    const response = await fetch(request);
    if (isCacheable(response)) await cache.put(request, response);
  } catch (err) {
    /* copia offline non disponibile: la pagina funziona comunque */
  }
}

function fetchAndCache(request) {
  // cache: 'no-cache' = si chiede sempre al server se il file è cambiato (risposta 304 leggera se è uguale):
  // senza, la cache HTTP del browser poteva servire per un po' una versione appena sostituita di un file.
  return fetch(request, { cache: 'no-cache' }).then((response) => {
    if (isCacheable(response)) {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
    }
    return response;
  });
}

// =============================================================
// NOTIFICHE PUSH (nuovi interventi, articoli sotto scorta, reazioni e commenti)
// =============================================================
// Le inviano le edge function «notify-nuovo-intervento», «notify-sotto-scorta» e «notify-social». Il testo arriva già pronto nel
// messaggio. Toccando una notifica di intervento l'app si apre su quell'intervento; toccando una di articoli sotto
// scorta si apre sui Movimenti con la scheda «Articoli sotto scorta» aperta.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (err) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Nuovo intervento da effettuare';
  if (data.kind === 'chat') {
    event.waitUntil(
      (async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        // Con l'app visibile ci pensa la chat (numerino e avviso in alto)
        if (windows.some((c) => c.visibilityState === 'visible' && new URL(c.url).origin === self.location.origin)) return;
        const shown = data.tag ? await self.registration.getNotifications({ tag: data.tag }) : [];
        await self.registration.showNotification(title, {
          body: data.body || '',
          icon: './icon-192.png',
          badge: './badge-chat.png',
          tag: data.tag || undefined,
          renotify: !!data.tag && !shown.some((n) => Date.now() - (n.data?.at || 0) < 10000),
          data: { kind: 'chat', id: data.id, url: data.url || './', at: Date.now() },
        });
      })()
    );
    return;
  }
  if (data.kind === 'social') {
    // Reazione o commento: con l'app aperta e visibile ci pensa l'app (animazione e suono): niente notifica doppia
    event.waitUntil(
      (async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const visible = windows.filter((c) => c.visibilityState === 'visible' && new URL(c.url).origin === self.location.origin);
        if (visible.length) {
          visible.forEach((c) => c.postMessage({ type: 'social-push' }));
          return;
        }
        await self.registration.showNotification(title, {
          body: data.body || '',
          icon: './icon-192.png',
          badge: './badge-social.png',
          tag: data.tag || undefined,
          renotify: true, // una nuova reazione sullo stesso elemento suona di nuovo invece di sostituire in silenzio
          data: { kind: 'social', id: data.id || null, target: data.target || 'movimento', url: data.url || './' },
        });
      })()
    );
    return;
  }
  // Icona piccola della notifica (barra di stato e tendina): Android usa solo la forma, in bianco su trasparente.
  // Scatola con il meno per gli articoli sotto scorta, taccuino (lo stesso del pulsante Interventi) per gli interventi.
  const badge = data.kind === 'sotto-scorta' ? './badge-scorta.png' : './badge-intervento.png';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: './icon-192.png',
      badge,
      tag: data.tag || undefined, // una sola notifica per intervento: un invio ripetuto non la duplica
      data: { kind: data.kind || 'intervento', id: data.id || null, url: data.url || './' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { kind, id, url } = event.notification.data || {};
  const target = new URL(url || './', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // App già aperta: la si porta davanti e le si dice quale intervento aprire
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          await client.focus();
          if (kind === 'chat') client.postMessage({ type: 'open-chat', id });
          else if (kind === 'social') client.postMessage({ type: 'open-social', target: (event.notification.data || {}).target, id });
          else if (kind === 'sotto-scorta') client.postMessage({ type: 'open-sottoscorta' });
          else if (id) client.postMessage({ type: 'open-intervento', id });
          return;
        }
      }
      // App chiusa: si apre con l'elemento indicato nell'indirizzo (?intervento=..., ?social=tipo:id)
      await self.clients.openWindow(target);
    })()
  );
});
