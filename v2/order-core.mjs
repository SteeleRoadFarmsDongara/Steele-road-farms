export const BOX_PRICES = Object.freeze({small:3000,standard:5500,large:10000});
export function validateOrder(input) {
  if (!input || typeof input !== 'object') throw Error('Order required');
  if (typeof input.idempotencyKey !== 'string' || !/^[a-zA-Z0-9_-]{12,100}$/.test(input.idempotencyKey)) throw Error('Valid unique checkout key required');
  if (!['delivery','pickup'].includes(input.fulfillment)) throw Error('Invalid fulfillment');
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 40) throw Error('Items required');
  const items = input.items.map(({sku,quantity}) => {
    if (!Object.hasOwn(BOX_PRICES,sku)) throw Error('Unknown product');
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 15) throw Error('Invalid quantity');
    return {sku,quantity,unitPriceCents:BOX_PRICES[sku]};
  });
  if (items.reduce((n,i)=>n+i.quantity,0)>15) throw Error('Maximum 15 boxes per checkout');
  const subtotalCents=items.reduce((n,i)=>n+i.quantity*i.unitPriceCents,0);
  const deliveryCents=input.fulfillment==='delivery'?500:0;
  return {idempotencyKey:input.idempotencyKey,fulfillment:input.fulfillment,items,subtotalCents,deliveryCents,totalCents:subtotalCents+deliveryCents,paymentStatus:'unpaid'};
}
export function assertOwner(session) {
  if (!session || session.authenticated!==true || session.role!=='owner') throw Error('Forbidden');
  return true;
}
export function assertCustomerOwns(session,customerId) {
  if (!session || session.authenticated!==true || (session.role!=='owner' && !(session.role==='customer' && session.customerId===customerId))) throw Error('Forbidden');
  return true;
}