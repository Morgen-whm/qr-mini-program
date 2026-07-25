/**
 * 历史记录页：列表展示，点击回填到生成页，可删除/清空。
 */
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { useState } from 'react';
import QRPreview from '../../components/QRPreview';
import { useQRStore } from '../../store/qrStore';
import { GenerateOptions } from '../../engine';
import { HistoryItem, loadHistory, removeHistory, clearHistory } from '../../services/history';
import './history.scss';

function toOptions(it: HistoryItem): GenerateOptions {
  return {
    styleId: it.styleId,
    level: it.level,
    foreground: it.foreground,
    background: it.background,
    margin: it.margin,
    params: it.params,
  };
}

export default function History() {
  const [list, setList] = useState<HistoryItem[]>([]);
  const loadCfg = useQRStore((st) => st.loadConfig);

  useDidShow(() => setList(loadHistory()));

  const onPick = (it: HistoryItem) => {
    loadCfg({
      text: it.text,
      styleId: it.styleId,
      level: it.level,
      foreground: it.foreground,
      background: it.background,
      margin: it.margin,
      params: it.params,
    });
    Taro.navigateBack();
  };

  const onDelete = (id: string) => {
    removeHistory(id);
    setList(loadHistory());
  };

  const onClear = async () => {
    const r = await Taro.showModal({ title: '清空历史', content: '确定删除全部历史记录？' });
    if (r.confirm) {
      clearHistory();
      setList([]);
    }
  };

  if (list.length === 0) {
    return (
      <View className="empty">
        <Text>还没有历史记录</Text>
      </View>
    );
  }

  return (
    <View className="page">
      <ScrollView scrollY className="list">
        {list.map((it) => (
          <View className="row" key={it.id}>
            <View className="thumb" onClick={() => onPick(it)}>
              <QRPreview
                text={it.text || ' '}
                options={toOptions(it)}
                size={96}
                canvasId={`hist-${it.id}`}
                // 缩略图静默失败即可，否则一屏历史会弹出一连串 toast
                onError={() => undefined}
              />
            </View>
            <View className="meta" onClick={() => onPick(it)}>
              <Text className="text">{it.text}</Text>
              <Text className="sub">
                {it.styleId} · {it.level} · {new Date(it.createdAt).toLocaleString()}
              </Text>
            </View>
            <View className="del" onClick={() => onDelete(it.id)}>
              <Text>删除</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View className="footer">
        <Button className="btn" onClick={onClear}>
          清空历史
        </Button>
      </View>
    </View>
  );
}
