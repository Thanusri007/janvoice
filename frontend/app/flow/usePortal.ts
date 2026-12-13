import { useEffect, useRef } from "react";
import { API_BASE } from "@/services/api";
import type { Field } from "./panSpeech";

export type Screen = {
  stage: string;
  fields?: Partial<Record<Field, boolean>>;
  focus?: Field;
  image?: string;
  text?: string;
  searchable?: boolean;
  centres?: string[];
  targets?: Partial<Record<Field, number[]>>;
  hasError?: boolean;
};

export function usePortal(onClose: () => void) {
  const socket = useRef<WebSocket | null>(null);
  const closed = useRef(onClose);
  closed.current = onClose;
  function end() {
    const ws = socket.current;
    socket.current = null;
    ws?.close();
  }
  useEffect(() => end, []);
  function request(data: Blob | Record<string, unknown>): Promise<Screen> {
    return new Promise((resolve, reject) => {
      const ws =
        socket.current ??
        new WebSocket(API_BASE.replace(/^http/, "ws") + "/api/portal");
      socket.current = ws;
      const timer = setTimeout(() => ws.close(), 48000);
      ws.onclose = () => {
        clearTimeout(timer);
        if (socket.current === ws) {
          socket.current = null;
          closed.current();
        }
        reject(new Error("closed"));
      };
      ws.onmessage = (e) => {
        clearTimeout(timer);
        if (socket.current !== ws) return;
        try {
          resolve(JSON.parse(e.data));
        } catch {
          reject(new Error("response"));
        }
      };
      const send = () =>
        ws.send(data instanceof Blob ? data : JSON.stringify(data));
      if (ws.readyState === WebSocket.OPEN) send();
      else if (ws.readyState === WebSocket.CONNECTING) ws.onopen = send;
      else {
        clearTimeout(timer);
        reject(new Error("closed"));
      }
    });
  }
  return { request, end };
}
