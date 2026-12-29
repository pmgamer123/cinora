# Cinora

Filme und Serien aus deinen Streaming-Abos an einem Ort: Top 10, Neuheiten, Kinostarts, Trailer, Serienfortschritt und der direkte Weg in die App des jeweiligen Dienstes.

## Auf dem iPhone installieren

1. Die GitHub-Pages-Adresse dieses Repositorys in Safari öffnen.
2. Auf **Teilen** tippen, dann auf **Zum Home-Bildschirm**.
3. Beim ersten Start einen kostenlosen TMDB-API-Schlüssel eintragen (Anleitung in der App).

Merkliste, Gesehenes und Bewertungen liegen nur auf dem Gerät. Unter Einstellungen → Sicherung lassen sie sich als Datei speichern und laden.

## Aufbau

Reines HTML, CSS und JavaScript ohne Build-Schritt. GitHub Pages liefert die Dateien direkt aus.

| Datei | Inhalt |
| --- | --- |
| `js/core.js` | Zustand, TMDB-Zugriff mit Zwischenspeicher, Datumshelfer |
| `js/lib.js` | Merkliste, Gesehenes, Folgen, Bewertungen, Abo-Abgleich, Sicherung |
| `js/providers.js`, `js/query.js` | Dienste, Genres und Filter für TMDB-Abfragen |
| `js/layers.js` | Fenster mit Zurück-Funktion und Wischgeste |
| `js/parts.js` | Karten, Bilder, Trailer, Schnellmenü |
| `js/home.js`, `news.js`, `search.js`, `mine.js`, `detail.js`, `tonight.js`, `settings.js` | die einzelnen Ansichten |
| `sw.js` | Start ohne Internet; neue JS-Dateien dort in `FILES` eintragen |

Alle gespeicherten Daten beginnen mit `flimmer.` (früherer Name). Dieser Vorsatz muss bleiben, sonst verlieren bestehende Installationen ihre Daten.

Diese App nutzt die TMDB-API, ist aber nicht von TMDB unterstützt oder zertifiziert. Verfügbarkeiten stammen von JustWatch über TMDB. Schrift: Outfit (SIL Open Font License).
