import * as T from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, scene, camera, renderer } from './scene.js';
import { createSnowflakeTexture } from './utils.js';

const { count, dustCount, treeHeight, treeRadius } = CONFIG.particles;
const rand = Math.random;
const tau = Math.PI * 2;
const uniforms = {
    pine: { value: new T.Color() }, light: { value: new T.Color() },
    time: { value: 0 }, spread: { value: 0 }, reveal: { value: 1 }, pixels: { value: 1 },
};
const ornaments = [];
const dummy = new T.Object3D();
const star = new T.Group();
const orb = new T.Group();
const floor = new T.Group();
let balls;

export function setTheme(theme) {
    STATE.theme = theme;
    uniforms.pine.value.set(theme.pine).convertLinearToSRGB();
    uniforms.light.value.set(theme.light).convertLinearToSRGB();
    scene.getObjectByName('backdrop').material.uniforms.tint.value.set(theme.sky);
    document.documentElement.style.setProperty('--gold', theme.light);
    for (let i = 0; i < count; i++) {
        balls.setColorAt(i, new T.Color(i % 4 < 2 ? theme.ball : i % 4 === 2 ? theme.light : '#fff4d5'));
    }
    balls.instanceColor.needsUpdate = true;
}

function polar(height, radius, angle) {
    return new T.Vector3(Math.cos(angle)*radius, (height-.5)*treeHeight, Math.sin(angle)*radius);
}

function ribbon(h) {
    return polar(h, treeRadius * (1 - h) + .46, h * tau * 4.6 + 1);
}

// 每颗星尘的起点、终点和闪烁相位只生成一次，动画在顶点着色器里插值。
function createStardust() {
    const position = [], target = [], data = [];
    const total = dustCount + 2700;
    for (let i = 0; i < total; i++) {
        const h = Math.pow(rand(), 1.28);
        const a = rand() * tau;
        let p, kind;
        if (i < dustCount) {
            const branch = (h * 9 + .09 * Math.sin(13*a) + rand()*.09) % 1;
            const r = treeRadius * (1-h) * (.62 + .36 * (1-branch) + .1*rand());
            p = polar(h, r * (rand() < .22 ? rand() : 1), a);
            kind = rand() < .048 ? 1 : 0;
        } else if (i < dustCount + 2000) {
            const t = .025 + .94 * ((i-dustCount)+rand())/2000;
            p = ribbon(t);
            p.y += (rand()-.5) * (i % 4 ? .14 : .78);
            kind = 2;
        } else {
            p = polar(h, treeRadius*(1-h) + rand()*4, a);
            kind = 3;
        }
        position.push(...p.toArray());
        const q = new T.Vector3().randomDirection().multiplyScalar(8 + 24*rand());
        target.push(q.x*1.3, q.y*.72, q.z);
        data.push(kind, rand(), rand());
    }
    const geometry = new T.BufferGeometry();
    for (const [name, array] of Object.entries({ position, target, data })) {
        geometry.setAttribute(name, new T.Float32BufferAttribute(array, 3));
    }
    const material = new T.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `
            attribute vec3 target, data;
            uniform float spread, time, reveal, pixels;
            uniform vec3 pine, light;
            varying vec4 shade;
            varying float sparkle;
            void main() {
                float delay = data.z*.4;
                float m = smoothstep(delay,delay+.6,spread);
                float h = position.y / 24. + .5;
                float birth = smoothstep(h*.84,h*.84+.16,reveal);
                vec3 p = mix(position, target, m);
                float phase = data.y*122.;
                p.y += m*sin(time*.6+phase);
                if(data.x>2.5) p.y += sin(time*.6+phase)*.62;
                p.xz *= 1.+(1.-birth)*.65;
                vec4 mv = modelViewMatrix * vec4(p,1.);
                gl_Position = projectionMatrix * mv;
                float blink = .55+.45*sin(time*(1.5+data.z*2.)+phase);
                bool leaf = data.x < .5;
                float size = leaf ? 1.65+data.y*3. : 2.6+data.y*4.2;
                sparkle = !leaf && data.y>.956 ? pow(blink,5.) : 0.;
                gl_PointSize = max(1., (size+sparkle*22.)*pixels/(-mv.z));
                vec3 color = leaf ? mix(pine,light,data.y*data.y*.38) : mix(light,vec3(1.),data.z*.18);
                float intensity = leaf ? .26+.4*blink : .51+.8*blink;
                if(data.x==2.) {
                    intensity *= .67;
                    color = mix(light*vec3(1.,.82,.48), vec3(1.), .07);
                }
                intensity *= 1.-.74*smoothstep(.68,1.,h)*(1.-m);
                if(data.x>2.5) intensity *= .52;
                shade = vec4(color, intensity*birth*(1.+.25*m));
            }`,
        fragmentShader: `
            varying vec4 shade;
            varying float sparkle;
            void main() {
                vec2 p = abs(gl_PointCoord-.5)*2.;
                float r = length(p);
                float core = exp(-r*r*10.) + .11*max(0.,1.-r);
                float flare = max(0.,1.-r) * exp(-min(p.x,p.y)*24.);
                gl_FragColor = vec4(shade.rgb, shade.a*(core+sparkle*flare));
            }`,
    });
    mainGroup.add(new T.Points(geometry, material));
}

