// Stripe Checkout adapter. Server-side only. Never expose STRIPE_SECRET_KEY.
// Requires authenticated order ownership and an existing, server-priced order.
import {createHmac,timingSafeEqual} from 'node:crypto';
export function verifyStripeSignature(payload,header,secret,now=Math.floor(Date.now()/1000)){
 if(!secret||!header||typeof payload!=='string')throw Error('Missing webhook signature');
 const entries=header.split(',').map(x=>x.trim().split('='));
 const timestamp=entries.find(x=>x[0]==='t')?.[1];
 const signatures=entries.filter(x=>x[0]==='v1').map(x=>x[1]);
 if(!timestamp||!/^[0-9]+$/.test(timestamp)||Math.abs(now-Number(timestamp))>300||!signatures.length)throw Error('Invalid webhook timestamp/signature');
 const expected=createHmac('sha256',secret).update(timestamp+'.'+payload).digest('hex');
 if(!signatures.some(sig=>/^[0-9a-f]{64}$/i.test(sig)&&timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(expected,'hex'))))throw Error('Invalid webhook signature');
 return JSON.parse(payload);
}
export async function createCheckoutSession({secretKey,order,customerEmail,successUrl,cancelUrl,fetchImpl=fetch}){
 if(!secretKey?.startsWith('sk_'))throw Error('Stripe server key missing');
 if(!order?.id||!Number.isSafeInteger(order.totalCents)||order.totalCents<50)throw Error('Invalid priced order');
 for(const url of [successUrl,cancelUrl])if(typeof url!=='string'||!url.startsWith('https://'))throw Error('HTTPS return URLs required');
 const body=new URLSearchParams({mode:'payment',success_url:successUrl,cancel_url:cancelUrl,'line_items[0][price_data][currency]':'aud','line_items[0][price_data][unit_amount]':String(order.totalCents),'line_items[0][price_data][product_data][name]':'Steele Road Farms order '+order.id,'line_items[0][quantity]':'1','metadata[order_id]':order.id,'payment_intent_data[metadata][order_id]':order.id});
 if(customerEmail)body.set('customer_email',customerEmail);
 const response=await fetchImpl('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+secretKey,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':'srf-checkout-'+order.id},body});
 const data=await response.json();
 if(!response.ok||!data.id||!data.url)throw Error('Stripe session creation failed');
 return {id:data.id,url:data.url};
}
export function paidOrderFromWebhook(event){
 if(event?.type!=='checkout.session.completed'&&event?.type!=='checkout.session.async_payment_succeeded')return null;
 const session=event.data?.object;
 if(session?.payment_status!=='paid'||!session.metadata?.order_id||!Number.isSafeInteger(session.amount_total))return null;
 return {orderId:session.metadata.order_id,totalCents:session.amount_total,stripeSessionId:session.id};
}
