# QuickDig UI

A fast, lightweight, and open-source web interface designed to verify game server status, network addresses, and live player rosters.

**Live Tool:** [Click Here to Use QuickDig UI](https://quick-dig-ui.vercel.app)

## About The Project

Check a Project Reality or Battlefield 2 server by IP and query port. It shows the server name, map and players by team, so you can confirm you have the right address. For Project Reality, it fills in players missing from the direct query using the Realitymod Server Info API. It is not a replacement for PRSPY.

## Supported Games

To ensure accurate data extraction and correct team parsing, this tool is optimized for the GameSpy3 query protocol utilized by:

* Project Reality: BF2
* Battlefield 2

## Key Features

* **Server Verification:** Quickly confirm if an IP and Port belong to the target server.
* **Team Roster Parsing:** Automatically divides connected players into their respective teams.
* **Player Statistics:** Extracts and displays live player data including Score, Kills, Deaths, and Ping.
* **Full Roster Completion:** Automatically supplements the GameSpy3 response with data from the [Realitymod Server Info API](https://servers.realitymod.com/api/ServerInfo) (the same master server list PRSPY itself is built on), so servers running more than ~64 players are still shown in full.
* **Live Updates:** Server data and player lists automatically refresh in the background.

## Known Limitations

* **Next Map Visibility:** The Next Map string is only displayed if the server explicitly broadcasts it. Vanilla Battlefield 2 servers generally do not provide this variable externally.

## Architecture

* **Frontend:** HTML5, CSS3, Vanilla JavaScript (Canvas Animation).
* **Backend API:** Node.js, Express.
* **Query Engine:** node-gamedig (GameSpy3 protocol).
* **Roster Completion:** [Realitymod Server Info API](https://servers.realitymod.com/api/ServerInfo). The master server list is fetched and cached for 1 minute to stay well within respectful usage limits, and is only used to fill in players missing from the GameSpy3 response, never to replace it.
* **Deployment:** Vercel.
