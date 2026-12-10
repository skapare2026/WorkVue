import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, legalQuery } from '@/components/legal-page';
import { legalHead, policyFor } from '@/lib/legal-policies';
export const Route=createFileRoute('/subscription-billing')({loader:({context})=>context.queryClient.ensureQueryData(legalQuery),head:()=>legalHead(policyFor('subscription-billing')?.title??'Legal policy'),component:()=> <LegalPage slug="subscription-billing"/>});
