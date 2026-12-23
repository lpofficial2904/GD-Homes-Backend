import { localityLabel } from './property-localities.ts';
import type { Property } from './properties.ts';

type KeywordProperty = Pick<Property,'title'|'city'|'locality'|'purpose'|'type'|'beds'>;
export function propertyKeywordDefaults(property: KeywordProperty) {
 const kind=property.type==='Plot'?'residential plot':property.type==='Apartment'?'flat':property.type==='Independent House'?'independent house':property.type.toLowerCase();
 const transaction=property.purpose==='Rent'?'for rent':'for sale';
 const locality=localityLabel(property.locality);
 const place=[locality,property.city.trim()].filter(Boolean).join(', ');
 const contextual=kind+' '+transaction+' in '+place;
 const primaryKeyword=property.title.trim()||contextual;
 const secondaryKeywords=[contextual,kind+' '+transaction+' in '+property.city.trim()];
 if(property.type!=='Plot'&&property.beds>0) secondaryKeywords.push(property.beds+' BHK '+kind+' '+transaction+' in '+locality);
 return {primaryKeyword,secondaryKeywords:[...new Set(secondaryKeywords.filter(Boolean))],semanticKeywords:property.type==='Plot'?['plot area','per-gaj asking rate','total asking price']:property.purpose==='Rent'?['monthly asking rent','furnishing','move-in availability']:['floor area','asking price','site visit']};
}
