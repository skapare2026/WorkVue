import {describe,it,expect} from 'vitest';
import {parameterSchema,canAcknowledge,sameTenant,gpsPrivacyAllowed,complianceCsv,exportApprovalCutoff} from '@/lib/compliance';
const valid={category:'PF',jurisdiction:'Tamil Nadu',effective_from:'2026-12-03',effective_to:null,parameters:{rate:12},review_status:'unverified',source_reference:''};
describe('compliance safeguards',()=>{
 it('rejects draft contractual acceptance',()=>expect(canAcknowledge('draft','contract','contract',true,'2026-12-03','2026-12-03')).toBe(false));
 it('allows approved effective contracts only for customer administrators',()=>{expect(canAcknowledge('approved','contract','contract',true,'2026-12-03','2026-12-03')).toBe(true);expect(canAcknowledge('approved','contract','contract',false,'2026-12-03','2026-12-03')).toBe(false);});
 it('does not treat privacy acknowledgment as consent',()=>{expect(canAcknowledge('approved','notice','consent',true,'2026-12-03','2026-12-03')).toBe(false);expect(canAcknowledge('approved','notice','notice',false,'2026-12-03','2026-12-03')).toBe(true);});
 it('allows withdrawal only from optional consent',()=>{expect(canAcknowledge('approved','consent','withdrawal',false,'2026-12-03','2026-12-03')).toBe(true);expect(canAcknowledge('approved','contract','withdrawal',true,'2026-12-03','2026-12-03')).toBe(false);});
 it('does not accept future or undated policies',()=>{expect(canAcknowledge('approved','notice','notice',false,'2026-12-04','2026-12-03')).toBe(false);expect(canAcknowledge('approved','notice','notice',false,null,'2026-12-03')).toBe(false);});
 it('rejects missing membership and modified tenant identifiers',()=>{expect(sameTenant('company-a','company-a')).toBe(true);expect(sameTenant('company-a','company-b')).toBe(false);expect(sameTenant(null,'company-a')).toBe(false);});
 it('rejects invalid effective dates',()=>expect(parameterSchema.safeParse({...valid,effective_to:'2026-12-02'}).success).toBe(false));
 it('requires evidence for reviewed statutory parameters',()=>{expect(parameterSchema.safeParse({...valid,review_status:'reviewed'}).success).toBe(false);expect(parameterSchema.safeParse({...valid,review_status:'reviewed',source_reference:'Official source reviewed'}).success).toBe(true);});
 it('excludes company holidays from GPS collection',()=>{expect(gpsPrivacyAllowed('2026-12-03',['2026-12-03'],[])).toBe(false);expect(gpsPrivacyAllowed('2026-12-03',['2026-12-04'],[])).toBe(true);});
 it('excludes approved leave but not pending leave',()=>{expect(gpsPrivacyAllowed('2026-12-03',[],[{from_date:'2026-12-02',to_date:'2026-12-04',status:'Approved'}])).toBe(false);expect(gpsPrivacyAllowed('2026-12-03',[],[{from_date:'2026-12-02',to_date:'2026-12-04',status:'Pending'}])).toBe(true);});
 it('bounds company export approval to 24 hours',()=>expect(exportApprovalCutoff(Date.parse('2026-12-03T05:23:00Z'))).toBe('2026-12-02T05:23:00.000Z'));
 it('neutralizes formulas in compliance exports',()=>expect(complianceCsv([['=CMD()',-10,'@EMP']])).toBe('"\'=CMD()","-10","\'@EMP"'));
});
