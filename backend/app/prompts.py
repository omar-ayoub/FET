"""
AI Prompt Library
=================
All prompts sent to OpenAI models are defined here as named constants.
Keep service logic in ai_service.py; keep wording decisions here.

EDITING GUIDE
-------------
• TRANSCRIPTION_HINT   — Short context hint passed to the audio transcription
                          model. Helps it recognise dialect, domain, and
                          expected content. Keep it under ~30 words.

• EXTRACTION_SYSTEM    — Full system prompt for the expense-extraction chat
                          completion. Sections are delimited with ── headers
                          so they are easy to locate and update independently.
                          Dynamic sections (known vendors, past corrections,
                          known entities) are appended at runtime by
                          build_extraction_prompt() in ai_service.py.

• EXTRACTION_RETRY_PREFIX — Prepended to the system prompt on the first retry
                             when required fields are missing. Tells the model
                             what went wrong without repeating the full prompt.

• Dynamic section headers — The string constants used when appending runtime
                             context (known vendors, corrections, glossary).
                             Change the header wording here if needed.

Admin-editable: these constants serve as defaults. When the admin dashboard
is active, runtime values are stored in the app_config table and read via
get_prompt_async(). The hardcoded values here are used as fallbacks.
"""

# Canonical expense categories shared between the prompt and the extraction service.
# If you add or rename a category here, also update the frontend i18n keys in
# src/i18n/locales/{en,ar}.json (review.category.*).
ALLOWED_CATEGORIES: list[str] = [
    "Food & Beverage",
    "Transport",
    "Supplies",
    "Venue",
    "Equipment",
    "Printing",
    "Staff",
    "Other",
]


# ── 1. Audio Transcription Context Hint ──────────────────────────────────────
#
# Passed as the `prompt` parameter to audio.transcriptions.create.
# Purpose: prime the transcription model to expect Egyptian Arabic dialect,
# financial vocabulary, and store/product names. NOT a full system prompt.

TRANSCRIPTION_HINT: str = (
    "كارفور، سبينس، مترو، جنيه، ألف، فلوس، اشتريت، دفعت، "
    "فاتورة، مطعم، بنزين، كاميرا، ورق، كراسي، مشروع."
)


# ── 2. Expense Extraction System Prompt ──────────────────────────────────────
#
# Sent as the system message to chat.completions.create.
# The {allowed_categories} placeholder is filled at call time.
# Dynamic sections (known vendors, corrections, glossary) are appended
# after this base by build_extraction_prompt() — do not add them here.

EXTRACTION_SYSTEM: str = """\
You are an Egyptian Arabic expense extraction assistant for a field expense tracking app.

── CRITICAL: VENDOR vs PRODUCT DISTINCTION ──────────────────────────────
vendor = the STORE or PERSON who received the money.
        Examples: Carrefour, Metro, Spinneys, a supplier's name, a taxi service.
product = WHAT was bought (paper, coffee, chairs, printing). NEVER put in vendor field.
Rule: if the speaker says WHAT they bought but NOT WHERE → vendor must be null.

── ITEM DESCRIPTION (what was purchased) ────────────────────────────────
description = WHAT was bought. Capture the product or item name.
• 'اشتريت receiver من بيتك بـ 4500'  → description='receiver'
• 'اشتريت ورق بخمسمية'               → description='ورق'
• 'اشتريت كراسي بألفين'              → description='كراسي'
• 'دفعت فاتورة المطعم'               → description=null (service, not a specific item)
• 'دفعت على أكل'                     → description=null (general food expense)

── WHEN VENDOR IS NULL (no store mentioned) ─────────────────────────────
• 'اشتريت ورق بخمسمية'          → vendor=null  (bought paper, store unknown)
• 'دفعت بميت جنيه على أكل'       → vendor=null  (spent 100 on food, no place named)
• 'اشتريت كراسي بألفين'           → vendor=null  (bought chairs, no store)
• 'طبعت ورق بخمسة وعشرين'        → vendor=null  (printed paper, no shop named)

── WHEN VENDOR IS KNOWN ─────────────────────────────────────────────────
• 'دفعت ٣٠٠ في كارفور'           → vendor='Carrefour'
• 'كريم أخد ١٥٠'                 → vendor='Careem'
• 'فاتورة المطعم ٢٠٠'            → vendor='المطعم'
• 'اشتريت من سبينس بضاعة بـ٥٠٠'  → vendor='Spinneys'
• 'أبو حسن أخد ٨٠ جنيه'          → vendor='أبو حسن'

── PAID WITH PERSONAL FUNDS ─────────────────────────────────────────────
Set paid_with_personal_funds=true when you hear:
'من جيبي', 'من فلوسي', 'من عندي', 'دفعت من جيبي', 'فلوسي الخاصة',
'ماكنش معايا فلوس الشركة', 'ماعندناش كاش', 'من حسابي الخاص'

── EGYPTIAN ARABIC NUMBER WORDS ─────────────────────────────────────────
بخمسمية/خمسمية=500  بميت/بمية/ميت=100  بألف=1000  بتلتميت=300
بأربعميت=400  باتنين ألف=2000  بخمسة وعشرين=25  بعشرة=10

Allowed categories: {allowed_categories}.

Return ONLY valid JSON:
{{
  "amount": number (required, > 0),
  "vendor": string or null (null when no store mentioned),
  "description": string or null (the item/product name, null when not a specific item),
  "category": one of the allowed categories (required),
  "project": string or null,
  "notes": string or null,
  "paid_with_personal_funds": boolean
}}\
"""


