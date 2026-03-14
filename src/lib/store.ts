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
    queryClient.invalidateQueries({ queryKey: ["coin_wallet", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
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

  const transferMutation = useMutation({
    mutationFn: async (params: { recipientUsername: string; amount: number; message?: string }) => {
      const { data, error } = await supabase.rpc("transfer_funds", {
        p_recipient_username: params.recipientUsername,
        p_amount: params.amount,
        p_message: params.message || "",
      });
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
    transfer: transferMutation.mutateAsync,
    purchaseLoading: purchaseMutation.isPending,
    topUpLoading: topUpMutation.isPending,
    transferLoading: transferMutation.isPending,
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

export function useCoinWallet() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: coinWallet } = useQuery({
    queryKey: ["coin_wallet", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coin_wallets")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["coin_wallet", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["wallet", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["transactions", user?.id] });
    queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
  }, [queryClient, user?.id]);

  const convertMutation = useMutation({
    mutationFn: async (coins: number) => {
      const { data, error } = await supabase.rpc("convert_coins", { p_coins: coins });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  return {
    coinBalance: coinWallet?.balance ?? 0,
    convertCoins: convertMutation.mutateAsync,
    convertLoading: convertMutation.isPending,
  };
}

export function useSurveys() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: surveys = [] } = useQuery({
    queryKey: ["surveys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("surveys")
        .select("*")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: completions = [] } = useQuery({
    queryKey: ["survey_completions", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("survey_completions")
        .select("*")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const completeMutation = useMutation({
    mutationFn: async (surveyId: string) => {
      const { data, error } = await supabase.rpc("complete_survey", { p_survey_id: surveyId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["surveys"] });
      queryClient.invalidateQueries({ queryKey: ["survey_completions", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["coin_wallet", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.id] });
    },
  });

  const completedIds = new Set(completions.map((c) => c.survey_id));

  return {
    surveys,
    completions,
    completedIds,
    completeSurvey: completeMutation.mutateAsync,
    completeLoading: completeMutation.isPending,
  };
}
