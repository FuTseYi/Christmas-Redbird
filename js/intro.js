import * as T from 'three';
import { scene, controls, resetCamera } from './scene.js';
import { STATE } from './config.js';
import { glow } from './tree.js';

export const gifts = new T.Group();
const lid = new T.Group();
const shine = new T.Group();
let start;

export function createGifts() {
    const gold = new T.MeshStandardMaterial({ color: 0xffcd56, metalness: .65, roughness: .23 });
    const cube = new T.BoxGeometry();
    function box(parent, mat, w, h, d, y) {
        const mesh = new T.Mesh(cube, mat);
        mesh.scale.set(w,h,d);
        mesh.position.y = y;
        parent.add(mesh);
    }
    for (const [x, scale, color] of [[-2.2,.68,0xe79025],[2.25,.78,0x0a695f],[0,1,0xbd061b]]) {
        const gift = new T.Group();
        const top = x ? new T.Group() : lid;
        const paper = new T.MeshStandardMaterial({color, roughness:.34});
        gift.position.set(x, 0, x ? -.85 : 0);
        gift.rotation.y = x ? -.42 : .25;
        gift.scale.setScalar(scale);
        box(gift, paper, 2, 1.55, 1.75, .78);
        box(gift, gold, .32, 1.56, 1.78, .78);
        box(gift, gold, 2.03, 1.56, .32, .78);
        box(top, paper, 2.16, .38, 1.92, 0);
        box(top, gold, .34, .4, 1.94, 0);
        box(top, gold, 2.18, .4, .34, 0);
        for (const s of [-1,1]) {
            const loop = new T.Mesh(new T.TorusGeometry(.37,.085,8,24),gold);
            loop.scale.set(1.15,.57,1);
            loop.rotation.z = s*.45;
            loop.position.set(.37*s,.44,0);
            top.add(loop);
        }
        top.position.y = 1.61;
        gift.add(top);
        gifts.add(gift);
    }
    glow(shine, 6, 0xffad42, .48);
    glow(shine, 2, 0xfff5be, 1);
    gifts.add(shine);
    const pool = glow(gifts, 1, 0xffcb6f, .32);
    pool.scale.set(11,1.1,1);
    pool.position.z = .9;
    gifts.position.set(0,-12.7,6);
    scene.add(gifts);
}

export function playIntro() {
    STATE.mode = 'TREE';
    STATE.intro = true;
    document.body.classList.add('intro');
    resetCamera();
    controls.enabled = false;
    start = performance.now();
}

export function skipIntro() {
    STATE.intro = false;
    controls.enabled = true;
    document.body.classList.remove('intro');
    try { sessionStorage.setItem('redbird-seen', '1'); } catch {}
}

export function updateIntro(now) {
    const t = STATE.intro ? (now-start)/1000 : 6;
    if (STATE.intro && t >= 6) skipIntro();
    const ease = T.MathUtils.smoothstep;
    const open = ease(t,.45,1.45) - ease(t,3,4);
    lid.position.set(-open*1.48,1.61+open*1.7,0);
    lid.rotation.z = open*.56;
    shine.visible = open > 0;
    shine.position.y = 1.5 + open*1.25;
    shine.scale.setScalar(open);
    gifts.scale.setScalar(1+1.7*(1-ease(t,1.3,3.2)));
    gifts.position.y = -12.45 + 9*(1-ease(t,1.3,3.2));
    gifts.visible = STATE.mode === 'TREE';
    return ease(t,2.05,5.75);
}
