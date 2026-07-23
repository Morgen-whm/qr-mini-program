/**
 * 风格参数的声明式 schema。
 * UI 的参数面板(ParamPanel)读取它自动渲染控件，无需为每种风格手写表单。
 */

export interface RangeControl {
  key: string;
  type: 'range';
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface SwitchControl {
  key: string;
  type: 'switch';
  label: string;
}

export interface SelectControl {
  key: string;
  type: 'select';
  label: string;
  options: Array<{ label: string; value: string | number }>;
}

/** 整数种子，UI 通常配一个「随机」按钮 */
export interface SeedControl {
  key: string;
  type: 'seed';
  label: string;
}

export type ParamControl =
  | RangeControl
  | SwitchControl
  | SelectControl
  | SeedControl;

export type ParamSchema = ParamControl[];
