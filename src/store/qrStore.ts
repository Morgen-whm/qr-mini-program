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
  /** 中心 Logo 图片路径，null 表示无 */
  logoSrc: string | null;
  /** Logo 占二维码边长比例 */
  logoScale: number;
}

export interface QRStore extends QRConfig {
  setText: (text: string) => void;
  setStyle: (styleId: string) => void;
  setLevel: (level: ErrorCorrectLevel) => void;
  setForeground: (c: string) => void;
  setBackground: (c: string) => void;
  setParam: (key: string, value: any) => void;
  setLogo: (src: string | null) => void;
  setLogoScale: (scale: number) => void;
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
  logoSrc: null,
  logoScale: 0.22,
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
  setLogo: (logoSrc) => set({ logoSrc }),
  setLogoScale: (logoScale) => set({ logoScale }),
  // 历史记录可能来自旧版本（没有 logo 字段），用默认值兜底
  loadConfig: (cfg) => set({ ...defaultConfig, ...cfg }),
  snapshot: () => {
    const {
      text,
      styleId,
      level,
      foreground,
      background,
      margin,
      params,
      logoSrc,
      logoScale,
    } = get();
    return {
      text,
      styleId,
      level,
      foreground,
      background,
      margin,
      params,
      logoSrc,
      logoScale,
    };
  },
}));

/** 把配置转成引擎的 GenerateOptions（含 Logo 组装） */
export function toGenerateOptions(cfg: QRConfig) {
  return {
    styleId: cfg.styleId,
    level: cfg.level,
    foreground: cfg.foreground,
    background: cfg.background,
    margin: cfg.margin,
    params: cfg.params,
    logo: cfg.logoSrc ? { src: cfg.logoSrc, scale: cfg.logoScale } : undefined,
  };
}
