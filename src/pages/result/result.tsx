/**
 * 结果页：大图预览 + 保存相册 + 分享。进入时把当前配置写入历史。
 */
import { View, Text, Button } from '@tarojs/components';
import Taro, { useLoad, useDidShow, useShareAppMessage } from '@tarojs/taro';
import { useMemo, useRef } from 'react';
import QRPreview from '../../components/QRPreview';
import { useQRStore } from '../../store/qrStore';
import { useUserStore, selectIsMember } from '../../store/userStore';
import { GenerateOptions } from '../../engine';
import { saveCanvasToAlbum } from '../../services/export';
import { addHistory } from '../../services/history';
import { track } from '../../services/analytics';
import { WATERMARK_TEXT } from '../../config/features';
import './result.scss';

export default function Result() {
  const s = useQRStore();
  const isMember = useUserStore(selectIsMember);
  const verify = useUserStore((st) => st.verify);
  const canvasRef = useRef<{ canvas: any; pixelSize: number } | null>(null);

  // 导出前确认会员状态，避免用缓存/过期结果决定是否加水印
  useDidShow(() => {
    void verify();
  });

  const options = useMemo<GenerateOptions>(
    () => ({
      styleId: s.styleId,
      level: s.level,
      foreground: s.foreground,
      background: s.background,
      margin: s.margin,
      params: s.params,
    }),
    [s.styleId, s.level, s.foreground, s.background, s.margin, s.params],
  );

  // 进入结果页即记入历史
  useLoad(() => {
    addHistory(s.snapshot());
  });

  useShareAppMessage(() => ({
    title: '我做了个好看的二维码',
    path: '/pages/index/index',
  }));

  const onSave = async () => {
    if (!canvasRef.current) {
      Taro.showToast({ title: '还在生成，请稍候', icon: 'none' });
      return;
    }
    try {
      Taro.showLoading({ title: '保存中' });
      await saveCanvasToAlbum(canvasRef.current.canvas, canvasRef.current.pixelSize);
      Taro.hideLoading();
      track('save_album', { isMember });
      Taro.showToast({ title: '已保存到相册', icon: 'success' });
    } catch (e: any) {
      Taro.hideLoading();
      Taro.showToast({ title: '保存失败：' + (e?.errMsg || '未知错误'), icon: 'none' });
    }
  };

  return (
    <View className="page">
      <View className="preview-card">
        <QRPreview
          text={s.text || ' '}
          options={options}
          size={300}
          canvasId="qrcanvas-result"
          watermark={isMember ? undefined : WATERMARK_TEXT}
          onReady={(canvas, pixelSize) => {
            canvasRef.current = { canvas, pixelSize };
          }}
        />
        <Text className="content-preview">{s.text}</Text>
      </View>

      {!isMember && (
        <View
          className="upsell"
          onClick={() => {
            track('remove_watermark_tap');
            Taro.navigateTo({ url: '/pages/mine/mine' });
          }}
        >
          <Text>开通会员去除水印，解锁全部风格 ›</Text>
        </View>
      )}

      <View className="actions">
        <Button className="btn primary" onClick={onSave}>
          保存到相册
        </Button>
        <Button className="btn ghost" openType="share">
          分享给好友
        </Button>
      </View>
    </View>
  );
}
