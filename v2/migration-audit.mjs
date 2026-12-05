// Safe, read-only reconciliation of customer and order exports before migration.
// No customer records are written or logged by this module.
export function auditMigration(source, target) {
  const issues=[];
  for(const [label,data] of [['source',source],['target',target]]){
    if(!data||!Array.isArray(data.customers)||!Array.isArray(data.orders))throw Error(label+' export must contain customers and orders arrays');
    for(const type of ['customers','orders']){
      const ids=new Set();
      for(const record of data[type]){
        if(!record||typeof record.id!=='string'||!record.id.trim()){issues.push(label+': '+type+' missing ID');continue;}
        if(ids.has(record.id))issues.push(label+': '+type+' duplicate ID '+record.id);
        ids.add(record.id);
      }
    }
  }
  const byId=(rows)=>new Map(rows.filter(r=>r&&typeof r.id==='string').map(r=>[r.id,r]));
  const sourceCustomers=byId(source.customers),targetCustomers=byId(target.customers);
  const sourceOrders=byId(source.orders),targetOrders=byId(target.orders);
  for(const id of sourceCustomers.keys())if(!targetCustomers.has(id))issues.push('Missing customer '+id);
  for(const [id,order] of sourceOrders){
    const migrated=targetOrders.get(id);
    if(!migrated){issues.push('Missing order '+id);continue;}
    for(const field of ['customer_id','total_cents','payment_status','delivery_date']){
      if(order[field]!==migrated[field])issues.push('Order '+id+' changed '+field);
    }
  }
  for(const order of target.orders)if(order?.customer_id&&!targetCustomers.has(order.customer_id))issues.push('Orphaned order '+order.id);
  return {safeToSwitch:issues.length===0,issues,counts:{sourceCustomers:source.customers.length,targetCustomers:target.customers.length,sourceOrders:source.orders.length,targetOrders:target.orders.length}};
}
