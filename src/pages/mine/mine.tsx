/**
 * 我的会员页：会员状态 + 套餐购买 + 开源声明入口 + 版本。
 */
import { View, Text, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useState } from 'react';
import { useUserStore, selectIsMember } from '../../store/userStore';
import { PLANS, FEATURES, formatPrice } from '../../config/features';
import { purchase } from '../../services/payment';
import './mine.scss';

export default function Mine() {
  const membership = useUserStore((st) => st.membership);
  const isMember = useUserStore(selectIsMember);
  const setMembership = useUserStore((st) => st.setMembership);
  const [buying, setBuying] = useState<string | null>(null);

  const onBuy = async (planId: string) => {
    if (buying) return;
    setBuying(planId);
    try {
      const m = await purchase(planId);
      setMembership(m);
      Taro.showToast({ title: '开通成功', icon: 'success' });
    } catch (e: any) {
      const msg = String(e?.errMsg || e?.message || '');
      if (!msg.includes('cancel')) {
        Taro.showToast({ title: '开通失败：' + (msg || '未知错误'), icon: 'none' });
      }
    } finally {
      setBuying(null);
    }
  };

  return (
    <View className="page">
      <View className={`status-card ${isMember ? 'vip' : ''}`}>
        {isMember ? (
          <>
            <Text className="title">👑 会员生效中</Text>
            <Text className="sub">
              到期时间：{new Date(membership.expireAt).toLocaleDateString()}
            </Text>
          </>
        ) : (
          <>
            <Text className="title">普通用户</Text>
            <Text className="sub">开通会员解锁全部风格并去除水印</Text>
          </>
        )}
      </View>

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
              onClick={() => onBuy(p.id)}
            >
              ¥{formatPrice(p.price)}
            </Button>
          </View>
        ))}
      </View>

      {FEATURES.mockPay && (
        <Text className="mock-tip">
          当前为演示支付模式（未接入真实微信支付），点击即模拟开通。上线前将 FEATURES.mockPay 置为
          false 并部署支付云函数。
        </Text>
      )}

      <View className="links">
        <View className="link" onClick={() => Taro.navigateTo({ url: '/pages/notices/notices' })}>
          <Text>开源声明</Text>
          <Text className="arrow">›</Text>
        </View>
      </View>

      <Text className="version">v0.3.0 · 会员权益：全部风格 · 去水印</Text>
    </View>
  );
}
