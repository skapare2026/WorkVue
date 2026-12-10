import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, legalQuery } from '@/components/legal-page';
import { legalHead, policyFor } from '@/lib/legal-policies';
export const Route=createFileRoute('/data-processing')({loader:({context})=>context.queryClient.ensureQueryData(legalQuery),head:()=>legalHead(policyFor('data-processing')?.title??'Legal policy'),component:()=> <LegalPage slug="data-processing"/>});
