// Messages on the chat WebSocket (/chat-ws). Shared by server/chat.ts and components/Chat.tsx.

export const CHAT_MAX = 300; // characters per message
export const CHAT_HISTORY = 60; // messages sent on connect

export interface ChatMessage {
  id: number;
  username: string;
  country: string | null;
  text: string;
  at: number; // ms since epoch
}

export type ChatClientMsg =
  | { t: "say"; text: string }
  | { t: "delete"; id: number }; // admins only

export type ChatServerMsg =
  | { t: "hello"; me: { username: string; isAdmin: boolean } | null; history: ChatMessage[]; online: number }
  | { t: "msg"; m: ChatMessage }
  | { t: "deleted"; id: number }
  | { t: "online"; n: number }
  | { t: "news"; id: number; title: string } // an admin just published news
  | { t: "error"; message: string };
