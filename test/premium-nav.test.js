import test from 'node:test';import assert from 'node:assert/strict';import {navIcon,navLabel} from '../public/catalog/premium-nav.js';import {workspaceRoutes} from '../public/catalog/workspace-nav.js';
test('all workspace routes have visible nav labels and accessible SVG icons',()=>{
 const doc={createElementNS(ns,tag){return {tag,attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v},append(x){this.children.push(x)}}}};
 for(const route of new Set(Object.values(workspaceRoutes).flat())){assert.ok(navLabel[route]);const icon=navIcon(route,doc);assert.equal(icon.attrs['aria-hidden'],'true');assert.ok(icon.children.length);}
});
