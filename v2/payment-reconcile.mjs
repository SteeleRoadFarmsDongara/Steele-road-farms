// Reconcile verified Stripe webhook events only; signature verification happens first.
export function reconcilePaidCheckout(store,event){
 if(!event||!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return {ignored:true};
 const session=event.data?.object;
 if(session?.payment_status!=='paid')return {ignored:true};
 const orderId=session.metadata?.order_id;
 if(typeof orderId!=='string'||!orderId||!Number.isSafeInteger(session.amount_total)||session.amount_total<0||session.currency!=='aud')throw Error('Invalid Stripe checkout payment');
 if(typeof session.id!=='string'||!session.id.startsWith('cs_'))throw Error('Invalid Stripe session');
 return store.recordStripePayment({orderId,amountCents:session.amount_total,stripeSessionId:session.id});
}