export function glow(parent, size, color, opacity) {
    const sprite = new T.Sprite(new T.SpriteMaterial({
        map: createSnowflakeTexture(), color, opacity, transparent: true,
        blending: T.AdditiveBlending, depthWrite: false,
    }));
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
}

export function createTree() {
    createStardust();
    balls = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14),
        new T.MeshStandardMaterial({ metalness: .65, roughness: .19 }), count);
    balls.frustumCulled = false;
    mainGroup.add(balls);
    for (let i = 0; i < count; i++) {
        const h = .025+.88*Math.pow((i+rand())/count, 1.3);
        ornaments.push({
            home: polar(h, treeRadius*(1-h)*.91, i*2.4),
            away: new T.Vector3().randomDirection().multiplyScalar(10+rand()*13),
            size: (.18+rand()*.29)*(1-.5*h),
        });
    }
    const facets = [];
    for (let i = 0; i < 10; i++) {
        facets.push(0,0,.55);
        for (const j of [i+1,i]) {
            const r = j%2 ? .63 : 1.48;
            facets.push(r*Math.sin(j*Math.PI/5), r*Math.cos(j*Math.PI/5), 0);
        }
    }
    const gem = new T.BufferGeometry();
    gem.setAttribute('position', new T.Float32BufferAttribute(facets, 3));
    gem.computeVertexNormals();
    star.add(new T.Mesh(gem, new T.MeshStandardMaterial({
        color: 0xffd05b, emissive: 0xd8820f, metalness: .52, roughness: .28,
    })));
    glow(star, 10, 0xffa02b, .25);
    glow(star, 3, 0xffd271, .36).position.z = .65;
    glow(orb, 4, 0xffcb64, .6);
    glow(orb, 1.3, 0xfffedd, 1);
    star.position.y = 13;
    scene.add(star, floor);
    mainGroup.add(orb);
    floor.position.y = -12.7;
    glow(floor, 1, 0xffaa54, .32).scale.set(26, 4, 1);
    glow(floor, 1, 0xffd774, .42).scale.set(15, 1.2, 1);
    setTheme(STATE.theme);
}

export function syncPixelSize() {
    uniforms.pixels.value = renderer.domElement.height * .098;
}

export function updateTree(dt, time, reveal) {
    const u = uniforms;
    u.time.value = time;
    syncPixelSize();
    u.reveal.value = reveal;
    u.spread.value = T.MathUtils.damp(u.spread.value, STATE.mode === 'TREE' ? 0 : 1, 3.7, dt);
    const spread = u.spread.value;
    ornaments.forEach(({ home, away, size }, i) => {
        dummy.position.lerpVectors(home, away, spread);
        const start = (home.y/treeHeight+.5)*.84;
        dummy.scale.setScalar(size * T.MathUtils.smoothstep(reveal, start, start+.16));
        dummy.updateMatrix();
        balls.setMatrixAt(i, dummy.matrix);
    });
    balls.instanceMatrix.needsUpdate = true;
    star.scale.setScalar((1-spread) * T.MathUtils.smoothstep(reveal, .91, 1) * (1+.045*Math.sin(time*3)));
    star.quaternion.copy(camera.quaternion);
    floor.visible = spread < .6 && reveal > .02;
    orb.visible = reveal > 0 && reveal < 1;
    if (orb.visible) {
        const progress = T.MathUtils.smoothstep(reveal, 0, .085);
        orb.position.copy(ribbon(reveal)).multiplyScalar(progress);
        orb.position.y += (1-progress)*(-6);
    }
}
