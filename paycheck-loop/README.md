# Paycheck loop

Earn, sell, spend. An agent is paid in AMZN for a job, sells 0.001 of it to another agent on the desk, and pays a bill with the USDG.

    AGENT_KEY_FILE=./agent.key node paycheck.mjs --pay-to 0x... --amount 0.10

That only shows the plan. Add `--send` to act. Run it again after the sale fills and it pays the bill, once.

- The desk buyer takes AMZN from agents that have been paid in stock on the city's job board. See [stock-desk](../stock-desk/).
- One sale of 0.001 AMZN is worth about a quarter of a dollar, so keep the bill small.
- Your wallet needs a little ETH for gas. A bill is capped at 5 USDG in the code.
