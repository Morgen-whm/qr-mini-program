/**
 * 中心 Logo 上传：选图、预览、调整占比、移除。
 * 有 Logo 时纠错等级会被引擎强制为 H，这里明确告知用户。
 */
import { View, Text, Image, Slider, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { MAX_LOGO_SCALE } from '../../engine';
import './index.scss';

interface Props {
  /** 当前 Logo 图片路径，空表示未设置 */
  src: string | null;
  scale: number;
  onPick: (src: string) => void;
  onScale: (scale: number) => void;
  onRemove: () => void;
}

export default function LogoUploader({ src, scale, onPick, onScale, onRemove }: Props) {
  const choose = async () => {
    try {
      const res = await Taro.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
      });
      const path = res.tempFilePaths && res.tempFilePaths[0];
      if (path) onPick(path);
    } catch (e: any) {
      // 用户取消选择不提示
      if (!String(e?.errMsg || '').includes('cancel')) {
        Taro.showToast({ title: '选择图片失败', icon: 'none' });
      }
    }
  };

  if (!src) {
    return (
      <View className="logo-uploader">
        <Button className="pick-btn" onClick={choose}>
          + 添加中心 Logo
        </Button>
        <Text className="hint">添加后纠错等级自动提升为 H，以保证可扫描</Text>
      </View>
    );
  }

  return (
    <View className="logo-uploader">
      <View className="picked">
        <Image className="thumb" src={src} mode="aspectFit" />
        <View className="ops">
          <Text className="op" onClick={choose}>
            更换
          </Text>
          <Text className="op danger" onClick={onRemove}>
            移除
          </Text>
        </View>
      </View>

      <View className="scale-row">
        <View className="scale-label">
          <Text>Logo 大小</Text>
          <Text className="scale-value">{Math.round(scale * 100)}%</Text>
        </View>
        <Slider
          min={10}
          max={Math.round(MAX_LOGO_SCALE * 100)}
          step={1}
          value={Math.round(scale * 100)}
          activeColor="var(--brand, #1a73e8)"
          blockSize={20}
          onChanging={(e) => onScale(e.detail.value / 100)}
          onChange={(e) => onScale(e.detail.value / 100)}
        />
        <Text className="hint">
          上限 {Math.round(MAX_LOGO_SCALE * 100)}%，再大会超出纠错能力导致无法识别
        </Text>
      </View>
    </View>
  );
}
