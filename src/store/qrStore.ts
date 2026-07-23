/**
 * 全局二维码配置状态（zustand）。
 * 生成页编辑，结果页/历史页读取，跨页共享同一份配置。
 */
import { create } from 'zustand';
import { ErrorCorrectLevel } from '../engine';

export interface QRConfig {
  text: string;
  styleId: string;
  level: ErrorCorrectLevel;
  foreground: string;
  background: string;
  margin: number;
  params: Record<string, any>;
}

export interface QRStore extends QRConfig {
  setText: (text: string) => void;
  setStyle: (styleId: string) => void;
  setLevel: (level: ErrorCorrectLevel) => void;
  setForeground: (c: string) => void;
  setBackground: (c: string) => void;
  setParam: (key: string, value: any) => void;
  /** 用一份完整配置覆盖（历史记录回填时用） */
  loadConfig: (cfg: QRConfig) => void;
  /** 导出当前配置快照 */
  snapshot: () => QRConfig;
}

export const defaultConfig: QRConfig = {
  text: 'https://github.com/Morgen-whm/qr-mini-program',
  styleId: 'round',
  level: 'M',
  foreground: '#1a73e8',
  background: '#ffffff',
  margin: 2,
  params: {},
};

export const useQRStore = create<QRStore>((set, get) => ({
  ...defaultConfig,
  setText: (text) => set({ text }),
  // 切换风格时清空上一风格的参数，避免参数串味
  setStyle: (styleId) => set({ styleId, params: {} }),
  setLevel: (level) => set({ level }),
  setForeground: (foreground) => set({ foreground }),
  setBackground: (background) => set({ background }),
  setParam: (key, value) =>
    set((s) => ({ params: { ...s.params, [key]: value } })),
  loadConfig: (cfg) => set({ ...cfg }),
  snapshot: () => {
    const { text, styleId, level, foreground, background, margin, params } = get();
    return { text, styleId, level, foreground, background, margin, params };
  },
}));
