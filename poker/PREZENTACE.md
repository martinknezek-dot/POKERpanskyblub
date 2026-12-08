# Panský klub — Pokerová liga
## Prezentace webové aplikace pro hráče

---

## 1. 🎯 Úvod & Hlavní myšlenka

Tohle není univerzální pokerový timer z internetu.  
**Panský klub** je webová aplikace ušitá přesně na míru naší firemní ligy — od měsíční tabulky přes živý turnaj až po jackpot a hlasování o příštím pokeru.

**Co přináší:**

- jeden společný online prostor pro všechny hráče (mobil i notebook),
- živá data — kdo je ve hře, kolik zbývá žetonů, kdo vyhrál jackpot,
- přehlednou sezonní tabulku a historii,
- jednoduché hlasování o termínu a místě,
- administraci turnaje bez Excelu a WhatsApp chaosu.

Aplikace běží na adrese **https://pansky-klub.netlify.app** — stačí otevřít v prohlížeči, nic se neinstaluje.

---

## 2. 📊 Živá tabulka & Dashboard

Záložka **Přehled & Tabulka** je domovská stránka ligy.

### Příští poker
Nahoře vidíte, **kdy a kde** se hraje příští turnaj — včetně adresy (odkaz na Mapy.cz), telefonu a webu restaurace.  
Pokud admin změní plán oproti výsledku hlasování, objeví se výrazné upozornění **„!POZOR ZMĚNA!“**.

### Celkové pořadí
Hlavní tabulka sezóny:

| Co vidíte | Proč to dává smysl |
| --- | --- |
| **Měsíční sloupce** (Led, Úno, …) | Body z každého turnaje |
| **★ Double** | Zdvojnásobené body, když je turnaj vyhlášen jako Double |
| **● Živý turnaj** | Body se aktualizují už během probíhající hry |
| **Celkem** | Součet nejlepších výsledků (pravidlo nejlepších 10 z 12) |
| **Ztráta** | Kolik bodů chybí na lídra |

**Na mobilu** zůstávají sloupce **#** a **Hráč** „přilepené“ vlevo — při scrollování doprava neztratíte, kdo je kdo.

### Výherci posledního turnaje
Rychlý pohled na 1.–3. místo (včetně Kč) a na to, kdo trefil jackpot.

---

## 3. 🏆 Síň slávy & Archiv

Záložka **Síň slávy** je paměť ligy — ne jen aktuální sezóna.

### Top 3 hráči minulých sezón
Medailisté ukončených sezón (🥇🥈🥉) s bodovým ziskem.

### Historické jackpoty
Kdo kdy vyhrál jackpot, jakou kombinací (poker / postupka v barvě) a za kolik Kč.

### Archivované celkové pořadí
Kompletní tabulka bodů z minulých sezón:

- výběr sezóny v rozbalovacím menu,
- možnost **Celkový přehled (All-Time)**,
- stejný styl tabulky jako na Přehledu (včetně mobilního „přilepení“ jmen).

---

## 4. 📈 Pokročilé statistiky

Záložka **Statistiky** ukazuje, jak si každý hráč vede — nejen „kolik má bodů“.

### Přepínač rozsahu
Hned pod nadpisem:

- **Aktuální sezóna** — jen letošní turnaje (výchozí),
- **Všechny hry** — historie napříč sezónami.

### Co metriky znamenají (lidsky)

| Zkratka | Význam |
| --- | --- |
| **Hry** | Kolik turnajů jste odehráli |
| **ITM %** | Jak často jste „v penězích“ |
| **FT %** | Jak často jste skončili v top 4 |
| **Ø Pozice / Ø Body** | Průměrné umístění a bodový zisk |
| **Čistý zisk** | Výhry minus vstupy a re-buye |
| **ROI %** | Návratnost investice |
| **Re-buy** | Kolik průměrně dorovnáváte |
| **Bubble** | Kolikrát jste vypadli těsně pod placenými |
| **Conv %** | Kolik top-4 finishů končí výhrou |
| **Forma** | Průměr pozice za posledních 5 her |

> Nezaplacené vstupy (DF) se do statistik nepočítají — čísla zůstávají férová.

---

## 5. 💰 Jackpotový systém

Jackpot je společný „bonusový bank“ ligy — a aplikace ho hlídá za vás.

### Jak to funguje
- Každý hráč může přiřadit jackpotový příspěvek k turnaji.
- Bank se skládá z **přenosu z minulých turnajů** + **nových příspěvků**.
- Při výhře se ukládá záznam do historie (Síň slávy).

### Výhry podle kombinace
- **Postupka v barvě** → 100 % jackpotového banku  
- **Poker (kare)** → 50 % jackpotového banku  

### Co vidíte v praxi
- aktuální jackpot na Administraci i ve Statistikách,
- kdo jackpot trefil v posledním turnaji,
- kompletní historii jackpotů v Síni slávy.

Při startu nové sezóny jackpot **nezmizí** — přenos zůstává.

---

## 6. ⚙️ Správa & Administrace

Záložka **Administrace** je „řídicí pult“ večera. Hráči tu mohou sami hlásit vstupy a jackpoty; citlivé akce jsou chráněné **Admin PINem**.

### Pro všechny hráče (během turnaje)
- zaškrtnout **Vstup** / **Jackpot**,
- nastavit **Re-buy**,
- označit **Poker** / **Postupka**,
- **Vyřadit** hráče (nebo korunovat vítěze),
- sledovat bank, jackpot a rozdělení výher 1.–3.

### Pro admina
- **Spustit turnaj** (včetně Double),
- **Ukončit a uložit** / zrušit turnaj,
- **Začít novou sezónu** (Top 3 do Síně slávy, jackpot zůstává),
- správa hráčů a osobních odkazů na hlasování,
- finální detaily příštího pokeru,
- zálohy a obnova stavu.

### Hlasování o příštím pokeru
Každý hráč dostane **osobní odkaz**. Hlasuje se o:

- **termínech** (Ano / Možná / Ne),
- **místě** (stačí alespoň jeden hlas).

Po uzavření hlasování se výsledek objeví na Přehledu — a admin může případně upravit finální plán.

### Živý turnaj
Záložka **Živý turnaj** ukazuje:

- odpočet blindů (start / pauza / další level),
- průměrný stack a žetony ve hře,
- kdo je **Ve hře** a kdo **Vyřazen**,
- strukturu blindů a startovní stack žetonů.

---

## Shrnutí pro hráče

| Potřebujete… | Jděte sem |
| --- | --- |
| Kde se hraje a kdo vede tabulku | **Přehled & Tabulka** |
| Sledovat běžící turnaj | **Živý turnaj** |
| Porovnat formu a zisky | **Statistiky** |
| Vidět minulé sezóny a jackpoty | **Síň slávy** |
| Hlasovat o termínu / restauraci | **Hlasování** (osobní odkaz) |
| Hlásit vstup, re-buy, vyřazení | **Administrace** |

---

**Panský klub** — jedna liga, jedna aplikace, jeden přehled.  
Těšíme se na další turnaj. 🃏
