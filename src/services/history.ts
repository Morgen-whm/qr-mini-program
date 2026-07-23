/**
 * 历史记录（本地 Storage）。M2 用本地存储，M3 可换成云同步。
 */
import Taro from '@tarojs/taro';
import { QRConfig } from '../store/qrStore';

const KEY = 'qr_history';
const MAX = 50;

export interface HistoryItem extends QRConfig {
  id: string;
  createdAt: number;
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = Taro.getStorageSync(KEY);
    return Array.isArray(raw) ? (raw as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function addHistory(cfg: QRConfig): HistoryItem {
  const item: HistoryItem = {
    ...cfg,
    id: `${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
    createdAt: Date.now(),
  };
  const list = [item, ...loadHistory()].slice(0, MAX);
  Taro.setStorageSync(KEY, list);
  return item;
}

export function removeHistory(id: string): void {
  const list = loadHistory().filter((it) => it.id !== id);
  Taro.setStorageSync(KEY, list);
}

export function clearHistory(): void {
  Taro.removeStorageSync(KEY);
}
