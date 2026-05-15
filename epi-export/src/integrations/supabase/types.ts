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
      celulares: {
        Row: {
          ano_compra: number | null
          colaborador: string
          created_at: string
          data_cadastro: string
          empresa: string
          emprestado_para_user_id: string | null
          id: string
          imei: string
          marca: string
          modelo: string
          observacoes: string | null
          pulsus: string
          responsavel_atual_id: string | null
          setor_id: string | null
          status_atual: string
          supervisor_user_id: string | null
          updated_at: string
        }
        Insert: {
          ano_compra?: number | null
          colaborador?: string
          created_at?: string
          data_cadastro?: string
          empresa?: string
          emprestado_para_user_id?: string | null
          id?: string
          imei: string
          marca: string
          modelo: string
          observacoes?: string | null
          pulsus: string
          responsavel_atual_id?: string | null
          setor_id?: string | null
          status_atual?: string
          supervisor_user_id?: string | null
          updated_at?: string
        }
        Update: {
          ano_compra?: number | null
          colaborador?: string
          created_at?: string
          data_cadastro?: string
          empresa?: string
          emprestado_para_user_id?: string | null
          id?: string
          imei?: string
          marca?: string
          modelo?: string
          observacoes?: string | null
          pulsus?: string
          responsavel_atual_id?: string | null
          setor_id?: string | null
          status_atual?: string
          supervisor_user_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "celulares_responsavel_atual_id_fkey"
            columns: ["responsavel_atual_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "celulares_setor_id_fkey"
            columns: ["setor_id"]
            isOneToOne: false
            referencedRelation: "setores"
            referencedColumns: ["id"]
          },
        ]
      }
      colaboradores: {
        Row: {
          ativo: boolean
          created_at: string
          empresa: string
          id: string
          matricula: string | null
          nome: string
          setor: string | null
          supervisor_id: string | null
          supervisor_user_id: string | null
          telefone: string | null
          tipo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          empresa?: string
          id?: string
          matricula?: string | null
          nome: string
          setor?: string | null
          supervisor_id?: string | null
          supervisor_user_id?: string | null
          telefone?: string | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          empresa?: string
          id?: string
          matricula?: string | null
          nome?: string
          setor?: string | null
          supervisor_id?: string | null
          supervisor_user_id?: string | null
          telefone?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "colaboradores_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
        ]
      }
      epi_entregas: {
        Row: {
          assinatura_url: string | null
          colaborador_nome: string
          created_at: string
          data_entrega: string
          entregador_nome: string | null
          epi_id: string
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          observacao: string | null
          quantidade: number
          registrado_por: string
          tamanho: string | null
          updated_at: string
        }
        Insert: {
          assinatura_url?: string | null
          colaborador_nome: string
          created_at?: string
          data_entrega?: string
          entregador_nome?: string | null
          epi_id: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao?: string | null
          quantidade?: number
          registrado_por: string
          tamanho?: string | null
          updated_at?: string
        }
        Update: {
          assinatura_url?: string | null
          colaborador_nome?: string
          created_at?: string
          data_entrega?: string
          entregador_nome?: string | null
          epi_id?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao?: string | null
          quantidade?: number
          registrado_por?: string
          tamanho?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "epi_entregas_epi_id_fkey"
            columns: ["epi_id"]
            isOneToOne: false
            referencedRelation: "epis"
            referencedColumns: ["id"]
          },
        ]
      }
      epi_profiles: {
        Row: {
          ativo: boolean
          created_at: string
          email: string
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          nome: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          nome?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      epi_tamanhos: {
        Row: {
          created_at: string | null
          epi_id: string
          id: string
          nome: string
          quantidade: number
        }
        Insert: {
          created_at?: string | null
          epi_id: string
          id?: string
          nome: string
          quantidade?: number
        }
        Update: {
          created_at?: string | null
          epi_id?: string
          id?: string
          nome?: string
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "epi_tamanhos_epi_id_fkey"
            columns: ["epi_id"]
            isOneToOne: false
            referencedRelation: "epis"
            referencedColumns: ["id"]
          },
        ]
      }
      epi_user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["epi_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["epi_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["epi_role"]
          user_id?: string
        }
        Relationships: []
      }
      epis: {
        Row: {
          created_at: string
          data_validade: string | null
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          local_armazenamento: string | null
          nome: string
          quantidade: number
          setor: string | null
          tamanho: string | null
          tipo: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          local_armazenamento?: string | null
          nome: string
          quantidade?: number
          setor?: string | null
          tamanho?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          local_armazenamento?: string | null
          nome?: string
          quantidade?: number
          setor?: string | null
          tamanho?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      extintor_validacao_itens: {
        Row: {
          created_at: string
          extintor_id: string
          fotos_urls: string[]
          id: string
          observacao: string | null
          status: string
          validacao_id: string
        }
        Insert: {
          created_at?: string
          extintor_id: string
          fotos_urls?: string[]
          id?: string
          observacao?: string | null
          status: string
          validacao_id: string
        }
        Update: {
          created_at?: string
          extintor_id?: string
          fotos_urls?: string[]
          id?: string
          observacao?: string | null
          status?: string
          validacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extintor_validacao_itens_extintor_id_fkey"
            columns: ["extintor_id"]
            isOneToOne: false
            referencedRelation: "extintores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extintor_validacao_itens_validacao_id_fkey"
            columns: ["validacao_id"]
            isOneToOne: false
            referencedRelation: "extintor_validacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      extintor_validacoes: {
        Row: {
          created_at: string
          data_validacao: string
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          observacao_geral: string | null
          tipo: string
          usuario_id: string
          usuario_nome: string
        }
        Insert: {
          created_at?: string
          data_validacao?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao_geral?: string | null
          tipo?: string
          usuario_id: string
          usuario_nome?: string
        }
        Update: {
          created_at?: string
          data_validacao?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao_geral?: string | null
          tipo?: string
          usuario_id?: string
          usuario_nome?: string
        }
        Relationships: []
      }
      extintores: {
        Row: {
          ativo: boolean
          capacidade: string | null
          created_at: string
          data_fabricacao: string | null
          data_proxima_recarga: string | null
          data_validade: string | null
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          localizacao: string
          numero: string
          observacoes: string | null
          setor: string | null
          status: string
          tipo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          capacidade?: string | null
          created_at?: string
          data_fabricacao?: string | null
          data_proxima_recarga?: string | null
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          localizacao: string
          numero: string
          observacoes?: string | null
          setor?: string | null
          status?: string
          tipo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          capacidade?: string | null
          created_at?: string
          data_fabricacao?: string | null
          data_proxima_recarga?: string | null
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          localizacao?: string
          numero?: string
          observacoes?: string | null
          setor?: string | null
          status?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      hidrante_validacao_itens: {
        Row: {
          created_at: string
          fotos_urls: string[]
          hidrante_id: string
          id: string
          observacao: string | null
          status: string
          validacao_id: string
        }
        Insert: {
          created_at?: string
          fotos_urls?: string[]
          hidrante_id: string
          id?: string
          observacao?: string | null
          status: string
          validacao_id: string
        }
        Update: {
          created_at?: string
          fotos_urls?: string[]
          hidrante_id?: string
          id?: string
          observacao?: string | null
          status?: string
          validacao_id?: string
        }
        Relationships: []
      }
      hidrante_validacoes: {
        Row: {
          created_at: string
          data_validacao: string
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          observacao_geral: string | null
          tipo: string
          usuario_id: string
          usuario_nome: string
        }
        Insert: {
          created_at?: string
          data_validacao?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao_geral?: string | null
          tipo?: string
          usuario_id: string
          usuario_nome?: string
        }
        Update: {
          created_at?: string
          data_validacao?: string
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          observacao_geral?: string | null
          tipo?: string
          usuario_id?: string
          usuario_nome?: string
        }
        Relationships: []
      }
      hidrantes: {
        Row: {
          ativo: boolean
          created_at: string
          data_fabricacao: string | null
          data_proxima_inspecao: string | null
          data_validade: string | null
          filial: Database["public"]["Enums"]["filial_epi"]
          id: string
          localizacao: string
          numero: string
          observacoes: string | null
          pressao: string | null
          setor: string | null
          status: string
          tipo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          data_fabricacao?: string | null
          data_proxima_inspecao?: string | null
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          localizacao: string
          numero: string
          observacoes?: string | null
          pressao?: string | null
          setor?: string | null
          status?: string
          tipo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          data_fabricacao?: string | null
          data_proxima_inspecao?: string | null
          data_validade?: string | null
          filial?: Database["public"]["Enums"]["filial_epi"]
          id?: string
          localizacao?: string
          numero?: string
          observacoes?: string | null
          pressao?: string | null
          setor?: string | null
          status?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      historicos: {
        Row: {
          celular_id: string | null
          created_at: string
          dados_json: Json | null
          data_evento: string
          descricao: string
          id: string
          responsavel_id: string | null
          tipo: string
        }
        Insert: {
          celular_id?: string | null
          created_at?: string
          dados_json?: Json | null
          data_evento: string
          descricao: string
          id?: string
          responsavel_id?: string | null
          tipo: string
        }
        Update: {
          celular_id?: string | null
          created_at?: string
          dados_json?: Json | null
          data_evento?: string
          descricao?: string
          id?: string
          responsavel_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "historicos_celular_id_fkey"
            columns: ["celular_id"]
            isOneToOne: false
            referencedRelation: "celulares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historicos_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ativo: boolean
          created_at: string
          email: string
          id: string
          nome: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string
          id?: string
          nome?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string
          id?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      setores: {
        Row: {
          created_at: string
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      validacoes: {
        Row: {
          celular_id: string
          created_at: string
          data_hora: string
          id: string
          observacao: string | null
          pulsus: string
          status: string
          usuario_id: string
          usuario_nome: string
        }
        Insert: {
          celular_id: string
          created_at?: string
          data_hora?: string
          id?: string
          observacao?: string | null
          pulsus: string
          status: string
          usuario_id: string
          usuario_nome?: string
        }
        Update: {
          celular_id?: string
          created_at?: string
          data_hora?: string
          id?: string
          observacao?: string | null
          pulsus?: string
          status?: string
          usuario_id?: string
          usuario_nome?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      celular_do_supervisor: {
        Args: { _celular_id: string; _user_id: string }
        Returns: boolean
      }
      get_colaborador_telefone: {
        Args: { _colaborador_id: string }
        Returns: string
      }
      get_colaboradores_telefones: {
        Args: never
        Returns: {
          id: string
          telefone: string
        }[]
      }
      has_epi_role: {
        Args: {
          _role: Database["public"]["Enums"]["epi_role"]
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
      is_epi_user: { Args: { _user_id: string }; Returns: boolean }
      limpar_historicos_antigos: { Args: never; Returns: undefined }
      recalcular_status_celulares: { Args: never; Returns: undefined }
      validacao_mes: { Args: { _data: string }; Returns: string }
    }
    Enums: {
      app_role:
        | "admin"
        | "operador"
        | "visualizador"
        | "ti"
        | "usuario"
        | "supervisor"
      epi_role: "admin" | "operador" | "visualizador"
      filial_epi: "montes_claros" | "brasilia_minas"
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
    Enums: {
      app_role: [
        "admin",
        "operador",
        "visualizador",
        "ti",
        "usuario",
        "supervisor",
      ],
      epi_role: ["admin", "operador", "visualizador"],
      filial_epi: ["montes_claros", "brasilia_minas"],
    },
  },
} as const
