/**
 * 结果页：大图预览 + 分辨率选择 + 保存相册 + 分享。进入时把当前配置写入历史。
 *
 * 导出用的是一块离屏画布（按所选分辨率绘制），与屏幕预览分离，
 * 这样预览保持流畅，导出又能拿到高清图。
 */
import { View, Text, Button } from '@tarojs/components';
import Taro, { useLoad, useDidShow, useShareAppMessage } from '@tarojs/taro';
import { useMemo, useRef, useState } from 'react';
import QRPreview from '../../components/QRPreview';
import { useQRStore, toGenerateOptions } from '../../store/qrStore';
import { useUserStore, selectIsMember } from '../../store/userStore';
import { GenerateOptions } from '../../engine';
import { saveCanvasToAlbum } from '../../services/export';
import { addHistory } from '../../services/history';
import { track } from '../../services/analytics';
import {
  WATERMARK_TEXT,
  EXPORT_SIZES,
  DEFAULT_EXPORT_SIZE_ID,
} from '../../config/features';
import './result.scss';

export default function Result() {
  const s = useQRStore();
  const isMember = useUserStore(selectIsMember);
  const verify = useUserStore((st) => st.verify);
  const exportRef = useRef<{ canvas: any; pixelSize: number } | null>(null);
  const [sizeId, setSizeId] = useState(DEFAULT_EXPORT_SIZE_ID);
  const [saving, setSaving] = useState(false);

  // 导出前确认会员状态，避免用缓存/过期结果决定是否加水印
  useDidShow(() => {
    void verify();
  });

  const options = useMemo<GenerateOptions>(
    () => toGenerateOptions(s.snapshot()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      s.styleId,
      s.level,
      s.foreground,
      s.background,
      s.margin,
      s.params,
      s.logoSrc,
      s.logoScale,
    ],
  );

  useLoad(() => {
    addHistory(s.snapshot());
  });

  useShareAppMessage(() => ({
    title: '我做了个好看的二维码',
    path: '/pages/index/index',
  }));

  // 非会员选中的高清档会被降级为标准档
  const selected = EXPORT_SIZES.find((e) => e.id === sizeId) || EXPORT_SIZES[0];
  const effective = selected.premium && !isMember ? EXPORT_SIZES[0] : selected;
  const watermark = isMember ? undefined : WATERMARK_TEXT;

  const onPickSize = (id: string) => {
    const target = EXPORT_SIZES.find((e) => e.id === id);
    if (target && target.premium && !isMember) {
      track('premium_export_locked_tap', { sizeId: id });
      Taro.showModal({
        title: '高清导出为会员权益',
        content: '开通会员可导出 1440 / 2160 高清图，并去除水印',
        confirmText: '去开通',
        success: (r) => {
          if (r.confirm) Taro.navigateTo({ url: '/pages/mine/mine' });
        },
      });
      return;
    }
    setSizeId(id);
  };

  const onSave = async () => {
    if (saving) return;
    if (!exportRef.current) {
      Taro.showToast({ title: '还在生成，请稍候', icon: 'none' });
      return;
    }
    setSaving(true);
    try {
      Taro.showLoading({ title: '保存中' });
      await saveCanvasToAlbum(exportRef.current.canvas, exportRef.current.pixelSize);
      Taro.hideLoading();
      track('save_album', { isMember, px: effective.px });
      Taro.showToast({ title: '已保存到相册', icon: 'success' });
    } catch (e: any) {
      Taro.hideLoading();
      const msg = String(e?.errMsg || e?.message || '未知错误');
      if (!msg.includes('cancel')) {
        Taro.showToast({ title: '保存失败：' + msg, icon: 'none' });
      }
    } finally {
      setSaving(false);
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
          watermark={watermark}
        />
        <Text className="content-preview">{s.text}</Text>
      </View>

      <View className="card">
        <Text className="card-title">导出分辨率</Text>
        <View className="size-row">
          {EXPORT_SIZES.map((e) => {
            const locked = e.premium && !isMember;
            return (
              <View
                key={e.id}
                className={`size-chip ${effective.id === e.id ? 'active' : ''} ${locked ? 'locked' : ''}`}
                onClick={() => onPickSize(e.id)}
              >
                <Text>{e.label}</Text>
                {locked && <Text className="lock">🔒</Text>}
              </View>
            );
          })}
        </View>
      </View>

      {!isMember && (
        <View
          className="upsell"
          onClick={() => {
            track('remove_watermark_tap');
            Taro.navigateTo({ url: '/pages/mine/mine' });
          }}
        >
          <Text>开通会员去除水印，解锁全部风格与高清导出 ›</Text>
        </View>
      )}

      <View className="actions">
        <Button className="btn primary" loading={saving} onClick={onSave}>
          保存到相册（{effective.px}px）
        </Button>
        <Button className="btn ghost" openType="share">
          分享给好友
        </Button>
      </View>

      {/* 离屏导出画布：按所选分辨率绘制，不参与页面布局 */}
      <View className="offscreen">
        <QRPreview
          text={s.text || ' '}
          options={options}
          size={100}
          pixelSizeOverride={effective.px}
          canvasId="qrcanvas-export"
          watermark={watermark}
          onReady={(canvas, pixelSize) => {
            exportRef.current = { canvas, pixelSize };
          }}
          onError={() => undefined}
        />
      </View>
    </View>
  );
}
