// Owner-only customer messaging audience selection. Never exposes contacts to other customers.
// This prepares recipient lists; actual SMS/email delivery must use a secured provider backend.
import {assertOwner} from './order-core.mjs';
export function selectRecipients(session, customers, options={}) {
  assertOwner(session);
  if (!Array.isArray(customers)) throw Error('Customer list required');
  const {channel='sms',town=null,customerIds=null}=options;
  if (!['sms','email'].includes(channel)) throw Error('Unsupported channel');
  if(customerIds!==null && !Array.isArray(customerIds)) throw Error('Invalid selection');
  const selected=customerIds===null?null:new Set(customerIds);
  const seen=new Set();
  return customers.filter(c=>{
    if(!c || c.marketing_opt_in!==1 && c.marketingOptIn!==true)return false;
    if(town && String(c.town||'').toLowerCase()!==String(town).toLowerCase())return false;
    if(selected && !selected.has(c.id))return false;
    const address=channel==='sms'?c.phone:c.email;
    if(typeof address!=='string'||!address.trim())return false;
    const normalized=address.trim().toLowerCase().replace(channel==='sms'?/[\s()-]/g:/^$/g,'');
    if(seen.has(normalized))return false;
    seen.add(normalized);return true;
  }).map(c=>({customerId:c.id,channel,destination:channel==='sms'?c.phone.trim():c.email.trim()}));
}
export function validateBroadcast(session,message,recipients){
  assertOwner(session);
  if(typeof message!=='string'||!message.trim()||message.length>1000)throw Error('Message must be 1–1000 characters');
  if(!Array.isArray(recipients)||recipients.length===0)throw Error('No opted-in recipients');
  if(recipients.length>1000)throw Error('Batch exceeds limit');
  return {message:message.trim(),recipientCount:recipients.length};
}
