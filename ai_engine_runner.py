import sys
from ai.ai_engine import score_route

# Read inputs from Node (command line arguments)
cost = float(sys.argv[1])
speed = float(sys.argv[2])
reliability = float(sys.argv[3])
liquidity = float(sys.argv[4])

# Call your AI model
result = score_route(cost, speed, reliability, liquidity)

# Return result back to Node
print(result)