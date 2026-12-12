# Lootlabbet – sannolikheten bakom packs och skins

Öppna tusentals påhittade lootlådor och räkna själv: chansen för minst en träff, spelvaluta tillbaka till kronor och vem som vinner i längden.

![Lootlabbet – sannolikheten bakom packs och skins](https://www.skolappar.org/images/611da2a4832fcce35193290f516618f6.png)

**Spela:** https://lootlabbet.skolappar.org · **På Skolappar:** [skolappar.org/app/lootlabbet](https://www.skolappar.org/app/lootlabbet) · öppen källkod (MIT)

## Om appen

Lootlabbet låter elever räkna på lootlådorna i det påhittade spelet Rymdrally. De öppnar 10, 100 och 10 000 lådor och ser i ett levande diagram hur den relativa frekvensen närmar sig de angivna chanserna. De räknar ut chansen för minst en träff med 1 − (1 − p)ⁿ, ser varför ”nu måste den komma” är ett felslut och vad en garanti betyder. De räknar tillbaka spelvaluta till kronor med procent och förändringsfaktor och bygger en egen låda för att se väntevärdet och husets fördel.

## Läroplanen

Lootlabbet följer Lgr22 och tränar det här centrala innehållet:

- **Matematik, åk 7–9 – Sannolikhet och statistik:** Sannolikhet och metoder för att beräkna sannolikhet i olika situationer. Bedömningar av risker och chanser utifrån datorsimuleringar och statistiskt material. (MA.7-9.4.1)
- **Matematik, åk 7–9 – Sannolikhet och statistik:** Tabeller, diagram och grafer samt hur de tolkas och används för att beskriva resultat av egna och andras undersökningar, såväl med som utan digitala verktyg. (MA.7-9.4.3)
- **Matematik, åk 7–9 – Samband och förändring:** Procent och förändringsfaktor för att uttrycka förändring samt beräkningar med procent i vardagliga situationer och inom olika ämnesområden. (MA.7-9.5.3)
- **Matematik, åk 7–9 – Problemlösning:** Enkla matematiska modeller och hur de kan användas i olika situationer. (MA.7-9.6.3)
- **Samhällskunskap, åk 7–9 – Samhällsresurser och fördelning:** Hur hushållens, företagens, bankernas och det offentligas ekonomi hänger samman. Orsaker till förändringar i samhällsekonomin och vilka effekter de kan få. (SH.7-9.2.1)

## Om Skolappar

Lootlabbet är en av apparna på [Skolappar](https://www.skolappar.org) – enkla pedagogiska appar som föräldrar bygger för att göra lärande tillgängligt för alla barn. Apparna följer svensk läroplan (Lgr22), är gratis att använda och är öppen källkod. Lootlabbet körs på [Shipholm](https://shipholm.com), som driftar appar på servrar i EU.

## Stationer

1. **Öppna lådor** – öppna 1, 10, 100 eller 10 000 lådor med angivna chanser (79/15/5/1 %) och se
   relativ frekvens närma sig sannolikheten i ett levande diagram (de stora talens lag).
2. **Minst en gång** – reglage för antal lådor och chans per låda: 1 − (1 − p)ⁿ som kurva bredvid det
   vanliga misstaget n · p, väntat antal lådor (1 / p) och väntad kostnad.
3. **”Nu måste den komma”** – simulera 200 000 lådor och se att chansen efter långa svitar fortfarande
   är 1 % (spelarens felslut); en garanti (”pity”) med reglage: värsta fall och snitt till första.
4. **Glimmer → kronor** – lägg paket i en korg och räkna tillbaka spelvalutan till kronor: pris per ◆,
   ◆ som blir över, ”bonus” som förändringsfaktor och verkligt pris per låda.
5. **Husets fördel** – bygg en egen låda (pris och chanser), se väntevärdet och låt 1 000 spelare
   öppna 20 lådor var: vem vinner i genomsnitt?
6. **Slutquiz** – åtta blandade frågor ur en bank på 24.

Varje station: gissa först, utforska modellen, sedan en utmaning med 6 uppgifter som slumpas fram
(sista är en Kluring). Fel svar ger först en förklaring av just det misstaget, sedan den uträknade
lösningen; en missad uppgift kommer tillbaka som en liknande uppgift i slutet av omgången.

## Filer

`app.js` innehållet (stationer, uppgiftsgeneratorer, quizbank), `core.js` Skolappars motor (oförändrad),
`index.html` skärmarna, `style.css` utseendet. Alla tal räknas fram i `app.js` från samma konstanter.
Spelet, valutan och chanserna är påhittade exempel. Hjälp för den som spelar för mycket: stodlinjen.se.

## Bygg en egen app

Koppla din AI-agent (Claude, ChatGPT, Cursor med flera) till `https://www.skolappar.org/mcp`. Agenten får byggguiden, färdiga startmallar, maskoten Kotten och kontrollerna, och den skickar in den färdiga appen för granskning.

Appen kan publiceras var som helst med en publik https-adress. [Shipholm](https://shipholm.com) är gjort för det: agenten publicerar i ett steg, varje push till `main` blir en ny version och appen körs i Europa.

## Licens

Koden är öppen källkod under MIT-licensen – se [LICENSE](LICENSE).
