import { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 8080 });
const TPS = 9;
const MAP_SIZE = 500;
const PLAYER_SPEED = 5;
const PLAYER_PACKET_SIZE = 26;
const SEND_TYPES = [
    "SPAWN",
    "UPDATE",
    "ATTACK",
    "HIT",
];
const REC_TYPES = [
    "MOVE",
    "ATTACK"
];

let players = new Map();
let free_id = 0;

wss.on("connection", ws => {
    const player = new Player(free_id, ws, Math.random() * MAP_SIZE, Math.random() * MAP_SIZE, 100);
    players.set(free_id++, player);
    ws.player = player;

    const packet_size = 19;
    const packet_buf = new ArrayBuffer(packet_size);
    const bytes = new Uint8Array(packet_buf);
    const dv = new DataView(packet_buf);

    bytes.set([SEND_TYPES.indexOf("SPAWN")], 0);
    dv.setUint32(1, ws.player.id, true);
    dv.setFloat64(3, ws.player.x, true);
    dv.setFloat64(11, ws.player.y, true);

    ws.send(packet_buf);


    ws.on("message", e => {
        const bytes = new Uint8Array(e);
        const dv = new DataView(e.buffer, e.byteOffset, e.byteLength);
        switch (REC_TYPES[bytes[0]]) {
            case "MOVE":
                const dir = dv.getFloat64(1, true);

                ws.player.dir = dir;
                ws.player.xvel = Math.cos(dir) * PLAYER_SPEED;
                ws.player.yvel = -Math.sin(dir) * PLAYER_SPEED;
                break;
            case "ATTACK":
                for (const [, player] of players) {
                    const packet_size = 3;
                    const packet_buf = new ArrayBuffer(packet_size);
                    const bytes = new Uint8Array(packet_buf);
                    const dv = new DataView(packet_buf);

                    bytes.set([SEND_TYPES.indexOf("ATTACK")], 0);

                    dv.setUint16(1, ws.player.id, true);


                    player.ws.send(packet_buf);
                }
                setTimeout(() => check_hit(ws.player), 1125);
                break;
            default: console.log("invalid type");
                break;
        };
    });
    ws.on("close", e => disconnect(e, ws));
    ws.on("error", e => disconnect(e, ws));
})

class Player {
    constructor(id, ws, x, y, h) {
        this.id = id;
        this.ws = ws;
        this.x = x;
        this.y = y;
        this.dir = 0;
        this.h = h;
        this.xvel = 0;
        this.yvel = 0;
    }
}

function disconnect(e, ws) {
    console.log("Error/Close: ", e);
    players.delete(ws.player.id);
}

function check_hit(p1) {
    for (const [, p2] of players) {
        if (p1 == p2) continue;
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < 64 + 20 * 2) {
            console.log("HIT");
            for (const [, player] of players) {
                const packet_size = 1 + 2 * 2;
                const packet_buf = new ArrayBuffer(packet_size);
                const bytes = new Uint8Array(packet_buf);
                const dv = new DataView(packet_buf);

                bytes.set([SEND_TYPES.indexOf("HIT")], 0);
                dv.setUint16(1, p1.id, true);
                dv.setUint16(3, p2.id, true);

                player.ws.send(packet_buf);
            }
        }
    }
}

function send_update() {
    const packet_size = 3 + players.size * PLAYER_PACKET_SIZE;
    const packet_buf = new ArrayBuffer(packet_size);
    const bytes = new Uint8Array(packet_buf);
    const dv = new DataView(packet_buf);

    bytes.set([SEND_TYPES.indexOf("UPDATE")], 0);

    bytes.set([players.size], 1);
    bytes.set([0], 2);

    let PLAYER_OFFSET = 3;
    for (const [id, player] of players) {
        player.x += player.xvel;
        player.y += player.yvel;
        dv.setUint16(PLAYER_OFFSET, id, true);
        dv.setFloat64(PLAYER_OFFSET + 2, player.x, true);
        dv.setFloat64(PLAYER_OFFSET + 10, player.y, true);
        dv.setFloat64(PLAYER_OFFSET + 18, player.dir, true);
        PLAYER_OFFSET += PLAYER_PACKET_SIZE;
    }


    for (const [, player] of players) {
        player.ws.send(packet_buf);
    }
}

setInterval(send_update, 1000 / TPS)

function update() {
    setImmediate(update);
}

setImmediate(update);
