export const requestLabels={details:'Property details',callback:'Callback request',site_visit:'Site visit request'} as const;
export type EnquiryRequest={kind:keyof typeof requestLabels;preferredDate?:string};
export function parseEnquiryRequest(input:Record<string,unknown>,now=new Date()):EnquiryRequest{
 const kind=input.requestKind===undefined?'details':input.requestKind;
 if(typeof kind!=='string'||!Object.hasOwn(requestLabels,kind))throw Error('Select a valid enquiry request.');
 const date=input.preferredDate;
 if(date!==undefined&&date!==''){
  if(kind!=='site_visit'||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Select a valid preferred visit date.');
  const parsed=new Date(date+'T00:00:00Z'),today=now.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date<today||parsed.getTime()>now.getTime()+366*86400000)throw Error('Select a preferred visit date within the next year.');
 }
 return {kind:kind as EnquiryRequest['kind'],...(date?{preferredDate:date as string}:{})};
}
