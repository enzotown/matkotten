# Mät med Kotten

Kotten mäter i gläntan. Åtta rundor på fyra stationer — en i taget, stora pekytor, svensk röst.

- Live: https://matkotten.shipholm.dev
- Källa: `spel/matkotten/` (den här mappen). Repo: `enzotown/matkotten`.

## Stationerna

| Station | Vad barnet ser | Frågan |
| --- | --- | --- |
| **Längd** | Tre pinnar som alla börjar på samma streckade mätlinje, och en linjal med tolv steg under | Vilken pinne är längst? / kortast? |
| **Vikt** | Tre saker i var sin fjäder — den tunga drar ner, den lätta sitter högt, en streckad linje visar var de lätta stannar | Vilken är tyngst? / lättast? |
| **Burk** | Tre burkar i olika storlek på en bänk; de fylls med vatten när svaret är rätt | Vilken burk rymmer mest? / minst? |
| **Lägesord** | Bollen i, på, under eller bredvid lådan — scenen upptill, tre bildkort nedtill | Var är bollen? |

Rundordning: längd, vikt, burk, lägesord, längd (kortast), vikt (lättast), burk (minst), lägesord
(under). Rätt svar ger pling, stjärna och ett kvitto i ord; fel svar ger en vänlig skakning och
"prova igen" — inga minuspoäng, ingen tidspress, inget som tar slut.

## Det här tränar leken

Jämförelseord (längst/kortast, tyngst/lättast, mest/minst), mätning som jämförelse mot en gemensam
mätlinje och en linjal i steg, vikt och volym som storheter, lägesord, ordförråd. Lgr22: matematik
(mätning och jämförelser) med inslag av svenska. Se `larare.html`.

## Mått och mekanik

- Linjalen har **12 steg**; pinnarnas längd är `steg/12 × linjens bredd`, så strecken på linjalen
  och pinnarnas längd talar samma språk (`L.pmax / STEG`).
- Fjädringen är `L.vBase + (vikt − 1) × L.vStep` där `vikt` är 1 (fjäder) till 4 (sten) — tyngst
  hänger lägst.
- Burkarnas rymd är produkten av bredd och höjd (`w × h` i `BURKAR`); den stora burken är alltså
  både bredare och högre, så ordningen syns på två sätt samtidigt.
- Lägesord ritas med **bak → sak → fram**: lådans öppning är en trapets med en ljus bakkant, och
  framsidan skär bollens nederdel. Utan den ordningen ser bollen ut att sväva ovanpå locket.
- Allt ritas i canvas i `requestAnimationFrame`; layouten räknas om vid varje storleksändring och
  i `update()` om `innerWidth/innerHeight` skiljer sig från `W/H`.
- Ingen CDN, inga emoji, inga beroenden. `sw.js` cachar appen för offline.

## Testkrok

```js
window.__mk.state()   // screen, runda, station, variant, rätt svar, fråga, stjärnor
window.__mk.hits()    // alla pekytor (id, x, y, w, h)
window.__mk.tap('p0') // svara som om barnet tryckte
window.__mk.at(x, y)  // tryck på en punkt
window.__mk.start()   // börja om från början
```
