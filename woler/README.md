# WOLER — Five weeks. One debt.

A 2D top-down open-city game made with **HTML, CSS, JavaScript and Python**.
Team: Michiel, Hashmatullah, Majed, Max, Mathijs.

Your brother Sam owes the Kraaij brothers **€11,300**. They collect every **Sunday at 24:00**:
€600 → €1,200 → €2,000 → €3,000 → €4,500. Miss one payment and it's game over.
Pay all five and you see the ending. How you get the money is up to you: **work, gamble or steal**.

---

## How to start

**Option 1 (recommended): with the Python server** (save games + high-score list)

```bash
cd woler
python server.py          # opens http://localhost:8000 in your browser
```

Python 3.8 or newer is enough. No packages need to be installed.
Options: `python server.py --port 9000 --no-browser`

**Option 2: without Python.** Open `index.html` in Chrome, Edge or Firefox. Everything works, but your saves stay in the browser and there is no high-score list.

---

## Controls

| Key | Action |
|---|---|
| `W A S D` / arrow keys | Walk or drive |
| `Shift` | Run (uses stamina) |
| `E` / `Enter` | Interact: enter buildings, use objects, get in or out of your car, deliver parcels |
| `F` | Pickpocket the person next to you |
| `Space` | Handbrake (in the car), and also used in some mini-games |
| `Tab` / `P` | Phone: status, city map, items, help, settings, save |
| `M` | Open the map |
| `Esc` | Close a window |

On a touchscreen, an on-screen joystick and buttons appear.

---

## What's in the game (the backlog cards)

| Backlog card | Where it is |
|---|---|
| **Intro: starting campaign scene** | Animated story (`js/story.js`) showing the city, the phone call, the Kraaij brothers and the three choices |
| **Casino** | Grand Lion Casino (open 12:00–04:00): **Slots, Blackjack, European Roulette, Baccarat, Video Poker**, each with real rules, table limits and payouts (`js/casino.js`) |
| **Jobs** | **Cashier** (scan products, check ID for alcohol, give the right change), **Courier** (deliver 5 parcels across the city). Hours are 09:00–17:00, Monday to Saturday. If you don't finish the work, you don't get paid. If you leave during your shift, you lose that day's pay. Three no-shows and you're fired (`js/jobs.js`) |
| **Police** | Take the entrance exam (at least 7 of 10 correct). If you pass, you join the academy and start the same day. Police work is 24/7: go on duty at your locker and answer dispatch calls (chase shoplifters, direct traffic, noise complaints, patrols) |
| **Robbing** | Pickpocketing, plus **night heists** at FreshMart, Goud & Co and the Nationale Bank. You need tools from the hardware store. The mini-games are lockpicking, alarm wires (with a manual), a safe dial and a vault drill. Then you escape by car and stash the loot at home (`js/robbery.js`). The more you steal, the higher your suspicion and the easier you get caught |
| **Getting caught** | You lose the loot, your tools and a fine. A night in a cell means **1 day passes**, and the Kraaij brothers **double this week's payment** |
| **Playtime (1 day)** | Real clock with day and night. 1 real second = 3 game minutes, so a day takes about 8 minutes. You can sleep at home to skip ahead |
| **Quota (1 week)** | Weekly payment every Sunday at 24:00, shown in the HUD with a progress bar |
| **Finale: ending scene (after 5 weeks)** | Ending cinematic with 3 different endings (Honest / Gambler / Shadow), a game-over scene, stats and a high-score list |
| Multiplayer | Not included (marked "to be discussed" on the board) |

### Realism details
- **Traffic**: traffic lights with real cycles, zebra crossings with 🚶/✋ pedestrian signals, cars that brake for you, queue at red lights and turn right. If you step right in front of a car, you get hit: hospital, a €180 bill, 4 lost hours, and any fragile parcels you're carrying break.
- **Day and night**: the city gets dark, with street lamps, car headlights, glowing shop entrances and casino neon. Some days have rain.
- **Interiors** for every building: apartment, supermarket, hardware store, car dealer, police station with cells, hospital, casino, bank with vault, jeweler, parcel depot and diner.
- **Police AI** chases you through the streets using path-finding. Stay out of sight to lose them, or slip into a building when they can't see you.
- **Cars**: buy one of three cars at Van Dam Autos. Each has its own speed and strength. Crashes cause damage, and you can repair it at the dealer.
- **Bank**: money in the bank is safe from the police. The ATM has a daily limit of €500.
- **Dutch details**: cash is rounded to 5 cents, ID is required for alcohol (18+), 112, stroopwafels…

---

## Project structure

```
woler/
├── index.html        page + script order
├── server.py         Python server: static files + /api/save, /api/load, /api/scores
├── css/style.css     all UI styling (HUD, windows, casino tables, mini-games)
├── js/core.js        utilities, input, synthesised audio, game state, clock
├── js/world.js       city map, buildings, pre-rendered graphics
├── js/traffic.js     traffic lights, AI cars, pedestrians, car/person drawing
├── js/player.js      walking, driving, collisions, camera
├── js/police.js      wanted level, police pursuit (flow-field path finding), arrests
├── js/interiors.js   building interiors, furniture, NPCs
├── js/ui.js          HUD, toasts, windows, minimap, phone
├── js/casino.js      slots, blackjack, roulette, video poker, baccarat
├── js/jobs.js        cashier, courier, police exam & dispatch
├── js/robbery.js     pickpocketing, heists and their mini-games
├── js/story.js       title screen, intro, finale, game over
└── js/main.js        main loop, rendering, interactions, shops, saving
```

All graphics and sounds are generated in code, so there are no image or audio files to manage.
Saves go to `saves/` when you use the server.

## Tuning
Most numbers are at the top of the files and easy to change:
- weekly payments: `W.QUOTAS` in `js/core.js`
- game speed: `W.CLOCK_RATE` in `js/core.js`
- wages: `JOB_INFO` in `js/jobs.js`
- tool and car prices: `W.SHOP_ITEMS` / `W.CARS` in `js/core.js`
- police response times: `TARGETS` in `js/robbery.js`
