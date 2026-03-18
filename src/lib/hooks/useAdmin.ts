import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export function useIsAdmin() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["is_admin", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: user!.id,
        _role: "admin",
      });
      if (error) throw error;
      return data as boolean;
    },
    enabled: !!user,
  });
}

export function useAdminTransactions() {
  return useQuery({
    queryKey: ["admin_transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_get_all_transactions");
      if (error) throw error;
      return data;
    },
  });
}

export function useAdminProfiles() {
  return useQuery({
    queryKey: ["admin_profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_get_all_profiles");
      if (error) throw error;
      return data;
    },
  });
}

export function useAdminNetworks() {
  const queryClient = useQueryClient();

  const { data: networks = [] } = useQuery({
    queryKey: ["admin_networks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("networks")
        .select("*")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("networks")
        .update({ status: status === "active" ? "inactive" : "active" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_networks"] }),
  });

  return { networks, toggleStatus: toggleStatus.mutate };
}

export function useAdminVoucherBrands() {
  const queryClient = useQueryClient();

  const { data: brands = [] } = useQuery({
    queryKey: ["admin_voucher_brands"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("voucher_brands")
        .select("*, voucher_products(*)")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("voucher_brands")
        .update({ status: status === "active" ? "inactive" : "active" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_voucher_brands"] }),
  });

  const addBrand = useMutation({
    mutationFn: async (brand: { name: string; category: string; color_class: string }) => {
      const { error } = await supabase.from("voucher_brands").insert(brand);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_voucher_brands"] }),
  });

  const addProduct = useMutation({
    mutationFn: async (product: { brand_id: string; value: number; price: number }) => {
      const { error } = await supabase.from("voucher_products").insert(product);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_voucher_brands"] }),
  });

  return { brands, toggleStatus: toggleStatus.mutate, addBrand: addBrand.mutateAsync, addProduct: addProduct.mutateAsync };
}

export function useAdminSurveys() {
  const queryClient = useQueryClient();

  const { data: surveys = [] } = useQuery({
    queryKey: ["admin_surveys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("surveys")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase
        .from("surveys")
        .update({ active: !active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin_surveys"] }),
  });

  return { surveys, toggleActive: toggleActive.mutate };
}
