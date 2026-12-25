# Nastro · Elementi di informatica teorica

Libro interattivo per studiare Elementi di informatica teorica (programma Federico II 2026/27). App di studio non ufficiale.

**Sito:** https://shxkenzuto.github.io/nastro-informatica-teorica/

- 11 lezioni, 29 laboratori (automi, grammatiche, pila, Turing, linguaggio S, Gödel, 3-SAT → Clique) e 92 esercizi
- **Domande aperte** corrette dall'AI tramite il Cloudflare Worker in `worker/`; se non risponde resta il confronto con la traccia
- Ripasso per l'orale e simulazione
- **Installabile** su Android (Chrome → «Installa app») e utilizzabile offline, tranne la correzione AI
- Progressi salvati sul dispositivo; in **Impostazioni** ci sono backup, ripristino e azzeramento (tutto o una lezione)

Sito statico senza build: `index.html`, `content.js` (testi ed esercizi), `engine.js` (algoritmi), `labs.js` (laboratori), `ui.js`, `app.js`, `style.css`.

Prima di ogni pubblicazione aggiorna la versione offline, altrimenti chi ha già aperto l'app continua a vedere i file vecchi:

```bash
node build-sw.mjs
```

## Correttore (worker/)

Il sito invia solo l'identificativo della domanda e la risposta. Domanda e traccia stanno in `worker/src/questions.json`, generato da `content.js`. Dopo aver cambiato gli esercizi:

```bash
node worker/sync.mjs && cd worker && npx wrangler deploy
```

Funziona senza chiavi con Cloudflare Workers AI (`WORKERS_AI_MODELS` in `worker/wrangler.toml`). Per avere anche Gemini come riserva (`GEMINI_MODELS`), imposta il segreto (mai nel repository):

```bash
cd worker && npx wrangler secret put GEMINI_API_KEY
```

In locale: `python3 -m http.server 8437` nella cartella principale e `npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:8437` in `worker/`.

## Test

```bash
node test/engine.test.js && node test/content.test.js && node build-sw.mjs --check
```
