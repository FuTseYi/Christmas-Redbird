import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { scene, camera } from './scene.js';
import { STATE } from './config.js';
import { createSnowflakeTexture } from './utils.js';

export const bird = new T.Group();
let model;
const wings = [];
const eyes = [];
const hat = new T.Group();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sphere = new T.SphereGeometry(1, 40, 28);
const smooth = T.MathUtils.smoothstep;

function oval(parent, material, x, y, z, a, b, c) {
    const mesh = new T.Mesh(sphere, material);
    mesh.scale.set(a,b,c);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
}

function band(parent, material, radius, width, height, y) {
    const ring = new T.Mesh(new T.TorusGeometry(radius, width, 20, 64), material);
    ring.rotation.x = Math.PI / 2;
    ring.scale.z = height / width;
    ring.position.y = y;
    parent.add(ring);
    return ring;
}

function santaHat(red, snow) {
    // 用弯曲的中心线和逐渐缩小的圆截面做出下垂的帽尖。
    const path = new T.CatmullRomCurve3([
        [0,-.05], [-.025,.43], [-.23,.85], [-.63,1.12], [-1.06,1.03], [-1.38,.58],
    ].map(([x,y]) => new T.Vector3(x,y,0)));
    const cloth = new T.TubeGeometry(path,40,1,48,false);
    const pos = cloth.attributes.position;
    const v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
        const t = Math.floor(i/(cloth.parameters.radialSegments+1))/cloth.parameters.tubularSegments;
        const center = path.getPointAt(t);
        const radius = 1.01 * (1-t)**1.72 + .075;
        v.fromBufferAttribute(pos,i).sub(center).multiplyScalar(radius).add(center);
        pos.setXYZ(i,v.x,v.y,v.z*.92);
    }
    cloth.computeVertexNormals();
    hat.add(new T.Mesh(cloth,red));
    band(hat,snow,.971,.19,.208,0).scale.y = .94;
    oval(hat,snow,-1.38,.53,0,.31,.32,.31);
    // 斜戴在头冠右侧，露出火焰形轮廓。
    hat.position.set(32, 148, 0);
    hat.scale.set(-32, 32, 32);
    model.add(hat);
}

function addScarf() {
    const mint = new T.MeshStandardMaterial({color:0x00816b,roughness:.88});
    const gold = new T.MeshStandardMaterial({color:0xffbc32,metalness:.46,roughness:.32});
    const scarf = new T.Group();
    scarf.position.y = 83;
    scarf.scale.z = .93;
    model.add(scarf);
    band(scarf,mint,71,5.6,6,0);
    band(scarf,gold,75,.86,.85,-3.6);
    const knot = new T.Group();
    knot.position.set(-37,-2,67);
    knot.rotation.set(0,-.45,-.22);
    scarf.add(knot);
    oval(knot,mint,0,-10,0,6,16,3.2);
    oval(knot,gold,0,0,3,5,5,5);
    oval(knot,mint,0,-1,7.9,1,1,.5);
}

export async function createBird() {
    const gltf = await new GLTFLoader().loadAsync('./assets/redbird/birdie.glb');
    model = gltf.scene.getObjectByName('BirdieStudy');
    // 模型原点在脚底，飞行与翻滚绕身体中心旋转。
    model.scale.setScalar(.0167);
    model.position.y = -1.11;
    bird.add(model);
    for (const name of ['WingLeft','WingRight']) {
        wings.push(model.getObjectByName(name));
    }
    model.traverse(node => {
        if (node.isMesh) node.material.envMapIntensity = .42;
        if (node.name.startsWith('Liner')) eyes.push(node.parent);
    });
    santaHat(new T.MeshStandardMaterial({color:0xc60c2a}),
        new T.MeshStandardMaterial({color:0xfff4e1}));
    addScarf();
    scene.add(bird,shadow,trail);
    scheduleFlight();
}

const soft = createSnowflakeTexture();
const shadow = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0x030b1c, depthWrite: false }));
shadow.scale.set(5,.82,1);
const sparks = new T.BufferGeometry();
const positions = new T.BufferAttribute(new Float32Array(72*3),3);
sparks.setAttribute('position', positions);
const trail = new T.Points(sparks, new T.PointsMaterial({
    color: 0xffca5f, map: soft, size: .8, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
}));
trail.frustumCulled = false;

