// Validate fortnightly Monday Geraldton delivery / Tuesday farm pickup.
// Configure the Monday anchor to the farm's confirmed delivery Monday before enabling checkout.
const DAY_MS=86400000;
function dateParts(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Invalid ISO date');
 const d=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw Error('Invalid calendar date');
 return d;
}
export function validateFulfillmentDate({deliveryDate,fulfillment,anchorMonday,cutoffDays=4}){
 const day=dateParts(deliveryDate),anchor=dateParts(anchorMonday);
 if(anchor.getUTCDay()!==1)throw Error('Anchor must be Monday');
 if(!['delivery','pickup'].includes(fulfillment))throw Error('Invalid fulfillment');
 const weekday=fulfillment==='delivery'?1:2;
 if(day.getUTCDay()!==weekday)throw Error('Incorrect weekday for fulfillment');
 const cycleMonday=new Date(day.getTime()-(fulfillment==='pickup'?DAY_MS:0));
 const weeks=Math.round((cycleMonday-anchor)/(7*DAY_MS));
 if(weeks<0||weeks%2!==0)throw Error('Not a scheduled fortnight');
 if(!Number.isInteger(cutoffDays)||cutoffDays<0||cutoffDays>14)throw Error('Invalid cutoff');
 return {valid:true,cycleMonday:cycleMonday.toISOString().slice(0,10),cutoffDate:new Date(cycleMonday.getTime()-cutoffDays*DAY_MS).toISOString().slice(0,10)};
}
export function validateCheckoutWindow(options,now=new Date()){
 const schedule=validateFulfillmentDate(options);
 // Thursday 23:59:59 Australia/Perth (UTC+08), ahead of scheduled Monday.
 const cutoffUtc=Date.parse(schedule.cutoffDate+'T15:59:59.999Z');
 if(now.getTime()>cutoffUtc)throw Error('Order cutoff has passed');
 return schedule;
}
