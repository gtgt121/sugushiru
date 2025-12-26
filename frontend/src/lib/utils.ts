import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
}

export function formatDate(dateString: string): string {
  // ISO文字列がタイムゾーン情報を持っていない場合、UTCとして解釈する
  // バックエンドから来るISO文字列はUTC時間なので、明示的にUTCとして扱う
  let date: Date;
  if (dateString.endsWith('Z') || dateString.includes('+') || dateString.includes('-', 10)) {
    // タイムゾーン情報がある場合はそのまま使用
    date = new Date(dateString);
  } else {
    // タイムゾーン情報がない場合はUTCとして解釈
    date = new Date(dateString + 'Z');
  }
  
  const now = new Date();
  
  // 日付のみで比較（時刻を無視）
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const nowOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = nowOnly.getTime() - dateOnly.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "今日";
  if (days === 1) return "昨日";
  if (days === -1) return "明日";
  if (days > 0 && days < 7) return `${days}日前`;
  if (days < 0 && days > -7) return `${Math.abs(days)}日後`;
  if (days >= 7 && days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks}週間前`;
  }
  if (days >= 30 && days < 365) {
    const months = Math.floor(days / 30);
    return `${months}ヶ月前`;
  }
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `${years}年前`;
  }
  // 未来の日付またはその他の場合は日付を表示
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatDateTime(dateString: string): string {
  // ISO文字列がタイムゾーン情報を持っていない場合、UTCとして解釈する
  // バックエンドから来るISO文字列はUTC時間なので、明示的にUTCとして扱う
  let date: Date;
  if (dateString.endsWith('Z') || dateString.includes('+') || dateString.includes('-', 10)) {
    // タイムゾーン情報がある場合はそのまま使用
    date = new Date(dateString);
  } else {
    // タイムゾーン情報がない場合はUTCとして解釈
    date = new Date(dateString + 'Z');
  }
  
  const now = new Date();
  
  // 日付のみで比較（時刻を無視）
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const nowOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = nowOnly.getTime() - dateOnly.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  // ローカル時間で表示
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const timeStr = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;

  if (days === 0) return `今日 ${timeStr}`;
  if (days === 1) return `昨日 ${timeStr}`;
  if (days === -1) return `明日 ${timeStr}`;
  if (days > 0 && days < 7) return `${days}日前 ${timeStr}`;
  if (days < 0 && days > -7) return `${Math.abs(days)}日後 ${timeStr}`;
  if (days >= 7 && days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks}週間前`;
  }
  if (days >= 30 && days < 365) {
    const months = Math.floor(days / 30);
    return `${months}ヶ月前`;
  }
  if (days >= 365) {
    const years = Math.floor(days / 365);
    return `${years}年前`;
  }
  // 未来の日付またはその他の場合は日付を表示
  return `${date.getMonth() + 1}/${date.getDate()} ${timeStr}`;
}

