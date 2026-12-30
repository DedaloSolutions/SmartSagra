/**
 * La parte di Socket.IO usata dal backend: i messaggi arrivano alle schede attraverso la loro porta
 */
class Socket {
    data = {};

    constructor(server, id, auth, send) {
        this.server = server;
        this.id = id;
        this.handshake = { auth };
        this.send = send;
        this.conn = { close: () => this.disconnect() };
    }

    emit(name, data) {
        // Come sulla rete, chi riceve ha una propria copia
        this.send({ type: 'event', id: this.id, name, data: JSON.parse(JSON.stringify(data ?? null)) });
    }

    disconnect() {
        if(this.server.sockets.sockets.delete(this.id))
            this.send({ type: 'disconnect', id: this.id });
    }
}

export class Server {
    sockets = { sockets: new Map() };

    on(_, listener) {
        this.listener = listener;
    }

    async connect(id, auth, send) {
        const socket = new Socket(this, id, auth, send);

        this.sockets.sockets.set(id, socket);
        await this.listener(socket);

        if(this.sockets.sockets.has(id))
            send({ type: 'connect', id });
    }
}
