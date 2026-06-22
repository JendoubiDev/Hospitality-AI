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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_usage_logs: {
        Row: {
          context: Json
          cost_estimate_usd: number | null
          created_at: string
          error_message: string | null
          feature: string
          id: string
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          property_id: string | null
          provider: string
          request_started_at: string
          status: string
          total_tokens: number
          user_id: string | null
        }
        Insert: {
          context?: Json
          cost_estimate_usd?: number | null
          created_at?: string
          error_message?: string | null
          feature: string
          id?: string
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          property_id?: string | null
          provider: string
          request_started_at?: string
          status: string
          total_tokens?: number
          user_id?: string | null
        }
        Update: {
          context?: Json
          cost_estimate_usd?: number | null
          created_at?: string
          error_message?: string | null
          feature?: string
          id?: string
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          property_id?: string | null
          provider?: string
          request_started_at?: string
          status?: string
          total_tokens?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_logs_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          ip: string | null
          metadata: Json | null
          resource_id: string | null
          resource_type: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          ip?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          ip?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      booking_guests: {
        Row: {
          ai_verification_status: string
          birth_date: string
          birth_place: string | null
          birth_place_country: string | null
          booker_notified_at: string | null
          booking_id: string
          consent_given_at: string | null
          created_at: string
          doc_issuing_country: string | null
          doc_number: string | null
          doc_type: string | null
          doc_upload_token: string | null
          doc_upload_token_expires_at: string | null
          document_id: string | null
          email: string | null
          extracted_fields: Json | null
          face_match_score: number | null
          face_verified: boolean | null
          face_verified_at: string | null
          face_verified_by: string | null
          first_name: string | null
          full_name: string
          id: string
          is_minor: boolean
          last_name: string | null
          link_opened_at: string | null
          liveness_score: number | null
          liveness_verdict: string | null
          manual_consent_at: string | null
          nationality: string
          parent_guest_id: string | null
          reminder_d0_sent_at: string | null
          reminder_t1_sent_at: string | null
          reminder_t3_sent_at: string | null
          residence_country: string | null
          sex: string | null
          submitted_by: string | null
          updated_at: string
        }
        Insert: {
          ai_verification_status?: string
          birth_date: string
          birth_place?: string | null
          birth_place_country?: string | null
          booker_notified_at?: string | null
          booking_id: string
          consent_given_at?: string | null
          created_at?: string
          doc_issuing_country?: string | null
          doc_number?: string | null
          doc_type?: string | null
          doc_upload_token?: string | null
          doc_upload_token_expires_at?: string | null
          document_id?: string | null
          email?: string | null
          extracted_fields?: Json | null
          face_match_score?: number | null
          face_verified?: boolean | null
          face_verified_at?: string | null
          face_verified_by?: string | null
          first_name?: string | null
          full_name: string
          id?: string
          is_minor: boolean
          last_name?: string | null
          link_opened_at?: string | null
          liveness_score?: number | null
          liveness_verdict?: string | null
          manual_consent_at?: string | null
          nationality: string
          parent_guest_id?: string | null
          reminder_d0_sent_at?: string | null
          reminder_t1_sent_at?: string | null
          reminder_t3_sent_at?: string | null
          residence_country?: string | null
          sex?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          ai_verification_status?: string
          birth_date?: string
          birth_place?: string | null
          birth_place_country?: string | null
          booker_notified_at?: string | null
          booking_id?: string
          consent_given_at?: string | null
          created_at?: string
          doc_issuing_country?: string | null
          doc_number?: string | null
          doc_type?: string | null
          doc_upload_token?: string | null
          doc_upload_token_expires_at?: string | null
          document_id?: string | null
          email?: string | null
          extracted_fields?: Json | null
          face_match_score?: number | null
          face_verified?: boolean | null
          face_verified_at?: string | null
          face_verified_by?: string | null
          first_name?: string | null
          full_name?: string
          id?: string
          is_minor?: boolean
          last_name?: string | null
          link_opened_at?: string | null
          liveness_score?: number | null
          liveness_verdict?: string | null
          manual_consent_at?: string | null
          nationality?: string
          parent_guest_id?: string | null
          reminder_d0_sent_at?: string | null
          reminder_t1_sent_at?: string | null
          reminder_t3_sent_at?: string | null
          residence_country?: string | null
          sex?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_guests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guests_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "guest_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guests_parent_guest_id_fkey"
            columns: ["parent_guest_id"]
            isOneToOne: false
            referencedRelation: "booking_guests"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          access_info_sent_at: string | null
          adults: number
          application_fee_amount: number | null
          archived_at: string | null
          booking_ref: string
          cancellation_policy_snapshot: Json | null
          channel: string | null
          check_in: string
          check_out: string
          checkin_status: string
          children: number
          children_under_age_count: number
          created_at: string | null
          expected_arrival_time: string | null
          extras: Json | null
          group_ref: string | null
          guest_id: string
          id: string
          city_tax_amount: number | null
          city_tax_collect: "online" | "onsite" | null
          late_checkin_fee: number | null
          paid: number | null
          payment_due_at: string | null
          payment_policy_snapshot: Json | null
          payment_receipt_url: string | null
          pending_payment_method: string | null
          precheckin_completed_at: string | null
          room_id: string
          status: string
          stripe_account_id: string | null
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_payment_intent_id: string | null
          stripe_payment_method: string | null
          stripe_transfer_group: string | null
          total: number
        }
        Insert: {
          access_info_sent_at?: string | null
          adults?: number
          application_fee_amount?: number | null
          archived_at?: string | null
          booking_ref: string
          cancellation_policy_snapshot?: Json | null
          channel?: string | null
          check_in: string
          check_out: string
          checkin_status?: string
          children?: number
          children_under_age_count?: number
          created_at?: string | null
          expected_arrival_time?: string | null
          extras?: Json | null
          group_ref?: string | null
          guest_id: string
          id?: string
          city_tax_amount?: number | null
          city_tax_collect?: "online" | "onsite" | null
          late_checkin_fee?: number | null
          paid?: number | null
          payment_due_at?: string | null
          payment_policy_snapshot?: Json | null
          payment_receipt_url?: string | null
          pending_payment_method?: string | null
          precheckin_completed_at?: string | null
          room_id: string
          status?: string
          stripe_account_id?: string | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payment_method?: string | null
          stripe_transfer_group?: string | null
          total: number
        }
        Update: {
          access_info_sent_at?: string | null
          adults?: number
          application_fee_amount?: number | null
          archived_at?: string | null
          booking_ref?: string
          cancellation_policy_snapshot?: Json | null
          channel?: string | null
          check_in?: string
          check_out?: string
          checkin_status?: string
          children?: number
          children_under_age_count?: number
          created_at?: string | null
          expected_arrival_time?: string | null
          extras?: Json | null
          group_ref?: string | null
          city_tax_amount?: number | null
          city_tax_collect?: "online" | "onsite" | null
          guest_id?: string
          id?: string
          late_checkin_fee?: number | null
          paid?: number | null
          payment_due_at?: string | null
          payment_policy_snapshot?: Json | null
          payment_receipt_url?: string | null
          pending_payment_method?: string | null
          precheckin_completed_at?: string | null
          room_id?: string
          status?: string
          stripe_account_id?: string | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_payment_method?: string | null
          stripe_transfer_group?: string | null
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "bookings_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_submissions: {
        Row: {
          authority: string
          booking_id: string
          created_at: string
          error_message: string | null
          id: string
          property_id: string
          submission_ref: string | null
          submitted_at: string
          success: boolean
        }
        Insert: {
          authority: string
          booking_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          property_id: string
          submission_ref?: string | null
          submitted_at?: string
          success?: boolean
        }
        Update: {
          authority?: string
          booking_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          property_id?: string
          submission_ref?: string | null
          submitted_at?: string
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "compliance_submissions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_submissions_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_access_codes: {
        Row: {
          auth_user_id: string
          code: string
          created_at: string
          email: string
          id: string
          label: string | null
          last_used_at: string | null
        }
        Insert: {
          auth_user_id: string
          code: string
          created_at?: string
          email: string
          id?: string
          label?: string | null
          last_used_at?: string | null
        }
        Update: {
          auth_user_id?: string
          code?: string
          created_at?: string
          email?: string
          id?: string
          label?: string | null
          last_used_at?: string | null
        }
        Relationships: []
      }
      email_verifications: {
        Row: {
          booking_id: string
          created_at: string | null
          expires_at: string
          guest_id: string
          id: string
          token: string
          verified_at: string | null
        }
        Insert: {
          booking_id: string
          created_at?: string | null
          expires_at: string
          guest_id: string
          id?: string
          token: string
          verified_at?: string | null
        }
        Update: {
          booking_id?: string
          created_at?: string | null
          expires_at?: string
          guest_id?: string
          id?: string
          token?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_verifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_verifications_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          booking_id: string | null
          category: string
          created_at: string | null
          date: string
          description: string | null
          id: string
          property_id: string
        }
        Insert: {
          amount: number
          booking_id?: string | null
          category: string
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          property_id: string
        }
        Update: {
          amount?: number
          booking_id?: string | null
          category?: string
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          property_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      extras: {
        Row: {
          active: boolean | null
          created_at: string | null
          icon: string | null
          id: string
          name: string
          price: number
          property_id: string
          unit: string
        }
        Insert: {
          active?: boolean | null
          created_at?: string | null
          icon?: string | null
          id?: string
          name: string
          price: number
          property_id: string
          unit: string
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          icon?: string | null
          id?: string
          name?: string
          price?: number
          property_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "extras_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_code_redemptions: {
        Row: {
          code: string
          id: string
          redeemed_at: string
          user_id: string
        }
        Insert: {
          code: string
          id?: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          code?: string
          id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_code_redemptions_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "gift_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      gift_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          max_uses: number | null
          plan: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          max_uses?: number | null
          plan: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          max_uses?: number | null
          plan?: string
        }
        Relationships: []
      }
      guest_documents: {
        Row: {
          ai_result: Json | null
          back_photo: string | null
          booking_id: string
          created_at: string | null
          doc_number: string
          doc_type: string
          expires_at: string | null
          front_photo: string | null
          guest_id: string
          house_rules_accepted: boolean | null
          id: string
          nationality: string
          selfie_photo: string | null
          signature: string | null
          token: string
          verified_at: string | null
        }
        Insert: {
          ai_result?: Json | null
          back_photo?: string | null
          booking_id: string
          created_at?: string | null
          doc_number: string
          doc_type: string
          expires_at?: string | null
          front_photo?: string | null
          guest_id: string
          house_rules_accepted?: boolean | null
          id?: string
          nationality: string
          selfie_photo?: string | null
          signature?: string | null
          token: string
          verified_at?: string | null
        }
        Update: {
          ai_result?: Json | null
          back_photo?: string | null
          booking_id?: string
          created_at?: string | null
          doc_number?: string
          doc_type?: string
          expires_at?: string | null
          front_photo?: string | null
          guest_id?: string
          house_rules_accepted?: boolean | null
          id?: string
          nationality?: string
          selfie_photo?: string | null
          signature?: string | null
          token?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_documents_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_documents_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          created_at: string | null
          email: string
          email_verified: boolean
          email_verified_at: string | null
          id: string
          id_verified: boolean
          id_verified_at: string | null
          language: string | null
          last_stay: string | null
          marketing_consent: boolean | null
          marketing_consent_at: string | null
          name: string
          notes: string | null
          phone: string | null
          phone_verified: boolean
          phone_verified_at: string | null
          visits_count: number | null
        }
        Insert: {
          created_at?: string | null
          email: string
          email_verified?: boolean
          email_verified_at?: string | null
          id?: string
          id_verified?: boolean
          id_verified_at?: string | null
          language?: string | null
          last_stay?: string | null
          marketing_consent?: boolean | null
          marketing_consent_at?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          visits_count?: number | null
        }
        Update: {
          created_at?: string | null
          email?: string
          email_verified?: boolean
          email_verified_at?: string | null
          id?: string
          id_verified?: boolean
          id_verified_at?: string | null
          language?: string | null
          last_stay?: string | null
          marketing_consent?: boolean | null
          marketing_consent_at?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          visits_count?: number | null
        }
        Relationships: []
      }
      host_profiles: {
        Row: {
          created_at: string
          handle: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          handle: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handle?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ical_blocks: {
        Row: {
          channel: string
          check_in: string
          check_out: string
          created_at: string | null
          external_uid: string
          feed_id: string
          id: string
          room_id: string
          summary: string | null
          updated_at: string | null
        }
        Insert: {
          channel: string
          check_in: string
          check_out: string
          created_at?: string | null
          external_uid: string
          feed_id: string
          id?: string
          room_id: string
          summary?: string | null
          updated_at?: string | null
        }
        Update: {
          channel?: string
          check_in?: string
          check_out?: string
          created_at?: string | null
          external_uid?: string
          feed_id?: string
          id?: string
          room_id?: string
          summary?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ical_blocks_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "ical_feeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_blocks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_feeds: {
        Row: {
          channel: string
          created_at: string | null
          direction: string
          enabled: boolean
          export_token: string | null
          id: string
          last_error: string | null
          last_synced_at: string | null
          property_id: string
          room_id: string
          updated_at: string | null
          url: string | null
        }
        Insert: {
          channel?: string
          created_at?: string | null
          direction: string
          enabled?: boolean
          export_token?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          property_id: string
          room_id: string
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          channel?: string
          created_at?: string | null
          direction?: string
          enabled?: boolean
          export_token?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          property_id?: string
          room_id?: string
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ical_feeds_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_feeds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          booking_id: string | null
          channel: string | null
          content: string
          created_at: string | null
          detected_lang: string | null
          guest_id: string | null
          id: string
          property_id: string
          read: boolean | null
          sender: string
          translations: Json
        }
        Insert: {
          booking_id?: string | null
          channel?: string | null
          content: string
          created_at?: string | null
          detected_lang?: string | null
          guest_id?: string | null
          id?: string
          property_id: string
          read?: boolean | null
          sender: string
          translations?: Json
        }
        Update: {
          booking_id?: string | null
          channel?: string | null
          content?: string
          created_at?: string | null
          detected_lang?: string | null
          guest_id?: string | null
          id?: string
          property_id?: string
          read?: boolean | null
          sender?: string
          translations?: Json
        }
        Relationships: [
          {
            foreignKeyName: "messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_delivery_logs: {
        Row: {
          attempt: number
          category: string
          channel: string
          created_at: string
          error_message: string | null
          id: string
          latency_ms: number | null
          property_id: string | null
          provider: string | null
          recipient: string | null
          status: string
          user_id: string | null
        }
        Insert: {
          attempt?: number
          category: string
          channel: string
          created_at?: string
          error_message?: string | null
          id?: string
          latency_ms?: number | null
          property_id?: string | null
          provider?: string | null
          recipient?: string | null
          status: string
          user_id?: string | null
        }
        Update: {
          attempt?: number
          category?: string
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          latency_ms?: number | null
          property_id?: string | null
          provider?: string | null
          recipient?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_delivery_logs_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          attempt_count: number
          booking_id: string
          created_at: string | null
          due_at: string | null
          failure_reason: string | null
          id: string
          kind: string
          last_attempt_at: string | null
          method: string | null
          status: string | null
          stripe_id: string | null
        }
        Insert: {
          amount: number
          attempt_count?: number
          booking_id: string
          created_at?: string | null
          due_at?: string | null
          failure_reason?: string | null
          id?: string
          kind?: string
          last_attempt_at?: string | null
          method?: string | null
          status?: string | null
          stripe_id?: string | null
        }
        Update: {
          amount?: number
          attempt_count?: number
          booking_id?: string
          created_at?: string | null
          due_at?: string | null
          failure_reason?: string | null
          id?: string
          kind?: string
          last_attempt_at?: string | null
          method?: string | null
          status?: string | null
          stripe_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          access_info: Json | null
          address: string | null
          alloggiati_ws_key: string | null
          alloggiati_ws_password: string | null
          alloggiati_ws_user: string | null
          booking_model: string
          checkin_type: string
          compliance_mode: string
          created_at: string | null
          description: string | null
          id: string
          is_demo: boolean
          late_checkin_tiers: Json | null
          manifest_strict: boolean
          max_booking_window_days: number
          name: string
          owner_user_id: string | null
          photos: string[] | null
          plan: string
          property_type: string
          region_code: string | null
          ros1000_structure_code: string | null
          ros1000_ws_password: string | null
          ros1000_ws_user: string | null
          settings: Json | null
          stripe_account_id: string | null
          stripe_charges_enabled: boolean
          stripe_connect_account_id: string | null
          stripe_customer_id: string | null
          stripe_onboarding_status: string
          stripe_payouts_enabled: boolean
        }
        Insert: {
          access_info?: Json | null
          address?: string | null
          alloggiati_ws_key?: string | null
          alloggiati_ws_password?: string | null
          alloggiati_ws_user?: string | null
          booking_model?: string
          checkin_type?: string
          compliance_mode?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_demo?: boolean
          late_checkin_tiers?: Json | null
          manifest_strict?: boolean
          max_booking_window_days?: number
          name: string
          owner_user_id?: string | null
          photos?: string[] | null
          plan?: string
          property_type?: string
          region_code?: string | null
          ros1000_structure_code?: string | null
          ros1000_ws_password?: string | null
          ros1000_ws_user?: string | null
          settings?: Json | null
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_onboarding_status?: string
          stripe_payouts_enabled?: boolean
        }
        Update: {
          access_info?: Json | null
          address?: string | null
          alloggiati_ws_key?: string | null
          alloggiati_ws_password?: string | null
          alloggiati_ws_user?: string | null
          booking_model?: string
          checkin_type?: string
          compliance_mode?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_demo?: boolean
          late_checkin_tiers?: Json | null
          manifest_strict?: boolean
          max_booking_window_days?: number
          name?: string
          owner_user_id?: string | null
          photos?: string[] | null
          plan?: string
          property_type?: string
          region_code?: string | null
          ros1000_structure_code?: string | null
          ros1000_ws_password?: string | null
          ros1000_ws_user?: string | null
          settings?: Json | null
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_onboarding_status?: string
          stripe_payouts_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "properties_stripe_connect_account_id_fkey"
            columns: ["stripe_connect_account_id"]
            isOneToOne: false
            referencedRelation: "stripe_connect_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rental_agreements: {
        Row: {
          accepted_at: string | null
          accepted_ip: string | null
          accepted_method: string | null
          accepted_user_agent: string | null
          booking_id: string
          created_at: string | null
          id: string
          pdf_url: string | null
          property_id: string
          status: string
          template_snapshot: string
          updated_at: string | null
        }
        Insert: {
          accepted_at?: string | null
          accepted_ip?: string | null
          accepted_method?: string | null
          accepted_user_agent?: string | null
          booking_id: string
          created_at?: string | null
          id?: string
          pdf_url?: string | null
          property_id: string
          status?: string
          template_snapshot: string
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_ip?: string | null
          accepted_method?: string | null
          accepted_user_agent?: string | null
          booking_id?: string
          created_at?: string | null
          id?: string
          pdf_url?: string | null
          property_id?: string
          status?: string
          template_snapshot?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_agreements_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_agreements_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          booking_id: string | null
          comment: string | null
          created_at: string
          guest_id: string | null
          id: string
          rating: number
          source: string
        }
        Insert: {
          booking_id?: string | null
          comment?: string | null
          created_at?: string
          guest_id?: string | null
          id?: string
          rating: number
          source?: string
        }
        Update: {
          booking_id?: string | null
          comment?: string | null
          created_at?: string
          guest_id?: string | null
          id?: string
          rating?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      room_rate_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          name: string
          nightly_price: number
          recurring_yearly: boolean
          room_id: string
          start_date: string
          updated_at: string
          weekend_price: number | null
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          name: string
          nightly_price: number
          recurring_yearly?: boolean
          room_id: string
          start_date: string
          updated_at?: string
          weekend_price?: number | null
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          name?: string
          nightly_price?: number
          recurring_yearly?: boolean
          room_id?: string
          start_date?: string
          updated_at?: string
          weekend_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "room_rate_periods_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          access_info: Json | null
          active: boolean | null
          amenities: string[] | null
          base_guests: number | null
          bathrooms: number | null
          bedrooms: number | null
          child_fee: number | null
          child_free_under_age: number | null
          created_at: string | null
          description: string | null
          emoji: string | null
          extra_adult_fee: number | null
          id: string
          max_guests: number
          name: string
          photos: string[] | null
          price: number
          property_id: string
          size_sqm: number | null
          type: string
          unit_kind: string
          weekend_days: number[]
          weekend_price: number | null
        }
        Insert: {
          access_info?: Json | null
          active?: boolean | null
          amenities?: string[] | null
          base_guests?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          child_fee?: number | null
          child_free_under_age?: number | null
          created_at?: string | null
          description?: string | null
          emoji?: string | null
          extra_adult_fee?: number | null
          id?: string
          max_guests?: number
          name: string
          photos?: string[] | null
          price: number
          property_id: string
          size_sqm?: number | null
          type: string
          unit_kind?: string
          weekend_days?: number[]
          weekend_price?: number | null
        }
        Update: {
          access_info?: Json | null
          active?: boolean | null
          amenities?: string[] | null
          base_guests?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          child_fee?: number | null
          child_free_under_age?: number | null
          created_at?: string | null
          description?: string | null
          emoji?: string | null
          extra_adult_fee?: number | null
          id?: string
          max_guests?: number
          name?: string
          photos?: string[] | null
          price?: number
          property_id?: string
          size_sqm?: number | null
          type?: string
          unit_kind?: string
          weekend_days?: number[]
          weekend_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_connect_accounts: {
        Row: {
          business_type: string | null
          charges_enabled: boolean
          country: string
          created_at: string
          deleted_at: string | null
          id: string
          label: string | null
          onboarding_status: string
          owner_user_id: string
          payment_model_email_sent_at: string | null
          payouts_enabled: boolean
          stripe_account_id: string
          updated_at: string
        }
        Insert: {
          business_type?: string | null
          charges_enabled?: boolean
          country: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          label?: string | null
          onboarding_status?: string
          owner_user_id: string
          payment_model_email_sent_at?: string | null
          payouts_enabled?: boolean
          stripe_account_id: string
          updated_at?: string
        }
        Update: {
          business_type?: string | null
          charges_enabled?: boolean
          country?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          label?: string | null
          onboarding_status?: string
          owner_user_id?: string
          payment_model_email_sent_at?: string | null
          payouts_enabled?: boolean
          stripe_account_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      stripe_webhook_logs: {
        Row: {
          created_at: string | null
          error_message: string | null
          event_type: string
          id: string
          processing_time_ms: number | null
          status: string
          stripe_event_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          processing_time_ms?: number | null
          status?: string
          stripe_event_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          processing_time_ms?: number | null
          status?: string
          stripe_event_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assignee: string | null
          assignee_id: string | null
          booking_id: string | null
          created_at: string | null
          description: string
          due_date: string | null
          id: string
          priority: string | null
          property_id: string
          room_id: string | null
          status: string | null
          type: string | null
        }
        Insert: {
          assignee?: string | null
          assignee_id?: string | null
          booking_id?: string | null
          created_at?: string | null
          description: string
          due_date?: string | null
          id?: string
          priority?: string | null
          property_id: string
          room_id?: string | null
          status?: string | null
          type?: string | null
        }
        Update: {
          assignee?: string | null
          assignee_id?: string | null
          booking_id?: string | null
          created_at?: string | null
          description?: string
          due_date?: string | null
          id?: string
          priority?: string | null
          property_id?: string
          room_id?: string | null
          status?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          active: boolean | null
          auth_user_id: string | null
          created_at: string | null
          email: string
          id: string
          name: string
          permissions: string[] | null
          phone: string | null
          property_id: string
          property_ids: string[] | null
          role: string
        }
        Insert: {
          active?: boolean | null
          auth_user_id?: string | null
          created_at?: string | null
          email: string
          id?: string
          name: string
          permissions?: string[] | null
          phone?: string | null
          property_id: string
          property_ids?: string[] | null
          role?: string
        }
        Update: {
          active?: boolean | null
          auth_user_id?: string | null
          created_at?: string | null
          email?: string
          id?: string
          name?: string
          permissions?: string[] | null
          phone?: string | null
          property_id?: string
          property_ids?: string[] | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_host_handles: {
        Row: {
          handle: string | null
        }
        Insert: {
          handle?: string | null
        }
        Update: {
          handle?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      auth_check_email: { Args: { p_email: string }; Returns: Json }
      check_room_availability: {
        Args: { p_check_in: string; p_check_out: string; p_room_id: string }
        Returns: boolean
      }
      claim_payment_model_email: {
        Args: { p_stripe_account_id: string }
        Returns: {
          label: string
          owner_user_id: string
        }[]
      }
      extract_country_from_address: { Args: { address: Json }; Returns: string }
      get_my_property_ids: { Args: never; Returns: string[] }
      submit_booking:
        | {
            Args: {
              p_balance_amount: number
              p_balance_due_at: string
              p_cancellation_policy_snapshot: Json
              p_check_in: string
              p_check_out: string
              p_deposit_amount: number
              p_extras: Json
              p_guest_id: string
              p_has_balance: boolean
              p_pay_method: string
              p_payment_policy_snapshot: Json
              p_room_id: string
              p_total: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_adults?: number
              p_balance_amount: number
              p_balance_due_at: string
              p_cancellation_policy_snapshot: Json
              p_check_in: string
              p_check_out: string
              p_children?: number
              p_deposit_amount: number
              p_extras: Json
              p_guest_id: string
              p_has_balance: boolean
              p_pay_method: string
              p_payment_policy_snapshot: Json
              p_room_id: string
              p_total: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_adults?: number
              p_balance_amount: number
              p_balance_due_at: string
              p_cancellation_policy_snapshot: Json
              p_check_in: string
              p_check_out: string
              p_children?: number
              p_children_under_age_count?: number
              p_deposit_amount: number
              p_extras: Json
              p_guest_id: string
              p_has_balance: boolean
              p_pay_method: string
              p_payment_policy_snapshot: Json
              p_room_id: string
              p_total: number
            }
            Returns: Json
          }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
