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

/** 两份配置是否等价（用于去重，忽略 id/时间） */
function sameConfig(a: QRConfig, b: QRConfig): boolean {
  return (
    a.text === b.text &&
    a.styleId === b.styleId &&
    a.level === b.level &&
    a.foreground === b.foreground &&
    a.background === b.background &&
    a.margin === b.margin &&
    JSON.stringify(a.params) === JSON.stringify(b.params)
  );
}

/**
 * 追加一条历史。
 * 若与最近一条完全相同则不新增（避免结果页来回返回produce 重复记录），
 * 仅更新其时间戳，让它保持在列表最前。
 */
export function addHistory(cfg: QRConfig): HistoryItem {
  const list = loadHistory();
  const newest = list[0];

  if (newest && sameConfig(newest, cfg)) {
    const touched: HistoryItem = { ...newest, createdAt: Date.now() };
    Taro.setStorageSync(KEY, [touched, ...list.slice(1)]);
    return touched;
  }

  const item: HistoryItem = {
    ...cfg,
    id: `${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
    createdAt: Date.now(),
  };
  Taro.setStorageSync(KEY, [item, ...list].slice(0, MAX));
  return item;
}

export function removeHistory(id: string): void {
  const list = loadHistory().filter((it) => it.id !== id);
  Taro.setStorageSync(KEY, list);
}

export function clearHistory(): void {
  Taro.removeStorageSync(KEY);
}
