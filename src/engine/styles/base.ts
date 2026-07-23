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

/**
 * 遍历所有「非定位点」的黑点，回调里拿到的是矩阵坐标 (r,c)。
 * 定位点统一交给 buildEyes 单独绘制，保证扫描稳定。
 */
export function forEachDataModule(
  matrix: QRMatrix,
  cb: (r: number, c: number) => void,
): void {
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (isPositionEye(matrix.typeTable[r][c])) continue;
      if (!matrix.modules[r][c]) continue;
      cb(r, c);
    }
  }
}
