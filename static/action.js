/**
 * Property Inspector SDK
 */

let $websocket, $uuid, $action, $context, $settings;

WebSocket.prototype.sendToPlugin = function (payload) {
    this.send(JSON.stringify({
        event: "sendToPlugin",
        action: $action,
        context: $uuid,
        payload
    }));
}

WebSocket.prototype.saveData = function (payload) {
    this.send(JSON.stringify({
        event: "setSettings",
        context: $context,
        payload
    }))
}

const connectSocket = connectElgatoStreamDeckSocket;
async function connectElgatoStreamDeckSocket(port, uuid, event, app, info) {
    info = JSON.parse(info);
    $uuid = uuid; $action = info.action; $context = info.context;
    $websocket = new WebSocket('ws://127.0.0.1:' + port);
    $websocket.onopen = () => $websocket.send(JSON.stringify({ event, uuid }));

    $websocket.onmessage = e => {
        let data = JSON.parse(e.data);
        if (data.event === 'didReceiveSettings') {
            $settings = data.payload.settings;
            if (window.onSettingsReceived) window.onSettingsReceived($settings);
        } else if (data.event === 'sendToPropertyInspector') {
            if (window.onPluginMessage) window.onPluginMessage(data.payload);
        }
    };
}
