import test from 'node:test';import assert from 'node:assert/strict';import {availableWorkspaces,workspaceFor,workspaceRoutes} from '../public/catalog/workspace-nav.js';
test('workspace navigation preserves authorized staff context and separates customer routes',()=>{
 assert.deepEqual(availableWorkspaces({}),['customer','developer']);
 assert.deepEqual(availableWorkspaces({seller:true}),['customer','developer','sales']);
 assert.deepEqual(availableWorkspaces({owner:true,seller:true}),['customer','developer','owner']);
 assert.equal(workspaceFor('orders','owner',{owner:true}),'owner');
 assert.equal(workspaceFor('shop','owner',{owner:true}),'customer');
 assert.equal(workspaceFor('owner','customer',{}),'customer');
 assert.equal(workspaceFor('developer','customer',{}),'developer');
 assert.equal(workspaceFor('messages','sales',{seller:true}),'sales');
 assert.equal(workspaceFor('messages','sales',{}),'customer');
 assert.equal(workspaceRoutes.customer.includes('owner'),false);
});
