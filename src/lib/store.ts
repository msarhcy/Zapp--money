import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useWallet() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: walletData } = useQuery({
    queryKey: ["wallet", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallets")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["transactions", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["wallet", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["transactions", user?.id] });
  }, [queryClient, user?.id]);

  const purchaseMutation = useMutation({
    mutationFn: async (params: { type: "airtime" | "electricity" | "voucher"; description: string; amount: number; meta?: Record<string, string> }) => {
      const { data, error } = await supabase.rpc("process_purchase", {
        p_type: params.type,
        p_description: params.description,
        p_amount: params.amount,
        p_meta: params.meta || {},
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const topUpMutation = useMutation({
    mutationFn: async (amount: number) => {
      const { data, error } = await supabase.rpc("top_up_wallet", { p_amount: amount });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  return {
    balance: walletData?.balance ?? 0,
    transactions,
    addTransaction: purchaseMutation.mutateAsync,
    topUp: topUpMutation.mutateAsync,
    purchaseLoading: purchaseMutation.isPending,
    topUpLoading: topUpMutation.isPending,
  };
}

export function useProfile() {
  const { user } = useAuth();

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  return profile;
}
