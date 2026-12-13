# Eonwake 0.2.5

An offline, single-player strategy game. Begin with one Warrior on your capital. You control a 3×3 area and see one tile beyond it in every direction. Explore, grow cities, choose a research path and fight for control of planets and their orbits.

## Play

[Play Eonwake](https://c0rv0s.github.io/eonwake/) in a modern browser. To install it, choose **Install** in the browser menu or **Share → Add to Home Screen** in Safari on iPhone. Let the first online visit finish loading before playing offline.

Your campaign saves locally. Keep playing in the same browser or installed app. Saves do not sync between devices, the website, and the native app. Private browsing and embedded previews can lose saves when closed.

For a standalone copy, open **Native/Eonwake.html**. It includes all the code, art and sound. Keep it in the same location for autosaves. The native Mac app has its own save in Application Support.

On a Mac running macOS 14 or later, **Build-and-Play.command** uses the included game and the installed Apple compiler to build a local app. It opens the browser edition if the compiler is unavailable. You can also open **Eonwake.xcodeproj** and run a shared scheme.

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

Units slide between tiles facing down-left or down-right. Most reveal the eight neighboring tiles. Skywings, Drones, Needle wasps, Sprites and Scout ships see two tiles away. Rafts, Rammers and Battleships see one. Explored tiles stay visible. Optics adds three steps to city scouting expeditions. Radar lets aircraft and Scout ships detect spies two tiles away.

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

Research, construction, units and fleets spend the same crowns. Research has eight discoveries in each of ten ages, from Dawn to Interstellar. Green indicates learned discoveries, gold indicates available choices, purple means you need more crowns, and gray indicates missing prerequisites. Select a locked discovery to follow its dependencies. Research stays open after a purchase.

Each of the 100 tribes has a lineage, a traditional bonus and a visual identity. Five lineages have eight more discoveries each. Select terrain to use the special actions.

| Lineage | Special path | Guardian |
| --- | --- | --- |
| Sporekin | Turn Sunfruit into nests, then hatch a swarm | Brood Queen |
| Sylvans | Shape forests and enchant animals | Grove Ancient |
| Tidecallers | Grow reefs, heal ships and raise islands | Leviathan |
| Ironclad | Consume crystals to grow cities and awaken golems | Forge Titan |
| Rimewalkers | Freeze water, open routes and thaw them again | Glacier Wyrm |

## Battles and espionage

Most units can move and attack on the same turn. Surviving enemies in range can counterattack. Guards stop cavalry, cavalry hunts archers and siege units, archers punish line troops, and line troops break guards. Siege units must stay still to fire. Units that rest without moving recover health. Every two kills promote a veteran.

Ground units must enter a friendly, active Harbor to embark. Boarding and landing end movement. A fresh raft is unarmed. An upgrade uses the rest of the turn. Landing restores the original passenger with its experience and proportionate damage. The ship is left behind.

| Hull | Requires | Crowns | Role |
| --- | --- | ---: | --- |
| Scout ship | Seamanship | 5 | Fast, ranged and strong against Rammers |
| Rammer | Shipwrights | 8 | Close combat and a bonus against Battleships |
| Battleship | Shipyards | 15 | Heavy armor and long range against Scouts. Stay still to fire |

Research Espionage and train a Spy. Move next to a rival city, then choose Infiltrate to disrupt the city, steal crowns or raise dissidents. A Spy is hidden on land until detected by an adjacent Scout ship, nearby Watchtowers, direct contact or a mission. Cyber Warfare unlocks the same operations from Empire against discovered enemy cities, even on other worlds. Encryption blocks remote access. Spies can still act in person.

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
```

On macOS, `npm run mac` rebuilds and signs the local app for the current machine. Both Apple targets host the same game in SwiftUI and WebKit. The browser and native editions use one independent save slot apiece. Version 2 saves retain discovery IDs and pending choices. Older fleets receive orbital positions and embarked troops receive rafts.

The build generates **Native/Eonwake.html** and the installable edition in **docs/**. GitHub Pages serves that directory from the main branch. Commit the regenerated files together. The service worker versions its offline cache from the contents of the game, manifest, icons and worker. Use HTTPS or localhost to test installation.

- Game/engine.mjs handles generation, growth, recruitment, movement, combat, turn resolution and the computer players.
- Game/playback.mjs records visible orders for turn playback and builds scouting routes from the survey results.
- Game/content.mjs defines tribes, troops, technology and costs. Game/cultures.mjs and Game/espionage.mjs define lineage powers and covert missions.
- Game/orbit.mjs implements fleet positions, cargo, surface interaction and strategic decisions. Game/system.mjs renders the system and its orders.
- Game/art.mjs, Game/miniatures.mjs, Game/icons.mjs and Game/sound.mjs provide the isometric models, interface art and sound.
- Game/ui.mjs, Game/game.css and Game/system.css manage the menus and controls. Tools/bundle.mjs packages the offline game.
- Tests covers the rules, user interface, saves and multi-turn simulations.

The tribe picker was checked across all 100 tribes at desktop and phone widths. The browser edition was playtested for movement and capture. The native iOS target and balance over complete 100-tribe campaigns need additional playtesting.
