/**
 * 我的会员页：会员状态 + 套餐购买 + 开源声明入口。
 * 会员状态一律以服务端校验结果为准，并区分「校验中/校验失败/非会员/会员」四态。
 */
import { View, Text, Button } from '@tarojs/components';
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro';
import { useState } from 'react';
import { useUserStore, selectIsMember } from '../../store/userStore';
import { PLANS, FEATURES, formatPrice } from '../../config/features';
import { purchase } from '../../services/payment';
import './mine.scss';

export default function Mine() {
  const membership = useUserStore((st) => st.membership);
  const isMember = useUserStore(selectIsMember);
  const verify = useUserStore((st) => st.verify);
  const setMembership = useUserStore((st) => st.setMembership);
  const [buying, setBuying] = useState<string | null>(null);

  useDidShow(() => {
    void verify();
  });

  // 下拉强制重新校验（支付后开通滞后时用得上）
  usePullDownRefresh(async () => {
    await verify(true);
    Taro.stopPullDownRefresh();
  });

  const onBuy = async (planId: string) => {
    if (buying) return;
    setBuying(planId);
    try {
      const m = await purchase(planId);
      setMembership(m);
      Taro.showToast({ title: '开通成功', icon: 'success' });
    } catch (e: any) {
      const msg = String(e?.errMsg || e?.message || '');
      // 用户主动取消支付不算错误，不打扰
      if (!msg.includes('cancel')) {
        Taro.showModal({ title: '未能完成开通', content: msg || '未知错误', showCancel: false });
      }
    } finally {
      setBuying(null);
    }
  };

  const renderStatus = () => {
    if (membership.status === 'verifying') {
      return (
        <>
          <Text className="title">会员状态校验中…</Text>
          <Text className="sub">正在向服务器确认</Text>
        </>
      );
    }
    if (membership.status === 'error') {
      return (
        <>
          <Text className="title">⚠️ 会员状态待确认</Text>
          <Text className="sub">
            {membership.error || '网络异常'}，暂按非会员使用。下拉可重试
          </Text>
        </>
      );
    }
    if (isMember) {
      return (
        <>
          <Text className="title">👑 会员生效中</Text>
          <Text className="sub">
            到期时间：{new Date(membership.expireAt).toLocaleDateString()}
          </Text>
        </>
      );
    }
    return (
      <>
        <Text className="title">普通用户</Text>
        <Text className="sub">开通会员解锁全部风格并去除水印</Text>
      </>
    );
  };

  return (
    <View className="page">
      <View className={`status-card ${isMember ? 'vip' : ''}`}>{renderStatus()}</View>

      <View className="plans">
        {PLANS.map((p) => (
          <View className="plan" key={p.id}>
            <View className="plan-info">
              <Text className="plan-name">{p.name}</Text>
              <Text className="plan-desc">{p.desc}</Text>
            </View>
            <Button
              className="plan-btn"
              loading={buying === p.id}
              disabled={!!buying}
              onClick={() => onBuy(p.id)}
            >
              ¥{formatPrice(p.price)}
            </Button>
          </View>
        ))}
      </View>

      {FEATURES.mockPay && (
        <Text className="mock-tip">
          当前为演示支付模式（未接入真实微信支付），点击即模拟开通，会员状态仅存本地。
          上线前须将 FEATURES.mockPay 置为 false 并部署 pay / membership 云函数。
        </Text>
      )}

      <View className="links">
        <View className="link" onClick={() => Taro.navigateTo({ url: '/pages/notices/notices' })}>
          <Text>开源声明</Text>
          <Text className="arrow">›</Text>
        </View>
      </View>

      <Text className="version">v0.4.0 · 会员权益：全部风格 · 去水印</Text>
    </View>
  );
}
