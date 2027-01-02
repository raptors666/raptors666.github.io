
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admins": {
                  Row: {
                    "user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "user_id": string
                  }
                  Update: {
                    "user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"auto_replies": {
                  Row: {
                    "chatbot_id": string,"created_at": string,"id": string,"keywords": (string)[],"owner_id": string,"response": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chatbot_id": string,"created_at"?: string,"id"?: string,"keywords": (string)[],"owner_id"?: string,"response": string
                  }
                  Update: {
                    "chatbot_id"?: string,"created_at"?: string,"id"?: string,"keywords"?: (string)[],"owner_id"?: string,"response"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "auto_replies_chatbot_id_fkey"
      columns: ["chatbot_id"]
isOneToOne: false
      referencedRelation: "chatbots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "auto_replies_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chatbots": {
                  Row: {
                    "allowed_domains": (string)[],"assistant_name": string,"color": string,"company_info": string,"contact_email": string,"created_at": string,"hide_branding": boolean,"id": string,"instructions": string,"is_active": boolean,"logo_path": string | null,"name": string,"owner_id": string,"personality": string,"position": string,"privacy_url": string,"public_key": string,"suggested_questions": (string)[],"updated_at": string,"welcome_message": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_domains"?: (string)[],"assistant_name"?: string,"color"?: string,"company_info"?: string,"contact_email"?: string,"created_at"?: string,"hide_branding"?: boolean,"id"?: string,"instructions"?: string,"is_active"?: boolean,"logo_path"?: string | null,"name": string,"owner_id"?: string,"personality"?: string,"position"?: string,"privacy_url"?: string,"public_key"?: string,"suggested_questions"?: (string)[],"updated_at"?: string,"welcome_message"?: string
                  }
                  Update: {
                    "allowed_domains"?: (string)[],"assistant_name"?: string,"color"?: string,"company_info"?: string,"contact_email"?: string,"created_at"?: string,"hide_branding"?: boolean,"id"?: string,"instructions"?: string,"is_active"?: boolean,"logo_path"?: string | null,"name"?: string,"owner_id"?: string,"personality"?: string,"position"?: string,"privacy_url"?: string,"public_key"?: string,"suggested_questions"?: (string)[],"updated_at"?: string,"welcome_message"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chatbots_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "chatbot_id": string,"consent_at": string,"created_at": string,"handoff_at": string | null,"handoff_reason": string | null,"id": string,"is_test": boolean,"last_message_at": string,"owner_id": string,"page_url": string | null,"status": string,"token_hash": string,"visitor_email": string | null,"visitor_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "chatbot_id": string,"consent_at": string,"created_at"?: string,"handoff_at"?: string | null,"handoff_reason"?: string | null,"id"?: string,"is_test"?: boolean,"last_message_at"?: string,"owner_id": string,"page_url"?: string | null,"status"?: string,"token_hash": string,"visitor_email"?: string | null,"visitor_name"?: string | null
                  }
                  Update: {
                    "chatbot_id"?: string,"consent_at"?: string,"created_at"?: string,"handoff_at"?: string | null,"handoff_reason"?: string | null,"id"?: string,"is_test"?: boolean,"last_message_at"?: string,"owner_id"?: string,"page_url"?: string | null,"status"?: string,"token_hash"?: string,"visitor_email"?: string | null,"visitor_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_chatbot_id_fkey"
      columns: ["chatbot_id"]
isOneToOne: false
      referencedRelation: "chatbots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"document_chunks": {
                  Row: {
                    "chatbot_id": string,"content": string,"document_id": string,"id": number,"owner_id": string,"position": number,"tsv": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "chatbot_id": string,"content": string,"document_id": string,"id"?: never,"owner_id": string,"position": number,"tsv"?: never
                  }
                  Update: {
                    "chatbot_id"?: string,"content"?: string,"document_id"?: string,"id"?: never,"owner_id"?: string,"position"?: number,"tsv"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_chunks_chatbot_id_fkey"
      columns: ["chatbot_id"]
isOneToOne: false
      referencedRelation: "chatbots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_chunks_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_chunks_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "char_count": number,"chatbot_id": string,"created_at": string,"error": string | null,"id": string,"kind": string,"owner_id": string,"status": string,"storage_path": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "char_count"?: number,"chatbot_id": string,"created_at"?: string,"error"?: string | null,"id"?: string,"kind": string,"owner_id": string,"status"?: string,"storage_path"?: string | null,"title": string
                  }
                  Update: {
                    "char_count"?: number,"chatbot_id"?: string,"created_at"?: string,"error"?: string | null,"id"?: string,"kind"?: string,"owner_id"?: string,"status"?: string,"storage_path"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_chatbot_id_fkey"
      columns: ["chatbot_id"]
isOneToOne: false
      referencedRelation: "chatbots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"error_logs": {
                  Row: {
                    "created_at": string,"id": number,"message": string,"owner_id": string | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"message": string,"owner_id"?: string | null,"source": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"message"?: string,"owner_id"?: string | null,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "error_logs_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "chatbot_id": string,"content": string,"conversation_id": string,"created_at": string,"id": number,"input_tokens": number | null,"output_tokens": number | null,"owner_id": string,"role": string,"source": string,"unanswered": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "chatbot_id": string,"content": string,"conversation_id": string,"created_at"?: string,"id"?: never,"input_tokens"?: number | null,"output_tokens"?: number | null,"owner_id": string,"role": string,"source": string,"unanswered"?: boolean
                  }
                  Update: {
                    "chatbot_id"?: string,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: never,"input_tokens"?: number | null,"output_tokens"?: number | null,"owner_id"?: string,"role"?: string,"source"?: string,"unanswered"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_chatbot_id_fkey"
      columns: ["chatbot_id"]
isOneToOne: false
      referencedRelation: "chatbots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "has_advanced_stats": boolean,"has_history": boolean,"id": string,"max_chatbots": number,"max_messages": number,"price_cents": number,"rank": number
                  }
                  ComputedFields: never
                  Insert: {
                    "has_advanced_stats": boolean,"has_history": boolean,"id": string,"max_chatbots": number,"max_messages": number,"price_cents": number,"rank": number
                  }
                  Update: {
                    "has_advanced_stats"?: boolean,"has_history"?: boolean,"id"?: string,"max_chatbots"?: number,"max_messages"?: number,"price_cents"?: number,"rank"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "company_name": string,"created_at": string,"email": string,"full_name": string,"id": string,"retention_days": number,"terms_accepted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string,"created_at"?: string,"email": string,"full_name"?: string,"id": string,"retention_days"?: number,"terms_accepted_at"?: string | null
                  }
                  Update: {
                    "company_name"?: string,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"retention_days"?: number,"terms_accepted_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"current_period_end": string | null,"plan": string,"status": string,"stripe_customer_id": string,"stripe_subscription_id": string | null,"synced_at": string,"unit_amount": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"plan"?: string,"status"?: string,"stripe_customer_id": string,"stripe_subscription_id"?: string | null,"synced_at"?: string,"unit_amount"?: number,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"plan"?: string,"status"?: string,"stripe_customer_id"?: string,"stripe_subscription_id"?: string | null,"synced_at"?: string,"unit_amount"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"usage_counters": {
                  Row: {
                    "messages": number,"owner_id": string,"period": string
                  }
                  ComputedFields: never
                  Insert: {
                    "messages"?: number,"owner_id": string,"period": string
                  }
                  Update: {
                    "messages"?: number,"owner_id"?: string,"period"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "usage_counters_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_users":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: {
              "chatbots": number,"company_name": string,"created_at": string,"email": string,"full_name": string,"id": string,"messages_used": number,"plan": string,"status": string,"total": number
            }[]
                           },
"chatbot_in_plan":
{ Args: { "p_chatbot": string }; Returns: boolean
                           },
"consume_message":
{ Args: { "p_owner": string }; Returns: string
                           },
"current_period":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_stats":
{ Args: { "p_chatbot"?: string,"p_days"?: number }; Returns: Json
                           },
"fr_tsv":
{ Args: { "p_text": string }; Returns: unknown
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"my_plan":
{ Args: Record<PropertyKey, never>; Returns: {
              "has_advanced_stats": boolean,
"has_history": boolean,
"id": string,
"max_chatbots": number,
"max_messages": number,
"price_cents": number,
"rank": number
            }
                          SetofOptions: {
        from: "*"
        to: "plans"
        isOneToOne: true
        isSetofReturn: false
      } },
"my_plan_has_history":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"plan_of":
{ Args: { "p_owner": string }; Returns: {
              "has_advanced_stats": boolean,
"has_history": boolean,
"id": string,
"max_chatbots": number,
"max_messages": number,
"price_cents": number,
"rank": number
            }
                          SetofOptions: {
        from: "*"
        to: "plans"
        isOneToOne: true
        isSetofReturn: false
      } },
"purge_expired_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"refund_message":
{ Args: { "p_owner": string,"p_period": string }; Returns: undefined
                           },
"search_chunks":
{ Args: { "p_chatbot": string,"p_limit"?: number,"p_query": string }; Returns: {
              "content": string,"title": string
            }[]
                           },
"search_conversations":
{ Args: { "p_chatbot"?: string,"p_from"?: string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_status"?: string,"p_to"?: string }; Returns: {
              "chatbot_id": string,"chatbot_name": string,"created_at": string,"handoff_reason": string,"id": string,"is_test": boolean,"last_message_at": string,"message_count": number,"preview": string,"status": string,"total": number,"visitor_email": string,"visitor_name": string
            }[]
                           },
"sync_subscription":
{ Args: { "p_cancel_at_period_end": boolean,"p_customer": string,"p_period_end": string,"p_plan": string,"p_status": string,"p_subscription": string,"p_synced_at": string,"p_unit_amount": number }; Returns: undefined
                           },
"unanswered_questions":
{ Args: { "p_days"?: number }; Returns: {
              "asked_at": string,"chatbot_id": string,"conversation_id": string,"question": string
            }[]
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
