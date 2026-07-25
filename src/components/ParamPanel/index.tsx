/**
 * 参数面板：按当前风格的 paramsSchema 自动渲染控件。
 * 新增风格只要在风格里声明 schema，这里无需改动。
 */
import { View, Text, Slider, Button, Switch } from '@tarojs/components';
import { getStyle, ParamControl } from '../../engine';
import './index.scss';

interface Props {
  styleId: string;
  /** 当前参数值（可能只含被改过的项） */
  params: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function ParamPanel({ styleId, params, onChange }: Props) {
  const style = getStyle(styleId);
  const schema = style.paramsSchema || [];

  const valueOf = (key: string) =>
    params[key] ?? style.defaultParams[key];

  return (
    <View className="param-panel">
      {schema.map((ctrl: ParamControl) => {
        if (ctrl.type === 'range') {
          const v = Number(valueOf(ctrl.key));
          return (
            <View className="param-row" key={ctrl.key}>
              <View className="param-label">
                <Text>{ctrl.label}</Text>
                <Text className="param-value">{v.toFixed(2)}</Text>
              </View>
              <Slider
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={v}
                activeColor="var(--brand, #1a73e8)"
                blockSize={20}
                onChanging={(e) => onChange(ctrl.key, e.detail.value)}
                onChange={(e) => onChange(ctrl.key, e.detail.value)}
              />
            </View>
          );
        }
        if (ctrl.type === 'select') {
          const v = valueOf(ctrl.key);
          return (
            <View className="param-row" key={ctrl.key}>
              <View className="param-label">
                <Text>{ctrl.label}</Text>
              </View>
              <View className="param-options">
                {ctrl.options.map((opt) => (
                  <View
                    key={String(opt.value)}
                    className={`param-option ${v === opt.value ? 'active' : ''}`}
                    onClick={() => onChange(ctrl.key, opt.value)}
                  >
                    <Text>{opt.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        }
        if (ctrl.type === 'switch') {
          const v = !!valueOf(ctrl.key);
          return (
            <View className="param-row" key={ctrl.key}>
              <View className="param-label">
                <Text>{ctrl.label}</Text>
                <Switch checked={v} onChange={(e) => onChange(ctrl.key, e.detail.value)} />
              </View>
            </View>
          );
        }
        if (ctrl.type === 'seed') {
          return (
            <View className="param-row" key={ctrl.key}>
              <View className="param-label">
                <Text>{ctrl.label}</Text>
                <Text className="param-value">{valueOf(ctrl.key)}</Text>
              </View>
              <Button
                size="mini"
                className="seed-btn"
                onClick={() =>
                  onChange(ctrl.key, Math.floor(Math.random() * 100000))
                }
              >
                换一换
              </Button>
            </View>
          );
        }
        return null;
      })}
    </View>
  );
}
