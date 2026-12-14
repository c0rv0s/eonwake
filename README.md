# Eonwake 0.3.0

An offline, single-player strategy game. Begin with one Warrior on your capital. You control a 3×3 area and see one tile beyond it in every direction. Explore, grow cities, choose a research path and fight for control of planets and their orbits.

## Play

[Play Eonwake](https://c0rv0s.github.io/eonwake/) in a modern browser. To install it, choose **Install** in the browser menu or **Share → Add to Home Screen** in Safari on iPhone. Let the first online visit finish loading before playing offline. The main menu shows your version. The installed game checks for updates on launch, on return, on reconnect and every ten minutes while visible. A download during play takes effect at the main menu.

Your campaign saves locally. Keep playing in the same browser or installed app. Saves do not sync between devices, the website, and the native app. Private browsing and embedded previews can lose saves when closed.

For a standalone copy, open **Native/Eonwake.html**. It includes all the code, art and sound. Keep it in the same location for autosaves. The native Mac app has its own save in Application Support.

On macOS 14 or later, double-click **Install-Eonwake.command** to install and open the game in your Applications folder. **Build-and-Play.command** uses the included game and the installed Apple compiler to build a local app. It opens the browser edition if the compiler is unavailable. You can also open **Eonwake.xcodeproj** and run a shared scheme.

Choose **New game**, a mode, a tribe and world settings. Scroll the settings vertically and swipe any long row sideways. Each homeworld supports 1–15 local rivals. Tiny (10×10), Small (16×16), Medium (20×20), Large (24×24), XLarge (32×32) and Massive (40×40) retain their original dimensions. On Tiny with 9 or more rivals, some rival capitals start along the board edge. At 15 rivals, every square belongs to a starting territory. Confirming a replacement overwrites the current save. New games start on the ground in both eras.

| Campaign | Systems | Planets | Tribes | Goal |
| --- | ---: | ---: | ---: | --- |
| Homeworld | 1 | 1 | 2–16 | Hold every city |
| Frontier | 6 | 12 | 16–24 | Control all inhabited systems |
| Galaxy | 32 | 64 | 100 | Control all inhabited systems |

A system is yours when you hold at least one city there and no rival has a city in the system. You can leave empty systems and planets unsettled. Losing your last city ends the game.

Earlier saves keep their original planets and orbits. Each point of saved insight becomes one crown on import. Start a fresh Frontier or Galaxy campaign for the new mix of inhabited worlds, empty systems and black holes.

## Try the new systems

- **For an orbital battle**, choose Frontier and Spaceflight. Open System, select your planet and choose Launch. Tap empty space to close the card. End the turn to ready your fleet. Tap your ship, then a lit point to fly or an enemy ship to attack. Select Galaxy and a linked star to jump.
- **For sorcery**, choose the Sylvans in the Dawn age. Select Wildlife near your capital and enchant it into a stag. The starred branch in Research lets you grow woodland, learn new spells and unlock Sprites.
- **For a naval campaign**, choose the Tidecallers on an Archipelago. Harvest any fish on a coastal tile in your territory, build a Harbor and move a ground unit onto it. Select Upgrade raft to see the three hulls. A locked hull links to the technology it needs.

## Read the board

Units slide between tiles facing down-left or down-right. Most reveal the eight neighboring tiles. Skywings, Drones, Needle wasps, Sprites and Scout ships see two tiles away. Rafts, Rammers and Battleships see one. Explored tiles stay visible. Optics adds three steps to city scouting expeditions. Standing on a mountain gives two rings of sight. Radar adds two attack for aircraft and Scout ships. New units reveal the terrain around them immediately.

Ready units have a pale outline. Gray units have moved or waited. A moved unit can still attack a red target if its class allows it. Hold a target to see damage on each side. A skull means the unit will fall. Release without attacking, or tap to strike.

Tap once to select a unit and again for the ground or city underneath it. Selecting a tile in your territory makes its city bounce. Only your cities show growth bars. The down arrow closes the panel. The turn arrow turns gold when no unit or fleet is waiting to move. You can end early. Open the menu to see the current turn.

Rivals take full turns in order. Each one plays on the board left by the previous player. Watch visible actions one at a time, or use the skip button, Space or Escape to jump to the result. Scouts reveal the map one step at a time. **Reduced motion** skips these animations.

## Grow a civilization

Select the Warrior, then a glowing dot to explore. Move a ground unit onto a village or enemy city. On your next turn, select the occupying unit and choose Capture. This spends the whole turn. An empty city can train a unit.

Move onto a vault, then spend the next turn exploring it. You might find a scouting expedition, a Swordsman, 10 crowns or a free technology. If the reward is unavailable, you get 10 crowns. Undoing the order or reloading a save keeps the same roll.

A soft outline marks usable resources even when you have zero crowns. Mines require Mining and a mountain with a Crystal deposit. Tapping fog or empty terrain clears your selection. A vacant tile can still offer researched buildings or tribal abilities. Harvest resources and build improvements inside your border to gain population. Cities generate crowns. Each level offers a choice.

| New level | First option | Second option |
| --- | --- | --- |
| 2 | Workshop gives one crown per turn | A scouting expedition travels up to 15 steps, plus one for Pathfinders and three for Optics |
| 3 | Treasury pays five crowns | Walls give three defense to guards and line troops in town |
| 4 | Three population | Claim free tiles in the second ring |
| 5 and higher | Garden gives one crown per turn and 250 points | Giant or a lineage guardian |

An active city earns its level in crowns each turn. Capitals, Workshops and Gardens add one each. Harvesting fruit, fish or wildlife costs 2 crowns for 1 population. Harvesters gain an extra population. Grow a forest on an empty meadow with Foraging. Steel lets you burn a bare forest into wheat.

| Improvement | Where to build | Yield |
| --- | --- | --- |
| Farm | Wheat field | 2 population |
| Lumber mill | Forest | 1 population |
| Mine | Crystal on a mountain | 2 population |
| Windmill or sawmill | Meadow beside farms or lumber mills respectively | 1 population per matching neighbor |
| Forge | Meadow beside mines | 2 population per mine |
| Shipyard, factory or university | Meadow beside harbors, forges or sawmills, or academies respectively | 2 population per matching neighbor |
| Market | Meadow beside processing buildings | 1 crown per adjacent processing level each turn |
| Temple | Meadow, mountain, forest or ocean | Costs 20 crowns, grants 1 population and 100 points, then gains 100 points every 3 active turns up to 500 |

All eight neighbors count. A level-two sawmill and level-three forge give an adjacent market 5 crowns per turn. Removing a building adjusts nearby yields, and restores wheat or ore underneath. Lost population must be replaced before the city can grow again. Earned level rewards remain.

Research, construction, units and fleets spend the same crowns. Each additional city adds 25% of the base research price, rounded up. Prices stop rising at 12 cities. Research has eight discoveries in each of ten ages, from Dawn to Interstellar. Pan the connected web, tap an age to jump there or select **Fit all** to see every branch. Green indicates learned discoveries, gold indicates available choices, purple means you need more crowns, and gray indicates missing prerequisites. Select a locked discovery to follow its dependencies. Research stays open after a purchase.

Each of the 100 tribes has a lineage, a traditional bonus and a visual identity. Five lineages have eight more discoveries each. Select terrain to use the special actions.

| Lineage | Special path | Guardian |
| --- | --- | --- |
| Sporekin | Turn Sunfruit into nests, then hatch a swarm | Brood Queen |
| Sylvans | Shape forests and enchant animals | Grove Ancient |
| Tidecallers | Grow reefs, heal ships and raise islands | Leviathan |
| Ironclad | Consume crystals to grow cities and awaken golems | Forge Titan |
| Rimewalkers | Freeze water, open routes and thaw them again | Glacier Wyrm |

## Battles and espionage

Riding unlocks roads on friendly or neutral land for 2 crowns per tile. Cities connect automatically. Each step between connected tiles costs half a movement point. The bonus stops at enemy borders. Masonry lets you span one water tile with a bridge for 5 crowns.

A shield around the health number indicates a defensive bonus. After a kill, melee attackers advance if the tile is passable. A Horseman gets one escape move after striking. A Knight can attack again after each kill until a defender survives or there are no adjacent targets.

Most units can move and attack on the same turn. Surviving enemies in range can counterattack. Guards stop cavalry, cavalry hunts archers and siege units, archers punish line troops, and line troops break guards. Siege units must stay still to fire. Units that rest without moving recover health. Every two kills promote a veteran.

Ground units must enter a friendly, active Harbor to embark. Boarding and landing end movement. A fresh raft is unarmed. An upgrade uses the rest of the turn. Landing restores the original passenger with its experience and proportionate damage. The ship is left behind.

| Hull | Requires | Crowns | Role |
| --- | --- | ---: | --- |
| Scout ship | Seamanship | 5 | Fast, ranged and strong against Rammers |
| Rammer | Shipwrights | 8 | Close combat and a bonus against Battleships |
| Battleship | Shipyards | 15 | Heavy armor and long range against Scouts. Stay still to fire |

Research Espionage and train a Spy. An enemy sees a hidden spy only by trying to end a move on its square. Move next to a rival city and tap it to raid, even if a defender is inside. This consumes the Spy, steals up to 18 crowns (24 with Signals) and raises up to two dissidents on free land. Cyber Warfare lets you choose sabotage, theft or an uprising in a discovered rival city from anywhere. Encryption blocks remote missions.

After researching Diplomacy, open **Empire → Rivals**. A peace treaty prevents attacks and captures for both players. You can change it once per turn. An embassy costs 8 crowns and earns 2 per turn, or 4 during peace. Radio and Star commerce increase embassy income.

## Planet and orbit

Zoom out from a planet to its system. Pause briefly, then zoom out again to the galaxy. Zoom in over a known system or surveyed planet to return. Each gesture changes one layer. Launching surveys the system. Launches and jumps use the turn.

A star has one to three playable planets. Some entire systems are uninhabited. Black holes have no planets or construction sites, but fleets can jump through them and intercept rivals.

| Site | Order | Effect |
| --- | --- | --- |
| Star | Build a solar array for 14 crowns | Your fleets can fly one extra link per turn here |
| Entry gate | Build a bastion for 18 crowns | Each arriving hostile ship takes 8 damage |
| Barren planet | Build a mine for 12 crowns | Earn 3 crowns each turn |
| Unsettled playable planet | Use a ready ship in orbit and 12 crowns | Earn 3 crowns each turn until settlement |
| Asteroid | Strip mine within one link | Repair up to 10 HP and save 8 crowns on the next local launch. Deposits run out |
| Ancient megastructure | Approach the structure, then spend a full turn salvaging | Collect 24 crowns once |

Use a local city or a ready fleet to construct a station. Select a fleet, tap a site, then choose Approach. Once in position, your fleet can capture the station or work the site.

A ready fleet can normally fly up to two links, then take one action. Entering a space beside an enemy ends movement. Attack from two links away to avoid close-range return fire. An adjacent rival blocks landings.

- **Land** from the target planet’s ring. Choose a green point for one cohort. On a new planet this establishes a base. The fleet stays in orbit. Each ship carries one cohort and can reload for eight crowns at a friendly planet. Star gates allow reloading anywhere.
- **Strike** from the planet’s ring. Choose a red marker to deal eight damage to a ground unit or interrupt a city for one turn.
- **Defend** a city or base with orbital drones and Sky lances. Drones automatically hit nearby enemies for four damage. Sky lances target one ship for eight damage and reach one link beyond the ring. Capturing a city transfers its defenses. Disrupting it silences them.

## Controls

Drag to pan. Pinch or use the mouse wheel to zoom. The campaign menu has map centering, territory highlighting, settings and undo. Undo covers the last twelve orders of the current turn. Empire lists cities, rivals, events, budget and automatic ground orders. Music starts off.

| Key | Action |
| --- | --- |
| N | Next ready unit or fleet |
| Return | End turn |
| R | Research |
| O | System or surface |
| G | Galaxy or surface |
| E | Empire |
| Z | Undo |
| Escape | Deselect, cancel or open the menu |
| + / − | Zoom |

## Development

Node 22 or later is sufficient. No package installation is needed. Rebuild after source edits so both Apple targets and the browser use the new bundle.

```sh
npm run build
npm test
npm run balance
```

On macOS, `npm run mac` rebuilds and signs the local app for the current machine. Both Apple targets host the same game in SwiftUI and WebKit. The browser and native editions use one independent save slot apiece. Version 2 saves retain discovery IDs and pending choices. Older fleets receive orbital positions and embarked troops receive rafts.

The build generates **Native/Eonwake.html** and the installable edition in **docs/**. GitHub Pages serves that directory from the main branch. Commit the regenerated files together. The service worker versions its offline cache from the contents of the game, manifest, icons and worker. Use HTTPS or localhost to test installation.

- Game/economy.mjs calculates improvement yields and terrain actions. Game/diplomacy.mjs handles treaties and embassies. Tools/balance.mjs compares full-health matchups on level terrain against the damage preview.
- Game/engine.mjs handles generation, growth, recruitment, movement, combat, turn resolution and the computer players.
- Game/playback.mjs records visible orders for turn playback and builds scouting routes from the survey results.
- Game/content.mjs defines tribes, troops, technology and costs. Game/cultures.mjs and Game/espionage.mjs define lineage powers and covert missions.
- Game/orbit.mjs implements fleet positions, cargo, surface interaction and strategic decisions. Game/system.mjs renders the system and its orders.
- Game/art.mjs, Game/miniatures.mjs, Game/icons.mjs and Game/sound.mjs provide the isometric models, interface art and sound.
- Game/ui.mjs, Game/game.css and Game/system.css manage the menus and controls. Tools/bundle.mjs packages the offline game.
- Tests covers the rules, user interface, saves and multi-turn simulations.

The tribe picker was checked across all 100 tribes at desktop and phone widths. The browser edition was playtested for movement and capture. The native iOS target and balance over complete 100-tribe campaigns need additional playtesting.
