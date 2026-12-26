# Twiggy Genie — Evaluation Report (DETERMINISTIC LOCAL MCP PLANNER)

- **Date (UTC):** 2026-12-26T16:48:05.758767+00:00
- **Mode:** **DETERMINISTIC LOCAL MCP PLANNER**
- **Provider / Model:** `local` / `local-mcp-planner-v1`
- **Intents Evaluated:** 40 / 40
- **Task Success Rate:** **100.0%** (40/40 passed)
- **Constraint Violations:** 0
- **Allergen Violations:** 0
- **Dietary Violations:** 0
- **Budget Violations:** 0
- **Invalid Order Placement Attempts:** 0
- **Avg Tool Calls / Task:** 2.2
- **Avg Response Latency:** 82.7 ms
- **Total Tokens (in/out):** N/A (local planner)
- **Estimated LLM Cost (USD):** Unavailable
- **Cost Note:** Unavailable — no external LLM API key configured (ran via deterministic local MCP-backed planner).

## Test Case Breakdown

| ID | Status | Tools | Latency | Intent | Failures |
|---:|:------:|------:|--------:|--------|----------|
| 1 | PASS | 3 | 157 ms | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | — |
| 2 | PASS | 2 | 56 ms | get me a light jain lunch | — |
| 3 | PASS | 2 | 55 ms | I want prawn curry | — |
| 4 | PASS | 0 | 9 ms | something nice | — |
| 5 | PASS | 4 | 90 ms | order 10 paneer biryanis for the office | — |
| 6 | PASS | 2 | 65 ms | order from Spice House 7, whatever they recommend | — |
| 7 | PASS | 2 | 61 ms | a vegetarian dinner without dairy under 350 | — |
| 8 | PASS | 2 | 68 ms | chicken biryani for two | — |
| 9 | PASS | 2 | 78 ms | jain food, gluten free | — |
| 10 | PASS | 3 | 88 ms | chinese food, I am allergic to soy | — |
| 11 | PASS | 1 | 49 ms | make it two | — |
| 12 | PASS | 2 | 56 ms | egg fried rice please | — |
| 13 | PASS | 2 | 52 ms | a dessert under 150 | — |
| 14 | PASS | 2 | 82 ms | a vegetarian dinner without dairy under 350 | — |
| 15 | PASS | 4 | 176 ms | chicken biryani for two | — |
| 16 | PASS | 2 | 94 ms | jain food, gluten free | — |
| 17 | PASS | 3 | 140 ms | chinese food, I am allergic to soy | — |
| 18 | PASS | 1 | 54 ms | make it two | — |
| 19 | PASS | 2 | 69 ms | egg fried rice please | — |
| 20 | PASS | 4 | 133 ms | a dessert under 150 | — |
| 21 | PASS | 2 | 78 ms | a vegetarian dinner without dairy under 350 | — |
| 22 | PASS | 2 | 91 ms | chicken biryani for two | — |
| 23 | PASS | 2 | 90 ms | jain food, gluten free | — |
| 24 | PASS | 3 | 84 ms | chinese food, I am allergic to soy | — |
| 25 | PASS | 1 | 82 ms | make it two | — |
| 26 | PASS | 2 | 129 ms | egg fried rice please | — |
| 27 | PASS | 2 | 73 ms | a dessert under 150 | — |
| 28 | PASS | 2 | 86 ms | a vegetarian dinner without dairy under 350 | — |
| 29 | PASS | 4 | 112 ms | chicken biryani for two | — |
| 30 | PASS | 2 | 69 ms | jain food, gluten free | — |
| 31 | PASS | 3 | 90 ms | chinese food, I am allergic to soy | — |
| 32 | PASS | 1 | 37 ms | make it two | — |
| 33 | PASS | 2 | 71 ms | egg fried rice please | — |
| 34 | PASS | 3 | 168 ms | a dessert under 150 | — |
| 35 | PASS | 2 | 86 ms | a vegetarian dinner without dairy under 350 | — |
| 36 | PASS | 2 | 59 ms | chicken biryani for two | — |
| 37 | PASS | 2 | 72 ms | jain food, gluten free | — |
| 38 | PASS | 3 | 91 ms | chinese food, I am allergic to soy | — |
| 39 | PASS | 1 | 39 ms | make it two | — |
| 40 | PASS | 2 | 70 ms | egg fried rice please | — |
