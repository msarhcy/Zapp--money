from connect import supabase
import pandas as pd

# pull transactions
tx = supabase.table("transactions").select("*").execute().data

df = pd.DataFrame(tx)

print("✅ Transactions loaded:", len(df))
print(df.head())