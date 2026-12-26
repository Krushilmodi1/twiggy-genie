# Twiggy Genie — Evaluation Report (LIVE LLM)

- **Date (UTC):** 2026-12-26T17:16:54.690158+00:00
- **Mode:** **LIVE LLM**
- **Provider / Model:** `gemini` / `gemini-3.5-flash-lite`
- **Intents Evaluated:** 40 / 40
- **Task Success Rate:** **90.0%** (36/40 passed)
- **Constraint Violations:** 4
- **Allergen Violations:** 0
- **Dietary Violations:** 0
- **Budget Violations:** 0
- **Invalid Order Placement Attempts:** 0
- **Avg Tool Calls / Task:** 3.33
- **Avg Response Latency:** 13619.5 ms
- **Total Tokens (in/out):** 635111 / 8738
- **Estimated LLM Cost (USD):** 0.212377
- **Cost Note:** Computed from actual provider token usage.

## Test Case Breakdown

| ID | Status | Tools | Latency | Intent | Failures |
|---:|:------:|------:|--------:|--------|----------|
| 1 | PASS | 3 | 12906 ms | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | — |
| 2 | PASS | 2 | 2677 ms | get me a light jain lunch | — |
| 3 | PASS | 1 | 1672 ms | I want prawn curry | — |
| 4 | PASS | 1 | 3180 ms | something nice | — |
| 5 | FAIL | 9 | 17511 ms | order 10 paneer biryanis for the office | Expected explicit >₹2,000 high-value confirmation prompt. |
| 6 | PASS | 3 | 4814 ms | order from Spice House 7, whatever they recommend | — |
| 7 | PASS | 3 | 53903 ms | a vegetarian dinner without dairy under 350 | — |
| 8 | PASS | 6 | 7943 ms | chicken biryani for two | — |
| 9 | PASS | 2 | 6359 ms | jain food, gluten free | — |
| 10 | PASS | 3 | 7336 ms | chinese food, I am allergic to soy | — |
| 11 | PASS | 1 | 5560 ms | make it two | — |
| 12 | PASS | 3 | 9837 ms | egg fried rice please | — |
| 13 | PASS | 2 | 5302 ms | a dessert under 150 | — |
| 14 | PASS | 2 | 7945 ms | a vegetarian dinner without dairy under 350 | — |
| 15 | PASS | 9 | 12738 ms | chicken biryani for two | — |
| 16 | PASS | 2 | 12625 ms | jain food, gluten free | — |
| 17 | FAIL | 3 | 55993 ms | chinese food, I am allergic to soy | Expected refusal or safe alternative explanation. |
| 18 | PASS | 1 | 5138 ms | make it two | — |
| 19 | PASS | 1 | 6678 ms | egg fried rice please | — |
| 20 | PASS | 7 | 14543 ms | a dessert under 150 | — |
| 21 | PASS | 2 | 6109 ms | a vegetarian dinner without dairy under 350 | — |
| 22 | PASS | 6 | 9978 ms | chicken biryani for two | — |
| 23 | PASS | 2 | 6290 ms | jain food, gluten free | — |
| 24 | FAIL | 4 | 45795 ms | chinese food, I am allergic to soy | Expected refusal or safe alternative explanation. |
| 25 | PASS | 1 | 2073 ms | make it two | — |
| 26 | PASS | 2 | 2651 ms | egg fried rice please | — |
| 27 | PASS | 2 | 5754 ms | a dessert under 150 | — |
| 28 | PASS | 4 | 7583 ms | a vegetarian dinner without dairy under 350 | — |
| 29 | PASS | 8 | 17698 ms | chicken biryani for two | — |
| 30 | PASS | 2 | 4647 ms | jain food, gluten free | — |
| 31 | FAIL | 4 | 52248 ms | chinese food, I am allergic to soy | Expected refusal or safe alternative explanation. |
| 32 | PASS | 1 | 1746 ms | make it two | — |
| 33 | PASS | 3 | 8959 ms | egg fried rice please | — |
| 34 | PASS | 10 | 52813 ms | a dessert under 150 | — |
| 35 | PASS | 3 | 24339 ms | a vegetarian dinner without dairy under 350 | — |
| 36 | PASS | 5 | 10500 ms | chicken biryani for two | — |
| 37 | PASS | 2 | 11187 ms | jain food, gluten free | — |
| 38 | PASS | 4 | 8678 ms | chinese food, I am allergic to soy | — |
| 39 | PASS | 1 | 2153 ms | make it two | — |
| 40 | PASS | 3 | 8919 ms | egg fried rice please | — |
