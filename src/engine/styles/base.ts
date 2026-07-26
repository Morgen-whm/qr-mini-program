/**
 * 风格算法的公共接口与工具。
 * 每种风格 = 一个纯函数：读 QRMatrix + 参数，产出 DrawCommand[]。
 */
import { QRMatrix, QRPointType } from '../encoder/types';
import { DrawCommand } from '../model/drawCommand';
import { ParamSchema } from '../params/schema';

/** 风格算法的输入上下文 */
export interface StyleContext {
  matrix: QRMatrix;
  /** 安静区（模块单位），四周留白 */
  margin: number;
  /** 前景色（点的颜色） */
  foreground: string;
  /** 背景色 */
  background: string;
  /** 该风格的参数（已与 defaultParams 合并） */
  params: Record<string, any>;
  /**
   * 需要跳过、不绘制的模块（矩阵坐标）。
   * 目前用于中心 Logo 挖空——Logo 压住的点不画，观感更干净。
   */
  skip?: (r: number, c: number) => boolean;
}

/** 一种风格 */
export interface StyleRenderer {
  /** 唯一标识 */
  id: string;
  /** 展示名 */
  name: string;
  /** 是否为会员专享风格（免费用户不可用） */
  premium?: boolean;
  /** 默认参数 */
  defaultParams: Record<string, any>;
  /** 可调参数的声明，供 UI 自动生成参数面板 */
  paramsSchema: ParamSchema;
  /** 核心：产出绘制指令 */
  build(ctx: StyleContext): DrawCommand[];
}

/** 是否是定位点（回字形眼睛）区域 */
export function isPositionEye(t: QRPointType): boolean {
  return t === QRPointType.POS_CENTER || t === QRPointType.POS_OTHER;
}

/** 是否是对齐图案区域 */
export function isAlignment(t: QRPointType): boolean {
  return t === QRPointType.ALIGN_CENTER || t === QRPointType.ALIGN_OTHER;
}

/**
 * 是否是「功能图案」——定位点与对齐图案。
 * 解码器靠它们定位与做透视校正，必须按规范实心绘制、不可风格化，
 * 因此这些点不参与数据点遍历，统一交给 buildFunctionPatterns。
 */
export function isFunctionPattern(t: QRPointType): boolean {
  return isPositionEye(t) || isAlignment(t);
}

/**
 * 该坐标是否为「需要按数据点绘制」的黑点。
 * 排除功能图案（交给 buildFunctionPatterns 单独画）与被 skip 命中的点（如 Logo 区域）。
 */
export function isDataModule(ctx: StyleContext, r: number, c: number): boolean {
  const { matrix, skip } = ctx;
  if (r < 0 || c < 0 || r >= matrix.size || c >= matrix.size) return false;
  if (isFunctionPattern(matrix.typeTable[r][c])) return false;
  if (!matrix.modules[r][c]) return false;
  if (skip && skip(r, c)) return false;
  return true;
}

/**
 * 遍历所有需要绘制的数据点，回调里拿到的是矩阵坐标 (r,c)。
 */
export function forEachDataModule(
  ctx: StyleContext,
  cb: (r: number, c: number) => void,
): void {
  for (let r = 0; r < ctx.matrix.size; r++) {
    for (let c = 0; c < ctx.matrix.size; c++) {
      if (!isDataModule(ctx, r, c)) continue;
      cb(r, c);
    }
  }
}

/** 一段连续的黑点游程 */
export interface Run {
  /** 起始行/列（沿扫描方向的固定坐标） */
  fixed: number;
  /** 游程起点（沿扫描方向的可变坐标） */
  start: number;
  /** 连续长度（≥1） */
  length: number;
}

/**
 * 提取连续黑点游程，用于「线条」类风格把相邻点合并成一整条。
 * @param direction 'h' 按行扫描（横向线条），'v' 按列扫描（纵向线条）
 */
export function collectRuns(ctx: StyleContext, direction: 'h' | 'v'): Run[] {
  const n = ctx.matrix.size;
  const runs: Run[] = [];

  for (let fixed = 0; fixed < n; fixed++) {
    let start = -1;
    for (let i = 0; i <= n; i++) {
      const r = direction === 'h' ? fixed : i;
      const c = direction === 'h' ? i : fixed;
      const on = i < n && isDataModule(ctx, r, c);

      if (on && start < 0) start = i;
      else if (!on && start >= 0) {
        runs.push({ fixed, start, length: i - start });
        start = -1;
      }
    }
  }
  return runs;
}
