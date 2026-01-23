/**
 * StreamDock Plugin SDK
 */

let $websocket, $lang;

class Timer {
    constructor(task, interval, immediate = false) {
        if (immediate) task()
        this.handle = setInterval(task, interval);
    }
    stop() {
        clearInterval(this.handle);
    }
}

class Action {
    constructor(data) {
        this.data = {}
        this.default = {}
        Object.assign(this, data)
    }
    willAppear(data) {
        const { context, payload: { settings } } = data
        this.data[context] = Object.assign({ ...this.default }, settings)
        this._willAppear?.(data)
    }
    willDisappear(data) {
        this._willDisappear?.(data)
        delete this.data[data.context];
    }
    interval(task, interval, immediate = false) {
        return new Timer(task, interval, immediate)
    }
}

WebSocket.prototype.sendToPropertyInspector = function (action, context, payload) {
    this.send(JSON.stringify({
        event: "sendToPropertyInspector",
        action, context, payload
    }))
}

WebSocket.prototype.setSettings = function (context, payload) {
    this.send(JSON.stringify({
        event: "setSettings",
        context, payload
    }))
}

WebSocket.prototype.setImage = function (context, data) {
    this.send(JSON.stringify({
        event: "setImage",
        context,
        payload: {
            target: 0,
            image: data
        }
    }))
}

WebSocket.prototype.setTitle = function (context, title) {
    this.send(JSON.stringify({
        event: "setTitle",
        context,
        payload: {
            target: 0,
            title: title
        }
    }))
}

const connectSocket = connectElgatoStreamDeckSocket;
async function connectElgatoStreamDeckSocket(port, uuid, event, info) {
    $lang = JSON.parse(info).application.language
    $websocket = new WebSocket("ws://127.0.0.1:" + port);
    $websocket.onopen = () => $websocket.send(JSON.stringify({ uuid, event }))
    $websocket.onmessage = e => {
        const data = JSON.parse(e.data)
        const action = data.action?.split(`com.picoli.streamdock.googlecalendar.`)[1]
        $plugin[action]?.[data.event]?.(data)
    }
}
