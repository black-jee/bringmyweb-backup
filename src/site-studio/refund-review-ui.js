// Review status is distinct from payment status. No provider calls here.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isReviewId(value) { return typeof value === 'string' && UUID.test(value); }
function key(row, live) {
  if (!isReviewId(row?.order_id)) return null;
  if (!live) return row.order_id;
  if (!['publishing','upgrade'].includes(row.order_kind)) return null;
  return row.order_kind+':'+row.order_id;
}
export function attachRefundReviews(orders, reviews, {live, confirmed}) {
  const map = new Map();
  let verified = Boolean(confirmed && Array.isArray(reviews));
  if (verified) {
    for (const review of reviews) {
      const k = key(review, live);
      if (!k || map.has(k) || (live && (!isReviewId(review.review_id) || !['requested','under_review','declined','resolved'].includes(review.review_status)))) {
        verified = false; break;
      }
      map.set(k, review);
    }
  }
  return orders.map(order => ({...order, refundReview: verified ? map.get(key(order, live)) : undefined, refundReviewChecked: verified && key(order, live) !== null}));
}
export function canRequestLiveRefundReview(order) {
  return Boolean(order?.refundReviewChecked === true && !order.refundReview && key(order,true) && order.customer_payment_status === 'paid');
}
export function normalizeRefundReason(reason) {
  if (typeof reason !== 'string') return null;
  const text=reason.trim();
  const length=[...text].length;
  return length>=10 && length<=1000 ? text : null;
}
export function reviewPresentation(review) {
  if (review?.review_id) {
    switch(review.review_status) {
      case 'requested': return {label:'Requested',detail:'Your request is recorded. It does not confirm a refund.'};
      case 'under_review': return {label:'Under review',detail:'Support is investigating. No refund has been confirmed.'};
      case 'declined': return {label:'Declined',detail:'The review was declined. Contact support if you have additional information.'};
      case 'resolved': return {label:'Review closed',detail:'The investigation is closed. This status does not confirm that money was returned; check your payment provider or contact support.'};
      default: return {label:'Status unavailable',detail:'Refresh Billing or contact support.'};
    }
  }
  return {label:typeof review?.ticket_status==='string'?review.ticket_status.replaceAll('_',' '):'Status unavailable',detail:'This is a support review, not confirmation of a refund.'};
}
