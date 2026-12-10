import { describe, expect, it } from 'vitest';
import { publishedPolicies, withPolicyUpdatedDate, policyUpdatedDate } from '../lib/legal-publication';

describe('public legal publication', () => {
 const approved = {slug:'privacy',status:'approved',effective_date:'2026-12-04',created_at:'2026-12-03T08:00:00Z'};
 it('does not publish unapproved documents', () => {
  expect(publishedPolicies([{...approved,status:'draft'}], '2026-12-04')).toEqual([]);
 });
 it('does not publish a policy before its effective date', () => {
  expect(publishedPolicies([approved], '2026-12-03')).toEqual([]);
  expect(publishedPolicies([approved], '2026-12-04')).toEqual([approved]);
 });
 it('requires an effective date for publication', () => {
  expect(publishedPolicies([{...approved,effective_date:null}], '2026-12-04')).toEqual([]);
 });
 it('keeps the latest effective approved version when a newer draft exists', () => {
  const latest = {...approved,created_at:'2026-12-04T08:00:00Z'};
  expect(publishedPolicies([approved,latest,{...latest,status:'draft',created_at:'2026-12-05T08:00:00Z'}], '2026-12-05')).toEqual([latest]);
 });
 it('records an explicitly configured last updated date without changing other policy sections', () => {
  const sections = [{heading:'Scope',text:'Customer workforce processing'}];
  const result = withPolicyUpdatedDate(sections,'2026-12-04');
  expect(policyUpdatedDate(result,'2026-12-03T08:00:00Z')).toBe('2026-12-04');
  expect(result[0]).toEqual(sections[0]);
  expect(withPolicyUpdatedDate(result,'2026-12-05')).toHaveLength(2);
 });
});