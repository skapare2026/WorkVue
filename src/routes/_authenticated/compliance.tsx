import {createFileRoute} from '@tanstack/react-router';
import {ComplianceCentre} from '@/components/compliance-centre';
import {legalHead} from '@/lib/legal-policies';
export const Route=createFileRoute('/_authenticated/compliance')({head:()=>legalHead('HR Compliance Centre'),component:()=> <ComplianceCentre/>});
