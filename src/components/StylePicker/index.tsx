/**
 * 风格选择器：横向滚动的风格标签。会员专享风格显示锁标记。
 */
import { ScrollView, View, Text } from '@tarojs/components';
import { listStyles } from '../../engine';
import './index.scss';

interface Props {
  value: string;
  onChange: (id: string) => void;
  /** 当前是否会员，决定 premium 风格能否选中 */
  isMember?: boolean;
  /** 点击了被锁定的 premium 风格 */
  onLocked?: (id: string) => void;
}

export default function StylePicker({ value, onChange, isMember, onLocked }: Props) {
  const styles = listStyles();

  const handleTap = (id: string, premium?: boolean) => {
    if (premium && !isMember) {
      onLocked && onLocked(id);
      return;
    }
    onChange(id);
  };

  return (
    <ScrollView scrollX className="style-picker">
      {styles.map((s) => {
        const locked = s.premium && !isMember;
        return (
          <View
            key={s.id}
            className={`style-chip ${value === s.id ? 'active' : ''} ${locked ? 'locked' : ''}`}
            onClick={() => handleTap(s.id, s.premium)}
          >
            <Text>{s.name}</Text>
            {s.premium && <Text className="badge">{locked ? '🔒' : 'VIP'}</Text>}
          </View>
        );
      })}
    </ScrollView>
  );
}
