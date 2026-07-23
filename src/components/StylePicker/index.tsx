/**
 * 风格选择器：横向滚动的风格标签。
 */
import { ScrollView, View, Text } from '@tarojs/components';
import { listStyles } from '../../engine';
import './index.scss';

interface Props {
  value: string;
  onChange: (id: string) => void;
}

export default function StylePicker({ value, onChange }: Props) {
  const styles = listStyles();
  return (
    <ScrollView scrollX className="style-picker">
      {styles.map((s) => (
        <View
          key={s.id}
          className={`style-chip ${value === s.id ? 'active' : ''}`}
          onClick={() => onChange(s.id)}
        >
          <Text>{s.name}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
