/**
 * 生成页：输入内容 → 选风格 → 调参/选色 → 实时预览 → 去结果页导出。
 */
import { View, Text, Textarea, Button, Canvas } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { useMemo, useState } from 'react';
import QRPreview from '../../components/QRPreview';
import StylePicker from '../../components/StylePicker';
import ParamPanel from '../../components/ParamPanel';
import ColorPicker from '../../components/ColorPicker';
import LogoUploader from '../../components/LogoUploader';
import { useQRStore, toGenerateOptions } from '../../store/qrStore';
import { useUserStore, selectIsMember } from '../../store/userStore';
import { ErrorCorrectLevel, GenerateOptions } from '../../engine';
import { track } from '../../services/analytics';
import { WATERMARK_TEXT } from '../../config/features';
import { importFromAlbum, importByScan, QRDecodeError } from '../../services/qrDecode';
import './index.scss';

/** 用于识别用户上传二维码的隐藏画布 id */
const DECODE_CANVAS_ID = 'qr-decode-canvas';

const LEVELS: ErrorCorrectLevel[] = ['L', 'M', 'Q', 'H'];

export default function Index() {
  const s = useQRStore();
  const isMember = useUserStore(selectIsMember);
  const verify = useUserStore((st) => st.verify);

  // 每次进入页面向服务端校验会员状态（内部有 TTL，不会每次都发请求）
  useDidShow(() => {
    void verify();
  });

  const [importing, setImporting] = useState(false);

  /** 导入已有二维码：识别出内容后交给引擎重新生成艺术二维码 */
  const runImport = async (fn: () => Promise<string>, source: string) => {
    if (importing) return;
    setImporting(true);
    Taro.showLoading({ title: '识别中' });
    try {
      const content = await fn();
      s.setText(content);
      Taro.hideLoading();
      track('qr_import_success', { source });
      Taro.showToast({ title: '识别成功', icon: 'success' });
    } catch (e: any) {
      Taro.hideLoading();
      if (e?.code === 'CANCELLED') return;
      track('qr_import_failed', { source, code: e?.code });

      // 相册识别失败时，引导用微信原生扫码重试——它对拍歪/模糊的照片更鲁棒
      if (source === 'album' && e instanceof QRDecodeError && e.code === 'NOT_FOUND') {
        const r = await Taro.showModal({
          title: '没能识别出二维码',
          content: '可以裁剪到只留二维码后重试，或改用微信扫码识别（对拍摄的照片更准）。',
          confirmText: '扫码识别',
          cancelText: '知道了',
        });
        if (r.confirm) await runImport(importByScan, 'scan');
        return;
      }
      Taro.showToast({ title: e?.message || '识别失败', icon: 'none', duration: 2500 });
    } finally {
      setImporting(false);
    }
  };

  const onLockedStyle = () => {
    track('premium_style_locked_tap');
    Taro.showModal({
      title: '会员专享风格',
      content: '开通会员即可解锁全部风格并去除水印',
      confirmText: '去开通',
      success: (r) => {
        if (r.confirm) Taro.navigateTo({ url: '/pages/mine/mine' });
      },
    });
  };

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

  // 有 Logo 时纠错等级由引擎强制为 H，UI 上锁定并说明原因
  const levelLocked = !!s.logoSrc;

  const goResult = () => {
    if (!s.text.trim()) {
      Taro.showToast({ title: '请先输入内容', icon: 'none' });
      return;
    }
    Taro.navigateTo({ url: '/pages/result/result' });
  };

  return (
    <View className="page">
      <View
        className="member-entry"
        onClick={() => Taro.navigateTo({ url: '/pages/mine/mine' })}
      >
        <Text>{isMember ? '👑 会员已开通' : '开通会员 · 解锁全部风格 · 去水印'}</Text>
        <Text className="arrow">›</Text>
      </View>

      <View className="preview-wrap">
        <QRPreview
          text={s.text || ' '}
          options={options}
          size={240}
          watermark={isMember ? undefined : WATERMARK_TEXT}
        />
      </View>

      <View className="card">
        <View className="card-head">
          <Text className="card-title nomb">内容</Text>
          <View className="import-btns">
            <Text
              className={`import-btn ${importing ? 'disabled' : ''}`}
              onClick={() => runImport(() => importFromAlbum(DECODE_CANVAS_ID), 'album')}
            >
              导入二维码图片
            </Text>
            <Text
              className={`import-btn ${importing ? 'disabled' : ''}`}
              onClick={() => runImport(importByScan, 'scan')}
            >
              扫码
            </Text>
          </View>
        </View>
        <Textarea
          className="text-input"
          value={s.text}
          placeholder="输入网址、文本，或导入一张已有二维码图片"
          maxlength={800}
          autoHeight
          onInput={(e) => s.setText(e.detail.value)}
        />
        <Text className="import-hint">
          导入后会识别出原二维码的内容，再用所选风格重新生成，保证清晰可扫
        </Text>
      </View>

      <View className="card">
        <Text className="card-title">风格</Text>
        <StylePicker
          value={s.styleId}
          onChange={s.setStyle}
          isMember={isMember}
          onLocked={onLockedStyle}
        />
        <ParamPanel styleId={s.styleId} params={s.params} onChange={s.setParam} />
      </View>

      <View className="card">
        <Text className="card-title">中心 Logo</Text>
        <LogoUploader
          src={s.logoSrc}
          scale={s.logoScale}
          onPick={(src) => {
            s.setLogo(src);
            track('logo_add');
          }}
          onScale={s.setLogoScale}
          onRemove={() => s.setLogo(null)}
        />
      </View>

      <View className="card">
        <Text className="card-title">前景色</Text>
        <ColorPicker value={s.foreground} onChange={s.setForeground} />
        <Text className="card-title mt">背景色</Text>
        <ColorPicker value={s.background} onChange={s.setBackground} />
      </View>

      <View className="card">
        <Text className="card-title">纠错等级</Text>
        <View className="level-row">
          {LEVELS.map((lv) => {
            const active = levelLocked ? lv === 'H' : s.level === lv;
            return (
              <View
                key={lv}
                className={`level-chip ${active ? 'active' : ''} ${levelLocked ? 'disabled' : ''}`}
                onClick={() => {
                  if (levelLocked) {
                    Taro.showToast({ title: '有 Logo 时需固定为 H', icon: 'none' });
                    return;
                  }
                  s.setLevel(lv);
                }}
              >
                <Text>{lv}</Text>
              </View>
            );
          })}
        </View>
        <Text className="level-hint">
          {levelLocked
            ? '已添加 Logo，等级固定为 H（30% 冗余）以保证可扫描'
            : '等级越高越抗遮挡与磨损，但可容纳的内容更少'}
        </Text>
      </View>

      {/* 识别用的离屏画布：不参与布局，仅用于把上传图片画出来取像素 */}
      <Canvas type="2d" id={DECODE_CANVAS_ID} className="decode-canvas" />

      <View className="footer">
        <Button className="btn ghost" onClick={() => Taro.navigateTo({ url: '/pages/history/history' })}>
          历史
        </Button>
        <Button className="btn primary" onClick={goResult}>
          生成并导出
        </Button>
      </View>
    </View>
  );
}
