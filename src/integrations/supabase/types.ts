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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      _auth_trigger_backup_20261015: {
        Row: {
          captured_at: string
          function_def: string | null
          tgname: unknown
          trigger_def: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          function_def?: string | null
          tgname: unknown
          trigger_def: string
        }
        Update: {
          captured_at?: string
          function_def?: string | null
          tgname?: unknown
          trigger_def?: string
        }
        Relationships: []
      }
      _rls_policy_backup_20261015: {
        Row: {
          captured_at: string
          cmd: string
          permissive: string
          policyname: unknown
          qual: string | null
          roles: unknown[]
          schemaname: unknown
          tablename: unknown
          with_check: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          cmd: string
          permissive: string
          policyname: unknown
          qual?: string | null
          roles: unknown[]
          schemaname: unknown
          tablename: unknown
          with_check?: string | null
        }
        Update: {
          captured_at?: string
          cmd?: string
          permissive?: string
          policyname?: unknown
          qual?: string | null
          roles?: unknown[]
          schemaname?: unknown
          tablename?: unknown
          with_check?: string | null
        }
        Relationships: []
      }
      app_user_connections: {
        Row: {
          connection_key_ciphertext: string
          connector_id: string
          created_at: string
          id: string
          reconnect_required: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_key_ciphertext: string
          connector_id: string
          created_at?: string
          id?: string
          reconnect_required?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_key_ciphertext?: string
          connector_id?: string
          created_at?: string
          id?: string
          reconnect_required?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      banner_dismissals: {
        Row: {
          banner_key: string
          dismissed: boolean
          snoozed_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banner_key: string
          dismissed?: boolean
          snoozed_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          banner_key?: string
          dismissed?: boolean
          snoozed_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      communication_log: {
        Row: {
          communication_type: string
          content: string
          created_at: string
          id: string
          metadata: Json | null
          recipient_type: string
          recipients: string[] | null
          sent_at: string
          sent_by: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          communication_type: string
          content: string
          created_at?: string
          id?: string
          metadata?: Json | null
          recipient_type: string
          recipients?: string[] | null
          sent_at?: string
          sent_by?: string | null
          subject: string
        }
        Update: {
          communication_type?: string
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          recipient_type?: string
          recipients?: string[] | null
          sent_at?: string
          sent_by?: string | null
          subject?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          content_id: string | null
          content_type: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          content_type: string
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          team_id?: string | null
        }
        Update: {
          content_id?: string | null
          content_type?: string
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      content_visibility: {
        Row: {
          content_key: string
          content_kind: string
          reason: string | null
          updated_at: string
          updated_by: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          content_key: string
          content_kind: string
          reason?: string | null
          updated_at?: string
          updated_by?: string | null
          visibility: string
        }
        Update: {
          content_key?: string
          content_kind?: string
          reason?: string | null
          updated_at?: string
          updated_by?: string | null
          visibility?: string
        }
        Relationships: []
      }
      content_visibility_log: {
        Row: {
          changed_at: string
          changed_by: string | null
          content_key: string
          content_kind: string
          id: number
          new_value: string | null
          old_value: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          content_key: string
          content_kind: string
          id?: number
          new_value?: string | null
          old_value?: string | null
          reason?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          content_key?: string
          content_kind?: string
          id?: number
          new_value?: string | null
          old_value?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      defensive_schemes: {
        Row: {
          best_against: string[] | null
          coverage_type: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_preset: boolean | null
          name: string
          positions: NonNullable<Json>
          short_name: string
          strengths: string[] | null
          updated_at: string
          weaknesses: string[] | null
        }
        ComputedFields: never
        Insert: {
          best_against?: string[] | null
          coverage_type: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_preset?: boolean | null
          name: string
          positions?: NonNullable<Json>
          short_name: string
          strengths?: string[] | null
          updated_at?: string
          weaknesses?: string[] | null
        }
        Update: {
          best_against?: string[] | null
          coverage_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_preset?: boolean | null
          name?: string
          positions?: NonNullable<Json>
          short_name?: string
          strengths?: string[] | null
          updated_at?: string
          weaknesses?: string[] | null
        }
        Relationships: []
      }
      drill_library: {
        Row: {
          category: string
          coaching_points: string[] | null
          created_at: string
          description: string | null
          difficulty_level: string | null
          duration_minutes: number | null
          equipment_needed: string[] | null
          id: string
          instructions: string | null
          is_active: boolean | null
          skill_focus: string[] | null
          thumbnail_url: string | null
          title: string
          updated_at: string
          video_source: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          coaching_points?: string[] | null
          created_at?: string
          description?: string | null
          difficulty_level?: string | null
          duration_minutes?: number | null
          equipment_needed?: string[] | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          skill_focus?: string[] | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          video_source?: string | null
          video_url?: string | null
        }
        Update: {
          category?: string
          coaching_points?: string[] | null
          created_at?: string
          description?: string | null
          difficulty_level?: string | null
          duration_minutes?: number | null
          equipment_needed?: string[] | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          skill_focus?: string[] | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          video_source?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
      formations: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_preset: boolean
          name: string
          play_type: Database["public"]["Enums"]["play_type"]
          positions: NonNullable<Json>
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_preset?: boolean
          name: string
          play_type: Database["public"]["Enums"]["play_type"]
          positions?: NonNullable<Json>
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_preset?: boolean
          name?: string
          play_type?: Database["public"]["Enums"]["play_type"]
          positions?: NonNullable<Json>
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      game_lineups: {
        Row: {
          created_at: string | null
          created_by: string | null
          depth: number
          game_date: string
          game_id: string | null
          game_number: number
          half: number
          id: string
          is_active: boolean | null
          notes: string | null
          player_id: string | null
          position: string
          side: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          depth?: number
          game_date?: string
          game_id?: string | null
          game_number?: number
          half?: number
          id?: string
          is_active?: boolean | null
          notes?: string | null
          player_id?: string | null
          position: string
          side: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          depth?: number
          game_date?: string
          game_id?: string | null
          game_number?: number
          half?: number
          id?: string
          is_active?: boolean | null
          notes?: string | null
          player_id?: string | null
          position?: string
          side?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_lineups_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      game_plan_plays: {
        Row: {
          created_at: string
          formation_id: string | null
          game_plan_id: string
          id: string
          is_mirror: boolean
          notes: string | null
          play_id: string | null
          play_order: number
          situation: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          formation_id?: string | null
          game_plan_id: string
          id?: string
          is_mirror?: boolean
          notes?: string | null
          play_id?: string | null
          play_order?: number
          situation?: string | null
        }
        Update: {
          created_at?: string
          formation_id?: string | null
          game_plan_id?: string
          id?: string
          is_mirror?: boolean
          notes?: string | null
          play_id?: string | null
          play_order?: number
          situation?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_plan_plays_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plan_plays_game_plan_id_fkey"
            columns: ["game_plan_id"]
            isOneToOne: false
            referencedRelation: "game_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plan_plays_play_id_fkey"
            columns: ["play_id"]
            isOneToOne: false
            referencedRelation: "plays"
            referencedColumns: ["id"]
          },
        ]
      }
      game_plans: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          game_date: string | null
          game_id: string | null
          id: string
          name: string
          opponent_team_id: string | null
          status: string
          strategy_notes: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          game_date?: string | null
          game_id?: string | null
          id?: string
          name: string
          opponent_team_id?: string | null
          status?: string
          strategy_notes?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          game_date?: string | null
          game_id?: string | null
          id?: string
          name?: string
          opponent_team_id?: string | null
          status?: string
          strategy_notes?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_plans_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plans_opponent_team_id_fkey"
            columns: ["opponent_team_id"]
            isOneToOne: false
            referencedRelation: "opponent_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plans_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      game_stats: {
        Row: {
          created_at: string
          game_date: string
          id: string
          metric_type: string
          player_id: string
          recorded_by: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_date?: string
          id?: string
          metric_type: string
          player_id: string
          recorded_by?: string | null
          value?: number
        }
        Update: {
          created_at?: string
          game_date?: string
          id?: string
          metric_type?: string
          player_id?: string
          recorded_by?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          created_at: string
          created_by: string | null
          game_date: string
          half: number
          id: string
          is_active: boolean
          location: string | null
          notes: string | null
          opponent_color: string | null
          opponent_name: string
          opponent_score: number
          our_score: number
          quarter: number | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          game_date?: string
          half?: number
          id?: string
          is_active?: boolean
          location?: string | null
          notes?: string | null
          opponent_color?: string | null
          opponent_name: string
          opponent_score?: number
          our_score?: number
          quarter?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          game_date?: string
          half?: number
          id?: string
          is_active?: boolean
          location?: string | null
          notes?: string | null
          opponent_color?: string | null
          opponent_name?: string
          opponent_score?: number
          our_score?: number
          quarter?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "games_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_targets: {
        Row: {
          created_at: string
          current_value: number
          id: string
          notes: string | null
          player_id: string | null
          skill_name: string
          status: string | null
          target_date: string | null
          target_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_value: number
          id?: string
          notes?: string | null
          player_id?: string | null
          skill_name: string
          status?: string | null
          target_date?: string | null
          target_value: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_value?: number
          id?: string
          notes?: string | null
          player_id?: string | null
          skill_name?: string
          status?: string | null
          target_date?: string | null
          target_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kpi_targets_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kpi_targets_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_media_consents: {
        Row: {
          asset_key: string
          consent_status: string
          created_at: string
          id: string
          notes: string | null
          public_visibility: boolean
          removal_requested: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          subject_name: string
          subject_type: string
          team_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_key: string
          consent_status?: string
          created_at?: string
          id?: string
          notes?: string | null
          public_visibility?: boolean
          removal_requested?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          subject_name: string
          subject_type: string
          team_name?: string | null
          updated_at?: string
        }
        Update: {
          asset_key?: string
          consent_status?: string
          created_at?: string
          id?: string
          notes?: string | null
          public_visibility?: boolean
          removal_requested?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          subject_name?: string
          subject_type?: string
          team_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      league_resources: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          icon: string | null
          id: string
          is_active: boolean | null
          league_season_id: string | null
          name: string
          resource_type: string | null
          team_id: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          league_season_id?: string | null
          name: string
          resource_type?: string | null
          team_id?: string | null
          url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          league_season_id?: string | null
          name?: string
          resource_type?: string | null
          team_id?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_resources_league_season_id_fkey"
            columns: ["league_season_id"]
            isOneToOne: false
            referencedRelation: "league_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_resources_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      league_seasons: {
        Row: {
          config: Json | null
          created_at: string
          created_by: string | null
          division: string | null
          grade_level: string | null
          id: string
          is_active: boolean | null
          last_synced_at: string | null
          league_name: string
          league_url: string | null
          name: string
          schedule_url: string | null
          season_end: string | null
          season_start: string | null
          short_name: string
          sport: string
          standings_url: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          created_at?: string
          created_by?: string | null
          division?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          league_name: string
          league_url?: string | null
          name: string
          schedule_url?: string | null
          season_end?: string | null
          season_start?: string | null
          short_name: string
          sport?: string
          standings_url?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          config?: Json | null
          created_at?: string
          created_by?: string | null
          division?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          league_name?: string
          league_url?: string | null
          name?: string
          schedule_url?: string | null
          season_end?: string | null
          season_start?: string | null
          short_name?: string
          sport?: string
          standings_url?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_seasons_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      league_social_feeds: {
        Row: {
          created_at: string
          created_by: string | null
          display_name: string | null
          embed_type: string | null
          feed_url: string
          id: string
          is_active: boolean | null
          platform: string
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          embed_type?: string | null
          feed_url: string
          id?: string
          is_active?: boolean | null
          platform: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          embed_type?: string | null
          feed_url?: string
          id?: string
          is_active?: boolean | null
          platform?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_social_feeds_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      lineup_profiles: {
        Row: {
          config: Json | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_default: boolean | null
          name: string
          strategy_type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          strategy_type?: string
          updated_at?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          strategy_type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      media_collection_items: {
        Row: {
          collection_id: string
          created_at: string
          display_order: number | null
          duration_override_seconds: number | null
          id: string
          media_id: string
          transition_type: string | null
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          display_order?: number | null
          duration_override_seconds?: number | null
          id?: string
          media_id: string
          transition_type?: string | null
        }
        Update: {
          collection_id?: string
          created_at?: string
          display_order?: number | null
          duration_override_seconds?: number | null
          id?: string
          media_id?: string
          transition_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "media_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_collection_items_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_items"
            referencedColumns: ["id"]
          },
        ]
      }
      media_collections: {
        Row: {
          collection_type: string
          cover_image_url: string | null
          created_at: string
          created_by: string
          description: string | null
          game_id: string | null
          id: string
          is_published: boolean | null
          is_purchasable: boolean | null
          montage_config: Json | null
          montage_output_url: string | null
          montage_status: string | null
          music_track_url: string | null
          name: string
          player_id: string | null
          price_cents: number | null
          published_at: string | null
          team_id: string | null
          updated_at: string
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          collection_type?: string
          cover_image_url?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          game_id?: string | null
          id?: string
          is_published?: boolean | null
          is_purchasable?: boolean | null
          montage_config?: Json | null
          montage_output_url?: string | null
          montage_status?: string | null
          music_track_url?: string | null
          name: string
          player_id?: string | null
          price_cents?: number | null
          published_at?: string | null
          team_id?: string | null
          updated_at?: string
          visibility?: string | null
        }
        Update: {
          collection_type?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          game_id?: string | null
          id?: string
          is_published?: boolean | null
          is_purchasable?: boolean | null
          montage_config?: Json | null
          montage_output_url?: string | null
          montage_status?: string | null
          music_track_url?: string | null
          name?: string
          player_id?: string | null
          price_cents?: number | null
          published_at?: string | null
          team_id?: string | null
          updated_at?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_collections_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_collections_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      media_items: {
        Row: {
          ai_description: string | null
          ai_faces_detected: number | null
          ai_player_matches: Json | null
          ai_tags: string[] | null
          caption: string | null
          captured_at: string | null
          created_at: string
          description: string | null
          duration_seconds: number | null
          external_id: string | null
          file_name: string
          file_size_bytes: number | null
          file_type: string
          file_url: string
          game_id: string | null
          height: number | null
          id: string
          is_favorite: boolean | null
          is_highlight: boolean | null
          media_category: string | null
          mime_type: string | null
          player_ids: string[] | null
          season_calendar_id: string | null
          source: string | null
          source_url: string | null
          team_id: string | null
          thumbnail_url: string | null
          updated_at: string
          uploaded_by: string
          visibility: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          ai_description?: string | null
          ai_faces_detected?: number | null
          ai_player_matches?: Json | null
          ai_tags?: string[] | null
          caption?: string | null
          captured_at?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          external_id?: string | null
          file_name: string
          file_size_bytes?: number | null
          file_type?: string
          file_url: string
          game_id?: string | null
          height?: number | null
          id?: string
          is_favorite?: boolean | null
          is_highlight?: boolean | null
          media_category?: string | null
          mime_type?: string | null
          player_ids?: string[] | null
          season_calendar_id?: string | null
          source?: string | null
          source_url?: string | null
          team_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          uploaded_by: string
          visibility?: string | null
          width?: number | null
        }
        Update: {
          ai_description?: string | null
          ai_faces_detected?: number | null
          ai_player_matches?: Json | null
          ai_tags?: string[] | null
          caption?: string | null
          captured_at?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          external_id?: string | null
          file_name?: string
          file_size_bytes?: number | null
          file_type?: string
          file_url?: string
          game_id?: string | null
          height?: number | null
          id?: string
          is_favorite?: boolean | null
          is_highlight?: boolean | null
          media_category?: string | null
          mime_type?: string | null
          player_ids?: string[] | null
          season_calendar_id?: string | null
          source?: string | null
          source_url?: string | null
          team_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          uploaded_by?: string
          visibility?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_items_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_items_season_calendar_id_fkey"
            columns: ["season_calendar_id"]
            isOneToOne: false
            referencedRelation: "season_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_items_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      media_shares: {
        Row: {
          collection_id: string | null
          created_at: string
          id: string
          media_id: string | null
          platform: string
          share_url: string | null
          shared_by: string
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          created_at?: string
          id?: string
          media_id?: string | null
          platform: string
          share_url?: string | null
          shared_by: string
        }
        Update: {
          collection_id?: string | null
          created_at?: string
          id?: string
          media_id?: string | null
          platform?: string
          share_url?: string | null
          shared_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_shares_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "media_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_shares_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_items"
            referencedColumns: ["id"]
          },
        ]
      }
      media_tags: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          media_id: string
          tag: string
          tag_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          media_id: string
          tag: string
          tag_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          media_id?: string
          tag?: string
          tag_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_tags_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_items"
            referencedColumns: ["id"]
          },
        ]
      }
      opponent_teams: {
        Row: {
          average_athleticism: number | null
          average_awareness: number | null
          average_leadership: number | null
          average_speed: number | null
          color: string | null
          created_at: string
          created_by: string | null
          grade_level: string | null
          id: string
          is_active: boolean | null
          loss_count: number | null
          name: string
          notes: string | null
          updated_at: string
          win_count: number | null
        }
        ComputedFields: never
        Insert: {
          average_athleticism?: number | null
          average_awareness?: number | null
          average_leadership?: number | null
          average_speed?: number | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          loss_count?: number | null
          name: string
          notes?: string | null
          updated_at?: string
          win_count?: number | null
        }
        Update: {
          average_athleticism?: number | null
          average_awareness?: number | null
          average_leadership?: number | null
          average_speed?: number | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          loss_count?: number | null
          name?: string
          notes?: string | null
          updated_at?: string
          win_count?: number | null
        }
        Relationships: []
      }
      pending_invites: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          display_name: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          team_id: string
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_invites_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      pinned_plays: {
        Row: {
          created_at: string
          display_order: number
          id: string
          label: string | null
          play_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          label?: string | null
          play_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          label?: string | null
          play_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pinned_plays_play_id_fkey"
            columns: ["play_id"]
            isOneToOne: false
            referencedRelation: "plays"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      play_execution_logs: {
        Row: {
          actual_target: string | null
          ai_confidence_score: number | null
          ai_suggested: boolean | null
          animation_speed: number | null
          browser: string | null
          checkdown_priorities: string[] | null
          created_at: string
          defensive_positions: Json | null
          defensive_scheme_id: string | null
          device_model: string | null
          device_type: string | null
          executed_at: string
          execution_mode: string | null
          execution_type: string
          formation_id: string | null
          formation_name: string | null
          game_id: string | null
          geolocation: Json | null
          highlight_ball_carrier: boolean | null
          id: string
          interaction_count: number | null
          location_type: string | null
          notes: string | null
          outcome: string | null
          play_id: string | null
          play_name: string
          positions: NonNullable<Json>
          primary_target: string | null
          routes: NonNullable<Json>
          screen_resolution: string | null
          selected_players: string[] | null
          session_id: string | null
          tags: string[] | null
          user_id: string | null
          user_role: string | null
          view_duration_seconds: number | null
          yards_gained: number | null
        }
        ComputedFields: never
        Insert: {
          actual_target?: string | null
          ai_confidence_score?: number | null
          ai_suggested?: boolean | null
          animation_speed?: number | null
          browser?: string | null
          checkdown_priorities?: string[] | null
          created_at?: string
          defensive_positions?: Json | null
          defensive_scheme_id?: string | null
          device_model?: string | null
          device_type?: string | null
          executed_at?: string
          execution_mode?: string | null
          execution_type?: string
          formation_id?: string | null
          formation_name?: string | null
          game_id?: string | null
          geolocation?: Json | null
          highlight_ball_carrier?: boolean | null
          id?: string
          interaction_count?: number | null
          location_type?: string | null
          notes?: string | null
          outcome?: string | null
          play_id?: string | null
          play_name: string
          positions?: NonNullable<Json>
          primary_target?: string | null
          routes?: NonNullable<Json>
          screen_resolution?: string | null
          selected_players?: string[] | null
          session_id?: string | null
          tags?: string[] | null
          user_id?: string | null
          user_role?: string | null
          view_duration_seconds?: number | null
          yards_gained?: number | null
        }
        Update: {
          actual_target?: string | null
          ai_confidence_score?: number | null
          ai_suggested?: boolean | null
          animation_speed?: number | null
          browser?: string | null
          checkdown_priorities?: string[] | null
          created_at?: string
          defensive_positions?: Json | null
          defensive_scheme_id?: string | null
          device_model?: string | null
          device_type?: string | null
          executed_at?: string
          execution_mode?: string | null
          execution_type?: string
          formation_id?: string | null
          formation_name?: string | null
          game_id?: string | null
          geolocation?: Json | null
          highlight_ball_carrier?: boolean | null
          id?: string
          interaction_count?: number | null
          location_type?: string | null
          notes?: string | null
          outcome?: string | null
          play_id?: string | null
          play_name?: string
          positions?: NonNullable<Json>
          primary_target?: string | null
          routes?: NonNullable<Json>
          screen_resolution?: string | null
          selected_players?: string[] | null
          session_id?: string | null
          tags?: string[] | null
          user_id?: string | null
          user_role?: string | null
          view_duration_seconds?: number | null
          yards_gained?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "play_execution_logs_defensive_scheme_id_fkey"
            columns: ["defensive_scheme_id"]
            isOneToOne: false
            referencedRelation: "defensive_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_execution_logs_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_execution_logs_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_execution_logs_play_id_fkey"
            columns: ["play_id"]
            isOneToOne: false
            referencedRelation: "plays"
            referencedColumns: ["id"]
          },
        ]
      }
      play_executions: {
        Row: {
          created_at: string
          down: number | null
          game_id: string
          half: number
          id: string
          lineup: NonNullable<Json>
          notes: string | null
          play_id: string | null
          result: string | null
          yards_gained: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          down?: number | null
          game_id: string
          half?: number
          id?: string
          lineup?: NonNullable<Json>
          notes?: string | null
          play_id?: string | null
          result?: string | null
          yards_gained?: number | null
        }
        Update: {
          created_at?: string
          down?: number | null
          game_id?: string
          half?: number
          id?: string
          lineup?: NonNullable<Json>
          notes?: string | null
          play_id?: string | null
          result?: string | null
          yards_gained?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "play_executions_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_executions_play_id_fkey"
            columns: ["play_id"]
            isOneToOne: false
            referencedRelation: "plays"
            referencedColumns: ["id"]
          },
        ]
      }
      player_attribute_history: {
        Row: {
          athleticism: number
          attitude: number
          catching: number
          created_at: string
          defense: number
          id: string
          leadership: number
          listening: number
          notes: string | null
          player_id: string
          recorded_at: string
          recorded_by: string | null
          speed: number
          throwing: number
        }
        ComputedFields: never
        Insert: {
          athleticism: number
          attitude: number
          catching: number
          created_at?: string
          defense: number
          id?: string
          leadership: number
          listening: number
          notes?: string | null
          player_id: string
          recorded_at?: string
          recorded_by?: string | null
          speed: number
          throwing?: number
        }
        Update: {
          athleticism?: number
          attitude?: number
          catching?: number
          created_at?: string
          defense?: number
          id?: string
          leadership?: number
          listening?: number
          notes?: string | null
          player_id?: string
          recorded_at?: string
          recorded_by?: string | null
          speed?: number
          throwing?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_attribute_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_attribute_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_attributes: {
        Row: {
          athleticism: number
          attitude: number
          catching: number
          coach_notes: string | null
          created_at: string
          defense: number
          first_name: string | null
          id: string
          last_name: string | null
          leadership: number
          listening: number
          player_id: string
          speed: number
          throwing: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athleticism?: number
          attitude?: number
          catching?: number
          coach_notes?: string | null
          created_at?: string
          defense?: number
          first_name?: string | null
          id?: string
          last_name?: string | null
          leadership?: number
          listening?: number
          player_id: string
          speed?: number
          throwing?: number
          updated_at?: string
        }
        Update: {
          athleticism?: number
          attitude?: number
          catching?: number
          coach_notes?: string | null
          created_at?: string
          defense?: number
          first_name?: string | null
          id?: string
          last_name?: string | null
          leadership?: number
          listening?: number
          player_id?: string
          speed?: number
          throwing?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_attributes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_attributes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_awards: {
        Row: {
          award_name: string
          award_type: string
          awarded_at: string
          awarded_by: string | null
          created_at: string
          game_id: string | null
          id: string
          notes: string | null
          player_id: string
          season: string | null
        }
        ComputedFields: never
        Insert: {
          award_name: string
          award_type: string
          awarded_at?: string
          awarded_by?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          notes?: string | null
          player_id: string
          season?: string | null
        }
        Update: {
          award_name?: string
          award_type?: string
          awarded_at?: string
          awarded_by?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          notes?: string | null
          player_id?: string
          season?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_awards_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_awards_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_awards_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_benchmarks: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          player_id: string
          recorded_at: string
          recorded_by: string | null
          status: string
          team_id: string
          test_key: string
          unit: string | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          player_id: string
          recorded_at?: string
          recorded_by?: string | null
          status?: string
          team_id: string
          test_key: string
          unit?: string | null
          value?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          player_id?: string
          recorded_at?: string
          recorded_by?: string | null
          status?: string
          team_id?: string
          test_key?: string
          unit?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "player_benchmarks_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_benchmarks_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_benchmarks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      player_contacts: {
        Row: {
          contact_name: string
          contact_order: number
          created_at: string
          email: string | null
          id: string
          phone: string | null
          player_id: string
          relationship: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_name: string
          contact_order?: number
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          player_id: string
          relationship?: string | null
          updated_at?: string
        }
        Update: {
          contact_name?: string
          contact_order?: number
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          player_id?: string
          relationship?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_contacts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_contacts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_game_status: {
        Row: {
          created_at: string
          created_by: string | null
          discount_factor: number | null
          effective_date: string
          expires_at: string | null
          id: string
          notes: string | null
          player_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          discount_factor?: number | null
          effective_date?: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          player_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          discount_factor?: number | null
          effective_date?: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          player_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_game_status_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_game_status_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_participation: {
        Row: {
          created_at: string | null
          game_number: number
          half: number
          id: string
          lineup_id: string | null
          notes: string | null
          played: boolean | null
          player_id: string
          position: string | null
          time_minutes: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          game_number?: number
          half?: number
          id?: string
          lineup_id?: string | null
          notes?: string | null
          played?: boolean | null
          player_id: string
          position?: string | null
          time_minutes?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          game_number?: number
          half?: number
          id?: string
          lineup_id?: string | null
          notes?: string | null
          played?: boolean | null
          player_id?: string
          position?: string | null
          time_minutes?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_participation_lineup_id_fkey"
            columns: ["lineup_id"]
            isOneToOne: false
            referencedRelation: "saved_lineups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_quick_stats: {
        Row: {
          big_plays: number | null
          catches: number | null
          created_at: string | null
          defensive_stops: number | null
          flag_pulls: number | null
          game_number: number
          id: string
          interceptions: number | null
          lineup_id: string | null
          player_id: string
          touchdowns: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          big_plays?: number | null
          catches?: number | null
          created_at?: string | null
          defensive_stops?: number | null
          flag_pulls?: number | null
          game_number?: number
          id?: string
          interceptions?: number | null
          lineup_id?: string | null
          player_id: string
          touchdowns?: number | null
          updated_at?: string | null
        }
        Update: {
          big_plays?: number | null
          catches?: number | null
          created_at?: string | null
          defensive_stops?: number | null
          flag_pulls?: number | null
          game_number?: number
          id?: string
          interceptions?: number | null
          lineup_id?: string | null
          player_id?: string
          touchdowns?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_quick_stats_lineup_id_fkey"
            columns: ["lineup_id"]
            isOneToOne: false
            referencedRelation: "saved_lineups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_quick_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_quick_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          availability: boolean
          bio: string | null
          birthday: string | null
          captain_history: boolean
          context_notes: string | null
          created_at: string
          grade: string | null
          headshot_url: string | null
          id: string
          jersey_number: number
          last_name: string | null
          name: string
          reference_photo_url: string | null
          school: string | null
          string_assignment: number | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability?: boolean
          bio?: string | null
          birthday?: string | null
          captain_history?: boolean
          context_notes?: string | null
          created_at?: string
          grade?: string | null
          headshot_url?: string | null
          id?: string
          jersey_number: number
          last_name?: string | null
          name: string
          reference_photo_url?: string | null
          school?: string | null
          string_assignment?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          availability?: boolean
          bio?: string | null
          birthday?: string | null
          captain_history?: boolean
          context_notes?: string | null
          created_at?: string
          grade?: string | null
          headshot_url?: string | null
          id?: string
          jersey_number?: number
          last_name?: string | null
          name?: string
          reference_photo_url?: string | null
          school?: string | null
          string_assignment?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      plays: {
        Row: {
          category: Database["public"]["Enums"]["play_category"]
          created_at: string
          created_by: string | null
          description: string | null
          formation_id: string | null
          id: string
          is_preset: boolean
          name: string
          notes: string | null
          play_type: Database["public"]["Enums"]["play_type"]
          routes: NonNullable<Json>
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["play_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          formation_id?: string | null
          id?: string
          is_preset?: boolean
          name: string
          notes?: string | null
          play_type: Database["public"]["Enums"]["play_type"]
          routes?: NonNullable<Json>
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["play_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          formation_id?: string | null
          id?: string
          is_preset?: boolean
          name?: string
          notes?: string | null
          play_type?: Database["public"]["Enums"]["play_type"]
          routes?: NonNullable<Json>
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plays_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plays_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_plan_docs: {
        Row: {
          created_at: string
          document_id: string
          document_url: string
          id: string
          plan_id: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          document_url: string
          id?: string
          plan_id: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          document_url?: string
          id?: string
          plan_id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: []
      }
      practice_plans: {
        Row: {
          created_at: string
          created_by: string | null
          drills: Json | null
          duration_minutes: number | null
          focus_skills: string[] | null
          id: string
          name: string
          notes: string | null
          practice_date: string
          status: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          drills?: Json | null
          duration_minutes?: number | null
          focus_skills?: string[] | null
          id?: string
          name: string
          notes?: string | null
          practice_date?: string
          status?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          drills?: Json | null
          duration_minutes?: number | null
          focus_skills?: string[] | null
          id?: string
          name?: string
          notes?: string | null
          practice_date?: string
          status?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_plans_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      release_log: {
        Row: {
          commit_sha: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          slug: string
          status: string
          step: string
          target: string
          version: string
        }
        ComputedFields: never
        Insert: {
          commit_sha?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          slug: string
          status: string
          step: string
          target: string
          version: string
        }
        Update: {
          commit_sha?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          slug?: string
          status?: string
          step?: string
          target?: string
          version?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          can_edit: boolean
          can_view: boolean
          created_at: string
          id: string
          permission_key: string
          permission_type: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          permission_key: string
          permission_type: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          permission_key?: string
          permission_type?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      saved_lineups: {
        Row: {
          created_at: string | null
          created_by: string | null
          game_date: string
          game1_profile_id: string | null
          game2_profile_id: string | null
          id: string
          is_active: boolean | null
          lineup_data: NonNullable<Json>
          name: string
          notes: string | null
          team_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          game_date?: string
          game1_profile_id?: string | null
          game2_profile_id?: string | null
          id?: string
          is_active?: boolean | null
          lineup_data?: NonNullable<Json>
          name: string
          notes?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          game_date?: string
          game1_profile_id?: string | null
          game2_profile_id?: string | null
          id?: string
          is_active?: boolean | null
          lineup_data?: NonNullable<Json>
          name?: string
          notes?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_lineups_game1_profile_id_fkey"
            columns: ["game1_profile_id"]
            isOneToOne: false
            referencedRelation: "lineup_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_lineups_game2_profile_id_fkey"
            columns: ["game2_profile_id"]
            isOneToOne: false
            referencedRelation: "lineup_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_lineups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      scrimmage_configurations: {
        Row: {
          created_at: string
          created_by: string | null
          defense_lineup: NonNullable<Json>
          id: string
          name: string
          notes: string | null
          offense_lineup: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          defense_lineup?: NonNullable<Json>
          id?: string
          name: string
          notes?: string | null
          offense_lineup?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          defense_lineup?: NonNullable<Json>
          id?: string
          name?: string
          notes?: string | null
          offense_lineup?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      season_calendar: {
        Row: {
          away_score: number | null
          away_team: string | null
          created_at: string
          event_date: string
          event_time: string | null
          event_type: string
          external_id: string | null
          field_name: string | null
          home_score: number | null
          home_team: string | null
          id: string
          is_cancelled: boolean | null
          league_season_id: string | null
          location: string | null
          location_url: string | null
          mvp_away: string | null
          mvp_home: string | null
          notes: string | null
          status: string | null
          team_id: string | null
          updated_at: string
          week_number: number | null
        }
        ComputedFields: never
        Insert: {
          away_score?: number | null
          away_team?: string | null
          created_at?: string
          event_date: string
          event_time?: string | null
          event_type?: string
          external_id?: string | null
          field_name?: string | null
          home_score?: number | null
          home_team?: string | null
          id?: string
          is_cancelled?: boolean | null
          league_season_id?: string | null
          location?: string | null
          location_url?: string | null
          mvp_away?: string | null
          mvp_home?: string | null
          notes?: string | null
          status?: string | null
          team_id?: string | null
          updated_at?: string
          week_number?: number | null
        }
        Update: {
          away_score?: number | null
          away_team?: string | null
          created_at?: string
          event_date?: string
          event_time?: string | null
          event_type?: string
          external_id?: string | null
          field_name?: string | null
          home_score?: number | null
          home_team?: string | null
          id?: string
          is_cancelled?: boolean | null
          league_season_id?: string | null
          location?: string | null
          location_url?: string | null
          mvp_away?: string | null
          mvp_home?: string | null
          notes?: string | null
          status?: string | null
          team_id?: string | null
          updated_at?: string
          week_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "season_calendar_league_season_id_fkey"
            columns: ["league_season_id"]
            isOneToOne: false
            referencedRelation: "league_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_calendar_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      sports: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      summaries: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          email_recipients: string[] | null
          email_sent: boolean | null
          email_sent_at: string | null
          game_id: string | null
          highlights: Json | null
          id: string
          player_spotlights: Json | null
          recommendations: Json | null
          skill_focus: string[] | null
          summary_date: string
          summary_type: string
          team_kpis: Json | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          email_recipients?: string[] | null
          email_sent?: boolean | null
          email_sent_at?: string | null
          game_id?: string | null
          highlights?: Json | null
          id?: string
          player_spotlights?: Json | null
          recommendations?: Json | null
          skill_focus?: string[] | null
          summary_date?: string
          summary_type: string
          team_kpis?: Json | null
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          email_recipients?: string[] | null
          email_sent?: boolean | null
          email_sent_at?: string | null
          game_id?: string | null
          highlights?: Json | null
          id?: string
          player_spotlights?: Json | null
          recommendations?: Json | null
          skill_focus?: string[] | null
          summary_date?: string
          summary_type?: string
          team_kpis?: Json | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "summaries_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_alerts: {
        Row: {
          action_href: string | null
          change: string
          created_at: string
          id: string
          item_id: string
          message: string
          read_at: string | null
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_href?: string | null
          change: string
          created_at?: string
          id?: string
          item_id: string
          message: string
          read_at?: string | null
          team_id: string
          user_id: string
        }
        Update: {
          action_href?: string | null
          change?: string
          created_at?: string
          id?: string
          item_id?: string
          message?: string
          read_at?: string | null
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_alerts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "synced_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_cursors: {
        Row: {
          cursor: string | null
          last_synced_at: string | null
          source: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cursor?: string | null
          last_synced_at?: string | null
          source: string
          team_id: string
          user_id: string
        }
        Update: {
          cursor?: string | null
          last_synced_at?: string | null
          source?: string
          team_id?: string
          user_id?: string
        }
        Relationships: []
      }
      synced_items: {
        Row: {
          content_hash: string
          ends_at: string | null
          external_id: string
          first_seen_at: string
          id: string
          kind: string
          link: string | null
          source: string
          starts_at: string | null
          status: string | null
          summary: string | null
          team_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_hash: string
          ends_at?: string | null
          external_id: string
          first_seen_at?: string
          id?: string
          kind: string
          link?: string | null
          source: string
          starts_at?: string | null
          status?: string | null
          summary?: string | null
          team_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content_hash?: string
          ends_at?: string | null
          external_id?: string
          first_seen_at?: string
          id?: string
          kind?: string
          link?: string | null
          source?: string
          starts_at?: string | null
          status?: string | null
          summary?: string | null
          team_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_calendar_feeds: {
        Row: {
          created_at: string
          created_by: string | null
          league_season_id: string | null
          name: string
          revoked_at: string | null
          team_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          league_season_id?: string | null
          name?: string
          revoked_at?: string | null
          team_id: string
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          league_season_id?: string | null
          name?: string
          revoked_at?: string | null
          team_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_calendar_feeds_league_season_id_fkey"
            columns: ["league_season_id"]
            isOneToOne: false
            referencedRelation: "league_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_calendar_feeds_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_drills: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          id: string
          instructions: string | null
          level: string
          source_url: string | null
          sport: string
          team_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          instructions?: string | null
          level?: string
          source_url?: string | null
          sport?: string
          team_id: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          instructions?: string | null
          level?: string
          source_url?: string | null
          sport?: string
          team_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_drills_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_join_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decided_role: string | null
          id: string
          message: string | null
          requested_role: string
          requester_email: string | null
          requester_name: string | null
          status: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_role?: string | null
          id?: string
          message?: string | null
          requested_role: string
          requester_email?: string | null
          requester_name?: string | null
          status?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decided_role?: string | null
          id?: string
          message?: string | null
          requested_role?: string
          requester_email?: string | null
          requester_name?: string | null
          status?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_join_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          is_primary_team: boolean | null
          joined_at: string
          team_id: string
          team_role: string
          user_role_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary_team?: boolean | null
          joined_at?: string
          team_id: string
          team_role?: string
          user_role_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary_team?: boolean | null
          joined_at?: string
          team_id?: string
          team_role?: string
          user_role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_user_role_id_fkey"
            columns: ["user_role_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          accent_color: string | null
          config: Json | null
          created_at: string
          created_by: string | null
          grade_level: string | null
          id: string
          is_active: boolean | null
          join_code: string | null
          join_enabled: boolean
          league_name: string | null
          league_url: string | null
          logo_url: string | null
          name: string
          owner_id: string | null
          primary_color: string | null
          rulebook_variant: string | null
          season: string | null
          secondary_color: string | null
          short_name: string
          sport: string
          sport_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          config?: Json | null
          created_at?: string
          created_by?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          join_code?: string | null
          join_enabled?: boolean
          league_name?: string | null
          league_url?: string | null
          logo_url?: string | null
          name: string
          owner_id?: string | null
          primary_color?: string | null
          rulebook_variant?: string | null
          season?: string | null
          secondary_color?: string | null
          short_name: string
          sport?: string
          sport_id?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          config?: Json | null
          created_at?: string
          created_by?: string | null
          grade_level?: string | null
          id?: string
          is_active?: boolean | null
          join_code?: string | null
          join_enabled?: boolean
          league_name?: string | null
          league_url?: string | null
          logo_url?: string | null
          name?: string
          owner_id?: string | null
          primary_color?: string | null
          rulebook_variant?: string | null
          season?: string | null
          secondary_color?: string | null
          short_name?: string
          sport?: string
          sport_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      user_player_links: {
        Row: {
          created_at: string
          id: string
          player_id: string
          relationship: string
          user_role_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          relationship?: string
          user_role_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          relationship?: string
          user_role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_player_links_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "player_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_player_links_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_player_links_user_role_id_fkey"
            columns: ["user_role_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          blocked_at: string | null
          blocked_reason: string | null
          created_at: string
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string | null
          id: string
          is_blocked: boolean
          last_invite_sent_at: string | null
          name: string
          notes: string | null
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          role_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          id?: string
          is_blocked?: boolean
          last_invite_sent_at?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          role_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          blocked_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          id?: string
          is_blocked?: boolean
          last_invite_sent_at?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          role_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      whiteboard_sessions: {
        Row: {
          animation_settings: Json | null
          created_at: string
          created_by: string | null
          defensive_scheme_id: string | null
          field_state: NonNullable<Json>
          game_id: string | null
          id: string
          name: string | null
          opponent_team_id: string | null
          play_id: string | null
          player_speeds: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          animation_settings?: Json | null
          created_at?: string
          created_by?: string | null
          defensive_scheme_id?: string | null
          field_state?: NonNullable<Json>
          game_id?: string | null
          id?: string
          name?: string | null
          opponent_team_id?: string | null
          play_id?: string | null
          player_speeds?: Json | null
          updated_at?: string
        }
        Update: {
          animation_settings?: Json | null
          created_at?: string
          created_by?: string | null
          defensive_scheme_id?: string | null
          field_state?: NonNullable<Json>
          game_id?: string | null
          id?: string
          name?: string | null
          opponent_team_id?: string | null
          play_id?: string | null
          player_speeds?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whiteboard_sessions_defensive_scheme_id_fkey"
            columns: ["defensive_scheme_id"]
            isOneToOne: false
            referencedRelation: "defensive_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whiteboard_sessions_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whiteboard_sessions_opponent_team_id_fkey"
            columns: ["opponent_team_id"]
            isOneToOne: false
            referencedRelation: "opponent_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whiteboard_sessions_play_id_fkey"
            columns: ["play_id"]
            isOneToOne: false
            referencedRelation: "plays"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      play_analytics_view: {
        Row: {
          actual_target: string | null
          ai_suggested: boolean | null
          avg_yards: number | null
          executed_at: string | null
          execution_type: string | null
          formation_name: string | null
          id: string | null
          outcome: string | null
          play_category: Database["public"]["Enums"]["play_category"] | null
          play_name: string | null
          play_type: Database["public"]["Enums"]["play_type"] | null
          primary_target: string | null
          tags: string[] | null
          td_count: number | null
          total_executions: number | null
          turnover_count: number | null
          yards_gained: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      player_roster_view: {
        Row: {
          age: number | null
          athleticism: number | null
          attitude: number | null
          attributes_updated_at: string | null
          availability: boolean | null
          birthday: string | null
          captain_history: boolean | null
          catching: number | null
          coach_notes: string | null
          created_at: string | null
          defense: number | null
          first_name: string | null
          grade: string | null
          id: string | null
          jersey_number: number | null
          last_name: string | null
          leadership: number | null
          listening: number | null
          school: string | null
          speed: number | null
          string_assignment: number | null
          throwing: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_shares_team_with: {
        Args: { _other_user_id: string }
        Returns: boolean
      }
      calculate_age: { Args: { birthday: string }; Returns: number }
      calendar_feed: { Args: { _token: string }; Returns: Json }
      can_access_game: { Args: { _game_id: string }; Returns: boolean }
      can_access_game_plan: {
        Args: { _game_plan_id: string }
        Returns: boolean
      }
      can_access_player: { Args: { _player_id: string }; Returns: boolean }
      can_admin_player: { Args: { _player_id: string }; Returns: boolean }
      can_coach_game: { Args: { _game_id: string }; Returns: boolean }
      can_coach_game_plan: { Args: { _game_plan_id: string }; Returns: boolean }
      can_coach_player: { Args: { _player_id: string }; Returns: boolean }
      can_manage_team_members: { Args: { _team_id: string }; Returns: boolean }
      cancel_team_join_request: {
        Args: { _request_id: string }
        Returns: undefined
      }
      claim_my_pending_invites: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      claim_pending_invites_for: {
        Args: { _email: string; _user_id: string }
        Returns: number
      }
      coach_shares_team_with: {
        Args: { _other_user_id: string }
        Returns: boolean
      }
      create_my_team: {
        Args: { p_name: string; p_sport?: string }
        Returns: string
      }
      decide_team_join_request: {
        Args: { _approve: boolean; _request_id: string; _role?: string }
        Returns: undefined
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gen_team_join_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_join_preview: {
        Args: { _code: string }
        Returns: {
          name: string
          short_name: string
          sport: string
          team_id: string
        }[]
      }
      has_permission: {
        Args: {
          _action?: string
          _permission_key: string
          _permission_type: string
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_team_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _team_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_coach: { Args: { _user_id: string }; Returns: boolean }
      is_parent: { Args: { _user_id: string }; Returns: boolean }
      is_platform_admin: { Args: { _user_id: string }; Returns: boolean }
      is_team_admin: { Args: { _team_id: string }; Returns: boolean }
      is_team_coach: { Args: { _team_id: string }; Returns: boolean }
      is_team_member: { Args: { _team_id: string }; Returns: boolean }
      is_team_owner: { Args: { _team_id: string }; Returns: boolean }
      is_user_active: { Args: { _user_id: string }; Returns: boolean }
      list_team_members: {
        Args: { _team_id: string }
        Returns: {
          email: string
          is_owner: boolean
          joined_at: string
          member_id: string
          name: string
          role: string
          user_id: string
        }[]
      }
      my_teams: {
        Args: Record<PropertyKey, never>
        Returns: {
          can_manage: boolean
          is_owner: boolean
          join_code: string
          join_enabled: boolean
          name: string
          pending_requests: number
          roles: string[]
          short_name: string
          sport: string
          team_id: string
        }[]
      }
      remove_team_member: { Args: { _member_id: string }; Returns: undefined }
      request_team_join: {
        Args: { _code: string; _message?: string; _role: string }
        Returns: string
      }
      set_content_report_status: {
        Args: { _report_id: string; _status: string }
        Returns: {
          content_id: string | null
          content_type: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          team_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "content_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_team_owner: {
        Args: { _new_owner: string; _team_id: string }
        Returns: undefined
      }
      shares_team_with: {
        Args: {
          _caller_roles?: Database["public"]["Enums"]["app_role"][]
          _other_user_id: string
        }
        Returns: boolean
      }
      update_team_join_settings: {
        Args: { _enabled?: boolean; _rotate?: boolean; _team_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "head_coach"
        | "assistant_coach"
        | "stat_keeper"
        | "parent_helper"
        | "parent"
        | "co_head_coach"
        | "temp_coach"
        | "volunteer"
        | "athlete"
      play_category: "passing" | "running" | "trick" | "goal_line" | "custom"
      play_type: "offense" | "defense"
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
        "head_coach",
        "assistant_coach",
        "stat_keeper",
        "parent_helper",
        "parent",
        "co_head_coach",
        "temp_coach",
        "volunteer",
        "athlete",
      ],
      play_category: ["passing", "running", "trick", "goal_line", "custom"],
      play_type: ["offense", "defense"],
    },
  },
} as const
