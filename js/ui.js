import { Raycaster, Vector2 } from 'three';
import { STATE, themes, CONFIG } from './config.js';
import { renderer, camera, resetCamera } from './scene.js';
import { setTheme } from './tree.js';
import { bird, fly } from './bird.js';
import { gifts, playIntro, skipIntro } from './intro.js';
import { handleImageUpload, photoCount } from './photos.js';
import { particleSystem } from './particle.js';
import { saveImage } from './capture.js';

const icons = {
    music: 'M9 18V5l12-3v13M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
    replay: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01',
    full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    palette: 'M12 22a10 10 0 1 1 10-10c0 3-2 4-5 4h-2c-3 0 1 6-3 6ZM6 12h.6M9 7.5h.6M14 7h.6M17 11h.6',
    photo: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 5-6 4 4M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
    letter: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 7l10 7L22 7',
    hand: 'M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8c0 9-10 9-13 4l-4-7q1-3 5 1Z',
    save: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
    close: 'M6 6l12 12M6 18 18 6',
};
const $ = selector => document.querySelector(selector);
const dialog = $('dialog');
let timer;

function toast(message) {
    clearTimeout(timer);
    $('#toast').textContent = message;
    timer = setTimeout(() => $('#toast').textContent = '', 3000);
}

export function setStatus(text) {
    if ($('#webcam-wrapper').hidden) toast(text);
    else $('#status-info').textContent = text;
}
export function setDebug(text) { $('#debug-info').textContent = text; }

function openPanel(id) {
    const section = document.getElementById(id);
    $('#heading').textContent = section.dataset.title;
    dialog.querySelectorAll('section').forEach(el => el.hidden = el !== section);
    $('#count').textContent = '已挂上 ' + photoCount() + ' / ' + CONFIG.photos.maxCount + ' 张';
    if (!dialog.open) dialog.showModal();
}

function setWish() {
    const name = $('#recipient').value.trim();
    const message = $('#message').value.trim() || '愿你平安喜乐，万事胜意';
    $('#to').textContent = name ? 'To ' + name : '';
    $('#blessing').textContent = message;
    $('#subtitle').textContent = name ? name + '，' + message : message;
}

function initPanels() {
    for (const btn of document.querySelectorAll('[data-icon]')) {
        btn.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[btn.dataset.icon] + '"/></svg>');
        if (btn.title) btn.setAttribute('aria-label',btn.title);
    }
    document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openPanel(b.dataset.open));
    $('#close').onclick = () => dialog.close();
    dialog.onclick = e => {
        const box = dialog.getBoundingClientRect();
        if (e.target !== dialog) return;
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
    };
    $('#message').value = '愿你平安喜乐，万事胜意';
    setWish();
    $('form').onsubmit = e => {
        e.preventDefault();
        setWish();
        dialog.close();
    };
    for (const theme of themes) {
        const b = document.createElement('button');
        const chip = document.createElement('i');
        chip.style.background = 'linear-gradient(125deg,' + [theme.ball,theme.light,theme.pine].join(',') + ')';
        b.append(chip,theme.name);
        b.setAttribute('aria-pressed',theme === STATE.theme);
        b.onclick = () => {
            setTheme(theme);
            for (const item of $('#palette').children) item.setAttribute('aria-pressed',item === b);
            dialog.close();
        };
        $('#palette').append(b);
    }
    for (const input of document.querySelectorAll('#photos input')) {
        input.onchange = async e => {
            const before = photoCount();
            dialog.close();
            STATE.mode = 'TREE';
            await handleImageUpload(e);
            toast('新增 ' + (photoCount()-before) + ' 张照片，共 ' + photoCount() + ' 张');
        };
    }
    const audio = $('audio');
    $('#audio-file').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        if (audio.src) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(file);
        audio.hidden = false;
        $('#track').textContent = file.name;
        e.target.value = '';
        try { await audio.play(); } catch { $('#track').textContent = '无法播放，请换一首音乐。'; }
    };
    audio.onplay = audio.onpause = () => $('[data-open=music]').classList.toggle('active', !audio.paused);
    const button = $('#camera');
    button.onclick = async () => {
        button.disabled = true;
        dialog.close();
        const active = !$('#webcam-wrapper').hidden;
        try {
            const gestures = await import('./gestures.js');
            if (active) gestures.stopGestures();
            else {
                toast('正在开启手势识别…');
                await gestures.initGestures();
            }
        } catch { toast('手势加载失败，可继续触控操作'); }
        button.disabled = false;
        button.textContent = $('#webcam-wrapper').hidden ? '开启摄像头' : '关闭摄像头';
        $('[data-open=hands]').classList.toggle('active', !$('#webcam-wrapper').hidden);
    };
    $('#reset').onclick = () => {
        STATE.mode = 'TREE';
        resetCamera();
        dialog.close();
    };
    $('#save').onclick = async () => {
        try { if (await saveImage()) return; } catch (e) { console.error(e); }
        toast('保存失败，请检查浏览器下载权限');
    };
    $('#full').hidden = !document.fullscreenEnabled;
    $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    $('#skip').onclick = skipIntro;
    $('#replay').onclick = playIntro;
}

export function initUI() {
    initPanels();
    const canvas = renderer.domElement;
    const ray = new Raycaster();
    let down;
    canvas.addEventListener('pointerdown',e => { down = e.isPrimary ? e : null; });
    canvas.addEventListener('pointerup',e => {
        if (!down || STATE.intro || Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>7) return;
        const point = new Vector2(2*e.clientX/innerWidth-1, 1-2*e.clientY/innerHeight);
        ray.setFromCamera(point,camera);
        if (STATE.mode === 'FOCUS') { STATE.mode = 'TREE'; return; }
        if (bird.visible && ray.intersectObject(bird).length) { fly(); return; }
        const photo = ray.intersectObjects(particleSystem.map(p => p.mesh))[0];
        if (photo) {
            STATE.mode = 'FOCUS';
            STATE.focusTarget = photo.object.parent;
        } else if (gifts.visible && ray.intersectObject(gifts).length) {
            openPanel('card');
        } else {
            STATE.mode = STATE.mode === 'TREE' ? 'SCATTER' : 'TREE';
        }
    });
    $('#hint').onclick = () => { STATE.mode = STATE.mode === 'TREE' ? 'SCATTER' : 'TREE'; };
    window.addEventListener('keydown',e => {
        if (dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if (STATE.intro) {
            if (e.key === 'Escape') skipIntro();
            return;
        }
        switch(e.key.toLowerCase()) {
            case 'b': fly(); break;
            case 'h': document.body.classList.toggle('ui-hidden-all'); break;
            case 's': STATE.mode = 'SCATTER'; break;
            case 't': case 'escape': STATE.mode = 'TREE'; break;
            case 'd': $('#debug-info').hidden = !$('#debug-info').hidden; break;
        }
    });
}

const hints = {
    TREE: '点红鸟飞行　·　点树散开　·　点礼盒看祝福',
    SCATTER: '点空白处聚拢　·　拖动旋转星尘',
    FOCUS: '点击画面返回圣诞树',
};
export function updateHint() {
    if ($('#hint').textContent !== hints[STATE.mode]) $('#hint').textContent = hints[STATE.mode];
}
