import {createFileRoute} from '@tanstack/react-router';
import {ComplianceCentre} from '@/components/compliance-centre';
import {legalHead} from '@/lib/legal-policies';
export const Route=createFileRoute('/_authenticated/policy-privacy')({head:()=>legalHead('Employee Policy & Privacy'),component:()=> <ComplianceCentre self/>});
