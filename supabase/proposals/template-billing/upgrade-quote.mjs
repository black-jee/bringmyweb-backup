// Pure review-only proration helper. Evidence and ownership must be verified by SQL
// before invoking. Neither snapshot nor remaining time may come from the browser.
export function quoteTemplateUpgrade(source,target,remainingSeconds){
  if(!source||!target||source.packageId!==target.packageId||source.paymentMode!==target.paymentMode||
     !["test","live"].includes(source.paymentMode)||source.currency!=="INR"||target.currency!=="INR"||
     !Number.isSafeInteger(source.pricingRevision)||source.pricingRevision<1||
     !Number.isSafeInteger(target.pricingRevision)||target.pricingRevision<1||
     source.planId===target.planId)throw new Error("Incompatible upgrade identity");
  for(const offer of [source,target]){
    if(!Number.isSafeInteger(offer.amountMinor)||offer.amountMinor<1||
       !Number.isSafeInteger(offer.durationDays)||offer.durationDays<1||offer.durationDays>3660)
      throw new Error("Invalid stored plan terms");
  }
  const duration=source.durationDays*86400;
  if(!Number.isSafeInteger(remainingSeconds)||remainingSeconds<=0||remainingSeconds>duration||
     target.durationDays<=source.durationDays||target.amountMinor<=source.amountMinor)throw new Error("Upgrade unavailable");
  const credit=Number(BigInt(source.amountMinor)*BigInt(remainingSeconds)/BigInt(duration));
  return Object.freeze({sourcePricingRevision:source.pricingRevision,targetPricingRevision:target.pricingRevision,
    sourceAmountMinor:source.amountMinor,targetAmountMinor:target.amountMinor,targetDurationDays:target.durationDays,
    unusedCreditMinor:credit,amountDueMinor:target.amountMinor-credit});
}
