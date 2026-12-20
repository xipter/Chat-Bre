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
          connection_status: string
          created_at: string
          heartbeat_at: string | null
          id: number
          identifier: string
          is_enabled: boolean
          is_connected: boolean
          last_connected_at: string | null
          last_error_code: string | null
          provider: string
          updated_at: string
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          account_name: string
          assigned_team_id?: number | null
          config?: NonNullable<Json>
          connection_status?: string
          created_at?: string
          heartbeat_at?: string | null
          id?: never
          identifier?: string
          is_enabled?: boolean
          is_connected?: boolean
          last_connected_at?: string | null
          last_error_code?: string | null
          provider: string
          updated_at?: string
          workspace_id: number
        }
        Update: {
          account_name?: string
          assigned_team_id?: number | null
          config?: NonNullable<Json>
          connection_status?: string
          created_at?: string
          heartbeat_at?: string | null
          id?: never
          identifier?: string
          is_enabled?: boolean
          is_connected?: boolean
          last_connected_at?: string | null
          last_error_code?: string | null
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
      conversation_mentions: {
        Row: {
          conversation_id: number
          created_at: string
          id: number
          is_read: boolean
          mentioned_by_user_id: string | null
          mentioned_user_id: string
          message_id: number
          workspace_id: number
        }
        ComputedFields: never
        Insert: {
          conversation_id: number
          created_at?: string
          id?: never
          is_read?: boolean
          mentioned_by_user_id?: string | null
          mentioned_user_id: string
          message_id: number
          workspace_id: number
        }
        Update: {
          conversation_id?: number
          created_at?: string
          id?: never
          is_read?: boolean
          mentioned_by_user_id?: string | null
          mentioned_user_id?: string
          message_id?: number
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "conversation_mentions_conversation_id_fkey"
            columns: ["conversation_id"]
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_mentions_mentioned_by_user_id_fkey"
            columns: ["mentioned_by_user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_mentions_mentioned_user_id_fkey"
            columns: ["mentioned_user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_mentions_message_id_fkey"
            columns: ["message_id"]
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_mentions_workspace_id_fkey"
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
          last_auto_reply_at: string | null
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
          last_auto_reply_at?: string | null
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
          last_auto_reply_at?: string | null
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
          is_internal: boolean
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
          is_internal?: boolean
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
          is_internal?: boolean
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
          round_robin_last_user_id: string | null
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
          round_robin_last_user_id?: string | null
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
          round_robin_last_user_id?: string | null
          routing_mode?: string
          updated_at?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "teams_round_robin_last_user_id_fkey"
            columns: ["round_robin_last_user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
          in_app_enabled: boolean
          notify_on_assigned_individual: boolean
          notify_on_assigned_team: boolean
          schedule_days: number[]
          schedule_enabled: boolean
          schedule_end: string
          schedule_start: string
          timezone: string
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
          in_app_enabled?: boolean
          notify_on_assigned_individual?: boolean
          notify_on_assigned_team?: boolean
          schedule_days?: number[]
          schedule_enabled?: boolean
          schedule_end?: string
          schedule_start?: string
          timezone?: string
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
          in_app_enabled?: boolean
          notify_on_assigned_individual?: boolean
          notify_on_assigned_team?: boolean
          schedule_days?: number[]
          schedule_enabled?: boolean
          schedule_end?: string
          schedule_start?: string
          timezone?: string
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
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: number
          last_used_at: string | null
          p256dh: string
          updated_at: string
          user_agent: string
          user_id: string
          workspace_id: number
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: never
          last_used_at?: string | null
          p256dh: string
          updated_at?: string
          user_agent?: string
          user_id: string
          workspace_id: number
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: never
          last_used_at?: string | null
          p256dh?: string
          updated_at?: string
          user_agent?: string
          user_id?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          body: string
          conversation_id: number
          created_at: string
          id: number
          is_read: boolean
          kind: string
          message_id: number | null
          payload: Json
          read_at: string | null
          title: string
          url: string
          user_id: string
          workspace_id: number
        }
        Insert: {
          body: string
          conversation_id: number
          created_at?: string
          id?: never
          is_read?: boolean
          kind: string
          message_id?: number | null
          payload?: Json
          read_at?: string | null
          title: string
          url?: string
          user_id: string
          workspace_id: number
        }
        Update: {
          body?: string
          conversation_id?: number
          created_at?: string
          id?: never
          is_read?: boolean
          kind?: string
          message_id?: number | null
          payload?: Json
          read_at?: string | null
          title?: string
          url?: string
          user_id?: string
          workspace_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_conversation_id_fkey"
            columns: ["conversation_id"]
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_message_id_fkey"
            columns: ["message_id"]
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_notifications_workspace_id_fkey"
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
          after_hours_cooldown_minutes: number
          after_hours_message: string
          after_hours_schedule: string
          business_days: number[]
          business_hours_end: string
          business_hours_start: string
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
          after_hours_cooldown_minutes?: number
          after_hours_message?: string
          after_hours_schedule?: string
          business_days?: number[]
          business_hours_end?: string
          business_hours_start?: string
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
          after_hours_cooldown_minutes?: number
          after_hours_message?: string
          after_hours_schedule?: string
          business_days?: number[]
          business_hours_end?: string
          business_hours_start?: string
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
      pick_round_robin_agent: {
        Args: {
          p_team_id: number
          p_workspace_id: number
        }
        Returns: string | null
      }
      whatsapp_acquire_channel_lease: {
        Args: {
          p_channel_id: number
          p_lease_token: string
          p_ttl_seconds?: number
          p_worker_id: string
        }
        Returns: boolean
      }
      whatsapp_claim_pairing_command: {
        Args: { p_worker_id: string }
        Returns: {
          channel_id: number
          command: string
          command_id: number
          requested_by: string | null
        }[]
      }
      whatsapp_cancel_pairing: {
        Args: { p_channel_id: number; p_requested_by: string }
        Returns: string
      }
      whatsapp_clear_auth_state: {
        Args: { p_channel_id: number; p_lease_token: string }
        Returns: undefined
      }
      whatsapp_enqueue_pairing: {
        Args: { p_channel_id: number; p_requested_by: string }
        Returns: number
      }
      whatsapp_is_pairing_command_active: {
        Args: { p_command_id: number }
        Returns: boolean
      }
      whatsapp_finish_pairing_command: {
        Args: { p_command_id: number; p_error_code?: string | null; p_succeeded: boolean }
        Returns: undefined
      }
      whatsapp_get_auth_state: {
        Args: {
          p_channel_id: number
          p_lease_token: string
          p_record_ids: string[]
          p_record_type: string
        }
        Returns: {
          encrypted_value: string
          record_id: string
        }[]
      }
      whatsapp_get_pairing_state: {
        Args: { p_channel_id: number }
        Returns: {
          connection_status: string
          last_connected_at: string | null
          last_error_code: string | null
          qr_expires_at: string | null
          qr_payload: string | null
        }[]
      }
      whatsapp_list_auth_ids: {
        Args: { p_channel_id: number; p_lease_token: string; p_record_type: string }
        Returns: string[]
      }
      whatsapp_list_channels_with_auth: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      whatsapp_publish_connection_state: {
        Args: {
          p_channel_id: number
          p_connection_status: string
          p_error_code?: string | null
          p_identifier?: string | null
          p_lease_token: string
          p_qr_expires_at?: string | null
          p_qr_payload?: string | null
        }
        Returns: undefined
      }
      whatsapp_release_channel_lease: {
        Args: { p_channel_id: number; p_lease_token: string }
        Returns: undefined
      }
      whatsapp_renew_channel_lease: {
        Args: { p_channel_id: number; p_lease_token: string; p_ttl_seconds?: number }
        Returns: boolean
      }
      whatsapp_write_auth_state: {
        Args: { p_channel_id: number; p_lease_token: string; p_records: Json }
        Returns: undefined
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

