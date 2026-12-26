import { createBird, updateBird } from './bird.js';
import { STATE } from './config.js';
import { initScene, scene, camera, controls, renderer, mainGroup, clock } from './scene.js';
import { createTree, updateTree } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { initPhotos, loadInitialPhotos } from './photos.js';
import { particleSystem, updateParticles } from './particle.js';
import { initUI, updateHint } from './ui.js';
import { initDemo, updateDemo } from './demo.js';
import { createGifts, playIntro, updateIntro } from './intro.js';

function pickRandomPhoto() {
    return particleSystem[Math.floor(Math.random()*particleSystem.length)]?.mesh;
}

let demo;

function animate(now) {
    const dt = Math.min(clock.getDelta(), .1);
    updateDemo(dt, pickRandomPhoto);
    const reveal = updateIntro(now);
    if (STATE.mode === 'SCATTER' && STATE.hand.detected) {
        mainGroup.rotation.y += (STATE.hand.x*Math.PI - mainGroup.rotation.y) * 3*dt;
        mainGroup.rotation.x += (STATE.hand.y*.75 - mainGroup.rotation.x) * 3*dt;
    } else if (!STATE.userControllingCamera) {
        mainGroup.rotation.y = (mainGroup.rotation.y + .115*dt) % (2*Math.PI);
        mainGroup.rotation.x *= Math.exp(-dt*3);
    }
    controls.update();
    updateTree(dt, clock.elapsedTime, reveal);
    updateParticles(dt, reveal);
    updateSnow(dt);
    updateBird(now);
    if (!demo) updateHint();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

try {
    initScene();
    createTree();
    createGifts();
    createBird().catch(error => console.error('红火火模型加载失败', error));
    createSnow();
    initPhotos();
    demo = initDemo(pickRandomPhoto);
    if (!demo) initUI();
    if (!demo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let seen = false;
        try { seen = sessionStorage.getItem('redbird-seen'); } catch {}
        if (!seen) playIntro();
    }
    loadInitialPhotos();
    requestAnimationFrame(animate);
} catch (error) {
    document.getElementById('toast').textContent = '无法启动 3D 场景，请检查浏览器的 WebGL 支持';
    console.error(error);
}
