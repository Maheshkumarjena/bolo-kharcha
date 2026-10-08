export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          currency: string
          timezone: string
          auto_save_voice: boolean
          preferred_language: string
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          currency?: string
          timezone?: string
          auto_save_voice?: boolean
          preferred_language?: string
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          currency?: string
          timezone?: string
          auto_save_voice?: boolean
          preferred_language?: string
          created_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          user_id: string
          parent_id: string | null
          name: string
          slug: string
          icon: string | null
          color: string | null
          kind: 'expense' | 'income'
          keywords: string[]
          is_default: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          parent_id?: string | null
          name: string
          slug: string
          icon?: string | null
          color?: string | null
          kind?: 'expense' | 'income'
          keywords?: string[]
          is_default?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          parent_id?: string | null
          name?: string
          slug?: string
          icon?: string | null
          color?: string | null
          kind?: 'expense' | 'income'
          keywords?: string[]
          is_default?: boolean
          created_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          id: string
          user_id: string
          type: 'expense' | 'income'
          amount: number
          category_id: string | null
          subcategory_id: string | null
          description: string | null
          merchant: string | null
          payment_method: 'upi' | 'cash' | 'card' | 'netbanking' | 'other' | null
          occurred_on: string
          source: 'voice' | 'text' | 'manual'
          raw_transcript: string | null
          confidence: number | null
          voice_log_id: string | null
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type?: 'expense' | 'income'
          amount: number
          category_id?: string | null
          subcategory_id?: string | null
          description?: string | null
          merchant?: string | null
          payment_method?: 'upi' | 'cash' | 'card' | 'netbanking' | 'other' | null
          occurred_on: string
          source?: 'voice' | 'text' | 'manual'
          raw_transcript?: string | null
          confidence?: number | null
          voice_log_id?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          type?: 'expense' | 'income'
          amount?: number
          category_id?: string | null
          subcategory_id?: string | null
          description?: string | null
          merchant?: string | null
          payment_method?: 'upi' | 'cash' | 'card' | 'netbanking' | 'other' | null
          occurred_on?: string
          source?: 'voice' | 'text' | 'manual'
          raw_transcript?: string | null
          confidence?: number | null
          voice_log_id?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          id: string
          user_id: string
          category_id: string | null
          month: string
          amount: number
        }
        Insert: {
          id?: string
          user_id: string
          category_id?: string | null
          month: string
          amount: number
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: string | null
          month?: string
          amount?: number
        }
        Relationships: []
      }
      voice_logs: {
        Row: {
          id: string
          user_id: string
          transcript: string
          parsed: Json | null
          stt_provider: string | null
          llm_provider: string | null
          llm_model: string | null
          stt_ms: number | null
          llm_ms: number | null
          status: 'ok' | 'invalid_output' | 'error' | 'needs_clarification'
          user_corrected: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          transcript: string
          parsed?: Json | null
          stt_provider?: string | null
          llm_provider?: string | null
          llm_model?: string | null
          stt_ms?: number | null
          llm_ms?: number | null
          status?: 'ok' | 'invalid_output' | 'error' | 'needs_clarification'
          user_corrected?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          transcript?: string
          parsed?: Json | null
          stt_provider?: string | null
          llm_provider?: string | null
          llm_model?: string | null
          stt_ms?: number | null
          llm_ms?: number | null
          status?: 'ok' | 'invalid_output' | 'error' | 'needs_clarification'
          user_corrected?: boolean
          created_at?: string
        }
        Relationships: []
      }
      voice_usage_events: {
        Row: {
          id: string
          user_id: string | null
          guest_key: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          guest_key?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          guest_key?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_transaction_summary: {
        Args: {
          p_from: string
          p_to: string
        }
        Returns: Json
      }
      check_and_record_voice_usage: {
        Args: {
          p_guest_key?: string | null
          p_authenticated_daily_limit?: number
          p_guest_weekly_limit?: number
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
