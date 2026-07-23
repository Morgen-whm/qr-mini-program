/**
 * 简易取色：预设色板 + 当前色高亮。避免引入重型取色组件。
 */
import { View } from '@tarojs/components';
import './index.scss';

interface Props {
  value: string;
  onChange: (color: string) => void;
  /** 是否是背景色板（多一个白色/透明） */
  presets?: string[];
}

const DEFAULT_PRESETS = [
  '#000000',
  '#1a73e8',
  '#8b3df5',
  '#e8453c',
  '#0f9d58',
  '#f9ab00',
  '#00897b',
  '#ffffff',
];

export default function ColorPicker({ value, onChange, presets }: Props) {
  const list = presets || DEFAULT_PRESETS;
  return (
    <View className="color-picker">
      {list.map((c) => (
        <View
          key={c}
          className={`color-dot ${value.toLowerCase() === c.toLowerCase() ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </View>
  );
}
