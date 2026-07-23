/**
 * 开源声明页：展示第三方组件许可信息（合规要求）。
 */
import { View, Text } from '@tarojs/components';
import { NOTICES } from '../../config/notices';
import './notices.scss';

export default function Notices() {
  return (
    <View className="page">
      <Text className="content">{NOTICES}</Text>
    </View>
  );
}
