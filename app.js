const $ = s => document.querySelector(s);
const GUIDA = [
  '1 di 5. Cosa sta finendo? Tocca il cuscinetto CU-204.',
  '2 di 5. Dov’è e quanti sono? Guarda lo scaffale, poi tocca «Preleva».',
  '3 di 5. Simula la scansione e conferma il prelievo.',
  '4 di 5. Come si monta? Apri il manuale.',
  '5 di 5. Cosa c’è da fare? Chiudi l’intervento.',
  'Fatto: pezzo prelevato, chi e quando registrati, intervento chiuso.'
];
let vista = 'oggi', scelto = 'CU-204';
const art = id => db.articoli.find(a => a.id === id);
const passo = n => { if (db.passo === n - 1) { db.passo = n; salva(); } };

const riga = a => `<button class="riga" data-art="${a.id}"><span class="scaffale">${a.scaffale}</span>
  <div>${a.nome}<small>${a.id}, scorta minima ${a.min}</small></div>
  <span class="num ${a.qta < a.min ? 'basso' : 'ok'}">${a.qta}</span></button>`;
const mov = m => `<div class="riga"><div>${m.chi}: ${m.tipo} di ${m.qta} × ${m.id}<small>${m.quando}, ${m.dove}</small></div></div>`;

const VISTE = {
  oggi: () => `<h1>Cosa sta finendo</h1>${db.articoli.filter(a => a.qta < a.min).map(riga).join('')}
    <h1>Chi ha preso cosa</h1>${db.movimenti.slice(0, 4).map(mov).join('')}
    <h1>Cosa c’è da fare</h1><button class="azione" data-go="interventi">${db.interventi.filter(i => !i.fatto).length} interventi aperti</button>`,
  magazzino: () => `<h1>Quanti pezzi abbiamo</h1><input id="cerca" placeholder="Cerca nome, codice, scaffale o barcode" aria-label="Cerca">
    <div id="elenco">${db.articoli.map(riga).join('')}</div>`,
  scheda: () => { const a = art(scelto); return `<h1>${a.nome}</h1>${riga(a)}
    <div class="foglio centro"><div class="codice"></div>${a.barcode}</div>
    <button class="azione" data-go="prelievo">Preleva</button>`; },
  prelievo: () => { const a = art(scelto); return `<h1>Prelievo ${a.id}</h1>
    <div class="foglio"><label>Barcode<input id="bc" inputmode="numeric"></label>
    <button class="azione" id="scan">Simula scansione</button>
    <label>Quantità<input id="qta" type="number" min="1" value="1"></label>
    <label>Macchina<select id="dove"><option>Confezionatrice CF-20</option><option>Etichettatrice E2</option></select></label>
    <p id="errore" class="basso" role="alert"></p>
    <button class="azione" id="conferma">Conferma prelievo</button></div>`; },
  manuale: () => `<h1>Manuale CF-20</h1><div class="foglio"><h2>Sostituire il cuscinetto del rullo di traino</h2>
    <ol><li>Fermare la macchina e bloccare l’alimentazione secondo le procedure di sicurezza.</li>
    <li>Rimuovere il carter laterale.</li><li>Sfilare il rullo e sostituire il cuscinetto CU-204.</li>
    <li>Rimontare il carter e provare a vuoto.</li></ol><p><small>Manuale inventato a scopo dimostrativo.</small></p></div>
    <button class="azione" data-go="interventi">Vai all’intervento</button>`,
  interventi: () => `<h1>Interventi</h1>` + db.interventi.map(i => `<div class="foglio"><b>${i.macchina}</b><p>${i.testo}</p>
    <p>Ricambio: ${i.ricambio}, disponibili ${art(i.ricambio).qta}</p>` + (i.fatto
      ? `<p class="ok"><b>Effettuato</b> ${i.note}</p>`
      : `<textarea id="nota${i.id}" placeholder="Note sull’esito" aria-label="Note"></textarea><button class="azione" data-chiudi="${i.id}">Segna effettuato</button>`) + `</div><br>`).join('')
};

function disegna() {
  $('#view').innerHTML = VISTE[vista]();
  $('#guide').textContent = GUIDA[db.passo];
  $('#nav').innerHTML = [['oggi', 'Oggi'], ['magazzino', 'Magazzino'], ['manuale', 'Manuale'], ['interventi', 'Interventi']]
    .map(([v, t]) => `<button data-go="${v}" ${v === vista ? 'aria-current="page"' : ''}>${t}</button>`).join('');
}
function vai(v) { vista = v; if (v === 'manuale') passo(4); disegna(); scrollTo(0, 0); }

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'reset') { reset(); scelto = 'CU-204'; vai('oggi'); }
  else if (b.dataset.go) vai(b.dataset.go);
  else if (b.dataset.art) { scelto = b.dataset.art; if (scelto === 'CU-204') passo(1); vai('scheda'); }
  else if (b.id === 'scan') { $('#bc').value = art(scelto).barcode; }
  else if (b.id === 'conferma') {
    const err = $('#bc').value.trim() !== art(scelto).barcode ? 'Il barcode non corrisponde: scansiona di nuovo.'
      : movimento(scelto, 'prelievo', Number($('#qta').value), $('#dove').value);
    if (err) { $('#errore').textContent = err; return; }
    if (scelto === 'CU-204') passo(3);
    vai('oggi');
  } else if (b.dataset.chiudi) {
    const i = db.interventi.find(x => x.id === Number(b.dataset.chiudi));
    i.fatto = true;
    i.note = $('#nota' + i.id).value.replace(/[<>&]/g, '');
    if (i.id === 1) passo(5);
    salva(); disegna();
  }
  // Il passo 2 si completa entrando nel prelievo del cuscinetto
  if (vista === 'prelievo' && scelto === 'CU-204' && db.passo === 1) { passo(2); disegna(); }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'cerca') return;
  const q = e.target.value.toLowerCase();
  $('#elenco').innerHTML = db.articoli.filter(a => `${a.id} ${a.nome} ${a.scaffale} ${a.barcode}`.toLowerCase().includes(q)).map(riga).join('') || '<p>Nessun articolo trovato.</p>';
});

disegna();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
