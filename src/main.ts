import '@visuallyjs/browser-ui/css/visuallyjs.css';
import './neighbourhood-views.css';
import { createSurface, newInstance, HierarchyLayout } from '@visuallyjs/browser-ui';
import rawData from './assets/dataset';
import { parse } from './data-adapter';
import options from './render-options';
const data = parse(rawData);
for (const node of data.nodes as any[])
    node.parts = (node.formula || '').match(/([A-Z]+)|([0-9]+)|-/g)?.map(c => ({ word: isNaN(parseInt(c)) ? c : '', number: isNaN(parseInt(c)) ? '' : c, c })) || [];
let focus = data.nodes[0].id;
const root = document.querySelector<HTMLElement>('#app')!;
root.innerHTML = '<div class="vjs-nv-main"><div class="vjs-nv-taskbar"><div class="vjs-nv-taskbar-links"></div><div class="vjs-nv-taskbar-actions"><button id="show-all">Show All</button><button id="hide-all">Hide All</button></div></div><div id="canvas" style="flex:1;min-height:0;position:relative"></div></div>';
const host = root.firstElementChild!;
const types = ['successors', 'predecessors', 'neighbours', 'siblings'];
const hidden: Record<string, boolean> = Object.fromEntries(types.map(t => [t, false]));
const view = { nodes: { base: { template: '<div class="base">{{label}}</div>', events: { tap: p => select(p.obj.id) } }, formula: { template: '<div class="formula"><div class="title">{{label}}</div><div class="formula-value"><r-each in="parts"><span data-c="{{c}}">{{word}}</span><sub>{{number}}</sub></r-each></div></div>', events: { tap: p => select(p.obj.id) } } } };
const surface = createSurface(document.querySelector<HTMLElement>('#canvas')!, { ...options, view } as any);
surface.model.load({ data });
const popups = new Map<string, ReturnType<typeof newInstance>>();
for (const type of types) {
    const popup = document.createElement('div');
    popup.id = type;
    popup.className = 'popup';
    popup.dataset.hidden = 'false';
    const title = document.createElement('div');
    title.className = 'title';
    title.append(document.createTextNode(type[0].toUpperCase() + type.slice(1)));
    const toggle = document.createElement('div');
    toggle.className = 'toggle-btn';
    toggle.textContent = '_';
    title.append(toggle);
    const content = document.createElement('div');
    content.className = 'content';
    popup.append(title, content);
    host.append(popup);
    const model = newInstance();
    const paper = model.renderPaper(content, { ...options, view, wheel: { zoom: false }, enablePan: false, zoomToFit: true, layout: { type: HierarchyLayout.type, options: { invert: type === 'predecessors', getRootNode: () => type === 'successors' || type === 'predecessors' ? focus : undefined } } } as any);
    popups.set(type, model);
    const button = document.createElement('button');
    button.textContent = type[0].toUpperCase() + type.slice(1);
    button.className = 'active';
    button.dataset.popup = type;
    document.querySelector('.vjs-nv-taskbar-links')!.append(button);
    const flip = () => { hidden[type] = !hidden[type]; refreshVisibility(); };
    button.addEventListener('click', flip);
    title.addEventListener('click', flip);
}
function select(id: string) { focus = id; surface.centerOn(id); surface.model.setSelection(id); refresh(); }
function subset(type: string) {
    const ids = new Set<string>([focus]);
    let edges: any[] = [];
    if (type === 'successors') {
        const stack = [focus];
        while (stack.length) {
            const id = stack.pop()!;
            for (const edge of data.edges.filter(e => e.source === id)) {
                edges.push(edge);
                if (!ids.has(edge.target)) {
                    ids.add(edge.target);
                    stack.push(edge.target);
                }
            }
        }
    }
    else if (type === 'predecessors') {
        edges = data.edges.filter(e => e.target === focus);
        edges.forEach(e => ids.add(e.source));
    }
    else if (type === 'neighbours') {
        edges = data.edges.filter(e => e.target === focus || e.source === focus);
        edges.forEach(e => { ids.add(e.source); ids.add(e.target); });
    }
    else {
        const parent = data.edges.find(e => e.target === focus);
        if (parent) {
            ids.add(parent.source);
            edges = data.edges.filter(e => e.source === parent.source);
            edges.forEach(e => ids.add(e.target));
        }
    }
    return { nodes: data.nodes.filter(n => ids.has(n.id)), edges };
}
function refresh() { for (const type of types)
    popups.get(type)!.load({ data: subset(type) }); }
function refreshVisibility() { for (const type of types) {
    document.querySelector<HTMLElement>('#' + type)!.dataset.hidden = String(hidden[type]);
    document.querySelector<HTMLElement>('#' + type + ' .content')!.style.display = hidden[type] ? 'none' : '';
    document.querySelector('#' + type + ' .toggle-btn')!.textContent = hidden[type] ? '+' : '_';
    document.querySelector('[data-popup="' + type + '"]')!.classList.toggle('active', !hidden[type]);
} refresh(); }
document.querySelector('#show-all')!.addEventListener('click', () => { types.forEach(t => hidden[t] = false); refreshVisibility(); });
document.querySelector('#hide-all')!.addEventListener('click', () => { types.forEach(t => hidden[t] = true); refreshVisibility(); });
refresh();
