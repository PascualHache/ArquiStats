# ArquiStats

Estadísticas, calendario, clasificación y análisis de rivales de **ArquiXXL** en la Lliga 2+1.

**Web:** https://pascualhache.github.io/ArquiStats/

## Cómo funciona

```
GitHub Action (cada 6 h o a mano)
  └─ scraper/  → inicia sesión en 2mes1.com y lee sus páginas PHP
       └─ public/data/*.json  (se guarda en el repo como caché)
           └─ vite build → GitHub Pages
```

La web original no tiene API: el scraper lee el HTML de `meuequip`, `calendari`, `clasificacio`,
`altresequips`, `mvp`, las actas (`actapartit.php?IdPartido=`) y el jugada a jugada
(`playpartit.php`). Los partidos terminados y el jugada a jugada quedan en caché y no se vuelven
a descargar.

| Fichero | Contenido |
|---|---|
| `meta.json` | Fecha de actualización, nuestro equipo, grupo y próximo partido |
| `teams.json` | Los equipos de la liga con grupo, escudo y plantilla oficial |
| `standings.json` | Clasificación de todos los grupos |
| `games.json` | Todos los partidos: jornada, fecha, marcador, cuartos, MVP y actas |
| `pbp/{id}.json` | Jugada a jugada de los partidos de nuestro grupo y de nuestros rivales |

Notas sobre los datos:

- La jornada 0 es la pretemporada y no cuenta en las estadísticas.
- Los partidos intergrupos aparecen dos veces en la web original (uno en cada grupo); el scraper
  marca la copia como `duplicate`.
- La fecha de los partidos de otros grupos solo se conoce si tienen MVP; si no, la jornada se
  deduce del número de partido.
- El jugada a jugada solo registra canastas y faltas, no fallos.

## Desarrollo

```bash
npm install
npm run dev                       # http://localhost:5173/ArquiStats/
SCRAPER_USER=… SCRAPER_PASS=… npm run scrape   # refresca public/data
npm run build
```

React 19 + Vite, CSS propio sin frameworks y gráficos SVG hechos a mano.

## Despliegue

El workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) se lanza:

- cada 6 horas y a mano (**Actions → Actualizar datos y publicar → Run workflow**): actualiza
  los datos, los guarda en el repo y publica;
- en cada push a `main`: publica con los datos que ya hay en el repo.

Necesita los secrets `SCRAPER_USER` y `SCRAPER_PASS`, y GitHub Pages configurado con
**Source: GitHub Actions**.
