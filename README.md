# Eonwake 0.5.5

An offline, single-player strategy game. Begin with one Warrior on your capital. You control a 3×3 area and see one tile beyond it in every direction. Explore, grow cities, choose a research path and fight for control of planets and their orbits.

## Play

[Play Eonwake](https://c0rv0s.github.io/eonwake/) in a modern browser. To install it, choose **Install** in the browser menu or **Share → Add to Home Screen** in Safari on iPhone. Let the first online visit finish loading before playing offline. The main menu shows your version. The installed game checks for updates on launch, on return, on reconnect and every ten minutes while visible. A download during play takes effect at the main menu.

Your campaign saves locally. Keep playing in the same browser or installed app. Saves do not sync between devices, the website, and the native app. Private browsing and embedded previews can lose saves when closed.

For a standalone copy, open **Native/Eonwake.html**. It includes all the code, art and sound. Keep it in the same location for autosaves. The native Mac app has its own save in Application Support.

On macOS 14 or later, double-click **Install-Eonwake.command** to install and open the game in your Applications folder. **Build-and-Play.command** uses the included game and the installed Apple compiler to build a local app. It opens the browser edition if the compiler is unavailable. You can also open **Eonwake.xcodeproj** and run a shared scheme.

Choose **New game**, a mode, a tribe and world settings. Scroll the settings vertically and swipe any long row sideways. Changing the homeworld size adjusts the local rival limit. If you switch to a smaller map, the selection drops to the new maximum when needed. Confirming a replacement overwrites the current save. New games start on the ground in both eras.

| Homeworld size | Tiles | Local rivals |
| --- | ---: | ---: |
| Tiny | 10×10 | 1 |
| Small | 16×16 | 1–4 |
| Medium | 20×20 | 1–7 |
| Large | 24×24 | 1–10 |
| XLarge | 32×32 | 1–15 |
| Massive | 40×40 | 1–15 |

New maps usually leave four tiles between neighboring capitals and villages, giving each city room to grow two tiles in every direction. Terrain and nearby tribes vary the gaps. Two tribes can reach the same village. Existing campaigns keep their maps and players.

| Campaign | Systems | Planets | Tribes | Goal |
| --- | ---: | ---: | ---: | --- |
| Homeworld | 1 | 1 | 2–16 | Hold every city |
| Galaxy | 1–32 | Up to 64 | 2–100 | Control all inhabited systems |

A system is yours when you hold at least one city there and no rival has a city in the system. You can leave empty systems and planets unsettled. Losing your last city ends the game.

Choose your star count during Galaxy setup. A one-system Galaxy still has a second planet and orbital play. Black holes appear in galaxies with at least three systems. Older Frontier saves reopen as Galaxy with their original systems, links and orbits. Homeworld disables space travel and ends the research tree at Synthetic.

## Try the new systems

- **For an orbital battle**, choose Galaxy with six systems and Spaceflight. Open System, select your planet and choose Launch. Tap empty space to close the card. End the turn to ready your fleet. Select the ship, then tap anywhere in its shaded range to fly. Tap an enemy ship to attack. To send a group, choose **Select ships**, pick your ships, then tap **Jump to new system** and a destination.
- **For sorcery**, choose the Sylvans in the Dawn age. Inside your borders, harvest Wildlife for population or enchant it into a stag for 3 crowns. Either choice consumes the Wildlife. With Animal calls, enchanting costs 2 crowns if one of your troops is within two tiles. Spies and frozen units do not count.
- **For a naval campaign**, choose the Tidecallers on an Archipelago. Harvest any fish on a coastal tile in your territory, build a Harbor and move a ground unit onto it. Select Upgrade raft to see the three hulls. A locked hull links to the technology it needs.

## Read the board

Units slide between tiles facing down-left or down-right. Most reveal the eight neighboring tiles. Skywings, Drones, Needle wasps, Sprites, Spies and Scout ships see two tiles away. Rafts, Rammers and Battleships see one unless carrying a Spy. Explored tiles stay visible. Optics adds three steps to city scouting expeditions. Standing on a mountain gives two rings of sight. Radar adds two attack for aircraft and Scout ships. New units reveal the terrain around them immediately.

Ready units have a pale outline. Gray units have moved or waited. Footsteps show remaining movement over total movement. Even a short route spends the full move. Tap the selected unit’s portrait, name or stats to center the map on it.

Hold any visible enemy to preview damage on both sides, even after acting or beyond attack range. For distant targets, the preview assumes you move just into range and keep your current terrain bonuses. A skull means the unit will fall. Release to cancel. Tap a red target to attack.

Tap once to select a unit and again for the ground or city underneath it. Selecting a tile in your territory makes its city bounce. Only your cities show growth bars. The down arrow closes the panel. The turn arrow turns gold when no unit or fleet is waiting to move. You can end early. Open the menu to see the current turn.

Rivals take full turns in order. Each one plays on the board left by the previous player. The turn replay lasts at most 1.9 seconds. Scout expeditions take up to 1.45 seconds. Use Skip, Space or Escape to jump to the result. **Reduced motion** skips the animations.

Hold **End turn** to select the next unit with movement left. Tap to end the turn.

Watch for health gains, trade changes and temple points on the map. A gold star marks a unit ready for promotion. Tap a battle alert to jump to the action or tap the extra report count to see other events. Alerts clear on their own. **Empire → Chronicle** keeps the last 70 reports, even if you skip the replay. Auto-ordered units move together and you can issue your next order immediately.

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

An active city earns its level in crowns each turn. Capitals, Workshops and Gardens add one each. Harvesting fruit, fish or wildlife costs 2 crowns for 1 population. Harvesters gain an extra population. Grow a forest on an empty meadow with Foraging. With Forestry, chop a bare forest for 1 crown. Steel lets you burn one into wheat.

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

All eight neighbors count. Each city can have one of each processing building and one market. These buildings grow taller with each level. A rising chime signals an upgrade. Markets can exceed level eight.

Cities grow taller with each level. From the Modern age, each lineage has its own high-rises. Select a tile behind a city to see through the skyline.

A yellow line outlines the selected city’s working area. Green arrows beside your city names mark active trade with your original capital. Roads change from dirt to cobblestone in the Medieval age and pavement in the Industrial age.

Cities claim free tiles only. Capture transfers the entire territory intact. Flames mark a city under occupation.

Connect a city to your original capital by roads or friendly harbors on connected water. A harbor must touch a city or its road network. City borders alone do not connect it. Each harbor link spans at most five water moves. Ocean crossings require Navigation. Both cities gain 1 population per route, once per connected city. Disconnecting removes the bonus until the route is restored. A level-two sawmill and level-three forge give an adjacent market 5 crowns per turn. Removing a building adjusts nearby yields, and restores wheat or ore underneath. Lost population must be replaced before the city can grow again. Earned level rewards remain.

Research, construction, units and fleets spend the same crowns. Each additional city adds 25% of the base research price, rounded up. Prices stop rising at 12 cities. Galaxy starts with ten ages of eight discoveries each. Homeworld has eight ages. The research map remembers the last selection, position and zoom. Pan the connected web, tap an age to jump there or select **Fit all** to see every branch. Green indicates learned discoveries, gold indicates available choices, purple means you need more crowns, and gray indicates missing prerequisites. Select a locked discovery to follow its dependencies. Research stays open after a purchase.

Each of the 100 tribes has a lineage, a traditional bonus and a visual identity. Five lineages have eight more discoveries each. Select terrain to use the special actions.

| Lineage | Special path | Guardian |
| --- | --- | --- |
| Sporekin | Turn Sunfruit into nests, then hatch a swarm | Brood Queen |
| Sylvans | Shape forests and enchant animals | Grove Ancient |
| Tidecallers | Grow reefs, heal ships and raise islands | Leviathan |
| Ironclad | Consume crystals to grow cities and awaken golems | Forge Titan |
| Rimewalkers | Freeze water, open routes and thaw them again | Glacier Wyrm |

### Monuments

Track progress in **Empire → Monuments**. Once you meet a goal and learn its technology, the monument stays in your improvement list until you build it. Select a clear meadow or coast inside your borders. Each monument costs nothing and adds 3 population immediately. You can build it once per campaign. Removing it takes back the population and does not restore the build.

| Monument | Technology | Goal |
| --- | --- | --- |
| Crown Spire | Masonry | Own a level 5 city |
| Grand Exchange | Commerce | Connect 5 other cities to your original capital at once |
| Eternal Flame | Mysticism | Own a level 5 temple |
| Victory Arch | Steel | Defeat 10 enemy units, including fleets |
| Stillwater Bell | Diplomacy | Complete 5 consecutive peaceful turns after learning Diplomacy |
| Sun Granary | Irrigation | Own 6 farms |
| Star Compass | Optics | Explore 3 ancient vaults |

Attacking, taking a rival city, breaking a treaty, using an offensive power, raiding or running a hostile mission resets the peace streak. Counterattacks and automatic defenses count toward Victory Arch and preserve the streak.

## Battles and espionage

Riding unlocks roads on friendly or neutral land for 2 crowns per tile. Mountains cannot carry roads, even with Mining. Cities connect automatically. Each step along roads costs half a movement point for all units, including Giants. The first step into an enemy road or city gets the discount. Use a final half-step to leave the road even on unpaved enemy land. A Warrior starting in a city can move onto an adjacent friendly road and then into any legal neighboring tile. Masonry lets you span one water tile with a bridge for 5 crowns.

Movement dots end when you reach a tile beside a visible enemy force. This applies on roads too. Spies and flying units can slip through. A shield around the health number indicates a defensive bonus. After a kill, melee attackers advance if the tile is passable. A Horseman gets one escape move after striking. A Knight can attack again after each kill until a defender survives or there are no adjacent targets.

Most units can move and attack on the same turn. Surviving enemies in range can counterattack. Guards stop cavalry, cavalry hunts archers and siege units, archers punish line troops, and line troops break guards. All super units except the Brood Queen are Slow. They must stay still to attack, as do Catapults, Bombards and Battleships. Artillery can move and fire in the same turn. Units that rest without moving recover health. A third ground kill makes a regular unit eligible for a one-time **Veteran** promotion on its next turn. Select the unit and tap Veteran to fully heal and add 5 maximum health. The promotion is free even after moving or attacking. A red and gold pennant marks veterans on land. Kills at sea never count, and a passenger must disembark to promote. Giants, lineage guardians, aircraft, Spies and Mindbenders cannot promote.

Mysticism unlocks the Mindbender. Stay still to convert an adjacent enemy. Both units finish their turn. Logistics allows disbanding a unit for half its recruitment and current hull cost, rounded down.

Light blue Coast tiles touch land, including diagonally. Only Coast tiles support new Harbors. Ships and rafts need Navigation (Optics and Shipwrights) to enter dark blue Ocean tiles. Ground units must enter a friendly, active Harbor to embark. Boarding and landing end movement. A fresh raft is unarmed. Upgrading a raft readies its new hull to move immediately. Landing restores the original passenger with its experience and proportionate damage. The ship is left behind.

| Hull | Requires | Crowns | Role |
| --- | --- | ---: | --- |
| Scout ship | Seamanship | 5 | Fast, ranged and strong against Rammers |
| Rammer | Shipwrights | 8 | Close combat and a bonus against Battleships |
| Battleship | Shipyards | 15 | Heavy armor and long range against Scouts. Stay still to fire. Deals 3 damage to other enemies adjacent to the target |

Research Espionage and train a Spy. An enemy sees a hidden spy only by trying to end a move on its square. Move next to a rival city and tap it to raid, even if a defender is inside. This consumes the Spy, steals up to 18 crowns (24 with Signals) and raises up to two dissidents on free land. Cyber Warfare allows one operation per target city each turn. Theft starts free, intercepting maps costs 4, sabotage and raising dissidents cost 8, and jamming defenders costs 12. Each mission adds 4 crowns to later fees empire-wide until next turn. Intercept maps reveals five rings. Jamming freezes troops in and beside the city for one turn. Encryption blocks remote missions.

When you meet a tribe, a pop-up shows its portrait, name and your reward. First contact pays 3 crowns plus 1 for every full 25% the rival leads you by in city points, up to 12 crowns. Meeting a tribe with twice your score earns 7 crowns. Seeing the same tribe again on another world pays nothing.

After researching Diplomacy, open **Empire → Rivals**. A peace treaty prevents attacks and captures for both players. You can change it once per turn. An embassy costs 8 crowns and earns 2 per turn, or 4 during peace. Radio and Star commerce increase embassy income.

## Planet and orbit

Zoom out from a planet to its system. Pause briefly, then zoom out again to the galaxy. Zoom in over a known system or surveyed planet to return. Each gesture changes one layer. A Galaxy campaign starting in Spaceflight gives every tribe a base treasury of 100 crowns. Launching surveys the system. New ships act next turn. The chart shows randomized links. Some destinations require several hops. Jumps take one or more turns based on distance. Warp drives double travel speed and allow direct jumps. Ships in transit cannot fight. Each has its own reserved sector at the destination.

Spaceflight grants 3 fuel. Each planet with at least one of your active cities produces 1 fuel per turn. A jump spends 1 fuel per ship per turn of travel, paid on departure. A mixed group travels at the speed of the slowest ship. Flying within a system is free.

A star has one to three playable planets. Some entire systems are uninhabited. Black holes have no planets or construction sites. Enter one with a fleet to reveal the Quantum age. Surveying the system from afar is insufficient. Phase drives double interstellar speed and add one sector of local movement. Entanglement adds eight fleet attack. Paradox infantry unlocks stronger troops for training and orbital landings. The Tesseract reduces every jump to a single turn.

| Site | Order | Effect |
| --- | --- | --- |
| Star | Build a Dyson sphere for 14 crowns | Gain 3 fuel per turn and fly one extra sector here |
| Entry gate | Build a bastion for 18 crowns | Each arriving hostile ship takes 8 damage |
| Barren planet | Build a mine for 12 crowns | Earn 3 crowns and 2 fuel each turn |
| Unsettled playable planet | Use a ready ship in orbit and 12 crowns | Earn 3 crowns and 2 fuel each turn until settlement |
| Asteroid | Strip mine within one sector | Gain 4 fuel, repair up to 10 HP and save 8 crowns on the next local launch. Deposits run out |
| Ancient megastructure | Approach the structure, then spend a full turn salvaging | Collect 24 crowns once |

Use a local city or a ready fleet to construct a station. Select a fleet, tap a site, then choose Approach. Once in position, your fleet can capture the station or work the site.

### Fleets

In System, choose **Select ships**. The focused ship starts selected if it can jump. Tap ships on the map or in the list to toggle them, or choose **Select all**. Choose **Jump to new system** and tap a highlighted star to send the group immediately. For one ship, use **Jump** on its card.

On the galaxy map, select a source and destination, then tap **Send 1 fleet** repeatedly. The chart stays in place and queues the next ready ship from the same source.

Tap a numbered fleet marker to spread out the ships around a planet. Select a ship to see its flight range. Tap the ship portrait to zoom in or fit the system. Tap any open spot in range to move there, or select a planet and choose **Approach** or **Enter orbit**. Reaching an enemy ship’s patrol area or a defense ends flight. You still have one action. Attack from two sectors away to avoid close-range return fire. An adjacent enemy blocks landings.

Planets orbit the star at different speeds. A ship in one of the six sectors around a planet travels with it at the end of each turn. The following values are for new ships before technologies and discounts.

| Ship | Crowns | Hull | Attack | Sectors | Strike | Specialty |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Swift lander | 45 | 20 | 6 | 11 | — | Faster jumps and a two-thirds chance of evading drones and lances |
| Star cruiser | 100 | 48 | 16 | 7 | 16 | Can strike or deploy a troop |
| Hexeract | 200 | 96 | 32 | 9 | 32 | Six-dimensional ship unlocked by Folded armor. Absorbs 4 extra duel damage and jumps to any system in one turn |

### Surface operations

With ready ships in orbit, select **Strike** or **Land** on the surface. Tap successive targets to issue orders without changing views. The counters show the ships eligible for each action. Each ship can carry out one order. Switch modes whenever you like or tap **Done**.

- **Land** on a green marker to deploy one troop. The ship stays in orbit. Capture a village or city to gain territory. Reload for 8 crowns at a friendly planet. Star gates allow reloading anywhere.
- **Strike** a red target to damage a ground unit or interrupt a city for two turns. Nova beam increases damage by 50%.
- **Defend** with orbital drones, Sky lances and Aegis shields. Each city’s drones automatically fire for 4 damage once per turn, on entry or at an enemy still in orbit. Fire a lance for 8 damage against one ship up to one sector beyond the ring. Force fields unlock the shield, which halves strike damage to friendly troops inside the city’s borders and cuts city disruption to one turn. A disrupted city loses its defenses until it recovers. Capturing it transfers the defenses.

## Controls

Drag to pan. Pinch or use the mouse wheel to zoom. The campaign menu has map centering, territory highlighting, settings and undo. Undo covers the last twelve orders of the current turn. Empire lists cities, rivals, events, budget and automatic ground orders.

In Settings, **Sound effects** and **Music** work independently. Effects start on. Footsteps, rustling forests, water, combat and spacecraft each have distinct sounds. Music starts off. The menu has no music. When music is enabled, a short phrase plays when you start a campaign or enter a new age. First contact plays a short greeting for each lineage. There is no music loop.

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
- Game/sectors.mjs defines the hidden hex grid and planetary motion. Game/orbit.mjs handles flight, fuel, cargo, surface orders and strategic decisions. Game/system.mjs renders the system and its orders. Game/cosmos.mjs draws stars, nebulae and jumps. Game/stations.mjs draws orbital structures.
- Game/art.mjs, Game/icons.mjs and Game/sound.mjs provide the board, interface art and sound.
- Game/miniatures.mjs, Game/creatures.mjs and Game/vehicles.mjs draw the units.
- Game/ui.mjs, Game/game.css and Game/system.css manage the menus and controls. Tools/bundle.mjs packages the offline game.
- Tests covers the rules, user interface, saves and multi-turn simulations.

The tribe picker was checked across all 100 tribes at desktop and phone widths. The browser edition was playtested for movement and capture. The native iOS target and balance over complete 100-tribe campaigns need additional playtesting.
