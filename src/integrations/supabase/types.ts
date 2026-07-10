export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      bill_items: {
        Row: {
          amount: number;
          bill_id: string;
          id: string;
          particular_code_snapshot: string;
          particular_id: string | null;
          quantity: number;
          rate: number;
          shopkeeper_id: string;
          sr_no: number;
        };
        Insert: {
          amount: number;
          bill_id: string;
          id?: string;
          particular_code_snapshot: string;
          particular_id?: string | null;
          quantity: number;
          rate: number;
          shopkeeper_id: string;
          sr_no: number;
        };
        Update: {
          amount?: number;
          bill_id?: string;
          id?: string;
          particular_code_snapshot?: string;
          particular_id?: string | null;
          quantity?: number;
          rate?: number;
          shopkeeper_id?: string;
          sr_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: "bill_items_bill_id_fkey";
            columns: ["bill_id"];
            isOneToOne: false;
            referencedRelation: "bills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bill_items_particular_id_fkey";
            columns: ["particular_id"];
            isOneToOne: false;
            referencedRelation: "particulars";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bill_items_shopkeeper_id_fkey";
            columns: ["shopkeeper_id"];
            isOneToOne: false;
            referencedRelation: "shopkeepers";
            referencedColumns: ["id"];
          },
        ];
      };
      bills: {
        Row: {
          advance_paid: number;
          bill_date: string;
          bill_number: number;
          created_at: string;
          customer_id: string;
          id: string;
          new_balance: number;
          previous_balance: number;
          shopkeeper_id: string;
          status: string;
          subtotal: number;
        };
        Insert: {
          advance_paid?: number;
          bill_date?: string;
          bill_number: number;
          created_at?: string;
          customer_id: string;
          id?: string;
          new_balance?: number;
          previous_balance?: number;
          shopkeeper_id: string;
          status?: string;
          subtotal?: number;
        };
        Update: {
          advance_paid?: number;
          bill_date?: string;
          bill_number?: number;
          created_at?: string;
          customer_id?: string;
          id?: string;
          new_balance?: number;
          previous_balance?: number;
          shopkeeper_id?: string;
          status?: string;
          subtotal?: number;
        };
        Relationships: [
          {
            foreignKeyName: "bills_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bills_shopkeeper_id_fkey";
            columns: ["shopkeeper_id"];
            isOneToOne: false;
            referencedRelation: "shopkeepers";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          balance_due: number;
          created_at: string;
          id: string;
          name: string;
          phone: string;
          shopkeeper_id: string;
        };
        Insert: {
          balance_due?: number;
          created_at?: string;
          id?: string;
          name: string;
          phone?: string;
          shopkeeper_id: string;
        };
        Update: {
          balance_due?: number;
          created_at?: string;
          id?: string;
          name?: string;
          phone?: string;
          shopkeeper_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_shopkeeper_id_fkey";
            columns: ["shopkeeper_id"];
            isOneToOne: false;
            referencedRelation: "shopkeepers";
            referencedColumns: ["id"];
          },
        ];
      };
      particulars: {
        Row: {
          active: boolean;
          code: string;
          created_at: string;
          id: string;
          shopkeeper_id: string;
        };
        Insert: {
          active?: boolean;
          code: string;
          created_at?: string;
          id?: string;
          shopkeeper_id: string;
        };
        Update: {
          active?: boolean;
          code?: string;
          created_at?: string;
          id?: string;
          shopkeeper_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "particulars_shopkeeper_id_fkey";
            columns: ["shopkeeper_id"];
            isOneToOne: false;
            referencedRelation: "shopkeepers";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          bill_id: string | null;
          customer_id: string;
          id: string;
          note: string;
          paid_at: string;
          shopkeeper_id: string;
        };
        Insert: {
          amount: number;
          bill_id?: string | null;
          customer_id: string;
          id?: string;
          note?: string;
          paid_at?: string;
          shopkeeper_id: string;
        };
        Update: {
          amount?: number;
          bill_id?: string | null;
          customer_id?: string;
          id?: string;
          note?: string;
          paid_at?: string;
          shopkeeper_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_bill_id_fkey";
            columns: ["bill_id"];
            isOneToOne: false;
            referencedRelation: "bills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_shopkeeper_id_fkey";
            columns: ["shopkeeper_id"];
            isOneToOne: false;
            referencedRelation: "shopkeepers";
            referencedColumns: ["id"];
          },
        ];
      };
      shopkeepers: {
        Row: {
          address: string;
          created_at: string;
          footer_text: string;
          id: string;
          phone_primary: string;
          phone_secondary: string;
          shop_name: string;
          shop_no: string;
          tagline: string;
        };
        Insert: {
          address?: string;
          created_at?: string;
          footer_text?: string;
          id: string;
          phone_primary?: string;
          phone_secondary?: string;
          shop_name?: string;
          shop_no?: string;
          tagline?: string;
        };
        Update: {
          address?: string;
          created_at?: string;
          footer_text?: string;
          id?: string;
          phone_primary?: string;
          phone_secondary?: string;
          shop_name?: string;
          shop_no?: string;
          tagline?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
