# Kickoff Rivals

The main game is one file: index.html, an original 11-a-side football game (three.js r128 is built in). It's made for phones and tablets first.

Backup: skywarden.html is the previous game, Skywarden, kept as is. To switch back, rename skywarden.html to index.html.

## Deadeye Protocol (/deadeye)
A fast online one-tap sniper arena at `/deadeye` (deadeye.html), built from `src-deadeye/` with `python3 src-deadeye/build.py`.
- Hold fire to scope (lower sensitivity), release to shoot; a quick tap is an inaccurate hip-fire. Slide, bunny-hop and jump pads.
- 12 weapons (bolt-action, marksman, exotic, sidearms and a knife), credits from matches, an Armory, mastery camos (Carbon Fiber, Gold, Neon Wireframe) and custom reticles.
- Modes: Free-for-All (first to 25), One in the Chamber, Team Sniper King of the Hill, and custom lobbies shared by link (`/deadeye?room=CODE`) with gravity, infinite ammo and weapon rules.
- Online play is peer-to-peer (PeerJS); the host runs the bots and relays the match. Quick Play joins or opens public lobbies.
- Same account as the other games. Progress saves to `profiles.deadeye`; leaderboards (global/friends, today/all time) use `dp_submit` and `dp_leaderboard` from `src-social/deadeye.sql`.
- Tablet first: move stick, drag-to-look, big fire button you can drag to fine-aim, dynamic resolution to keep the frame rate high.
- Kid friendly: no chat, no blood (KOs burst into cubes).
- Look: block-avatar players and bots, Quaternius gun models (CC0, `models/deadeye/guns.glb`) repainted in bold colours, blocky first-person arms, and a bevelled industrial map built in code (containers, catwalks, trims, soft contact shadows). Credits are on the in-game Credits screen and in `models/deadeye/CREDITS.txt`.
- Weapons (`src-deadeye/weapons.js`): 39 weapons in four slots. Primaries: snipers (scout, apex, rail, DMRs, crossbow, tesla, cannon), assault rifle, burst rifle, shotgun, minigun, RPG, grenade launcher, flamethrower, energy rifle, paintball gun, bow, Permafrost. Secondaries: revolver, handgun, Spray, Uzi, Shorty, daggers, flare gun, Exogun, energy pistols, slingshot. Melee (F): knife, fists (double jump), katana (block), scythe (dash), battle axe (spin), chainsaw, spear, maul, trowel (builds walls). Gadgets (G): grenade, molotov, smoke, flashbang, jump pad, medkit, war horn, warpstone, grappler, freeze ray.
- Fun systems (`src-deadeye/fx.js`): burn/slow/freeze/blind effects, fire pools and smoke clouds, power-ups on each map's key spots (damage, health, overshield, speed), medals (double/triple KO, first blood, revenge, long shot), a 5-streak UAV, the Gun Game mode, and voting for the next map after every match (the lobby stays together).
- 1v1 Duels (`src-deadeye/duel.js`): rounds, first to 5; each round both players get the same random loadout and one life. Online, vs a bot, or vs a friend by link.
- Graphics: CC0 Poly Haven textures (`models/deadeye/tex/`) as tinted triplanar detail + normal maps, sun shadows on tablets, clouds and a sun glow. Roomy maps are squeezed by a per-map factor (`TIGHT` in maps.js).
- Maps (`src-deadeye/maps.js`): 37 arenas built in code: Foundry, Arena, Backrooms, Battleground, Brawl, Bridge, Chess, Construction, Crossroads, Delta, Dimension, Docks, Graveyard, Iceberg, Museum, Onyx, Playground, Sandbox, Shooting Range, Splash, Station, Editor Workspace, Village, Westown, Gate, Factory, Colosseum, Obstacle Course, Breakable Tiles, Flat Testing Grid, plus Big (1.75x) versions of Arena, Backrooms, Crossroads, Graveyard, Onyx, Splash and Station. Each has its own sky and colours, mirrored layouts so both sides are fair, team spawns on opposite sides, hills for King of the Hill, jump/teleport pads and ziplines. Pick a map (or Random) from the menu or in a custom lobby; online lobbies use the host's map.
- Bots: spring-damped human-like aim, player-style acceleration, strafing, cover, bunny-hops, slides and vantage holds, with ordinary gamer-tag names. Difficulty (Easy, Normal, Hard, Deadeye) is on the menu, in Settings and in Game modes.
- A loading screen shows any start-up error (or a WebGL warning) instead of a page that never loads.

## Deploy on Vercel
1. Put index.html (and optionally vercel.json) at the TOP LEVEL of your GitHub repo.
   Delete any old copies, the old vendor/ folder and any other .html game files.
2. Vercel > Project > Settings > Build & Deployment:
   - Framework Preset: Other
   - Build Command: (empty)  Output Directory: (empty)  Root Directory: (empty)
