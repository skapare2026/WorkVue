import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, legalQuery } from '@/components/legal-page';
import { legalHead, policyFor } from '@/lib/legal-policies';
export const Route=createFileRoute('/privacy')({loader:({context})=>context.queryClient.ensureQueryData(legalQuery),head:()=>legalHead(policyFor('privacy')?.title??'Legal policy'),component:()=> <LegalPage slug="privacy"/>});
