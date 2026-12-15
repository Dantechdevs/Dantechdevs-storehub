<?php
// Put the real values in .env (never in git). OPENAI_MODEL must be a model your key can use:
// check the current model list in your OpenAI dashboard.
return [
    'key' => env('OPENAI_API_KEY'),
    'model' => env('OPENAI_MODEL', 'gpt-4o-mini'),
    'base_url' => env('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
    'max_tokens' => (int) env('AI_MAX_OUTPUT_TOKENS', 800),
    // Used only when a business has no plan row with a limit.
    'default_limit' => (int) env('AI_DEFAULT_MONTHLY_LIMIT', 30),
    // US dollars per 1M tokens. Leave empty and cost is left blank; tokens are always recorded.
    'price_per_million' => ['input' => env('AI_PRICE_INPUT_PER_M'), 'output' => env('AI_PRICE_OUTPUT_PER_M')],
];