3. Redeploy, then hard-refresh the site (Ctrl+Shift+R / Cmd+Shift+R).

If something still fails, a red box at the bottom of the page says why.

## Online play
Open the pause menu (or press 7, or "PLAY ONLINE" on the title screen). One person presses **Create room** and shares the 5-letter code or the invite link (`yoursite.vercel.app/?room=CODE`); friends type the code and press **Join**. Up to 8 pilots.
Players connect directly to each other (WebRTC via the free PeerJS service), so no server or account is needed. The host picks **Free roam** or **PvP battle** and can start **races together**. Press Enter to chat.

## Solar system
Fly straight up out of any planet (or keep climbing above 5 km on Earth) and you come out in open space. Hold boost to cruise between worlds; fly into a planet's atmosphere to drop straight onto its surface. Press 4 any time for the quick-jump star map.
New worlds: CINDER (volcanic moon of the gas giant Tempest) and AURELIA (ringed world).

## Checking your deploy
The title screen shows the build date under the online button. If your site doesn't show the newest date, the new index.html wasn't uploaded to the top level of the repo.

## Voice assistant (ORIN / VELA)
Hold the 0 key (or tap TALK) and speak. Works in Chrome, Edge and Safari. The assistant uses a British voice from your browser.
Out of the box it answers with built-in replies and runs game commands. For free conversation at no cost, open the pause menu and turn on "On-device AI": a small language model (Llama 3.2 1B, or Qwen 2.5 0.5B on lighter devices) downloads once and runs on your own GPU via WebLLM. It needs WebGPU (Chrome or Edge, or Safari 26). Optionally, add an
`ANTHROPIC_API_KEY` environment variable to the Vercel project (Settings → Environment Variables) and redeploy;
`api/assistant.js` then answers through Claude (model `claude-haiku-4-5`, override with `ASSISTANT_MODEL`). It is rate-limited
to 20 requests a minute per visitor.

## Quests and frames
Everyone starts with SPARROW. Eight people around the map (gold marker over their heads) give quests; each quest earns a frame,
and better frames mean harder quests. Press G near someone to talk, minus (−) for the quest journal. The final frame, SINGULARITY,
is won in a last battle over the city for Ada Wren at the Suit Library; its gauntlet starts empty, and each of the five shard powers is unlocked in its own trial. Admins (control-panel code) have every frame unlocked.

## Offline play
Open the site once with a connection. The menu then shows "offline ready" and the game runs with no internet from then on,
including after closing the browser. You can also install it as an app (browser menu → Install / Add to Home Screen).
Online multiplayer and the optional Claude backend still need a connection; the on-device AI works offline once its model has downloaded.

## Accounts (email sign-in via Supabase)
"Sign in with email" (a one-click link) on the menu and pause screen saves earned frames, quests, shards and add-ons to a `profiles` table
in Supabase (row-level security: each player can only read and write their own row). Progress from the device and the account
are merged on sign-in. Google must be enabled under Supabase → Authentication → Sign In / Providers, with
https://the-game-2kdt.vercel.app set as the Site URL and allowed redirect.

## Friends, lobbies and one account for every game
Sign in with a **username and passcode** (no email, so no email rate limits): the `passcode` Supabase edge function creates accounts and checks passcodes (bcrypt hashes in `pc_auth`, 8 wrong tries lock a name for 10 minutes) and returns a one-time token the page turns into a normal session. Email-link sign-in still works and those players can add a passcode (Friends → 🔑 passcode). The device stays signed in.

Kickoff Rivals (index.html) and Skywarden (skywarden.html) share one Supabase account: same email, same username.
Signing in on one page signs you in on the other (same site). The 👥 Friends button (bottom right of the menus) lets players
add friends by username, accept requests, see who's online and in which game, and invite friends into their lobby.
An invite to the other game opens that game and joins the room.
Kickoff's Online screen also has FIND MATCH: it pairs you with anyone else searching; if nobody shows up in 15 seconds you
play a bot with a made-up username (marked 🤖). Kickoff progress (careers, Road to Success, coins, settings) is saved to the account.

Code lives in src-social/ (social.js is shared, kickoff.js and skywarden.js connect it to each game). After editing, run
`python3 src-social/build.py` to put it into both pages. Database setup: run src-social/friends.sql once in Supabase → SQL Editor.

## Credits

- Ball flight physics (quadratic air drag and the Magnus effect from a 3D spin vector) are based on the model in
  **Johan Forslund**'s [football-physics](https://github.com/johanforslund/football-physics).
- Drag crisis and spin/lift figures: "The physics of football", [Physics World](https://physicsworld.com/a/the-physics-of-football/).
- 3D engine: [three.js](https://threejs.org) (MIT).
