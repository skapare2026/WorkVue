import {describe,it,expect} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import {createHmac,randomUUID} from 'node:crypto';
const enabled=!!process.env['SUPABASE_URL']&&!!process.env['SUPABASE_SERVICE_ROLE_KEY']&&!!process.env['SUPABASE_PUBLISHABLE_KEY'];
function totp(secret:string){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const ch of secret.toUpperCase().replace(/=/g,''))bits+=alphabet.indexOf(ch).toString(2).padStart(5,'0');const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const hash=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const offset=(hash[hash.length-1]??0)&15;return ((hash.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');}
describe.skipIf(!enabled)('real database compliance authorization',()=>{
 it('enforces tenant boundaries, MFA, confidential access and draft acceptance',async()=>{
 const url=process.env['SUPABASE_URL']??'';const admin=createClient(url,process.env['SUPABASE_SERVICE_ROLE_KEY']??'',{auth:{persistSession:false,autoRefreshToken:false,storageKey:'compliance-admin-test'}});const client=createClient(url,process.env['SUPABASE_PUBLISHABLE_KEY']??'',{auth:{persistSession:false,autoRefreshToken:false,storageKey:'compliance-user-test'}});
 const a=randomUUID(),b=randomUUID();let user='';
 try{
 const email=`compliance-test-${randomUUID()}@example.com`,password=randomUUID()+'Aa1!';const created=await admin.auth.admin.createUser({email,password,email_confirm:true});if(created.error)throw created.error;user=created.data.user.id;
 const co=await admin.from('companies').insert([{id:a,name:'Disposable compliance test Alpha',company_code:'QA-'+a.slice(0,8),status:'active',is_demo:false},{id:b,name:'Disposable compliance test Beta',company_code:'QA-'+b.slice(0,8),status:'active',is_demo:false}]);if(co.error)throw co.error;
 const role=await admin.from('user_roles').insert({user_id:user,company_id:a,role:'hr_admin'});if(role.error)throw role.error;
 const login=await client.auth.signInWithPassword({email,password});if(login.error)throw login.error;
 const denied=await client.from('compliance_parameters').insert({company_id:a,category:'PF',jurisdiction:'QA',effective_from:'2026-12-03'});expect(!!denied.error).toBe(true);
 const enroll=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Disposable QA'});if(enroll.error)throw enroll.error;
 const verify=await client.auth.mfa.challengeAndVerify({factorId:enroll.data.id,code:totp(enroll.data.totp.secret)});if(verify.error)throw verify.error;
 const own=await client.from('compliance_parameters').insert({company_id:a,category:'PF',jurisdiction:'QA',effective_from:'2026-12-03'}).select('id');if(own.error)throw own.error;expect(own.data).toHaveLength(1);
 const forbidden=await client.from('compliance_parameters').insert({company_id:b,category:'PF',jurisdiction:'QA forbidden',effective_from:'2026-12-03'});expect(!!forbidden.error).toBe(true);
 const cross=await client.from('compliance_parameters').select('id').eq('company_id',b);if(cross.error)throw cross.error;expect(cross.data).toHaveLength(0);
 const reportId=randomUUID();const hidden=await admin.from('confidential_reports').insert({id:reportId,company_id:a,submitted_by:randomUUID(),kind:'grievance',subject:'QA hidden',detail:'Fictional isolated test content'});if(hidden.error)throw hidden.error;
 const reports=await client.from('confidential_reports').select('id').eq('id',reportId);if(reports.error)throw reports.error;expect(reports.data).toHaveLength(0);
 const draft=await client.from('policy_versions').select('id').eq('slug','terms').eq('version','draft-1').single();if(draft.error)throw draft.error;const ack=await client.rpc('acknowledge_policy',{_policy:draft.data.id,_kind:'contract'});expect(!!ack.error).toBe(true);
 const forged=await client.from('privacy_requests').insert({company_id:a,submitted_by:user,kind:'export',detail:'QA forged approval',export_authorized_by:user,export_authorized_at:new Date().toISOString()});expect(!!forged.error).toBe(true);
 const request=await client.from('privacy_requests').insert({company_id:a,submitted_by:user,kind:'export',detail:'QA authorized request'}).select('id').single();if(request.error)throw request.error;
 const authorize=await client.rpc('authorize_company_export',{_request:request.data.id});if(authorize.error)throw authorize.error;
 const approved=await client.from('privacy_requests').select('export_authorized_at,export_authorized_by').eq('id',request.data.id).single();if(approved.error)throw approved.error;expect(approved.data.export_authorized_by).toBe(user);expect(approved.data.export_authorized_at).not.toBeNull();
 const raw=await client.from('policy_versions').select('approval_reference');expect(!!raw.error).toBe(true);
 await client.auth.mfa.unenroll({factorId:enroll.data.id});
 }finally{
 await admin.from('companies').delete().in('id',[a,b]);if(user)await admin.auth.admin.deleteUser(user);
 }
 },60000);
});
