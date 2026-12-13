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
      channels: {
        Row: {
          account_name: string
          assigned_team_id: number | null
          config: NonNullable<Json>
          created_at: string
          id: number
          identifier: string
          is_connected: boolean
          provider: string
          updated_at: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          account_name: string
          assigned_team_id?: number | null
          config?: NonNullable<Json>
          created_at?: string
          id?: never
          identifier: string
          is_connected?: boolean
          provider: string
          updated_at?: string
          workspace_id: number
        }
        Update: {
          account_name?: string
          assigned_team_id?: number | null
          config?: NonNullable<Json>
          created_at?: string
          id?: never
          identifier?: string
          is_connected?: boolean
          provider?: string
          updated_at?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "channels_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channels_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          avatar_url: string | null
          city: string
          created_at: string
          email: string
          external_ref: string | null
          id: number
          initials: string
          is_online: boolean
          last_interaction_at: string | null
          name: string
          phone: string
          primary_channel: string
          segment: string
          updated_at: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string
          created_at?: string
          email?: string
          external_ref?: string | null
          id?: never
          initials: string
          is_online?: boolean
          last_interaction_at?: string | null
          name: string
          phone?: string
          primary_channel?: string
          segment?: string
          updated_at?: string
          workspace_id: number
        }
        Update: {
          avatar_url?: string | null
          city?: string
          created_at?: string
          email?: string
          external_ref?: string | null
          id?: never
          initials?: string
          is_online?: boolean
          last_interaction_at?: string | null
          name?: string
          phone?: string
          primary_channel?: string
          segment?: string
          updated_at?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          assigned_agent_id: string | null
          assigned_team_id: number | null
          channel_id: number | null
          channel_type: string
          contact_id: number
          created_at: string
          id: number
          last_message_at: string
          last_message_preview: string
          resolved_at: string | null
          status: string
          unread_count: number
          updated_at: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          assigned_agent_id?: string | null
          assigned_team_id?: number | null
          channel_id?: number | null
          channel_type: string
          contact_id: number
          created_at?: string
          id?: never
          last_message_at?: string
          last_message_preview?: string
          resolved_at?: string | null
          status?: string
          unread_count?: number
          updated_at?: string
          workspace_id: number
        }
        Update: {
          assigned_agent_id?: string | null
          assigned_team_id?: number | null
          channel_id?: number | null
          channel_type?: string
          contact_id?: number
          created_at?: string
          id?: never
          last_message_at?: string
          last_message_preview?: string
          resolved_at?: string | null
          status?: string
          unread_count?: number
          updated_at?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "conversations_assigned_agent_id_fkey"
            columns: ["assigned_agent_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_channel_id_fkey"
            columns: ["channel_id"]
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_id_fkey"
            columns: ["contact_id"]
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          id: number
          is_featured: boolean
          shortcut: string
          title: string
          tone: string
          updated_at: string
          usage_count: number
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: never
          is_featured?: boolean
          shortcut: string
          title: string
          tone?: string
          updated_at?: string
          usage_count?: number
          workspace_id: number
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: never
          is_featured?: boolean
          shortcut?: string
          title?: string
          tone?: string
          updated_at?: string
          usage_count?: number
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: number
          created_at: string
          external_message_id: string | null
          id: number
          is_read: boolean
          order_context: Json | null
          sender_agent_id: string | null
          sender_type: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: number
          created_at?: string
          external_message_id?: string | null
          id?: never
          is_read?: boolean
          order_context?: Json | null
          sender_agent_id?: string | null
          sender_type: string
          workspace_id: number
        }
        Update: {
          body?: string
          conversation_id?: number
          created_at?: string
          external_message_id?: string | null
          id?: never
          is_read?: boolean
          order_context?: Json | null
          sender_agent_id?: string | null
          sender_type?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_agent_id_fkey"
            columns: ["sender_agent_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          initials: string
          phone: string
          presence_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          initials: string
          phone?: string
          presence_status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          initials?: string
          phone?: string
          presence_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          team_id: number
          user_id: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          team_id: number
          user_id: string
          workspace_id: number
        }
        Update: {
          created_at?: string
          team_id?: number
          user_id?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          description: string
          icon: string
          icon_tone: string
          id: number
          name: string
          routing_mode: string
          updated_at: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          icon?: string
          icon_tone?: string
          id?: never
          name: string
          routing_mode?: string
          updated_at?: string
          workspace_id: number
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          icon_tone?: string
          id?: never
          name?: string
          routing_mode?: string
          updated_at?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "teams_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: {
          created_at: string
          daily_digest_enabled: boolean
          desktop_enabled: boolean
          sla_warning_enabled: boolean
          sound_enabled: boolean
          updated_at: string
          user_id: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_digest_enabled?: boolean
          desktop_enabled?: boolean
          sla_warning_enabled?: boolean
          sound_enabled?: boolean
          updated_at?: string
          user_id: string
          workspace_id: number
        }
        Update: {
          created_at?: string
          daily_digest_enabled?: boolean
          desktop_enabled?: boolean
          sla_warning_enabled?: boolean
          sound_enabled?: boolean
          updated_at?: string
          user_id?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notification_preferences_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_integrations: {
        Row: {
          base_url: string
          created_at: string
          database_name: string
          id: number
          is_connected: boolean
          last_synced_at: string | null
          provider: string
          sync_contacts: boolean
          sync_sales_orders: boolean
          updated_at: string
          username: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          base_url?: string
          created_at?: string
          database_name?: string
          id?: never
          is_connected?: boolean
          last_synced_at?: string | null
          provider: string
          sync_contacts?: boolean
          sync_sales_orders?: boolean
          updated_at?: string
          username?: string
          workspace_id: number
        }
        Update: {
          base_url?: string
          created_at?: string
          database_name?: string
          id?: never
          is_connected?: boolean
          last_synced_at?: string | null
          provider?: string
          sync_contacts?: boolean
          sync_sales_orders?: boolean
          updated_at?: string
          username?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "workspace_integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: number
          job_title: string
          role: string
          updated_at: string
          user_id: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          job_title?: string
          role?: string
          updated_at?: string
          user_id: string
          workspace_id: number
        }
        Update: {
          created_at?: string
          id?: never
          job_title?: string
          role?: string
          updated_at?: string
          user_id?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          after_hours_auto_reply: boolean
          after_hours_schedule: string
          created_at: string
          created_by: string | null
          id: number
          name: string
          round_robin_enabled: boolean
          slug: string
          timezone: string
          updated_at: string
          webhook_url: string
        }
        ComputedFields: never
        Insert: {
          after_hours_auto_reply?: boolean
          after_hours_schedule?: string
          created_at?: string
          created_by?: string | null
          id?: never
          name: string
          round_robin_enabled?: boolean
          slug: string
          timezone?: string
          updated_at?: string
          webhook_url?: string
        }
        Update: {
          after_hours_auto_reply?: boolean
          after_hours_schedule?: string
          created_at?: string
          created_by?: string | null
          id?: never
          name?: string
          round_robin_enabled?: boolean
          slug?: string
          timezone?: string
          updated_at?: string
          webhook_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_created_by_fkey"
            columns: ["created_by"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

