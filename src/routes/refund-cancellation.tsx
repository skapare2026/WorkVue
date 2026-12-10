import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, legalQuery } from '@/components/legal-page';
import { legalHead, policyFor } from '@/lib/legal-policies';
export const Route=createFileRoute('/refund-cancellation')({loader:({context})=>context.queryClient.ensureQueryData(legalQuery),head:()=>legalHead(policyFor('refund-cancellation')?.title??'Legal policy'),component:()=> <LegalPage slug="refund-cancellation"/>});
