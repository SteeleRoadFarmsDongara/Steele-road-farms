import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import {validateOrder,assertOwner,assertCustomerOwns} from './order-core.mjs';
export class FarmStore {
 constructor(path=':memory:') {
  this.db=new DatabaseSync(path);
  this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,name TEXT NOT NULL,phone TEXT,email TEXT,address TEXT,town TEXT,marketing_opt_in INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES customers(id),checkout_key TEXT NOT NULL UNIQUE,fulfillment TEXT NOT NULL,delivery_date TEXT NOT NULL,items_json TEXT NOT NULL,subtotal_cents INTEGER NOT NULL,delivery_cents INTEGER NOT NULL,total_cents INTEGER NOT NULL,payment_status TEXT NOT NULL DEFAULT 'unpaid',created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS notification_outbox(id TEXT PRIMARY KEY,kind TEXT NOT NULL,reference_id TEXT NOT NULL,payload_json TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS orders_date_idx ON orders(delivery_date,fulfillment);`);
 }
 addCustomer(session,customer){
  if(!session?.authenticated || !['owner','customer'].includes(session.role))throw Error('Forbidden');
  const id=customer.id||randomUUID();
  if(session.role==='customer'&&id!==session.customerId)throw Error('Forbidden');
  if(typeof customer.name!=='string'||!customer.name.trim()||customer.name.length>160)throw Error('Customer name required');
  this.db.prepare('INSERT INTO customers(id,name,phone,email,address,town,marketing_opt_in,created_at) VALUES(?,?,?,?,?,?,?,?)').run(id,customer.name.trim(),customer.phone||null,customer.email||null,customer.address||null,customer.town||null,customer.marketingOptIn===true?1:0,new Date().toISOString());return id;
 }
 placeOrder(session,customerId,input){
  assertCustomerOwns(session,customerId);const order=validateOrder(input);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.deliveryDate||''))throw Error('Valid delivery date required');
  if(!this.db.prepare('SELECT id FROM customers WHERE id=?').get(customerId))throw Error('Unknown customer');
  const existing=this.db.prepare('SELECT * FROM orders WHERE checkout_key=?').get(order.idempotencyKey);
  if(existing){if(existing.customer_id!==customerId)throw Error('Checkout key already used');return {id:existing.id,alreadyPlaced:true,totalCents:existing.total_cents};}
  const id=randomUUID(),now=new Date().toISOString();this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.prepare('INSERT INTO orders(id,customer_id,checkout_key,fulfillment,delivery_date,items_json,subtotal_cents,delivery_cents,total_cents,payment_status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,customerId,order.idempotencyKey,order.fulfillment,input.deliveryDate,JSON.stringify(order.items),order.subtotalCents,order.deliveryCents,order.totalCents,'unpaid',now);
   this.db.prepare('INSERT INTO notification_outbox(id,kind,reference_id,payload_json,created_at) VALUES(?,?,?,?,?)').run(randomUUID(),'new_order',id,JSON.stringify({orderId:id,deliveryDate:input.deliveryDate,fulfillment:order.fulfillment}),now);
   this.db.exec('COMMIT');
  }catch(e){this.db.exec('ROLLBACK');throw e;}return {id,alreadyPlaced:false,totalCents:order.totalCents};
 }
 getCustomer(session,id){assertCustomerOwns(session,id);return this.db.prepare('SELECT * FROM customers WHERE id=?').get(id)||null;}
 customerBook(session,search=''){assertOwner(session);return this.db.prepare('SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? OR town LIKE ? ORDER BY name COLLATE NOCASE').all(...Array(3).fill('%'+search+'%'));}
 ordersDue(session,date){assertOwner(session);return this.db.prepare('SELECT orders.*,customers.name,customers.phone,customers.address FROM orders JOIN customers ON orders.customer_id=customers.id WHERE delivery_date=? ORDER BY fulfillment,customers.name').all(date);}
 notificationQueue(session){assertOwner(session);return this.db.prepare("SELECT * FROM notification_outbox WHERE status='pending' ORDER BY created_at").all();}
 markNotificationSent(session,id){assertOwner(session);return this.db.prepare("UPDATE notification_outbox SET status='sent',attempts=attempts+1 WHERE id=? AND status='pending'").run(id).changes;}
 exportAll(session){assertOwner(session);return {customers:this.db.prepare('SELECT * FROM customers').all(),orders:this.db.prepare('SELECT * FROM orders').all(),notifications:this.db.prepare('SELECT * FROM notification_outbox').all()};}
 close(){this.db.close();}
}