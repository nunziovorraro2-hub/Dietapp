// Dati di esempio inventati. Le date sono calcolate rispetto al giorno di apertura.
export function seed(me) {
  const ago = (g, h = 9) => { const d = new Date(); d.setDate(d.getDate() - g); d.setHours(h, 15, 0, 0); if (d > new Date()) d.setTime(Date.now() - 36e5); return d.toISOString(); };
  const machines = ['Confezionatrice CF-20', 'Etichettatrice E2', 'Nastro trasportatore N1', 'Pallettizzatore P4']
    .map((nome, i) => ({ id: 'm' + i, nome, sort_order: i, linee: i < 2 ? ['L1'] : ['L1', 'L2'], torri: null, icon_storage_path: null }));
  const shelves = [['SA', 'Magazzino'], ['SB', 'Magazzino'], ['SC', 'Magazzino'], ['UT1', 'Ufficio tecnico']]
    .map(([nome, area], i) => ({ id: 's' + i, nome, area }));
  // codice, categoria, scaffale, quantità, scorta minima, punto di utilizzo, linea
  const A = [
    ['6204-2RS', 'cuscinetti', 'SA', 3, 4, 'Rullo di traino', 'L1'], ['6305-ZZ', 'cuscinetti', 'SA', 12, 4, 'Albero motore', 'L2'],
    ['UCF205', 'cuscinetti', 'SA', 5, 2, 'Supporto nastro', 'L1'], ['NK20/16', 'cuscinetti', 'SB', 8, 3, 'Testa rotante', 'L1'],
    ['HTD 800-8M', 'cinghie', 'SB', 7, 3, 'Trasmissione principale', 'L1'], ['SPZ 1250', 'cinghie', 'SB', 2, 3, 'Motore ventola', 'L2'],
    ['T10-920', 'cinghie', 'SC', 6, 2, 'Avanzamento etichette', 'L1'],
    ['Guarnizione pistone 40', 'pezzi_ricambio', 'SC', 1, 5, 'Cilindro spintore', 'L1'], ['Sensore M12 PNP', 'pezzi_ricambio', 'UT1', 6, 2, 'Fotocellula ingresso', 'L2'],
    ['Elettrovalvola 5/2', 'pezzi_ricambio', 'UT1', 2, 1, 'Gruppo pneumatico', 'L1'], ['Ventosa D50', 'pezzi_ricambio', 'SC', 14, 6, 'Presa pallettizzatore', 'L2'],
  ];
  const products = A.map(([codice_articolo, categoria, loc, q, min, punto, linea], i) => ({
    id: 'p' + i, codice_articolo, categoria, locazione: loc, quantita_disponibile: q, scorta_minima: min, punto_utilizzo_standard: punto, linea,
    codice_barre: String(2000000001000 + i), created_at: ago(120), updated_at: ago(i), sotto_scorta_dal: q < min ? ago(1) : null,
  }));
  const product_locations = products.map((p, i) => ({ id: 'l' + i, product_id: p.id, locazione: p.locazione, quantita: p.quantita_disponibile, created_at: ago(120) }));
  // articolo, tipo, quantità, giorni fa, macchina
  const transactions = [[0, 'prelievo', 2, 1, 0], [4, 'prelievo', 1, 2, 1], [8, 'deposito', 4, 3, 2], [7, 'prelievo', 2, 5, 0], [5, 'prelievo', 1, 9, 2],
    [10, 'deposito', 10, 14, 3], [0, 'prelievo', 2, 33, 0], [1, 'deposito', 6, 40, 2], [0, 'prelievo', 2, 66, 0], [4, 'prelievo', 1, 75, 1], [0, 'prelievo', 2, 98, 0]]
    .map(([p, tipo, quantita, g, m], i) => ({ id: 't' + i, product_id: 'p' + p, user_id: me.id, tipo, quantita, data_ora: ago(g, 8 + (i % 8)),
      macchinario: machines[m].nome, linea: 'L1', locazione: products[p].locazione, punto_utilizzo_specifico: tipo === 'prelievo' ? products[p].punto_utilizzo_standard : null, note: null }));
  // macchina, linea, descrizione, giorni fa, operatore, esito (vuoto = da effettuare)
  const manutenzioni_soste = [
    [0, 'L1', 'Sostituire cuscinetto del rullo di traino, rumoroso', 0, 'Marco Demo', ''],
    [1, 'L1', 'Controllare tensione della cinghia di avanzamento', 0, 'Sara Demo', ''],
    [3, 'L2', 'Sostituire due ventose usurate', 1, 'Luca Demo', ''],
    [2, 'L1', 'Sostituita cinghia di trasmissione', 2, 'Sara Demo', 'Prova a vuoto regolare.'],
    [0, 'L1', 'Sostituita guarnizione del cilindro spintore', 5, 'Marco Demo', 'Perdita eliminata.'],
    [3, 'L2', 'Regolata fotocellula di ingresso', 12, 'Luca Demo', 'Allineata e verificata.'],
    [1, 'L1', 'Pulizia e ingrassaggio supporti', 26, 'Sara Demo', 'Eseguito.'],
    [0, 'L1', 'Sostituito cuscinetto del rullo di traino', 33, 'Marco Demo', 'Rumore risolto.'],
    [2, 'L2', 'Sostituita elettrovalvola del deviatore', 54, 'Luca Demo', 'Ciclo corretto.'],
  ].map(([m, linea, descrizione, g, op, nota], i) => ({ id: 'i' + i, linea, macchina: machines[m].nome, descrizione, dettagli: null,
    stato: nota ? 'effettuato' : 'da_effettuare', operatori: [op], operatore_nome: op, note_esito: nota || null,
    created_by: me.id, created_by_name: me.full_name, created_at: ago(g, 7), updated_at: ago(g, 7),
    esito_by: nota ? me.id : null, esito_by_name: nota ? op : null, esito_at: nota ? ago(g, 11) : null }));
  const interventi_operatori = ['Marco Demo', 'Sara Demo', 'Luca Demo'].map((nome, i) => ({ id: 'o' + i, nome }));
  const interventi_rapidi = [[0, 'Ingrassaggio supporti'], [1, 'Controllo tensione cinghia'], [3, 'Pulizia ventose']]
    .map(([m, titolo], i) => ({ id: 'r' + i, linea: m === 3 ? 'L2' : 'L1', macchina: machines[m].nome, titolo }));
  const manuale = (id, m, file_name, storage_path, extra = {}) => ({ id, machine_id: 'm' + m, file_name, storage_path, file_size: 2000, created_at: ago(90), ...extra });
  return {
    machines, shelves, products, product_locations, transactions, manutenzioni_soste, interventi_operatori, interventi_rapidi,
    machine_operator_manuals: [manuale('mo0', 0, 'Uso e manutenzione CF-20.pdf', 'manuale-cf20.pdf'), manuale('mo1', 1, 'Uso e manutenzione E2.pdf', 'manuale-e2.pdf')],
    machine_manuals: [manuale('mr0', 0, 'Ricambi CF-20 L1.pdf', 'ricambi-cf20.pdf', { linea: 'L1' })],
  };
}
