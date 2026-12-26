import * as THREE from 'three';
import { camera, mainGroup } from './scene.js';
import { STATE } from './config.js';

export const particleSystem = [];
const target = new THREE.Vector3();
const inverse = new THREE.Quaternion();

export class Particle {
    constructor(mesh) {
        this.mesh = mesh;
        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3().randomDirection().multiplyScalar(9+Math.random()*8);
    }
}

// 聚焦距离以相机为基准，旋转、缩放及竖屏下照片仍居中。
export function updateParticles(dt, reveal) {
    inverse.copy(mainGroup.quaternion).invert();
    for (const {mesh, posTree, posScatter} of particleSystem) {
        const focus = STATE.mode === 'FOCUS' && STATE.focusTarget === mesh;
        const tree = STATE.mode === 'TREE';
        const distance = 10;
        if (focus) {
            target.set(0,0,-distance).applyQuaternion(camera.quaternion).add(camera.position).applyQuaternion(inverse);
        } else target.copy(tree ? posTree : posScatter);
        if (focus) mesh.position.copy(target);
        else mesh.position.lerp(target, 1-Math.exp(-dt*6));
        mesh.quaternion.copy(inverse).multiply(camera.quaternion);
        const size = focus ? 2*distance*Math.tan(camera.fov*Math.PI/360)*Math.min(.39,camera.aspect*.57) :
            tree ? 1.5 : 2.45;
        mesh.visible = reveal > .94;
        mesh.scale.setScalar(THREE.MathUtils.damp(mesh.scale.x,size,7,dt));
    }
}
