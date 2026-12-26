import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG, STATE } from './config.js';

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
export const mainGroup = new THREE.Group();
export const clock = new THREE.Clock();
export let renderer, controls;

export function initScene() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.particles.pixelRatio));
    document.querySelector('main').append(renderer.domElement);
    scene.add(mainGroup);
    scene.background = new THREE.Color(0x030c22);

    // 背景始终贴合屏幕，转动相机时不会跟随树身移动。
    const sky = new THREE.TextureLoader().load('./assets/night.png');
    sky.colorSpace = THREE.SRGBColorSpace;
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { sky: { value: sky }, tint: { value: new THREE.Color() }, crop: { value: 1 }, ground: { value: .2 } },
        vertexShader: `varying vec2 vUv;
            void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
        fragmentShader: `varying vec2 vUv;
            uniform sampler2D sky;
            uniform vec3 tint;
            uniform float crop, ground;
            void main() {
                float y = vUv.y < ground ? .16*vUv.y/ground : .16+.84*(vUv.y-ground)/(1.-ground);
                vec2 uv = vec2(.5 + (vUv.x-.5)*crop, y);
                vec3 c = texture2D(sky, uv).rgb;
                gl_FragColor = vec4(c*tint + (1.-tint.g)*c.b*tint*.32,1.);
                #include <colorspace_fragment>
            }`,
        depthWrite: false, depthTest: false,
    }));
    backdrop.name = 'backdrop';
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -10;
    scene.add(backdrop);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    const light = new THREE.DirectionalLight(0xffe4af, 2.2);
    light.position.set(-5, 9, 6);
    scene.add(light, new THREE.HemisphereLight(0xfff4de, 0x6071ae, 1));

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minPolarAngle = 1.14;
    controls.maxPolarAngle = 1.92;
    controls.addEventListener('start', () => { STATE.userControllingCamera = true; });
    controls.addEventListener('end', () => { STATE.userControllingCamera = false; });
    window.addEventListener('resize', resize);
    resize();
}

function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    scene.getObjectByName('backdrop').material.uniforms.crop.value = Math.min(1, camera.aspect * .82);
    resetCamera();
}

export function resetCamera() {
    // 给顶部祝福与底部工具栏各留出空间，窄屏同时按树宽取景。
    const top = innerWidth <= 900 && innerHeight > 620 ? .24 : .20;
    const bottom = Math.max(.15, (innerHeight <= 620 ? 66 : 137) / innerHeight);
    const height = Math.max(29/(1-top-bottom), 22.6/camera.aspect);
    scene.getObjectByName('backdrop').material.uniforms.ground.value = .5 - (top-bottom)/2 - 12.8/height + .032;
    const distance = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    controls.minDistance = distance * .44;
    controls.maxDistance = distance * 1.7;
    controls.target.set(0, height*(top-bottom)/2 + .3, 0);
    camera.position.set(0, controls.target.y + 3, distance);
    controls.update();
}
