// Messages on the chat WebSocket (/chat-ws). Shared by server/chat.ts and components/Chat.tsx.
// Two kinds of chat: the General room (everyone) and DMs (private, between two players).

export const CHAT_MAX = 300; // characters per message
export const CHAT_HISTORY = 60; // General messages sent on connect
export const DM_HISTORY = 100; // messages sent when a DM conversation is opened

export interface ChatMessage {
  id: number;
  username: string;
  country: string | null;
  text: string;
  at: number; // ms since epoch
}

export interface DmMessage {
  id: number;
  from: string;
  to: string;
  text: string;
  at: number;
}

/** one DM conversation in the list */
export interface DmThread {
  with: string;
  unread: number;
  lastAt: number;
}

export type ChatClientMsg =
  | { t: "say"; text: string }
  | { t: "delete"; id: number } // admins only
  | { t: "dm"; to: string; text: string }
  | { t: "dm-open"; with: string } // load a conversation (and mark it read)
  | { t: "dm-read"; with: string };

export type ChatServerMsg =
  | {
      t: "hello";
      me: { username: string; isAdmin: boolean } | null;
      history: ChatMessage[];
      online: number;
      threads: DmThread[];
    }
  | { t: "msg"; m: ChatMessage }
  | { t: "deleted"; id: number }
  | { t: "online"; n: number }
  | { t: "news"; id: number; title: string } // an admin just published news
  | { t: "dm"; m: DmMessage }
  | { t: "dm-history"; with: string; messages: DmMessage[] }
  | { t: "error"; message: string };
