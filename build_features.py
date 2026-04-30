from connect import supabase
import pandas as pd

tx = supabase.table("transactions").select("*").execute().data
users = supabase.table("user_profiles").select("*").execute().data

df_tx = pd.DataFrame(tx)
df_users = pd.DataFrame(users)

df = df_tx.merge(df_users, on="user_id", how="left")

# fill missing values (important for ML)
df = df.fillna(0)

print("✅ Feature dataset ready:", df.shape)
print(df.head())