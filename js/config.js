export const themes = [
    { name: '红鸟之夜', pine: '#25bc94', light: '#ffcf6a', ball: '#df0b21', sky: '#ffffff' },
    { name: '鎏金星光', pine: '#e99b3a', light: '#ffe597', ball: '#ae420a', sky: '#ffbc92' },
    { name: '玫瑰梦境', pine: '#ed73a7', light: '#ffded1', ball: '#b62e73', sky: '#ff9dd7' },
    { name: '冰雪极光', pine: '#57abec', light: '#d4ffff', ball: '#2968ed', sky: '#abecff' },
];

const quality = {
    high:   { count: 160, dustCount: 40000, snowCount: 950, pixelRatio: 2 },
    medium: { count: 120, dustCount: 30000, snowCount: 720, pixelRatio: 1.6 },
    low:    { count: 85, dustCount: 20000, snowCount: 460, pixelRatio: 1.4 },
};
const forced = new URLSearchParams(location.search).get('quality');
const small = matchMedia('(pointer: coarse)').matches || innerWidth < 600;
const tier = Object.hasOwn(quality, forced) ? forced :
    small ? 'low' : navigator.hardwareConcurrency <= 4 ? 'medium' : 'high';

export const CONFIG = {
    particles: { ...quality[tier], treeHeight: 24, treeRadius: 9.4 },
    photos: { maxCount: 120, loops: 3 },
    gestures: { fistExtensionRatio: 1.5, openExtensionRatio: 1.7, pinchRatio: 0.35, minHandSize: 0.02 },
};

export const STATE = {
    mode: 'TREE', focusTarget: null, intro: false, theme: themes[0],
    hand: { detected: false, x: 0, y: 0 },
    userControllingCamera: false,
};
