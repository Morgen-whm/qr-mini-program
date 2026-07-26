/**
 * 二维码识别：从用户上传的二维码图片中读出内容。
 *
 * 设计说明（重要）：
 *   识别出内容后，我们是用引擎**重新生成**艺术二维码，而不是去"美化"用户那张图的像素。
 *   原因：直接改像素无法保证纠错结构完整，很容易做出扫不出的码；
 *   而重新生成能让全部风格、Logo、纠错等级都正常工作，且可扫描性可控。
 *
 * 两条识别路径：
 *   1. 相册选图 + jsQR 本地识别（离线、无需授权摄像头，主路径）
 *   2. 微信原生扫码（scanCode，可选相册）——对拍歪、模糊、带背景的照片更鲁棒，作为兜底
 */
import Taro from '@tarojs/taro';
import jsQR from 'jsqr';

/** 送入识别前把图片缩放到的最大边长。太大解码慢，太小会丢失细节。 */
const DECODE_MAX_SIDE = 800;

export type DecodeErrorCode = 'CANCELLED' | 'NO_CANVAS' | 'LOAD_FAILED' | 'NOT_FOUND';

export class QRDecodeError extends Error {
  readonly code: DecodeErrorCode;
  constructor(code: DecodeErrorCode, message: string) {
    super(message);
    this.name = 'QRDecodeError';
    this.code = code;
  }
}

/** 按最大边长等比缩放，返回绘制尺寸 */
export function fitSize(
  width: number,
  height: number,
  maxSide = DECODE_MAX_SIDE,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width: Math.round(width), height: Math.round(height) };
  const ratio = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/** 取到页面上用于解码的离屏 canvas 节点 */
function getCanvasNode(canvasId: string): Promise<any> {
  return new Promise((resolve, reject) => {
    Taro.createSelectorQuery()
      .select(`#${canvasId}`)
      .fields({ node: true, size: true })
      .exec((res) => {
        const node = res && res[0] && res[0].node;
        if (!node) {
          reject(new QRDecodeError('NO_CANVAS', '解码画布未就绪，请稍后重试'));
          return;
        }
        resolve(node);
      });
  });
}

function loadImageOnCanvas(canvas: any, src: string): Promise<any> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const img = canvas.createImage();
    img.onload = () => {
      if (settled) return;
      settled = true;
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      reject(new QRDecodeError('LOAD_FAILED', '图片加载失败'));
    };
    setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new QRDecodeError('LOAD_FAILED', '图片加载超时'));
    }, 10000);
    img.src = src;
  });
}

/**
 * 从图片路径识别二维码内容。
 * @param imagePath 本地临时文件路径
 * @param canvasId  页面上用于解码的隐藏 canvas（type="2d"）的 id
 */
export async function decodeFromImage(imagePath: string, canvasId: string): Promise<string> {
  const canvas = await getCanvasNode(canvasId);
  const ctx = canvas.getContext('2d');
  const img = await loadImageOnCanvas(canvas, imagePath);

  const { width, height } = fitSize(img.width || 0, img.height || 0);
  canvas.width = width;
  canvas.height = height;
  ctx.clearRect(0, 0, width, height);
  // 铺白底：透明背景的 PNG 直接解码会因为 alpha 变成全黑而失败
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  // 先按常规解码；失败再允许反色（浅色码/深色底的情况）
  const result =
    jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' }) ||
    jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });

  if (!result || !result.data) {
    throw new QRDecodeError(
      'NOT_FOUND',
      '没能识别出二维码。请裁剪到只留二维码、保证画面清晰后重试。',
    );
  }
  return result.data;
}

/** 相册选图 → 识别（主路径） */
export async function importFromAlbum(canvasId: string): Promise<string> {
  let path: string;
  try {
    const res = await Taro.chooseImage({
      count: 1,
      sizeType: ['original'], // 二维码要清晰，不用压缩图
      sourceType: ['album', 'camera'],
    });
    path = res.tempFilePaths && res.tempFilePaths[0];
    if (!path) throw new QRDecodeError('CANCELLED', '未选择图片');
  } catch (e: any) {
    if (e instanceof QRDecodeError) throw e;
    throw new QRDecodeError('CANCELLED', '未选择图片');
  }
  return decodeFromImage(path, canvasId);
}

/**
 * 微信原生扫码识别（兜底）。
 * 微信自带的解码器对拍歪、模糊、带背景的照片比 jsQR 更鲁棒，
 * 且在扫码界面里也能从相册选图。
 */
export async function importByScan(): Promise<string> {
  try {
    const res = await Taro.scanCode({
      scanType: ['qrCode'],
      onlyFromCamera: false, // 允许在扫码界面里选相册图片
    });
    if (!res.result) {
      throw new QRDecodeError('NOT_FOUND', '未识别到二维码内容');
    }
    return res.result;
  } catch (e: any) {
    if (e instanceof QRDecodeError) throw e;
    const msg = String(e?.errMsg || '');
    if (msg.includes('cancel')) throw new QRDecodeError('CANCELLED', '已取消');
    throw new QRDecodeError('NOT_FOUND', '扫码识别失败');
  }
}
