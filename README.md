# QuickDig UI

Check a Project Reality or Battlefield 2 server by IP and query port.

**Live Tool:** [Click Here to Use QuickDig UI](https://quick-dig-ui.vercel.app)

## About The Project

QuickDig UI shows the server name, map and players by team, so you can confirm you have the right address. For Project Reality, it fills in players missing from the direct query using the [Realitymod Server Info API](https://servers.realitymod.com/api/ServerInfo). It is not a replacement for [PRSPY](https://www.realitymod.com/prspy/).

## Supported Games

The tool uses the GameSpy3 query protocol, used by:

* Project Reality: BF2
* Battlefield 2

## Features

* Players split by team, with score, kills, deaths and ping.
* The page refreshes about every 5 seconds.

## Known Limitations

* **Next Map Visibility:** The Next Map string is only displayed if the server explicitly broadcasts it. Vanilla Battlefield 2 servers generally do not provide this variable externally.

## Architecture

* **Frontend:** HTML5, CSS3, Vanilla JavaScript.
* **Backend API:** Node.js, Express.
* **Query Engine:** node-gamedig (GameSpy3 protocol).
* **Roster Completion:** [Realitymod Server Info API](https://servers.realitymod.com/api/ServerInfo). The master server list is fetched and cached for 1 minute to stay well within respectful usage limits, and is only used to fill in players missing from the GameSpy3 response, never to replace it.
* **Deployment:** Vercel.
