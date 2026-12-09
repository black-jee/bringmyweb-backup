// Growth Studio input validation. Server-side owner and policy checks remain authoritative.
export function percentBps(value,min,max){if(typeof value!=="string"||!/^\d{1,2}(?:\.\d{1,2})?$/.test(value))throw Error("Enter a valid percentage.");const bps=Math.round(Number(value)*100);if(bps<min||bps>max)throw Error("Percentage outside permitted range.");return bps}

export function durationHours(value,unit){if(typeof value!=="string"||!/^\d{1,5}$/.test(value)||!["hours","days","weeks"].includes(unit))throw Error("Enter a whole-number duration.");const hours=Number(value)*({hours:1,days:24,weeks:168}[unit]);if(!Number.isSafeInteger(hours)||hours<1||hours>8760)throw Error("Choose 1–8760 hours per grant or extension.");return hours}

export function optionalExpiry(value){if(!value)return null;const ms=Date.parse(value);if(!Number.isFinite(ms)||ms<=Date.now())throw Error("Choose a future deadline.");return new Date(ms).toISOString()}

export function discountFinal(standard,bps){if(!Number.isSafeInteger(standard)||standard<50000||standard>10000000||!Number.isInteger(bps)||bps<1||bps>9000)throw Error("Price or discount invalid.");return Math.ceil(standard*(10000-bps)/10000)}

export function validateGrowthOverview(v){if(!v||typeof v.enabled!=="boolean"||!["catalog","passes","offers","rates"].every(k=>Array.isArray(v[k])))throw Error("Growth Studio data unavailable.");if(v.catalog.some(x=>!["tpl_biostudio_v1","tpl_skillbridge_education_v1"].includes(x.package_id)||![90,365].includes(x.days)||!Number.isInteger(x.revision)||!Number.isInteger(x.standard_minor)||x.standard_minor<50000))throw Error("Catalogue data invalid.");return v}
