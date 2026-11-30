const express = require('express');
const { GameDig } = require('gamedig');
const net = require('net');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Serve only the page, not the whole project folder
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// Addresses that must not be queried through this API
const blocked = new net.BlockList();
[['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
 ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]]
    .forEach(([address, bits]) => blocked.addSubnet(address, bits));

// Basic per-visitor limit. It is kept in memory, so on Vercel it is per instance.
const RATE_LIMIT = 60; // requests per minute (one open tab uses up to 12)
let hits = new Map();
setInterval(() => { hits = new Map(); }, 60 * 1000).unref();

function rateLimit(req, res, next) {
    const visitor = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
    const count = (hits.get(visitor) || 0) + 1;
    hits.set(visitor, count);
    if (count > RATE_LIMIT) {
        return res.status(429).json({ success: false, error: 'Too many requests. Wait a minute.' });
    }
    next();
}

const PRSPY_URL = 'https://servers.realitymod.com/api/ServerInfo';

// -----------------------------------------------------------------------
// Simple in-memory cache for the PRSPY payload.
// The endpoint returns EVERY PR server on the master list, so there's no
// point re-fetching it on every 5s poll from every connected client.
// -----------------------------------------------------------------------
let prspyCache = {
    data: null,
    timestamp: 0
};
// PRSPY is a shared community resource - we hit it AT MOST once a minute
// no matter how many clients are polling /api/status or how often.
const PRSPY_CACHE_TTL = 60 * 1000; // 1 minute

async function getPrspyData() {
    const now = Date.now();
    if (prspyCache.data && (now - prspyCache.timestamp) < PRSPY_CACHE_TTL) {
        return prspyCache.data;
    }

    const response = await fetch(PRSPY_URL, {
        // small timeout guard so a slow PRSPY response never blocks the whole request
        signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
        throw new Error(`PRSPY responded with status ${response.status}`);
    }

    const json = await response.json();
    prspyCache = { data: json, timestamp: now };
    return json;
}

// Normalize a hostname string for comparison (trim + collapse whitespace).
function normalizeName(str) {
    return (str || '').trim().replace(/\s+/g, ' ');
}

// Merge two player lists into one, keeping the GameDig entries as the source
// of truth (they're the live, freshly-queried set) and only ADDING players
// from PRSPY that GameDig's UDP response didn't have room to include.
// This "completes" the roster instead of overwriting it.
function mergePlayers(gamedigPlayers, prspyPlayers) {
    const merged = [...gamedigPlayers];
    const seenNames = new Set(gamedigPlayers.map(p => normalizeName(p.name)));

    for (const p of prspyPlayers) {
        const key = normalizeName(p.name);
        if (!seenNames.has(key)) {
            merged.push(p);
            seenNames.add(key);
        }
    }

    return merged;
}

// Find the matching server entry in the PRSPY payload by hostname.
// The GameSpy3 "name" field and PRSPY's "hostname" property come from the
// exact same source string on the server side, so an exact match after
// normalization is reliable.
function findPrspyServer(prspyPayload, gamedigName) {
    if (!prspyPayload || !Array.isArray(prspyPayload.servers)) return null;

    const targetName = normalizeName(gamedigName);
    if (!targetName) return null;

    return prspyPayload.servers.find(srv => {
        const hostname = normalizeName(srv?.properties?.hostname);
        return hostname === targetName;
    }) || null;
}

app.get('/api/status', rateLimit, async (req, res) => {
    const ip = String(req.query.ip || '').trim();
    const port = Number(req.query.port);

    if (!net.isIPv4(ip) || blocked.check(ip)) {
        return res.status(400).json({ success: false, error: 'Enter a public IPv4 address.' });
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return res.status(400).json({ success: false, error: 'Enter a valid query port.' });
    }

    try {
        const state = await GameDig.query({
            type: 'battlefield2',
            host: ip,
            port,
            maxRetries: 2
        });

        // Default: whatever GameDig gave us (capped at ~64 players by the protocol)
        let players = state.players;
        let numplayers = state.players.length;
        let source = 'gamedig';

        // Try to enrich with the full roster from PRSPY, if we can find a match.
        try {
            const prspyPayload = await getPrspyData();
            const match = findPrspyServer(prspyPayload, state.name);

            if (match && Array.isArray(match.players)) {
                players = mergePlayers(state.players, match.players);
                numplayers = players.length;
                source = players.length > state.players.length ? 'gamedig+prspy' : 'gamedig';
            }
        } catch (prspyErr) {
            // PRSPY being unreachable/slow should never break the core feature.
            // We just silently fall back to the GameDig-provided (possibly capped) roster.
            console.warn('PRSPY enrichment failed, falling back to GameDig data:', prspyErr.message);
        }

        res.json({
            success: true,
            name: state.name,
            map: state.map,
            numplayers,
            maxplayers: state.maxplayers,
            players,
            raw: state.raw,
            playerSource: source // "prspy" or "gamedig" - useful for debugging/UI badge
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Connection failed. Verify the IP and Query Port.'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Backend running on port ${PORT}`);
});

module.exports = app;
