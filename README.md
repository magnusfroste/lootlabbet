# Lootlabbet – sannolikheten bakom packs och skins

En skolapp för åk 7–9 (matematik, med samhällskunskap): sannolikhet, procent och väntevärde bakom
lootlådor i det påhittade spelet Rymdrally. Ren HTML, CSS och JavaScript utan byggsteg och utan paket.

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

## Läroplanen (Lgr22)
- MA.7-9.4.1 Sannolikhet och metoder för att beräkna sannolikhet i olika situationer. Bedömningar av risker och chanser utifrån datorsimuleringar och statistiskt material.
- MA.7-9.4.3 Tabeller, diagram och grafer samt hur de tolkas och används för att beskriva resultat av egna och andras undersökningar, såväl med som utan digitala verktyg.
- MA.7-9.5.3 Procent och förändringsfaktor för att uttrycka förändring samt beräkningar med procent i vardagliga situationer och inom olika ämnesområden.
- MA.7-9.6.3 Enkla matematiska modeller och hur de kan användas i olika situationer.
- SH.7-9.2.1 Hur hushållens, företagens, bankernas och det offentligas ekonomi hänger samman. Orsaker till förändringar i samhällsekonomin och vilka effekter de kan få.

## Filer
`app.js` innehållet (stationer, uppgiftsgeneratorer, quizbank), `core.js` Skolappars motor (oförändrad),
`index.html` skärmarna, `style.css` utseendet. Alla tal räknas fram i `app.js` från samma konstanter.
Spelet, valutan och chanserna är påhittade exempel. Hjälp för den som spelar för mycket: stodlinjen.se.
