# mioblog

Blog personale minimale, in stile [geohot](https://geohot.github.io/blog/): solo testo, zero dipendenze, zero tracking, zero JavaScript. I post sono file Markdown in italiano o inglese.

## Struttura

```
content/posts/        i tuoi post (Markdown + frontmatter)
public/               file statici copiati così come sono (favicon, ecc.)
site.config.json      nome, tagline, link GitHub/X, URL del sito
src/                  generatore (build.mjs), server di sviluppo (dev.mjs), nuovo post (new.mjs)
dist/                 output generato (ignorato da git)
```

## Configurazione

Tutto quello che riguarda la tua identità sta in `site.config.json`:

```json
{
  "name": "0xitaliandream",
  "tagline": "Pensieri, codice e altre cose.",
  "url": "https://example.com",
  "lang": "it",
  "links": {
    "github": "https://github.com/0xitaliandream",
    "x": "https://x.com/0xitaliandream"
  }
}
```

- `name`: il nome mostrato nell'header (e nell'RSS).
- `tagline`: la frase sotto l'header nella home.
- `links.github` / `links.x`: se metti `null` o li rimuovi, il link sparisce da header e footer.
- `url`: l'indirizzo pubblico del sito (serve per i link dentro `feed.xml` e per l'RSS). Aggiornalo quando scegli il nome definitivo.
- `lang`: lingua predefinita per i post che non specificano `lang`.

**Quando cambi nome/handle**: modifica `name`, `links.github` e `links.x` qui, più l'`url` — un solo file.

## Scrivere un post

```bash
npm run new -- "Titolo del post" --lang it   # oppure --lang en
```

Crea `content/posts/AAAA-MM-GG-titolo-del-post.md`:

```markdown
---
title: "Titolo del post"
date: 2026-12-30
lang: it
summary: "Una riga di descrizione (opzionale)."
---

Il testo del pensiero...
```

- Lo **slug** dell'URL deriva dal nome del file (senza data): `2026-12-30-titolo-del-post.md` → `/posts/titolo-del-post/`.
- `draft: true` nel frontmatter: il post si vede solo in `npm run dev`, non nella build né online.
- Markdown supportato: titoli (`##`, `###`), **grassetto**, *corsivo*, `codice`, blocchi di codice con linguaggio (` ```js `), link, immagini, citazioni (`>`), liste, linee orizzontali (`---`).
- Puoi scrivere post in italiano (`lang: it`) e in inglese (`lang: en`); la home ha i filtri per lingua e `/it/` `/en/` sono pagine dedicate.

## Comandi

```bash
npm run dev      # http://localhost:4321 — ricostruisce a ogni richiesta (include le bozze)
npm run build    # genera dist/ (esclude le bozze)
npm run new -- "Titolo" --lang it
```

Nessuna dipendenza da installare: serve solo Node 24+.

## Pubblicare su GitHub Pages

1. Crea un repo su GitHub (es. `mioblog`), poi:
   ```bash
   git init -b main
   git add .
   git commit -m "init blog"
   git remote add origin git@github.com:<utente>/mioblog.git
   git push -u origin main
   ```
2. Su GitHub: **Settings → Pages → Source: GitHub Actions**.
3. Il workflow `.github/workflows/deploy.yml` costruisce e pubblica a ogni push su `main`.
4. L'indirizzo sarà `https://<utente>.github.io/mioblog/` — mettilo in `url` dentro `site.config.json`. Se usi un dominio tuo, aggiungi `public/CNAME` con il dominio e imposta `url`.

I link interni del sito sono relativi, quindi funzionano sia in root sia in sottocartella senza altre modifiche.
