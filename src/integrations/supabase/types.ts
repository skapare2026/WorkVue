export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      attendance_location_events: {
        Row: {
          accuracy_m: number | null
          ai_summary: string | null
          allowed: boolean
          captured_at: string | null
          company_id: string
          distance_m: number | null
          employee_id: string
          exception_reason: string | null
          geofence_id: string | null
          id: string
          inside_geofence: boolean | null
          lat: number | null
          lng: number | null
          location_address: string | null
          office_address: string | null
          office_name: string | null
          punch_kind: string
          recorded_at: string
          regularization_id: string | null
          source: string
          suspicious: boolean
          work_date: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          ai_summary?: string | null
          allowed: boolean
          captured_at?: string | null
          company_id: string
          distance_m?: number | null
          employee_id: string
          exception_reason?: string | null
          geofence_id?: string | null
          id?: string
          inside_geofence?: boolean | null
          lat?: number | null
          lng?: number | null
          location_address?: string | null
          office_address?: string | null
          office_name?: string | null
          punch_kind: string
          recorded_at?: string
          regularization_id?: string | null
          source?: string
          suspicious?: boolean
          work_date: string
        }
        Update: {
          accuracy_m?: number | null
          ai_summary?: string | null
          allowed?: boolean
          captured_at?: string | null
          company_id?: string
          distance_m?: number | null
          employee_id?: string
          exception_reason?: string | null
          geofence_id?: string | null
          id?: string
          inside_geofence?: boolean | null
          lat?: number | null
          lng?: number | null
          location_address?: string | null
          office_address?: string | null
          office_name?: string | null
          punch_kind?: string
          recorded_at?: string
          regularization_id?: string | null
          source?: string
          suspicious?: boolean
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_location_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_location_events_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_location_events_geofence_id_fkey"
            columns: ["geofence_id"]
            isOneToOne: false
            referencedRelation: "geofences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_location_events_regularization_id_fkey"
            columns: ["regularization_id"]
            isOneToOne: false
            referencedRelation: "regularization_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          auto_closed: boolean
          check_in: string | null
          check_out: string | null
          company_id: string
          corrected_status: string | null
          correction_reason: string | null
          created_at: string
          employee_id: string
          id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          check_in?: string | null
          check_out?: string | null
          company_id: string
          corrected_status?: string | null
          correction_reason?: string | null
          created_at?: string
          employee_id: string
          id?: string
          work_date: string
        }
        Update: {
          auto_closed?: boolean
          check_in?: string | null
          check_out?: string | null
          company_id?: string
          corrected_status?: string | null
          correction_reason?: string | null
          created_at?: string
          employee_id?: string
          id?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          company_id: string
          created_at: string
          detail: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          company_id: string
          created_at?: string
          detail?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          company_id?: string
          created_at?: string
          detail?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_invoices: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          due_date: string | null
          id: string
          period: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          company_id: string
          created_at?: string
          due_date?: string | null
          id?: string
          period: string
          status?: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          due_date?: string | null
          id?: string
          period?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cashbook_entries: {
        Row: {
          amount: number
          claim_id: string | null
          company_id: string
          created_at: string
          created_by: string
          employee_id: string
          entry_date: string
          id: string
          kind: string
          month: string
          note: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          claim_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string
          employee_id: string
          entry_date?: string
          id?: string
          kind: string
          month: string
          note?: string
        }
        Update: {
          amount?: number
          claim_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string
          employee_id?: string
          entry_date?: string
          id?: string
          kind?: string
          month?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "cashbook_entries_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: true
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cashbook_periods: {
        Row: {
          closing: number
          company_id: string
          credits: number
          debits: number
          employee_id: string
          month: string
          opening: number
          reconciled_at: string
          reconciled_by: string
        }
        ComputedFields: never
        Insert: {
          closing: number
          company_id: string
          credits: number
          debits: number
          employee_id: string
          month: string
          opening: number
          reconciled_at?: string
          reconciled_by: string
        }
        Update: {
          closing?: number
          company_id?: string
          credits?: number
          debits?: number
          employee_id?: string
          month?: string
          opening?: number
          reconciled_at?: string
          reconciled_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "cashbook_periods_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_events: {
        Row: {
          action: string
          actor_id: string
          claim_id: string
          comment: string
          company_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string
          claim_id: string
          comment?: string
          company_id: string
          created_at?: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string
          claim_id?: string
          comment?: string
          company_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_events_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_files: {
        Row: {
          claim_id: string
          company_id: string
          created_at: string
          file_name: string
          id: string
          path: string
          sha256: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          claim_id: string
          company_id: string
          created_at?: string
          file_name: string
          id?: string
          path: string
          sha256: string
          uploaded_by?: string
        }
        Update: {
          claim_id?: string
          company_id?: string
          created_at?: string
          file_name?: string
          id?: string
          path?: string
          sha256?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_files_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          bill_hash: string | null
          category: string
          company_id: string
          created_at: string
          description: string
          employee_id: string
          expense_date: string
          id: string
          settle_mode: string | null
          settled_at: string | null
          settled_by: string | null
          status: string
          submitted_by: string
          title: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          bill_hash?: string | null
          category: string
          company_id: string
          created_at?: string
          description?: string
          employee_id: string
          expense_date: string
          id?: string
          settle_mode?: string | null
          settled_at?: string | null
          settled_by?: string | null
          status?: string
          submitted_by?: string
          title: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          bill_hash?: string | null
          category?: string
          company_id?: string
          created_at?: string
          description?: string
          employee_id?: string
          expense_date?: string
          id?: string
          settle_mode?: string | null
          settled_at?: string | null
          settled_by?: string | null
          status?: string
          submitted_by?: string
          title?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claims_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          archive_previous_status: string | null
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          company_code: string
          contact_email: string | null
          created_at: string
          employee_mfa_required: boolean
          gstin: string | null
          id: string
          industry: string | null
          is_demo: boolean
          logo_url: string | null
          name: string
          onboarding_status: string
          organization_mfa_required: boolean
          recovery_until: string | null
          slug: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archive_previous_status?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_code: string
          contact_email?: string | null
          created_at?: string
          employee_mfa_required?: boolean
          gstin?: string | null
          id?: string
          industry?: string | null
          is_demo?: boolean
          logo_url?: string | null
          name: string
          onboarding_status?: string
          organization_mfa_required?: boolean
          recovery_until?: string | null
          slug?: string | null
          status?: string
        }
        Update: {
          address?: string | null
          archive_previous_status?: string | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          company_code?: string
          contact_email?: string | null
          created_at?: string
          employee_mfa_required?: boolean
          gstin?: string | null
          id?: string
          industry?: string | null
          is_demo?: boolean
          logo_url?: string | null
          name?: string
          onboarding_status?: string
          organization_mfa_required?: boolean
          recovery_until?: string | null
          slug?: string | null
          status?: string
        }
        Relationships: []
      }
      company_domains: {
        Row: {
          company_id: string
          created_at: string
          dns_verified_at: string | null
          hostname: string
          https_verified_at: string | null
          id: string
          is_primary: boolean
          notes: string
          status: string
          subdomain: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          dns_verified_at?: string | null
          hostname: string
          https_verified_at?: string | null
          id?: string
          is_primary?: boolean
          notes?: string
          status?: string
          subdomain: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          dns_verified_at?: string | null
          hostname?: string
          https_verified_at?: string | null
          id?: string
          is_primary?: boolean
          notes?: string
          status?: string
          subdomain?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_domains_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          company_id: string
          created_at: string
          created_by: string
          email: string
          employee_id: string | null
          expires_at: string
          id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          token: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id: string
          created_at?: string
          created_by: string
          email: string
          employee_id?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
          token_hash?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string
          email?: string
          employee_id?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_modules: {
        Row: {
          company_id: string
          enabled: boolean
          module: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          enabled?: boolean
          module: string
        }
        Update: {
          company_id?: string
          enabled?: boolean
          module?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_modules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_registrations: {
        Row: {
          accepted_terms: boolean
          address: string
          company_id: string | null
          company_name: string
          contact_person: string
          created_at: string
          designation: string
          email: string
          employee_strength: number
          gstin: string | null
          id: string
          industry: string
          mobile: string
          preferred_plan: string
          requirements: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_terms: boolean
          address: string
          company_id?: string | null
          company_name: string
          contact_person: string
          created_at?: string
          designation: string
          email: string
          employee_strength: number
          gstin?: string | null
          id?: string
          industry: string
          mobile: string
          preferred_plan: string
          requirements?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          accepted_terms?: boolean
          address?: string
          company_id?: string | null
          company_name?: string
          contact_person?: string
          created_at?: string
          designation?: string
          email?: string
          employee_strength?: number
          gstin?: string | null
          id?: string
          industry?: string
          mobile?: string
          preferred_plan?: string
          requirements?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_registrations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          company_id: string
          monthly_advance: number
          screenshot_protection: boolean
          shift_hours: number
          updated_at: string
          watermark_sensitive: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          monthly_advance?: number
          screenshot_protection?: boolean
          shift_hours?: number
          updated_at?: string
          watermark_sensitive?: boolean
        }
        Update: {
          company_id?: string
          monthly_advance?: number
          screenshot_protection?: boolean
          shift_hours?: number
          updated_at?: string
          watermark_sensitive?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscriptions: {
        Row: {
          billing_cycle: string
          billing_email: string | null
          company_id: string
          custom_price_per_employee: number | null
          discount_pct: number
          employee_limit: number | null
          implementation_fee: number | null
          implementation_paid: boolean
          min_monthly: number | null
          notes: string | null
          plan: string
          price_per_user: number
          renewal_date: string | null
          start_date: string
          status: string
          trial_ends_on: string | null
          updated_at: string
          user_limit: number
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          billing_email?: string | null
          company_id: string
          custom_price_per_employee?: number | null
          discount_pct?: number
          employee_limit?: number | null
          implementation_fee?: number | null
          implementation_paid?: boolean
          min_monthly?: number | null
          notes?: string | null
          plan?: string
          price_per_user?: number
          renewal_date?: string | null
          start_date?: string
          status?: string
          trial_ends_on?: string | null
          updated_at?: string
          user_limit?: number
        }
        Update: {
          billing_cycle?: string
          billing_email?: string | null
          company_id?: string
          custom_price_per_employee?: number | null
          discount_pct?: number
          employee_limit?: number | null
          implementation_fee?: number | null
          implementation_paid?: boolean
          min_monthly?: number | null
          notes?: string | null
          plan?: string
          price_per_user?: number
          renewal_date?: string | null
          start_date?: string
          status?: string
          trial_ends_on?: string | null
          updated_at?: string
          user_limit?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_audit: {
        Row: {
          action: string
          actor_id: string
          company_id: string
          created_at: string
          entity: string
          entity_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          company_id: string
          created_at?: string
          entity: string
          entity_id: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string
          company_id?: string
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_case_officers: {
        Row: {
          appointed_by: string
          company_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointed_by: string
          company_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          appointed_by?: string
          company_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_case_officers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_holidays: {
        Row: {
          company_id: string
          created_at: string
          holiday_date: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          holiday_date: string
          id?: string
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string
          holiday_date?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_holidays_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_parameters: {
        Row: {
          category: string
          company_id: string
          created_at: string
          effective_from: string
          effective_to: string | null
          id: string
          jurisdiction: string
          parameters: NonNullable<Json>
          review_status: string
          source_reference: string
        }
        ComputedFields: never
        Insert: {
          category: string
          company_id: string
          created_at?: string
          effective_from: string
          effective_to?: string | null
          id?: string
          jurisdiction: string
          parameters?: NonNullable<Json>
          review_status?: string
          source_reference?: string
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          jurisdiction?: string
          parameters?: NonNullable<Json>
          review_status?: string
          source_reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_parameters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_tasks: {
        Row: {
          category: string
          company_id: string
          created_at: string
          due_date: string
          id: string
          jurisdiction: string
          reference: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          company_id: string
          created_at?: string
          due_date: string
          id?: string
          jurisdiction?: string
          reference?: string
          status?: string
          title: string
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          due_date?: string
          id?: string
          jurisdiction?: string
          reference?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      confidential_reports: {
        Row: {
          company_id: string
          created_at: string
          detail: string
          id: string
          kind: string
          response: string
          status: string
          subject: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          detail: string
          id?: string
          kind: string
          response?: string
          status?: string
          subject: string
          submitted_by: string
        }
        Update: {
          company_id?: string
          created_at?: string
          detail?: string
          id?: string
          kind?: string
          response?: string
          status?: string
          subject?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "confidential_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_agreements: {
        Row: {
          company_id: string
          created_at: string
          id: string
          reference: string
          status: string
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          reference: string
          status?: string
          title: string
          version: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          reference?: string
          status?: string
          title?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_agreements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_quotations: {
        Row: {
          annual_per_employee: number
          company_name: string
          contact_email: string
          contract_months: number
          created_at: string
          created_by: string | null
          customization_fee: number
          discount_pct: number
          enquiry_id: string | null
          feature_availability: string
          id: string
          implementation_fee: number
          minimum_monthly: number
          monthly_per_employee: number
          notes: string
          payment_terms: string
          quote_number: string
          recurring_charge: number
          status: string
          tax_terms: string
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          annual_per_employee?: number
          company_name: string
          contact_email: string
          contract_months?: number
          created_at?: string
          created_by?: string | null
          customization_fee?: number
          discount_pct?: number
          enquiry_id?: string | null
          feature_availability?: string
          id?: string
          implementation_fee?: number
          minimum_monthly?: number
          monthly_per_employee?: number
          notes?: string
          payment_terms?: string
          quote_number?: string
          recurring_charge?: number
          status?: string
          tax_terms?: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          annual_per_employee?: number
          company_name?: string
          contact_email?: string
          contract_months?: number
          created_at?: string
          created_by?: string | null
          customization_fee?: number
          discount_pct?: number
          enquiry_id?: string | null
          feature_availability?: string
          id?: string
          implementation_fee?: number
          minimum_monthly?: number
          monthly_per_employee?: number
          notes?: string
          payment_terms?: string
          quote_number?: string
          recurring_charge?: number
          status?: string
          tax_terms?: string
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_quotations_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "demo_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_retention_settings: {
        Row: {
          company_id: string
          legal_hold: boolean
          reference: string
          retention_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          legal_hold?: boolean
          reference?: string
          retention_days: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          legal_hold?: boolean
          reference?: string
          retention_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_retention_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_activity: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string
          created_at: string
          detail: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role: string
          created_at?: string
          detail?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: string
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          detail?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_activity_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_advance_requests: {
        Row: {
          amount: number
          created_at: string
          employee_id: string
          id: string
          reason: string
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          employee_id: string
          id?: string
          reason: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          employee_id?: string
          id?: string
          reason?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_advance_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_announcements: {
        Row: {
          body: string
          id: string
          published_at: string
          title: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          published_at?: string
          title: string
          workspace_id: string
        }
        Update: {
          body?: string
          id?: string
          published_at?: string
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_announcements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_attendance: {
        Row: {
          check_in: string | null
          check_out: string | null
          created_at: string
          employee_id: string
          id: string
          notes: string
          source: string
          status: string
          work_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          employee_id: string
          id?: string
          notes?: string
          source?: string
          status?: string
          work_date: string
          workspace_id: string
        }
        Update: {
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          employee_id?: string
          id?: string
          notes?: string
          source?: string
          status?: string
          work_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_attendance_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_cashbook_entries: {
        Row: {
          amount: number
          claim_id: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          entry_date: string
          id: string
          kind: string
          month: string
          note: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          claim_id?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          entry_date: string
          id?: string
          kind: string
          month: string
          note?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          claim_id?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          entry_date?: string
          id?: string
          kind?: string
          month?: string
          note?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_cashbook_entries_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "demo_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_cashbook_entries_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_cashbook_periods: {
        Row: {
          closing: number
          credits: number
          debits: number
          employee_id: string
          month: string
          reconciled_at: string
          reconciled_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          closing: number
          credits: number
          debits: number
          employee_id: string
          month: string
          reconciled_at?: string
          reconciled_by?: string | null
          workspace_id: string
        }
        Update: {
          closing?: number
          credits?: number
          debits?: number
          employee_id?: string
          month?: string
          reconciled_at?: string
          reconciled_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_cashbook_periods_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_claim_events: {
        Row: {
          action: string
          actor_label: string
          claim_id: string
          comment: string
          created_at: string
          id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_label: string
          claim_id: string
          comment?: string
          created_at?: string
          id?: string
          workspace_id: string
        }
        Update: {
          action?: string
          actor_label?: string
          claim_id?: string
          comment?: string
          created_at?: string
          id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_claim_events_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "demo_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_claim_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_claims: {
        Row: {
          amount: number
          approved_by: string | null
          category: string
          created_at: string
          description: string
          employee_id: string
          expense_date: string
          id: string
          settle_mode: string | null
          settled_at: string | null
          status: string
          submitted_by: string | null
          title: string
          updated_at: string
          verified_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_by?: string | null
          category: string
          created_at?: string
          description?: string
          employee_id: string
          expense_date: string
          id?: string
          settle_mode?: string | null
          settled_at?: string | null
          status?: string
          submitted_by?: string | null
          title: string
          updated_at?: string
          verified_by?: string | null
          workspace_id: string
        }
        Update: {
          amount?: number
          approved_by?: string | null
          category?: string
          created_at?: string
          description?: string
          employee_id?: string
          expense_date?: string
          id?: string
          settle_mode?: string | null
          settled_at?: string | null
          status?: string
          submitted_by?: string | null
          title?: string
          updated_at?: string
          verified_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_claims_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_documents: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          title: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category: string
          created_at?: string
          id?: string
          title: string
          workspace_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_employees: {
        Row: {
          birth_day: number | null
          birth_month: number | null
          classification: string
          created_at: string
          department: string
          designation: string
          email: string
          employment_type: string
          id: string
          joining_date: string
          location: string
          manager_id: string | null
          manager_name: string | null
          name: string
          phone: string
          salary: number
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          birth_day?: number | null
          birth_month?: number | null
          classification?: string
          created_at?: string
          department: string
          designation: string
          email: string
          employment_type?: string
          id: string
          joining_date: string
          location: string
          manager_id?: string | null
          manager_name?: string | null
          name: string
          phone?: string
          salary?: number
          status?: string
          workspace_id: string
        }
        Update: {
          birth_day?: number | null
          birth_month?: number | null
          classification?: string
          created_at?: string
          department?: string
          designation?: string
          email?: string
          employment_type?: string
          id?: string
          joining_date?: string
          location?: string
          manager_id?: string | null
          manager_name?: string | null
          name?: string
          phone?: string
          salary?: number
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_employees_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_holidays: {
        Row: {
          holiday_date: string
          id: string
          name: string
          region: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          holiday_date: string
          id?: string
          name: string
          region?: string
          workspace_id: string
        }
        Update: {
          holiday_date?: string
          id?: string
          name?: string
          region?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_holidays_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_leads: {
        Row: {
          additional_comments: string | null
          company_name: string
          country: string | null
          created_at: string
          current_hrms: string | null
          customization_requirements: string | null
          demo_role: string | null
          designation: string | null
          email: string
          employee_count: string
          field_employee_count: string | null
          full_name: string
          id: string
          industry: string
          kind: string
          message: string | null
          notes: string | null
          phone: string
          preferred_demo_date: string | null
          reference: string
          required_modules: string[]
          status: string
        }
        ComputedFields: never
        Insert: {
          additional_comments?: string | null
          company_name: string
          country?: string | null
          created_at?: string
          current_hrms?: string | null
          customization_requirements?: string | null
          demo_role?: string | null
          designation?: string | null
          email: string
          employee_count: string
          field_employee_count?: string | null
          full_name: string
          id?: string
          industry: string
          kind?: string
          message?: string | null
          notes?: string | null
          phone: string
          preferred_demo_date?: string | null
          reference?: string
          required_modules?: string[]
          status?: string
        }
        Update: {
          additional_comments?: string | null
          company_name?: string
          country?: string | null
          created_at?: string
          current_hrms?: string | null
          customization_requirements?: string | null
          demo_role?: string | null
          designation?: string | null
          email?: string
          employee_count?: string
          field_employee_count?: string | null
          full_name?: string
          id?: string
          industry?: string
          kind?: string
          message?: string | null
          notes?: string | null
          phone?: string
          preferred_demo_date?: string | null
          reference?: string
          required_modules?: string[]
          status?: string
        }
        Relationships: []
      }
      demo_leave_requests: {
        Row: {
          created_at: string
          employee_id: string
          from_date: string
          id: string
          leave_type: string
          reason: string
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          to_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          from_date: string
          id?: string
          leave_type: string
          reason: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_date: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          from_date?: string
          id?: string
          leave_type?: string
          reason?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_leave_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_payroll: {
        Row: {
          deductions: number
          details: NonNullable<Json>
          employee_id: string
          gross: number
          month: string
          net: number
          processed_at: string
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          deductions: number
          details?: NonNullable<Json>
          employee_id: string
          gross: number
          month: string
          net: number
          processed_at?: string
          status?: string
          workspace_id: string
        }
        Update: {
          deductions?: number
          details?: NonNullable<Json>
          employee_id?: string
          gross?: number
          month?: string
          net?: number
          processed_at?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_payroll_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_regularization_requests: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          reason: string
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          work_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          reason: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          reason?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_regularization_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_route_points: {
        Row: {
          captured_at: string
          employee_id: string
          id: string
          label: string
          lat: number
          lng: number
          source: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          employee_id: string
          id?: string
          label: string
          lat: number
          lng: number
          source?: string
          workspace_id: string
        }
        Update: {
          captured_at?: string
          employee_id?: string
          id?: string
          label?: string
          lat?: number
          lng?: number
          source?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_route_points_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_sessions: {
        Row: {
          created_at: string
          employee_user_id: string
          ended_at: string | null
          expires_at: string
          hr_user_id: string
          id: string
          last_activity_at: string
          private_token_hash: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_user_id: string
          ended_at?: string | null
          expires_at?: string
          hr_user_id: string
          id?: string
          last_activity_at?: string
          private_token_hash?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          employee_user_id?: string
          ended_at?: string | null
          expires_at?: string
          hr_user_id?: string
          id?: string
          last_activity_at?: string
          private_token_hash?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "demo_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_workspaces: {
        Row: {
          code: string
          created_at: string
          enabled: boolean
          expires_at: string
          id: string
          is_template: boolean
          modules: string[]
          name: string
          prospect_name: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          enabled?: boolean
          expires_at?: string
          id?: string
          is_template?: boolean
          modules?: string[]
          name?: string
          prospect_name?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          enabled?: boolean
          expires_at?: string
          id?: string
          is_template?: boolean
          modules?: string[]
          name?: string
          prospect_name?: string | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          attendance_location_mode: string
          classification: Database["public"]["Enums"]["employee_classification"]
          company_id: string
          created_at: string
          department: string
          designation: string
          email: string
          employment_type: string
          ess_access_disabled_at: string | null
          ess_access_updated_at: string | null
          ess_access_updated_by: string | null
          id: string
          joining_date: string
          location: string
          manager_id: string | null
          name: string
          phone: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attendance_location_mode?: string
          classification?: Database["public"]["Enums"]["employee_classification"]
          company_id: string
          created_at?: string
          department: string
          designation: string
          email: string
          employment_type?: string
          ess_access_disabled_at?: string | null
          ess_access_updated_at?: string | null
          ess_access_updated_by?: string | null
          id: string
          joining_date: string
          location: string
          manager_id?: string | null
          name: string
          phone: string
          status?: string
          user_id?: string | null
        }
        Update: {
          attendance_location_mode?: string
          classification?: Database["public"]["Enums"]["employee_classification"]
          company_id?: string
          created_at?: string
          department?: string
          designation?: string
          email?: string
          employment_type?: string
          ess_access_disabled_at?: string | null
          ess_access_updated_at?: string | null
          ess_access_updated_by?: string | null
          id?: string
          joining_date?: string
          location?: string
          manager_id?: string | null
          name?: string
          phone?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      geofence_assignments: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          employee_id: string
          ends_on: string | null
          geofence_id: string
          id: string
          starts_on: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          employee_id: string
          ends_on?: string | null
          geofence_id: string
          id?: string
          starts_on?: string
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          employee_id?: string
          ends_on?: string | null
          geofence_id?: string
          id?: string
          starts_on?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "geofence_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "geofence_assignments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "geofence_assignments_geofence_id_fkey"
            columns: ["geofence_id"]
            isOneToOne: false
            referencedRelation: "geofences"
            referencedColumns: ["id"]
          },
        ]
      }
      geofences: {
        Row: {
          active: boolean
          address: string | null
          attendance_policy: string
          company_id: string
          created_at: string
          id: string
          kind: string
          lat: number
          lng: number
          name: string
          radius_m: number
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          attendance_policy?: string
          company_id: string
          created_at?: string
          id?: string
          kind?: string
          lat: number
          lng: number
          name: string
          radius_m?: number
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          attendance_policy?: string
          company_id?: string
          created_at?: string
          id?: string
          kind?: string
          lat?: number
          lng?: number
          name?: string
          radius_m?: number
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "geofences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_devices: {
        Row: {
          company_id: string
          device_os: string
          employee_id: string
          id: string
          installation_id: string
          last_gps_at: string | null
          last_seen_at: string
          name: string
          pending_count: number
          permission: string
          platform: string
          registered_at: string
          revoked_at: string | null
          service_running: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          device_os?: string
          employee_id: string
          id?: string
          installation_id: string
          last_gps_at?: string | null
          last_seen_at?: string
          name: string
          pending_count?: number
          permission?: string
          platform?: string
          registered_at?: string
          revoked_at?: string | null
          service_running?: boolean
          user_id: string
        }
        Update: {
          company_id?: string
          device_os?: string
          employee_id?: string
          id?: string
          installation_id?: string
          last_gps_at?: string | null
          last_seen_at?: string
          name?: string
          pending_count?: number
          permission?: string
          platform?: string
          registered_at?: string
          revoked_at?: string | null
          service_running?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_devices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_settings: {
        Row: {
          accuracy_threshold_m: number
          checkin_categories: string[]
          company_id: string
          enabled: boolean
          geofence_categories: string[]
          geofence_enforced: boolean
          geofence_policy: string
          interval_minutes: number
          manager_access: boolean
          notice: string
          retention_days: number
          signal_timeout_minutes: number
          tracked_categories: string[]
          tracking_end: string | null
          tracking_start: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy_threshold_m?: number
          checkin_categories?: string[]
          company_id: string
          enabled?: boolean
          geofence_categories?: string[]
          geofence_enforced?: boolean
          geofence_policy?: string
          interval_minutes?: number
          manager_access?: boolean
          notice?: string
          retention_days?: number
          signal_timeout_minutes?: number
          tracked_categories?: string[]
          tracking_end?: string | null
          tracking_start?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accuracy_threshold_m?: number
          checkin_categories?: string[]
          company_id?: string
          enabled?: boolean
          geofence_categories?: string[]
          geofence_enforced?: boolean
          geofence_policy?: string
          interval_minutes?: number
          manager_access?: boolean
          notice?: string
          retention_days?: number
          signal_timeout_minutes?: number
          tracked_categories?: string[]
          tracking_end?: string | null
          tracking_start?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gps_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      gps_tests: {
        Row: {
          accuracy_m: number | null
          company_id: string
          created_at: string
          error_code: string | null
          id: string
          ok: boolean
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          company_id: string
          created_at?: string
          error_code?: string | null
          id?: string
          ok: boolean
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          accuracy_m?: number | null
          company_id?: string
          created_at?: string
          error_code?: string | null
          id?: string
          ok?: boolean
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gps_tests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_policies: {
        Row: {
          company_id: string
          expiry: string
          maternity_days: number
          monthly_credit: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          expiry?: string
          maternity_days?: number
          monthly_credit?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          expiry?: string
          maternity_days?: number
          monthly_credit?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_policies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string
          from_date: string
          id: string
          leave_type: string
          reason: string
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          to_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id: string
          from_date: string
          id?: string
          leave_type: string
          reason: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_date: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string
          from_date?: string
          id?: string
          leave_type?: string
          reason?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          to_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_settings: {
        Row: {
          cin: string
          entity_confirmed: boolean
          entity_name: string
          grievance_contact: string
          gstin: string
          id: boolean
          privacy_email: string
          registered_address: string
          support_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cin?: string
          entity_confirmed?: boolean
          entity_name?: string
          grievance_contact?: string
          gstin?: string
          id?: boolean
          privacy_email?: string
          registered_address?: string
          support_email?: string
          updated_at?: string
        }
        Update: {
          cin?: string
          entity_confirmed?: boolean
          entity_name?: string
          grievance_contact?: string
          gstin?: string
          id?: boolean
          privacy_email?: string
          registered_address?: string
          support_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      location_points: {
        Row: {
          accuracy_m: number
          captured_at: string
          client_record_id: string | null
          company_id: string
          device_id: string | null
          employee_id: string
          geofence_id: string | null
          id: string
          kind: string
          lat: number
          lng: number
          low_accuracy: boolean
          recorded_at: string
          session_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m: number
          captured_at: string
          client_record_id?: string | null
          company_id: string
          device_id?: string | null
          employee_id: string
          geofence_id?: string | null
          id?: string
          kind: string
          lat: number
          lng: number
          low_accuracy?: boolean
          recorded_at?: string
          session_id?: string | null
          source?: string
        }
        Update: {
          accuracy_m?: number
          captured_at?: string
          client_record_id?: string | null
          company_id?: string
          device_id?: string | null
          employee_id?: string
          geofence_id?: string | null
          id?: string
          kind?: string
          lat?: number
          lng?: number
          low_accuracy?: boolean
          recorded_at?: string
          session_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_points_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_points_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "gps_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_points_geofence_id_fkey"
            columns: ["geofence_id"]
            isOneToOne: false
            referencedRelation: "geofences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_points_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tracking_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lop_proposals: {
        Row: {
          company_id: string
          created_at: string
          days: number
          employee_id: string
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          days?: number
          employee_id: string
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date: string
        }
        Update: {
          company_id?: string
          created_at?: string
          days?: number
          employee_id?: string
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "lop_proposals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_events: {
        Row: {
          created_at: string
          detail: string
          event: string
          id: string
          ip: string | null
          success: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string
          event: string
          id?: string
          ip?: string | null
          success?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: string
          event?: string
          id?: string
          ip?: string | null
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      mfa_recovery_codes: {
        Row: {
          code_hash: string
          created_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mobile_push_devices: {
        Row: {
          company_id: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mobile_push_devices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      org_backup_20261127: {
        Row: {
          backed_up_at: string | null
          kind: string | null
          row_data: Json | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string | null
          kind?: string | null
          row_data?: Json | null
        }
        Update: {
          backed_up_at?: string | null
          kind?: string | null
          row_data?: Json | null
        }
        Relationships: []
      }
      platform_audit: {
        Row: {
          action: string
          actor_id: string
          company_code: string | null
          company_id: string | null
          company_name: string
          created_at: string
          detail: NonNullable<Json>
          id: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          company_code?: string | null
          company_id?: string | null
          company_name: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          reason?: string
          status?: string
        }
        Update: {
          action?: string
          actor_id?: string
          company_code?: string | null
          company_id?: string | null
          company_name?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          reason?: string
          status?: string
        }
        Relationships: []
      }
      platform_staff: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      policy_acknowledgments: {
        Row: {
          acknowledged_at: string
          audit_reference: string
          company_id: string
          id: string
          kind: string
          policy_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          audit_reference?: string
          company_id: string
          id?: string
          kind: string
          policy_id: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string
          audit_reference?: string
          company_id?: string
          id?: string
          kind?: string
          policy_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_acknowledgments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_acknowledgments_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "policy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_versions: {
        Row: {
          acknowledgment_kind: string
          approval_reference: string
          body: NonNullable<Json>
          created_at: string
          created_by: string | null
          effective_date: string | null
          id: string
          slug: string
          status: string
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          acknowledgment_kind?: string
          approval_reference?: string
          body: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          effective_date?: string | null
          id?: string
          slug: string
          status?: string
          title: string
          version: string
        }
        Update: {
          acknowledgment_kind?: string
          approval_reference?: string
          body?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          effective_date?: string | null
          id?: string
          slug?: string
          status?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
      premium_addons: {
        Row: {
          code: string
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          public_visible: boolean
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description: string
          icon?: string
          id?: string
          name: string
          public_visible?: boolean
          sort?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          public_visible?: boolean
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      privacy_requests: {
        Row: {
          company_id: string
          created_at: string
          detail: string
          export_authorized_at: string | null
          export_authorized_by: string | null
          id: string
          kind: string
          response: string
          status: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          detail: string
          export_authorized_at?: string | null
          export_authorized_by?: string | null
          id?: string
          kind: string
          response?: string
          status?: string
          submitted_by: string
        }
        Update: {
          company_id?: string
          created_at?: string
          detail?: string
          export_authorized_at?: string | null
          export_authorized_by?: string | null
          id?: string
          kind?: string
          response?: string
          status?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      regularization_requests: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string
          id: string
          reason: string
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          reason: string
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          reason?: string
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "regularization_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      security_incidents: {
        Row: {
          created_at: string
          detail: string
          id: string
          occurred_on: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail: string
          id?: string
          occurred_on: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          detail?: string
          id?: string
          occurred_on?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      shift_policies: {
        Row: {
          company_id: string
          end_time: string
          grace_minutes: number
          max_grace_per_cycle: number
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          end_time?: string
          grace_minutes?: number
          max_grace_per_cycle?: number
          start_time?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          end_time?: string
          grace_minutes?: number
          max_grace_per_cycle?: number
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_policies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      subprocessors: {
        Row: {
          approved: boolean
          created_at: string
          id: string
          location: string
          name: string
          purpose: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          id?: string
          location?: string
          name: string
          purpose: string
          reference?: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          id?: string
          location?: string
          name?: string
          purpose?: string
          reference?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          active: boolean
          annual_min_monthly: number | null
          annual_price: number | null
          code: string
          employee_limit: number
          implementation_fee: number
          min_monthly: number
          modules: string[]
          monthly_min_invoice: number | null
          monthly_price: number | null
          name: string
          price_per_employee: number
          pricing_disclaimer: string
          promotional_offer: string
          public_description: string
          public_features: string[]
          public_recommended: boolean
          public_visible: boolean
          sort: number
          updated_at: string
          volume_discounts: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_min_monthly?: number | null
          annual_price?: number | null
          code: string
          employee_limit?: number
          implementation_fee?: number
          min_monthly?: number
          modules?: string[]
          monthly_min_invoice?: number | null
          monthly_price?: number | null
          name: string
          price_per_employee?: number
          pricing_disclaimer?: string
          promotional_offer?: string
          public_description?: string
          public_features?: string[]
          public_recommended?: boolean
          public_visible?: boolean
          sort?: number
          updated_at?: string
          volume_discounts?: NonNullable<Json>
        }
        Update: {
          active?: boolean
          annual_min_monthly?: number | null
          annual_price?: number | null
          code?: string
          employee_limit?: number
          implementation_fee?: number
          min_monthly?: number
          modules?: string[]
          monthly_min_invoice?: number | null
          monthly_price?: number | null
          name?: string
          price_per_employee?: number
          pricing_disclaimer?: string
          promotional_offer?: string
          public_description?: string
          public_features?: string[]
          public_recommended?: boolean
          public_visible?: boolean
          sort?: number
          updated_at?: string
          volume_discounts?: NonNullable<Json>
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          body: string
          company_id: string
          created_at: string
          created_by: string
          id: string
          priority: string
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          company_id: string
          created_at?: string
          created_by?: string
          id?: string
          priority?: string
          status?: string
          subject: string
        }
        Update: {
          body?: string
          company_id?: string
          created_at?: string
          created_by?: string
          id?: string
          priority?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_fix_backup: {
        Row: {
          company_id: string
          created_at: string
          employee_id: string | null
          id: string
          note: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          employee_id?: string | null
          id?: string
          note?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          employee_id?: string | null
          id?: string
          note?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      tracking_sessions: {
        Row: {
          authorized_until: string | null
          company_id: string
          device_id: string | null
          employee_id: string
          end_reason: string | null
          ended_at: string | null
          id: string
          last_error: string | null
          last_point_at: string | null
          source: string
          started_at: string
          user_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          authorized_until?: string | null
          company_id: string
          device_id?: string | null
          employee_id: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          last_error?: string | null
          last_point_at?: string | null
          source?: string
          started_at?: string
          user_id: string
          work_date: string
        }
        Update: {
          authorized_until?: string | null
          company_id?: string
          device_id?: string | null
          employee_id?: string
          end_reason?: string | null
          ended_at?: string | null
          id?: string
          last_error?: string | null
          last_point_at?: string | null
          source?: string
          started_at?: string
          user_id?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "tracking_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tracking_sessions_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "gps_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_mapping_backup_20261208: {
        Row: {
          backed_up_at: string
          id: string
          row_data: NonNullable<Json>
          source_table: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          id?: string
          row_data: NonNullable<Json>
          source_table: string
        }
        Update: {
          backed_up_at?: string
          id?: string
          row_data?: NonNullable<Json>
          source_table?: string
        }
        Relationships: []
      }
      workspace_resolution_failures: {
        Row: {
          company_id: string | null
          first_seen_at: string
          hostname: string
          id: string
          last_error: string
          last_seen_at: string
          occurrences: number
          reason: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          first_seen_at?: string
          hostname: string
          id?: string
          last_error?: string
          last_seen_at?: string
          occurrences?: number
          reason: string
        }
        Update: {
          company_id?: string | null
          first_seen_at?: string
          hostname?: string
          id?: string
          last_error?: string
          last_seen_at?: string
          occurrences?: number
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_resolution_failures_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _attendance_punch_geo_write: {
        Args: {
          _accuracy?: number
          _captured_at?: string
          _employee_id: string
          _error?: string
          _kind: string
          _lat?: number
          _lng?: number
          _source?: string
        }
        Returns: Json
      }
      _attendance_punch_write: {
        Args: { _employee_id: string; _kind: string }
        Returns: undefined
      }
      _store_point: {
        Args: {
          _acc: number
          _captured: string
          _co: string
          _emp: string
          _kind: string
          _lat: number
          _lng: number
          _sess: string
          _source: string
        }
        Returns: Json
      }
      accept_invitation: { Args: { _token: string }; Returns: string }
      acknowledge_policy: {
        Args: { _kind: string; _policy: string }
        Returns: string
      }
      appoint_compliance_officer: {
        Args: { _user: string }
        Returns: undefined
      }
      attendance_punch: {
        Args: { _employee_id: string; _kind: string }
        Returns: undefined
      }
      attendance_punch_geo: {
        Args: {
          _accuracy?: number
          _captured_at?: string
          _employee_id: string
          _error?: string
          _kind: string
          _lat?: number
          _lng?: number
          _source?: string
        }
        Returns: Json
      }
      authorize_company_export: {
        Args: { _request: string }
        Returns: undefined
      }
      auto_close_attendance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      can_view_location: {
        Args: { _company: string; _employee: string }
        Returns: boolean
      }
      cashbook_reconcile: {
        Args: { _employee: string; _fresh_advance?: boolean; _month: string }
        Returns: number
      }
      check_company_login: { Args: { _code: string }; Returns: string }
      claim_action: {
        Args: {
          _action: string
          _claim: string
          _comment?: string
          _mode?: string
        }
        Returns: undefined
      }
      cleanup_demo_workspaces: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      company_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          employee_id: string
          user_id: string
        }[]
      }
      company_entitled: {
        Args: { _company: string; _module: string }
        Returns: boolean
      }
      company_of: { Args: { _user_id: string }; Returns: string }
      create_company_invitation: {
        Args: {
          _actor?: string
          _company: string
          _email: string
          _employee?: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: Json
      }
      demo_can_read: { Args: { _workspace: string }; Returns: boolean }
      demo_context: { Args: Record<PropertyKey, never>; Returns: Json }
      demo_is_hr: { Args: { _workspace: string }; Returns: boolean }
      demo_perform_action: { Args: { _payload: Json }; Returns: Json }
      demo_role: { Args: { _workspace: string }; Returns: string }
      end_stale_tracking: { Args: Record<PropertyKey, never>; Returns: number }
      geo_distance_m: {
        Args: { a_lat: number; a_lng: number; b_lat: number; b_lng: number }
        Returns: number
      }
      gps_device_config: { Args: { _device: string }; Returns: Json }
      gps_device_health: {
        Args: {
          _device: string
          _pending: number
          _permission: string
          _running: boolean
        }
        Returns: Json
      }
      gps_privacy_permitted: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      gps_tracking_employees: {
        Args: Record<PropertyKey, never>
        Returns: {
          classification: string
          id: string
          name: string
        }[]
      }
      gps_window: { Args: { _co: string; _date: string }; Returns: unknown }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_finance_or_hr: { Args: { _uid: string }; Returns: boolean }
      is_platform_staff: { Args: { _uid: string }; Returns: boolean }
      is_reviewer: { Args: { _uid: string }; Returns: boolean }
      is_staff: { Args: { _uid: string }; Returns: boolean }
      link_employee_account: {
        Args: { _employee_id: string; _user_id: string }
        Returns: undefined
      }
      member_company_active: { Args: { _company: string }; Returns: boolean }
      module_enabled: {
        Args: { _company: string; _module: string }
        Returns: boolean
      }
      my_company_status: { Args: Record<PropertyKey, never>; Returns: Json }
      my_employee_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_employee_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      my_ess_access: { Args: Record<PropertyKey, never>; Returns: Json }
      my_mfa_requirement: { Args: Record<PropertyKey, never>; Returns: Json }
      next_employee_id: { Args: Record<PropertyKey, never>; Returns: string }
      platform_delete_company: { Args: { _company: string }; Returns: Json }
      platform_reset_demo_company: {
        Args: { _company: string }
        Returns: undefined
      }
      provision_company_workspace: {
        Args: { _actor: string; _company: string; _subdomain: string }
        Returns: Json
      }
      public_legal_identity: {
        Args: Record<PropertyKey, never>
        Returns: {
          cin: string
          entity_confirmed: boolean
          entity_name: string
          grievance_contact: string
          gstin: string
          privacy_email: string
          registered_address: string
          support_email: string
        }[]
      }
      purge_old_locations: { Args: Record<PropertyKey, never>; Returns: number }
      record_location: {
        Args: {
          _accuracy: number
          _captured_at?: string
          _lat: number
          _lng: number
          _source?: string
        }
        Returns: Json
      }
      record_workspace_resolution_failure: {
        Args: {
          _company?: string
          _error?: string
          _host: string
          _reason: string
        }
        Returns: undefined
      }
      register_gps_device: {
        Args: { _installation: string; _name: string }
        Returns: Json
      }
      register_mobile_device: {
        Args: { _installation: string; _name: string; _platform: string }
        Returns: Json
      }
      register_mobile_push: { Args: { _token: string }; Returns: undefined }
      report_tracking_error: { Args: { _error: string }; Returns: undefined }
      resend_invitation: { Args: { _id: string }; Returns: string }
      reset_demo_workspace: { Args: { _ws: string }; Returns: undefined }
      resolve_tenant_host: { Args: { _host: string }; Returns: Json }
      revoke_company_invitation: { Args: { _id: string }; Returns: undefined }
      revoke_gps_device: { Args: { _device: string }; Returns: undefined }
      role_needs_mfa: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; _uid: string }
        Returns: boolean
      }
      seed_demo_workspace: { Args: { _ws: string }; Returns: undefined }
      set_employee_ess_access: {
        Args: { _employee_id: string; _enabled: boolean }
        Returns: undefined
      }
      set_employee_mfa_required: { Args: { _on: boolean }; Returns: boolean }
      set_organization_mfa_required: {
        Args: { _on: boolean }
        Returns: boolean
      }
      sync_gps_points: {
        Args: { _device: string; _points: Json; _session: string }
        Returns: Json
      }
      verified_admin_aal: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role:
        | "hr_admin"
        | "finance_manager"
        | "technical_manager"
        | "manager"
        | "employee"
      employee_classification: "field_executive" | "wfh" | "office" | "manager"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "hr_admin",
        "finance_manager",
        "technical_manager",
        "manager",
        "employee",
      ],
      employee_classification: ["field_executive", "wfh", "office", "manager"],
    },
  },
} as const
