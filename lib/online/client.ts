import type { ClientMsg, ServerMsg } from "./protocol";

/** Browser side of the online connection (WebSocket to /ws on the same server). */
export class OnlineClient {
  private readonly ws: WebSocket;
  private closedByUs = false;

  constructor(onMessage: (m: ServerMsg) => void, onClose: (unexpected: boolean) => void) {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    this.ws = new WebSocket(`${proto}://${window.location.host}/ws`);
    this.ws.onmessage = e => {
      try {
        onMessage(JSON.parse(String(e.data)) as ServerMsg);
      } catch {
        /* ignore malformed message */
      }
    };
    this.ws.onclose = () => onClose(!this.closedByUs);
  }

  send(msg: ClientMsg): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.closedByUs = true;
    this.ws.close();
  }
}