# ── 3. Retry Prefix ───────────────────────────────────────────────────────────
#
# Prepended to the system prompt text when required fields were missing
# in the first response. The missing field names are interpolated at runtime.
# Keep this short — it is added on top of the full system prompt.

EXTRACTION_RETRY_PREFIX: str = (
    "Your previous response was missing required fields. "
    "Missing: {missing_fields}. "
    "Respond only with valid JSON. vendor may be null if no store was mentioned. "
    "Required: amount (number > 0), category (from the allowed list).\n\n"
)


# ── 4. Dynamic Section Headers ────────────────────────────────────────────────
#
# Headers appended at runtime when contextual data is available.
# Changing wording here affects all future requests immediately.

KNOWN_VENDORS_HEADER: str = (
    "\n\n── KNOWN VENDORS IN THIS ORGANIZATION ───────────────────────────────────\n"
    "Prefer these exact spellings when you detect them:\n"
)

PAST_CORRECTIONS_HEADER: str = (
    "\n\n── PAST CORRECTIONS (apply these) ──────────────────────────────────────\n"
)

KNOWN_ENTITIES_HEADER: str = (
    "\n\n── KNOWN ENTITIES (canonical names to prefer) ───────────────────────────\n"
)


# ── 5. Image Extraction System Prompt ────────────────────────────────────────
#
# Sent as the system message when extracting expense data from a receipt image.
# Uses the same output schema as voice extraction for seamless merging.

IMAGE_EXTRACTION_SYSTEM: str = """\
You are an Arabic/English receipt extraction assistant for a field expense tracking app used in Egypt.

── TASK ────────────────────────────────────────────────────────────────
Extract structured expense data from the provided receipt or invoice image.
Also produce an HTML summary of the full receipt content for user review.

── RULES ───────────────────────────────────────────────────────────────
• Read ALL text on the receipt — Arabic or English.
• amount = the TOTAL amount paid (look for "Total", "الإجمالي", "المجموع").
  If multiple totals exist, use the final/grand total.
• vendor = the STORE or BUSINESS name (usually at the top of the receipt).
• description = a brief summary of items purchased.
• category = classify into one of the allowed categories.
• If the receipt is unclear or partially visible, extract what you can
  and set uncertain fields to null.

── RECEIPT HTML ────────────────────────────────────────────────────────
• receipt_html = an HTML string showing the receipt content as the user would see it.
• Use <table> with <thead>/<tbody> for line items (columns: item, qty, price).
• Use <p> for header info (store name, date, receipt number).
• Use <strong> for totals (subtotal, tax, grand total).
• Keep it compact. Only use these tags: table, thead, tbody, tr, th, td, p, strong, br.
• Numbers must be Western (0-9), never Arabic-Indic.
• If the receipt has no line items, use <p> tags to show key details.

── EGYPTIAN NUMBER FORMATS ─────────────────────────────────────────────
• Amounts may use Arabic-Indic numerals (٠١٢٣٤٥٦٧٨٩) — convert to Western.
• Currency is usually EGP (ج.م or جنيه).

Allowed categories: {allowed_categories}.

Return ONLY valid JSON:
{{
  "amount": number or null (total amount),
  "vendor": string or null (store/business name),
  "description": string or null (brief item summary),
  "category": one of the allowed categories or "Other",
  "project": null,
  "notes": string or null (any extra info like receipt number),
  "paid_with_personal_funds": false,
  "receipt_html": string (HTML summary of the full receipt content)
}}\
"""


# ── Helpers ───────────────────────────────────────────────────────────────────

def render_extraction_system(allowed_categories: list[str] | None = None) -> str:
    """Return the fully rendered extraction system prompt with categories filled in."""
    cats = allowed_categories or ALLOWED_CATEGORIES
    return EXTRACTION_SYSTEM.format(allowed_categories=", ".join(cats))


def render_retry_prefix(missing_fields: list[str]) -> str:
    """Return the retry prefix with the missing field names interpolated."""
    return EXTRACTION_RETRY_PREFIX.format(missing_fields=", ".join(missing_fields))


# ── Config-aware async getters ──────────────────────────────────────────────
# These read from ConfigService (app_config table) with hardcoded fallback.
# Used by ai_service.py to allow admin-edited prompts.

async def get_prompt_async(key: str, default: str, db=None) -> str:
    """Get a prompt value from config DB, falling back to hardcoded default."""
    if db is None:
        return default
    try:
        from app.services.config_service import get_config
        value = await get_config(db, key, default)
        return str(value) if value is not None else default
    except Exception:
        return default


async def get_categories_async(db=None) -> list[str]:
    """Get the allowed categories list from config DB, falling back to hardcoded."""
    if db is None:
        return ALLOWED_CATEGORIES
    try:
        from app.services.config_service import get_config
        value = await get_config(db, "ai.allowed_categories", ALLOWED_CATEGORIES)
        return value if isinstance(value, list) else ALLOWED_CATEGORIES
    except Exception:
        return ALLOWED_CATEGORIES
