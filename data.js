// Dati inventati e logica di magazzino. Nessun server: tutto resta nel browser.
const KEY = 'mate-demo-v1';
const SEED = () => ({
  passo: 0,
  articoli: [
    { id: 'CU-204', nome: 'Cuscinetto a sfere 25×52', scaffale: 'B-03', qta: 3, min: 4, barcode: '2000000002041' },
    { id: 'CN-110', nome: 'Cinghia dentata 800 mm', scaffale: 'A-01', qta: 7, min: 3, barcode: '2000000001105' },
    { id: 'RT-032', nome: 'Guarnizione pistone', scaffale: 'C-02', qta: 1, min: 5, barcode: '2000000000320' },
    { id: 'RT-057', nome: 'Sensore di prossimità', scaffale: 'C-04', qta: 6, min: 2, barcode: '2000000000573' }
  ],
  movimenti: [
    { chi: 'Marco (demo)', tipo: 'prelievo', id: 'CN-110', qta: 1, quando: 'ieri, 14:20', dove: 'Etichettatrice E2' },
    { chi: 'Sara (demo)', tipo: 'deposito', id: 'RT-057', qta: 4, quando: 'ieri, 09:05', dove: 'arrivo fornitore' }
  ],
  interventi: [
    { id: 1, macchina: 'Confezionatrice CF-20', testo: 'Rumore dal rullo di traino: sostituire il cuscinetto', ricambio: 'CU-204', fatto: false, note: '' },
    { id: 2, macchina: 'Etichettatrice E2', testo: 'Controllo tensione cinghia', ricambio: 'CN-110', fatto: false, note: '' }
  ]
});

let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || SEED(); } catch { db = SEED(); }
function salva() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
function reset() { db = SEED(); salva(); }

// Giacenza e storico cambiano insieme; la giacenza non va mai sotto zero.
function movimento(id, tipo, qta, dove) {
  const a = db.articoli.find(x => x.id === id);
  if (!a || !Number.isInteger(qta) || qta < 1) return 'Indica una quantità valida.';
  if (tipo === 'prelievo' && qta > a.qta) return `Sullo scaffale ce ne sono solo ${a.qta}.`;
  a.qta += tipo === 'prelievo' ? -qta : qta;
  db.movimenti.unshift({ chi: 'Tu', tipo, id, qta, dove, quando: 'adesso' });
  salva();
  return '';
}
