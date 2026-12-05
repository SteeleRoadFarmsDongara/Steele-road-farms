import test from 'node:test';import assert from 'node:assert/strict';import {auditMigration} from './migration-audit.mjs';
const original={customers:[{id:'c1'}],orders:[{id:'o1',customer_id:'c1',total_cents:3500,payment_status:'unpaid',delivery_date:'2026-12-07'}]};
test('matching exports pass',()=>assert.equal(auditMigration(original,structuredClone(original)).safeToSwitch,true));
test('missing customer blocks switch',()=>assert.equal(auditMigration(original,{customers:[],orders:original.orders}).safeToSwitch,false));
test('missing order blocks switch',()=>assert.equal(auditMigration(original,{customers:original.customers,orders:[]}).safeToSwitch,false));
test('changed amount blocks switch',()=>{const target=structuredClone(original);target.orders[0].total_cents=1;assert.equal(auditMigration(original,target).safeToSwitch,false)});
test('changed payment status blocks switch',()=>{const target=structuredClone(original);target.orders[0].payment_status='paid';assert.equal(auditMigration(original,target).safeToSwitch,false)});
test('duplicate customer blocks switch',()=>{const target=structuredClone(original);target.customers.push({id:'c1'});assert.equal(auditMigration(original,target).safeToSwitch,false)});
test('orphan order blocks switch',()=>{const target=structuredClone(original);target.orders[0].customer_id='missing';assert.equal(auditMigration(original,target).safeToSwitch,false)});
