/**
 * 把当前画面导出成一张可以直接发出去的图片。
 *
 * 用户把自己的照片挂上树之后，最自然的下一步就是截图分享 —— 与其让他们
 * 用系统截图拍到一堆按钮，不如直接给一张干净的、带标题的成品图。
 */
import { syncPixelSize } from './tree.js';
import { scene, camera, renderer } from './scene.js';

/**
 * @returns {Promise<boolean>} 是否成功触发保存
 */
export async function saveImage() {
    const gl = renderer.domElement;

    // 导出时短暂提升画布分辨率，同时按相同比例放大星尘。
    await document.fonts.ready;
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(Math.max(ratio, 2048/Math.max(innerWidth,innerHeight)));
    syncPixelSize();
    renderer.render(scene, camera);

    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(gl, 0, 0);
    renderer.setPixelRatio(ratio);
    syncPixelSize();
    drawTitle(ctx, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `christmas-tree-${stamp}.png`;

    // 不能用 `'download' in link` 做特性检测 —— 这个属性在所有浏览器上都存在，
    // 包括那些会直接忽略它的 iOS Safari，所以分支永远走不到 else。
    // 只能认平台：iOS 上直接开新标签，让用户长按保存。
    const opened = isIOS() ? window.open(url, '_blank') : clickDownload(url, filename);

    // 给浏览器一点时间读完 blob 再释放
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    // 弹窗被拦截时如实返回 false，不然界面会显示「已保存」但其实什么也没发生
    return Boolean(opened);
}

function clickDownload(url, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    return true;
}

function isIOS() {
    // iPadOS 13 起 userAgent 伪装成 Mac，得靠触摸点数量再确认一次
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function drawTitle(ctx, width, height) {
    const size = Math.min(height*.092, width*.122);
    ctx.textAlign = 'center';
    ctx.shadowColor = '#130e16';
    ctx.shadowBlur = 8;
    ctx.font = size + 'px Vibes';
    ctx.fillStyle = '#ffe4a9';
    ctx.fillText('Merry Christmas', width/2, height*.124);
    ctx.font = Math.min(height*.022, width*.037) + 'px "Microsoft YaHei", sans-serif';
    ctx.fillText(document.getElementById('subtitle').textContent, width/2, height*.18, width*.92);
}
