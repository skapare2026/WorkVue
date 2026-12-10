import { z } from 'zod';
export const STATUTORY_CATEGORIES = ['PF','ESI','Professional tax','LWF','Salary TDS','Gratuity','Bonus','Minimum wage','Working hours','Overtime','Leave','Holidays'] as const;
export const parameterSchema = z.object({category:z.enum(STATUTORY_CATEGORIES),jurisdiction:z.string().trim().min(2).max(120),effective_from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),effective_to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),parameters:z.record(z.union([z.string().max(500),z.number().finite(),z.boolean()])),source_reference:z.string().trim().max(1000),review_status:z.enum(['unverified','reviewed'])}).refine(v => !v.effective_to || v.effective_to >= v.effective_from,'Effective end cannot precede start').refine(v => v.review_status !== 'reviewed' || v.source_reference.length > 0,'Reviewed settings need a source reference');
export function canAcknowledge(status:string,kind:string,requested:string,isHR:boolean,effective:string|null,today:string) { return status==='approved' && !!effective && effective<=today && (kind===requested || (kind==='consent' && requested==='withdrawal')) && (requested!=='contract' || isHR); }
export function sameTenant(actorCompany:string|null,targetCompany:string) { return actorCompany!==null && actorCompany===targetCompany; }
export function gpsPrivacyAllowed(workDate:string,holidays:string[],leave:{from_date:string;to_date:string;status:string}[]) { return !holidays.includes(workDate) && !leave.some(l => l.status==='Approved' && l.from_date<=workDate && l.to_date>=workDate); }
export function complianceCsv(rows:unknown[][]) { return rows.map(row => row.map(v => { const value=String(v??''); return '"'+((typeof v==='string' && /^[=+\-@\t\r]/.test(value))?"'"+value:value).replace(/"/g,'""')+'"'; }).join(',')).join('\n'); }

export const EXPORT_APPROVAL_HOURS = 24;
export const exportApprovalCutoff = (now:number) => new Date(now-EXPORT_APPROVAL_HOURS*60*60*1000).toISOString();
