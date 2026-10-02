// Bildirim katmanı. Şimdilik uygulama içi + tarayıcı bildirimi.
// Push servisi (ör. FCM, OneSignal) eklemek için yalnızca `send` fonksiyonunu genişletin.
import { toast } from "sonner";

const SENT_KEY = "tarla-notified";

export function notifyOnce(id: string, title: string, body: string) {
  if (typeof window === "undefined") return;
  const sent: string[] = JSON.parse(localStorage.getItem(SENT_KEY) ?? "[]");
  const key = `${id}-${new Date().toDateString()}`;
  if (sent.includes(key)) return;
  localStorage.setItem(SENT_KEY, JSON.stringify([...sent.slice(-50), key]));
  send(title, body);
}

function send(title: string, body: string) {
  toast(title, { description: body });
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

export function askNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
}
