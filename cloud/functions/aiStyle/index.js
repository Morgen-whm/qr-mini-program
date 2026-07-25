/**
 * AI 风格云函数（骨架，默认关闭）。
 *
 * ⚠️ 请先读这段再动手：
 * qrbtf 的 AI 部分**不开源**，其模型与权重不可获取，无法照搬。
 * 因此这里只提供一个「服务端代理」的骨架：把二维码点阵 + 提示词转发给
 * **你自己接入的图像生成服务**（自建 SD/ControlNet，或第三方 API）。
 *
 * 存在的价值只有一个：把第三方密钥留在服务端，不落到小程序端。
 * 未接入模型前，本函数会明确返回 not_configured，而不是假装成功。
 *
 * 接入步骤：
 *  1. 在云开发控制台为本函数配置环境变量：
 *     AI_ENDPOINT  你的图像生成服务地址
 *     AI_API_KEY   访问密钥
 *  2. 按你所用服务的协议改写 callProvider()
 *  3. 实现前端入口（目前没有 AI 相关界面），再把 FEATURES.aiStyle 置为 true
 *
 * 关于 ControlNet 类方案的关键点：二维码要保持可扫，
 * 通常做法是把「二维码灰度图」作为控制图，并配合较高的 controlnet 权重，
 * 生成后务必用解码器回验，扫不出就重试或降低风格强度。
 */
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const ENDPOINT = process.env.AI_ENDPOINT || '';
const API_KEY = process.env.AI_API_KEY || '';

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) return { ok: false, error: 'no_openid' };

  if (event && event.action === 'status') {
    return { ok: true, configured: !!(ENDPOINT && API_KEY) };
  }

  if (!event || event.action !== 'generate') {
    return { ok: false, error: 'unknown_action' };
  }

  if (!ENDPOINT || !API_KEY) {
    return {
      ok: false,
      error: 'not_configured',
      message:
        'AI 风格尚未接入：请在云函数环境变量配置 AI_ENDPOINT / AI_API_KEY，并实现 callProvider()。',
    };
  }

  const { text, prompt } = event;
  if (!text || typeof text !== 'string') {
    return { ok: false, error: 'missing_text' };
  }
  // 提示词长度设上限，避免被用来当免费的大模型调用通道
  const safePrompt = String(prompt || '').slice(0, 300);

  // 会员校验：AI 生成成本高，应仅对会员开放
  const member = await cloud.callFunction({
    name: 'membership',
    data: { action: 'get' },
  });
  const active = member.result && member.result.membership && member.result.membership.active;
  if (!active) {
    return { ok: false, error: 'membership_required' };
  }

  try {
    const image = await callProvider({ text, prompt: safePrompt });
    return { ok: true, image };
  } catch (e) {
    console.error('[aiStyle] 生成失败:', e);
    return { ok: false, error: 'provider_failed', message: String((e && e.message) || e) };
  }
};

/**
 * 调用你的图像生成服务。**当前为未实现状态，需按你所用服务补全。**
 * @returns {Promise<string>} 图片地址或 base64
 */
async function callProvider(_params) {
  throw new Error(
    'callProvider 未实现：请按所用图像生成服务（自建 ControlNet / 第三方 API）补全此函数。',
  );
}