let route, launched, duration, next, previousMode;
let trip = 0;
let rollStart = -Infinity;
const perch = new T.Vector3();
const tangent = new T.Vector3();
const heading = new T.Quaternion();

function scheduleFlight() {
    next = performance.now() + 10500;
}

export function fly() {
    if (!model || STATE.intro || STATE.mode === 'FOCUS') return;
    const now = performance.now();
    if (route) {
        if (now - rollStart > 900 && now + 1050 < launched + duration*1000) {
            rollStart = Math.max(now, launched + 650);
        }
        return;
    }
    const w = Math.min(13, camera.aspect*13.2);
    const paths = [
        [[-.7,-3,14],[0,1,19],[.86,4,10],[.72,8,-2],[0,9,-7],[-.77,5,-4],[-1,-1,4]],
        [[-.95,-2,6],[-.63,6,0],[0,9,6],[.73,5,9],[.93,-2,11],[.25,-5,16],[-.33,-5,14]],
        [[-.92,-1,9],[-.62,6,8],[0,1,10],[.76,-4,12],[.94,2,8],
            [.58,7,6],[0,1,14],[-.62,-4,14]],
    ];
    const points = paths[trip++ % paths.length].map(([x,y,z]) => new T.Vector3(w*x,y,z));
    route = new T.CatmullRomCurve3([perch.clone(), ...points, perch.clone()]);
    launched = now;
    rollStart = -Infinity;
    duration = route.getLength() / 11;
}

function updateTrail(u) {
    const length = Math.min(.115, u);
    for (let i = 0; i < positions.count; i++) {
        const f = i/positions.count;
        route.getPointAt(u-f*length, tangent);
        positions.setXYZ(i, tangent.x + .62*f*Math.sin(i*34), tangent.y + .6*f*Math.cos(i*7), tangent.z);
    }
    positions.needsUpdate = true;
    trail.material.opacity = .85*smooth(u,0,.09)*(1-smooth(u,.82,1));
}

export function updateBird(now) {
    if (!model) return;
    const t = now / 1000;
    bird.visible = shadow.visible = !STATE.intro && STATE.mode !== 'FOCUS';
    trail.visible = false;
    if (!bird.visible) {
        route = null;
        scheduleFlight();
        return;
    }
    perch.set(-Math.min(11.9, camera.aspect*14),-10.65,8.6);
    if (!route && !reduced.matches && (now >= next || (previousMode === 'TREE' && STATE.mode === 'SCATTER'))) fly();
    previousMode = STATE.mode;
    const u = route ? T.MathUtils.clamp((now-launched)/(1000*duration),0,1) : 0;
    const lift = smooth(u,0,.1)*(1-smooth(u,.88,1));
    const flap = t*18;
    const sway = reduced.matches ? 0 : Math.sin(t*2);
    bird.position.copy(perch);
    bird.rotation.set(0,.19+.17*sway,0);
    if (route) {
        const progress = u*u*(3-2*u);
        route.getPointAt(progress,bird.position);
        route.getTangentAt(progress,tangent);
        heading.setFromEuler(new T.Euler(-tangent.y*.55, Math.atan2(tangent.x,tangent.z),
            .25*Math.sin(progress*12), 'YXZ'));
        bird.quaternion.slerp(heading,lift);
        const roll = smooth(now-rollStart,0,850);
        if (roll > 0 && roll < 1) {
            bird.rotateZ(2*Math.PI*roll);
            bird.position.y += 1.45*Math.sin(Math.PI*roll);
        }
        bird.position.y += .11*lift*Math.sin(flap-.7);
        updateTrail(progress);
        trail.visible = true;
        if (u >= 1) {
            route = null;
            scheduleFlight();
        }
    }
    bird.scale.setScalar(1.31 + lift*.14);
    shadow.position.copy(perch);
    shadow.position.y -= 1.46;
    shadow.material.opacity = .75*(1-lift);
    model.rotation.z = .045*sway*(1-lift);
    hat.rotation.z = -.46+.06*lift*Math.sin(flap-.8);
    for (const eye of eyes) eye.scale.y = 1-.94*smooth(Math.cos(1.7*t),.989,1);
    for (const wing of wings) {
        const side = Math.sign(wing.position.x);
        wing.rotation.z = side*T.MathUtils.lerp(.08*sway,.12+.88*Math.sin(flap),lift);
        wing.rotation.y = side*(.1+.34*Math.cos(flap))*lift;
        wing.scale.x = 1+.62*lift;
    }
}
