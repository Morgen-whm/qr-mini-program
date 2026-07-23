/**
 * 导出：把 Canvas 2D 节点生成临时图片、保存到相册。
 */
import Taro from '@tarojs/taro';

/** 由 Canvas 2D 节点生成临时图片文件路径 */
export function canvasToTempFile(
  canvas: any,
  pixelSize: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    Taro.canvasToTempFilePath({
      canvas,
      x: 0,
      y: 0,
      width: pixelSize,
      height: pixelSize,
      destWidth: pixelSize,
      destHeight: pixelSize,
      success: (res) => resolve(res.tempFilePath),
      fail: reject,
    });
  });
}

/** 保存图片到系统相册（自动处理授权） */
export async function saveToAlbum(tempFilePath: string): Promise<void> {
  const trySave = () =>
    Taro.saveImageToPhotosAlbum({ filePath: tempFilePath });

  try {
    await trySave();
  } catch (e: any) {
    // 用户此前拒绝过授权，引导到设置页重新开启
    if (String(e?.errMsg || '').includes('auth deny') || String(e?.errMsg || '').includes('authorize')) {
      const setting = await Taro.openSetting();
      if (setting.authSetting['scope.writePhotosAlbum']) {
        await trySave();
        return;
      }
    }
    throw e;
  }
}

/** 一步到位：Canvas → 临时文件 → 保存相册，返回临时路径 */
export async function saveCanvasToAlbum(
  canvas: any,
  pixelSize: number,
): Promise<string> {
  const tempFilePath = await canvasToTempFile(canvas, pixelSize);
  await saveToAlbum(tempFilePath);
  return tempFilePath;
}
