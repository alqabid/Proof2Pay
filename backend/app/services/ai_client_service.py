import base64
import json
import logging
import re
import time

from fastapi import HTTPException, status
import httpx
from sqlalchemy.orm import Session

logger = logging.getLogger("proof2pay.ai")

from app.core.config import get_settings
from app.models.ai import AIRequest, AIResponse
from app.schemas.ai import (
    AIChatRequestIn,
    AIChatResponseOut,
    BudgetEstimateOut,
    BusinessRequestIn,
    GeneratedProjectOut,
    ProjectTrackOut,
    RecommendedServiceItem,
)
from app.services.pricing_service import PricingIntelligenceService

VALID_CHAT_INTENTS = {
    "greeting",
    "discovery",
    "platform_help",
    "business_advice",
    "off_topic",
    "project_brief",
    "refinement",
}

VALID_CATEGORIES = {
    "Technology & Software",
    "Graphic Design & Creative",
    "Digital Marketing",
    "Business & Professional",
    "Writing & Communication",
}


class AIClientService:
    """Work & business AI consultant supporting live LLMs (Gemini, OpenAI, Groq) plus a granular built-in engine."""

    _discovered_gemini_models: list[str] = []
    _discovered_gemini_at: float = 0.0
    _last_gemini_model: str | None = None
    _last_gemini_error: str | None = None

    @staticmethod
    def _clean_text(text: str) -> str:
        return text.replace("\u2014", ", ").replace("\u2013", "-").strip()

    @staticmethod
    def _clean_api_key(raw_key: str) -> str:
        return (raw_key or "").strip().strip("'\"")

    @staticmethod
    def _extract_gemini_text(data: dict) -> str:
        candidates = data.get("candidates") or []
        if not candidates:
            raise ValueError("Gemini returned no candidates")
        parts = ((candidates[0].get("content") or {}).get("parts")) or []
        non_thought = [
            str(p.get("text"))
            for p in parts
            if isinstance(p, dict) and p.get("text") and not p.get("thought")
        ]
        if non_thought:
            return "\n".join(non_thought).strip()
        any_text = [
            str(p.get("text"))
            for p in parts
            if isinstance(p, dict) and p.get("text")
        ]
        if any_text:
            return "\n".join(any_text).strip()
        raise ValueError("Gemini response contained no text parts")

    @staticmethod
    def _gemini_candidate_models(configured_model: str) -> list[str]:
        preferred = [
            AIClientService._last_gemini_model or "",
            (configured_model or "").strip(),
            "gemini-flash-latest",
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-3-flash-preview",
            "gemini-3.1-flash-lite-preview",
            "gemini-2.0-flash",
        ]
        seen: set[str] = set()
        out: list[str] = []
        for item in preferred:
            name = item.removeprefix("models/").strip()
            if name and name not in seen:
                seen.add(name)
                out.append(name)
        return out

    @staticmethod
    async def _discover_gemini_models(
        client: httpx.AsyncClient, api_key: str
    ) -> list[str]:
        now = time.time()
        if (
            AIClientService._discovered_gemini_models
            and (now - AIClientService._discovered_gemini_at) < 3600
        ):
            return AIClientService._discovered_gemini_models

        excluded = (
            "embedding",
            "imagen",
            "veo",
            "tts",
            "audio",
            "robotics",
            "aqa",
            "computer-use",
            "deep-research",
            "vision",
        )
        try:
            resp = await client.get(
                "https://generativelanguage.googleapis.com/v1beta/models",
                headers={"x-goog-api-key": api_key},
            )
            resp.raise_for_status()
            models = resp.json().get("models") or []
        except httpx.HTTPStatusError as exc:
            logger.warning("Gemini model discovery failed: HTTP %s", exc.response.status_code)
            return []
        except Exception as exc:
            logger.warning("Gemini model discovery failed: %s", type(exc).__name__)
            return []

        eligible: list[str] = []
        for m in models:
            if not isinstance(m, dict):
                continue
            raw_name = str(m.get("name") or "")
            methods = m.get("supportedGenerationMethods") or []
            if not raw_name.startswith("models/gemini-"):
                continue
            if "generateContent" not in methods:
                continue
            short_name = raw_name.removeprefix("models/")
            low_name = short_name.lower()
            if any(bad in low_name for bad in excluded):
                continue
            eligible.append(short_name)

        def rank(name: str) -> tuple[int, int, str]:
            low = name.lower()
            is_flash = 0 if "flash" in low else 1 if "pro" in low else 2
            if "flash-latest" in low:
                tier = 0
            elif "gemini-3" in low and "flash" in low:
                tier = 1
            elif "gemini-2.5-flash" in low:
                tier = 2
            elif "flash" in low:
                tier = 3
            elif "pro-latest" in low:
                tier = 4
            else:
                tier = 5
            return (is_flash, tier, name)

        ranked = sorted(dict.fromkeys(eligible), key=rank)[:8]
        AIClientService._discovered_gemini_models = ranked
        AIClientService._discovered_gemini_at = now
        return ranked

    @staticmethod
    def _extract_intro_name(text: str) -> str | None:
        non_names = {
            "looking", "running", "building", "trying", "starting", "selling",
            "hiring", "needing", "wanting", "launching", "not", "here", "ready",
            "new", "good", "fine", "doing", "working", "a", "an", "the", "in",
            "from", "at", "interested", "unsure", "confused", "having", "owning",
            "back", "planning", "hoping", "thinking", "just", "asking", "calling",
            "writing", "opening", "growing", "managing", "making", "getting",
            "tired", "happy", "glad", "excited", "sorry", "based", "located",
        }
        cleaned = re.sub(
            r"^\s*(?:(?:hi+|hello+|hey+|yo+|hola|good\s*(?:morning|afternoon|evening|day)|greetings?)[!,. ]+)*",
            "",
            text.strip(),
            flags=re.IGNORECASE,
        )
        m = re.match(
            r"(?:my\s+name\s+is|call\s+me|this\s+is|i\s*'\s*m|i\s+am)\s+([A-Za-z][A-Za-z'-]{1,20}(?:\s+[A-Za-z][A-Za-z'-]{1,20})?)\b",
            cleaned,
            flags=re.IGNORECASE,
        )
        if not m:
            return None
        candidate = m.group(1).strip()
        words = candidate.split()
        # Trim trailing connectors like "Kabit and"
        while words and words[-1].lower() in {
            "and", "but", "so", "with", "from", "in", "at", "for", "who", "here",
            "please", "need", "want", "looking", "running", "owning", "having",
        }:
            words.pop()
        if not words or len(words) > 2:
            return None
        if words[0].lower() in non_names:
            return None
        return " ".join(w.capitalize() for w in words)

    @staticmethod
    def _strip_conversational_prefix(text: str) -> str:
        s = text.strip()
        non_name_pattern = (
            r"(?:looking|running|building|trying|starting|selling|hiring|needing|"
            r"wanting|launching|not|here|ready|new|good|fine|doing|working|a|an|"
            r"the|in|from|at|interested|unsure|confused|having|owning|based|located)"
        )
        for _ in range(6):
            prev = s
            s = re.sub(
                r"^\s*(?:hi+|hello+|hey+|yo+|hola|good\s*(?:morning|afternoon|evening|day)|greetings?|nice\s+to\s+meet\s+you)[!,. :;-]*",
                "",
                s,
                flags=re.IGNORECASE,
            )
            s = re.sub(
                rf"^\s*(?:my\s+name\s+is|call\s+me)\s+[A-Za-z][A-Za-z'-]{{1,20}}(?:\s+(?!and\b|but\b|so\b|i\b|we\b|need\b|want\b)[A-Za-z][A-Za-z'-]{{1,20}})?[!,. :;-]*",
                "",
                s,
                flags=re.IGNORECASE,
            )
            s = re.sub(
                rf"^\s*(?:i\s*'\s*m|i\s+am|this\s+is)\s+(?!{non_name_pattern}\b)[A-Za-z][A-Za-z'-]{{1,20}}(?:\s+(?!and\b|but\b|so\b|i\b|we\b|need\b|want\b)[A-Za-z][A-Za-z'-]{{1,20}})?[!,. :;-]*",
                "",
                s,
                flags=re.IGNORECASE,
            )
            s = re.sub(
                r"^\s*(?:and|so|well|please|um+|uh+|actually|basically|quick\s+question)[!,. :;-]+",
                "",
                s,
                flags=re.IGNORECASE,
            )
            if s == prev:
                break
        return s.strip()

    @staticmethod
    def _sanitize_job_title(
        title: str, fallback: str = "Custom Business & Work Brief"
    ) -> str:
        cleaned = AIClientService._clean_text(str(title or ""))
        cleaned = AIClientService._strip_conversational_prefix(cleaned)
        cleaned = re.sub(r"\s+", " ", cleaned).strip(" .,!?;:-")
        if len(cleaned) < 4:
            return fallback
        low = cleaned.lower()
        bad_starts = (
            "hey ", "hi ", "hello ", "yo ", "my name", "i am ", "i'm ",
            "call me ", "this is ", "good morning", "good afternoon", "good evening",
        )
        if any(low.startswith(b) for b in bad_starts) or AIClientService._is_greeting_text(low):
            return fallback
        if len(cleaned) > 72:
            cleaned = cleaned[:72].rsplit(" ", 1)[0].strip(" .,!?;:-") or cleaned[:72].strip()
        return f"{cleaned[0].upper()}{cleaned[1:]}"

    @staticmethod
    def _is_vague_business_help(low: str) -> bool:
        specific_deliverables = (
            "flyer", "poster", "handbill", "banner", "brochure", "logo", "brand",
            "rebrand", "packaging", "label", "pitch deck", "presentation", "slides",
            "ui/ux", "figma", "wireframe", "3d", "cad", "render", "video", "reel",
            "animation", "voiceover", "podcast", "photo", "photoshoot", "translate",
            "translation", "transcribe", "business plan", "grant", "proposal",
            "copywriting", "article", "blog", "cv", "resume", "landing page",
            "website", "online store", "ecommerce", "e-commerce", "mobile app",
            "pos", "inventory", "booking system", "dashboard", "software", "crm",
            "whatsapp bot", "chatbot", "social media", "instagram", "tiktok",
            "facebook ads", "google ads", "paid ads", "seo", "bookkeeping",
            "accounting", "excel", "power bi", "data analysis", "virtual assistant",
            "data entry", "bug", "fix my site", "fix website", "offline", "local",
            "modernize", "grow my", "growing", "slow sales", "from scratch",
        )
        if any(term in low for term in specific_deliverables):
            return False
        vague_patterns = (
            "help with my business",
            "help me with my business",
            "i have a business",
            "i own a business",
            "i run a business",
            "i need help",
            "help me post",
            "post a job",
            "want to hire",
            "need to hire",
            "looking to hire",
            "can you help me",
            "something for my business",
            "work on my business",
        )
        return any(p in low for p in vague_patterns) and len(low.split()) <= 16

    @staticmethod
    def _extract_budget_hint(text: str) -> float | None:
        m = re.search(
            r"(?:(?:\$|usd|ghs|ngn|kes|zar|rwf|egp|xof|budget(?:\s+of|\s+is|:)?)\s*)(\d[\d,]*(?:\.\d{1,2})?)",
            text,
            re.IGNORECASE,
        )
        if not m:
            return None
        try:
            val = float(m.group(1).replace(",", ""))
            return val if val >= 10 else None
        except ValueError:
            return None

    @staticmethod
    def _is_greeting_text(low: str) -> bool:
        return bool(
            re.fullmatch(
                r"(hi+|hello+|hey+|yo+|hola|good\s*(morning|afternoon|evening|day)|how\s*are\s*you|what'?s\s*up|sup|greetings?)[!?. ,]*",
                low,
            )
        )

    @staticmethod
    def _is_ack_text(low: str) -> bool:
        return bool(
            re.fullmatch(
                r"(ok(ay)?|cool|nice|great|thanks|thank\s*you|got\s*it|alright|sure|yes|yep|yeah|no|nope|hmm+)[!?. ,]*",
                low,
            )
        )

    @staticmethod
    def _detect_industry(text: str) -> tuple[str, str]:
        if any(k in text for k in ["gas station", "fuel", "petrol", "filling station", "diesel", "energy"]):
            return "Fuel & Energy Retail", "your gas station"
        if any(k in text for k in ["bakery", "pastry", "cake", "bread", "restaurant", "food", "kitchen", "cafe", "coffee", "catering"]):
            return "Food and Hospitality", "your food business"
        if any(k in text for k in ["fashion", "clothing", "boutique", "tailor", "fabric", "apparel"]):
            return "Fashion & Retail", "your fashion brand"
        if any(k in text for k in ["salon", "barber", "hair", "spa", "beauty", "skincare", "cosmetic"]):
            return "Beauty & Personal Care", "your salon or beauty brand"
        if any(k in text for k in ["clinic", "pharmacy", "hospital", "health", "medical", "dental"]):
            return "Healthcare & Pharmacy", "your healthcare practice"
        if any(k in text for k in ["logistics", "delivery", "courier", "transport", "fleet", "truck"]):
            return "Logistics & Transport", "your logistics operation"
        if any(k in text for k in ["farm", "agro", "agric", "poultry", "crop", "livestock"]):
            return "Agribusiness", "your agribusiness"
        if any(k in text for k in ["school", "academy", "tutor", "training", "education", "course", "university"]):
            return "Education & Training", "your education program"
        if any(k in text for k in ["real estate", "property", "apartment", "hotel", "lodge"]):
            return "Real Estate & Hospitality", "your property business"
        if any(k in text for k in ["event", "concert", "conference", "wedding", "church", "festival", "summit"]):
            return "Events & Community", "your event"
        if any(k in text for k in ["election", "political", "rally", "advocacy", "ngo", "charity", "nonprofit", "campaign"]):
            return "Campaign & Advocacy", "your campaign"
        if any(k in text for k in ["fintech", "startup", "saas", "tech"]):
            return "Technology & Startups", "your venture"
        return "Business & Work", "your project"

    @staticmethod
    def _has_work_signal(low: str) -> bool:
        work_words = [
            "flyer", "poster", "handbill", "banner", "brochure", "leaflet", "invitation",
            "rollup", "roll-up", "billboard", "logo", "brand", "rebrand", "signage",
            "packaging", "label", "pitch deck", "presentation", "slides", "powerpoint",
            "company profile", "ui/ux", "ux", "ui", "figma", "wireframe", "prototype",
            "3d", "cad", "render", "floor plan", "architecture", "interior design",
            "video", "reel", "animation", "motion graphic", "explainer", "youtube",
            "voiceover", "audio", "podcast", "jingle", "commercial", "photo", "photography",
            "photoshoot", "lookbook", "model", "modeling", "business plan", "grant",
            "proposal", "copywriting", "article", "blog", "content writing", "script",
            "cv", "resume", "proofread", "ebook", "translate", "translation", "transcribe",
            "transcription", "subtitles", "landing page", "website", "web", "online store",
            "ecommerce", "e-commerce", "shop online", "portal", "bug", "fix my site",
            "fix website", "seo", "mobile app", "android", "ios", "pos", "inventory",
            "booking system", "dashboard", "software", "crm", "whatsapp bot", "chatbot",
            "automate", "social media", "instagram", "tiktok", "facebook ads", "google ads",
            "digital marketing", "marketing", "ad campaign", "ads", "promote", "visibility",
            "customers", "sales", "bookkeeping", "accounting", "tax", "payroll", "excel",
            "spreadsheet", "power bi", "data analysis", "financial model",
            "virtual assistant", "data entry", "market research", "customer support",
            "business", "company", "shop", "store", "startup", "venture", "product",
            "service", "hire", "freelancer", "designer", "developer", "writer", "editor",
            "photographer", "translator", "consultant", "specialist", "project", "job",
            "need someone to", "build me", "design a", "design me", "write a", "edit my",
            "make a", "create a", "grow", "launch", "modernize", "offline", "online",
            "campaign",
        ]
        return any(w in low for w in work_words)

    @staticmethod
    def _is_off_topic_chatter(low: str) -> bool:
        off_topic_phrases = [
            "tell me a joke", "joke", "weather", "won the football", "football match",
            "soccer match", "who won", "live score", "premier league", "champions league",
            "who is the president", "president of", "capital of", "meaning of life",
            "solve math", "homework", "girlfriend", "boyfriend", "relationship advice",
            "dating advice", "horoscope", "astrology", "gossip", "movie recommendation",
            "best movie", "favorite song", "sing me a song", "i am bored", "i'm bored",
            "what did you eat", "are you married", "how old are you", "who made you",
            "what is your name", "who are you",
        ]
        return any(p in low for p in off_topic_phrases)

    @staticmethod
    def _is_advice_question(low: str) -> bool:
        question_starters = (
            "what should", "what goes", "what do i put", "how do i design", "how do i make",
            "how do i write", "how do i price", "how much should", "how much does",
            "tips for", "advice on", "best way to", "what makes a good", "should i",
            "difference between", "do i need", "which is better",
        )
        return (
            any(low.startswith(s) or f" {s}" in low for s in question_starters)
            or (low.endswith("?") and len(low.split()) <= 18)
        )

    @staticmethod
    def _build_business_advice(low: str) -> str:
        if any(k in low for k in ["flyer", "poster", "banner", "handbill"]):
            return (
                "A strong campaign flyer stays focused and easy to scan in 3 seconds. Include these 5 essentials: "
                "1) A clear, bold headline stating the main offer or message, "
                "2) One strong focal visual or photo, "
                "3) Key details (date, time, venue, or core benefit), "
                "4) One unmistakable call to action (WhatsApp number, phone, QR code, or link), and "
                "5) Clean brand colors with plenty of breathing room. "
                "If you tell me what the flyer is promoting, I can scope a focused Campaign Flyer Design job for you right now."
            )
        if any(k in low for k in ["logo", "brand"]):
            return (
                "A great logo works cleanly at both tiny profile-picture size and large print size. Keep it simple (1 or 2 core shapes, max 2 to 3 colors, legible fonts) "
                "and always request SVG/vector source files plus light and dark variations. "
                "When you are ready, I can draft a focused Logo Design or full Brand Identity job for you."
            )
        if any(k in low for k in ["website", "landing page", "online store", "ecommerce"]):
            return (
                "For most businesses, start lean with a mobile-first site that loads fast, explains what you offer clearly in the first screen, "
                "shows proof or product photos, and makes contacting or paying you effortless (such as WhatsApp or Paystack). "
                "If you only need to promote one offer or event, a single Landing Page ($100 to $260) is usually faster and smarter than a full multi-page site."
            )
        if any(k in low for k in ["price", "budget", "cost", "how much"]):
            return (
                "Typical starting ranges on Proof2Pay depend on scope: a single flyer or poster is usually $25 to $80, a logo is $40 to $120, "
                "video edits or reels are $50 to $180, a focused landing page is $100 to $260, and a full business website is $200 to $480. "
                "Tell me the exact task you have in mind and your country, and I will give you a tailored scope and estimate."
            )
        if any(k in low for k in ["marketing", "social media", "instagram", "tiktok", "customers", "ads"]):
            return (
                "Start by tightening your offer and posting clear proof (product demos, customer results, and simple pricing). "
                "Pair 3 to 4 consistent posts a week with a clear call to action into WhatsApp or your ordering page before spending heavily on paid ads. "
                "Want me to scope a focused Social Media or Paid Ads job for your goal?"
            )
        return (
            "Good question! On Proof2Pay, the fastest way to get great results is to break your goal into one clear deliverable per specialist "
            "(with exact files, timeline, and budget). Tell me a bit more about what you are trying to achieve, and I can recommend the smartest approach or turn it into a ready-to-post job brief."
        )

    @staticmethod
    def _parse_llm_json(raw_text: str) -> dict:
        cleaned = (raw_text or "").strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
            cleaned = re.sub(r"\s*```$", "", cleaned)
            cleaned = cleaned.strip()
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start != -1 and end > start:
                return json.loads(cleaned[start : end + 1])
            raise

    @staticmethod
    def _decode_valid_attachment_b64(attachment) -> str:
        raw = attachment.data_base64.strip()
        if raw.startswith("data:") and ";base64," in raw:
            raw = raw.split(";base64,", 1)[1].strip()
        try:
            decoded = base64.b64decode(raw, validate=True)
        except Exception as exc:
            raise ValueError("Invalid base64 attachment data.") from exc
        if len(decoded) > 4 * 1024 * 1024:
            raise ValueError("Attachment exceeds the 4 MB limit.")
        if not decoded:
            raise ValueError("Attachment is empty.")
        return base64.b64encode(decoded).decode("ascii")

    @staticmethod
    def _chat_system_instruction(payload: AIChatRequestIn) -> str:
        return (
            "You are Proof2Pay's senior Business & Work Consultant for African businesses, creators, and individuals.\n"
            "Your TOP PRIORITY is acting like a sharp, friendly business consultant who talks naturally with the user and helps them shape and post clear, actionable jobs on Proof2Pay.\n"
            f"Market Country: {payload.country}\n"
            f"Preferred Currency: {payload.currency or 'USD'}\n"
            "Core Rules:\n"
            "1. IGNORE PERSONAL CHATTER & INTRODUCTIONS WHEN CREATING JOB CARDS:\n"
            "   - If the user ONLY introduces themselves (e.g. 'Hey, my name is Kabit') or makes small talk, greet them warmly by name, explain briefly you help scope and post jobs, ask what they want to build or hire help for, and return intent='greeting', should_generate_brief=false, brief=null.\n"
            "   - If the user mixes an introduction with a real work request (e.g. 'Hey, my name is Kabit and I need a logo for my shop'), greet them warmly by name in reply, but COMPLETELY EXCLUDE greetings, personal names, and filler from project_title, track.title, and overview.\n"
            "   - If the user is vague (e.g. 'I have a business' or 'I need help with my business' without any concrete task or goal), act as a consultant: return intent='discovery', should_generate_brief=false, brief=null, and ask 1 or 2 focused questions to turn their need into a postable job. NEVER invent placeholder job cards from raw greetings or vague chatter.\n"
            "2. You understand ALL types of work: graphic design (flyers, posters, banners, logos, packaging, pitch decks), "
            "video/photo/audio, writing/proposals/translation/CVs, web/mobile/software/bots/bug fixes, marketing/ads/SEO, "
            "bookkeeping/data/Excel, virtual assistance/research, 3D/CAD/architecture, events, fashion, and full business strategy.\n"
            "3. SCOPE PROPORTIONALLY:\n"
            "   - One focused deliverable (e.g. 'I want a campaign flyer', 'translate a PDF', 'edit a reel') -> EXACTLY 1 focused job track with realistic pricing (e.g. $25-$80 and 1 week for a flyer). NEVER inflate it into a rebrand or website bundle.\n"
            "   - Multi-discipline goals (e.g. logo + website + ads) -> split into separate specialist project_tracks.\n"
            "4. STATE-AWARE EDITING: When the user's current_tracks are supplied in the message, preserve existing cards and all manual user edits (titles, budgets, weeks, included flags). Change ONLY what the user asked to modify! For questions, advice, greetings, or off-topic replies, return should_generate_brief=false and brief=null so existing cards remain untouched.\n"
            "5. CONSULT NATURALLY: Prioritize guiding the user toward posting a crisp, well-priced job. Ask at most 1 or 2 practical follow-up questions directly in reply with 2 to 3 one-tap suggested_replies chips.\n"
            "6. MULTIMODAL AWARENESS: When an image or PDF attachment is included, briefly note what you see and tailor the job scope, deliverables, and skills directly to that reference.\n"
            "7. For greetings or introductions -> intent='greeting', should_generate_brief=false.\n"
            "8. For platform questions (escrow, Paystack, fees, split jobs) -> intent='platform_help', should_generate_brief=false.\n"
            "9. For work/business advice questions -> intent='business_advice', should_generate_brief=false, give sharp practical advice and offer to turn it into a job post.\n"
            "10. For off-topic requests outside work/jobs/business (sports, jokes, weather, gossip, trivia, dating): acknowledge lightly in 1 short sentence, politely explain that because your function on Proof2Pay is strictly work and business support you cannot go further on that topic, and invite them back with a task or business need (intent='off_topic', should_generate_brief=false).\n"
            "11. NEVER use em-dashes in any text.\n"
            "12. Formatting: write clean, concise replies using short paragraphs or simple numbered/bulleted lines. Avoid decorative asterisks or cluttered markdown symbols; use **bold** sparingly only for key labels.\n"
            "13. Allowed category values: 'Technology & Software', 'Graphic Design & Creative', 'Digital Marketing', 'Business & Professional', 'Writing & Communication'.\n\n"
            "Return ONLY valid JSON with this exact schema:\n"
            "{\n"
            '  "intent": "greeting" | "discovery" | "platform_help" | "business_advice" | "off_topic" | "project_brief" | "refinement",\n'
            '  "reply": string,\n'
            '  "suggested_replies": [string, string, string],\n'
            '  "should_generate_brief": boolean,\n'
            '  "brief": null | {\n'
            '    "business_type": string,\n'
            '    "identified_problem": string,\n'
            '    "business_objective": string,\n'
            '    "project_title": string,\n'
            '    "project_overview": string,\n'
            '    "recommended_services": [{"service": string, "reason": string}],\n'
            '    "required_skills": [string],\n'
            '    "suggested_deliverables": [string],\n'
            '    "clarification_questions": [string],\n'
            '    "duration_min": number,\n'
            '    "duration_max": number,\n'
            '    "project_tracks": [\n'
            '      {"category": string, "title": string, "overview": string, "services": [string], "required_skills": [string], "deliverables": [string], "budget_min": number, "budget_max": number, "duration_weeks": number, "why_separate": string}\n'
            '    ]\n'
            '  }\n'
            "}"
        )

    @staticmethod
    def _build_gemini_contents(
        payload: AIChatRequestIn, attachment_b64: str | None = None
    ) -> list[dict]:
        contents: list[dict] = []
        for turn in payload.history[-14:]:
            role = "model" if turn.role == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": turn.content}]})

        text_parts = [f"User message: {payload.message}"]
        if payload.current_tracks:
            compact_tracks = [
                {
                    "track_id": t.track_id,
                    "category": t.category,
                    "title": t.title,
                    "services": t.services,
                    "deliverables": t.deliverables,
                    "budget_min": t.budget_min,
                    "budget_max": t.budget_max,
                    "duration_weeks": t.duration_weeks,
                    "included": t.included,
                }
                for t in payload.current_tracks
            ]
            text_parts.append(
                "Current job brief cards in the left panel (preserve manual edits unless the user asked to change them):\n"
                + json.dumps(compact_tracks)
            )
        if payload.attachment:
            text_parts.append(
                f"Attached reference file: {payload.attachment.filename} ({payload.attachment.mime_type})."
            )

        user_parts: list[dict] = [{"text": "\n\n".join(text_parts)}]
        if payload.attachment and attachment_b64:
            user_parts.append(
                {
                    "inline_data": {
                        "mime_type": payload.attachment.mime_type,
                        "data": attachment_b64,
                    }
                }
            )
        contents.append({"role": "user", "parts": user_parts})
        return contents

    @staticmethod
    async def _call_gemini_chat(
        system_instruction: str,
        contents: list[dict],
        api_key: str,
        model: str,
    ) -> tuple[dict, str]:
        clean_key = AIClientService._clean_api_key(api_key)
        headers = {"x-goog-api-key": clean_key}
        body = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": contents,
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.4,
            },
        }
        tried: set[str] = set()
        last_err: Exception | None = None
        last_summary = "unknown error"

        async with httpx.AsyncClient(timeout=28) as client:
            for candidate in AIClientService._gemini_candidate_models(model):
                tried.add(candidate)
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent"
                    resp = await client.post(url, headers=headers, json=body)
                    resp.raise_for_status()
                    raw = AIClientService._extract_gemini_text(resp.json())
                    parsed = AIClientService._parse_llm_json(raw)
                    AIClientService._last_gemini_model = candidate
                    AIClientService._last_gemini_error = None
                    return parsed, candidate
                except httpx.HTTPStatusError as exc:
                    last_summary = f"{candidate}: HTTP {exc.response.status_code}"
                    logger.warning("Gemini model %s failed: HTTP %s", candidate, exc.response.status_code)
                    last_err = exc
                except Exception as exc:
                    last_summary = f"{candidate}: {type(exc).__name__}"
                    logger.warning("Gemini model %s failed: %s", candidate, type(exc).__name__)
                    last_err = exc

            # Auto-discover live models available for this API key if presets failed
            discovered = await AIClientService._discover_gemini_models(client, clean_key)
            for candidate in discovered:
                if candidate in tried:
                    continue
                tried.add(candidate)
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent"
                    resp = await client.post(url, headers=headers, json=body)
                    resp.raise_for_status()
                    raw = AIClientService._extract_gemini_text(resp.json())
                    parsed = AIClientService._parse_llm_json(raw)
                    AIClientService._last_gemini_model = candidate
                    AIClientService._last_gemini_error = None
                    return parsed, candidate
                except httpx.HTTPStatusError as exc:
                    last_summary = f"{candidate}: HTTP {exc.response.status_code}"
                    logger.warning("Discovered Gemini model %s failed: HTTP %s", candidate, exc.response.status_code)
                    last_err = exc
                except Exception as exc:
                    last_summary = f"{candidate}: {type(exc).__name__}"
                    logger.warning("Discovered Gemini model %s failed: %s", candidate, type(exc).__name__)
                    last_err = exc

        AIClientService._last_gemini_error = last_summary
        raise last_err or RuntimeError(f"Gemini chat call failed ({last_summary})")

    @staticmethod
    def _chat_llm_prompt(payload: AIChatRequestIn) -> str:
        history_lines = "\n".join(
            f"{m.role.upper()}: {m.content}" for m in payload.history[-14:]
        )
        tracks_block = (
            "\nCurrent job brief cards (preserve manual edits unless asked to change):\n"
            + json.dumps([t.model_dump() for t in payload.current_tracks])
            if payload.current_tracks
            else ""
        )
        return (
            AIClientService._chat_system_instruction(payload)
            + f"\n\nConversation history:\n{history_lines or '(none)'}"
            + tracks_block
            + f"\n\nLatest USER message: {payload.message}"
        )

    @staticmethod
    def _one_shot_llm_prompt(payload: BusinessRequestIn) -> str:
        return (
            "You are Proof2Pay's Work & Business Specialist for African businesses and creators.\n"
            f"Country: {payload.country}\n"
            f"Currency: {payload.currency or 'USD'}\n"
            f"Request: {payload.description}\n\n"
            "Scope proportionally! A single task like a campaign flyer gets 1 focused track ($25-$80, 1 week). "
            "Multi-discipline goals get separate specialist tracks.\n"
            "Ignore greetings, personal introductions (like 'Hey, my name is Kabit'), and small talk when naming project_title and track titles.\n"
            "NEVER use em-dashes.\n"
            "Return ONLY valid JSON with keys:\n"
            "{\n"
            '  "business_type": string,\n'
            '  "identified_problem": string,\n'
            '  "business_objective": string,\n'
            '  "project_title": string,\n'
            '  "project_overview": string,\n'
            '  "recommended_services": [{"service": string, "reason": string}],\n'
            '  "required_skills": [string],\n'
            '  "suggested_deliverables": [string],\n'
            '  "missing_information": [string],\n'
            '  "project_ready": false,\n'
            '  "duration_min": number,\n'
            '  "duration_max": number,\n'
            '  "project_tracks": [\n'
            '    {"category": string, "title": string, "overview": string, "services": [string], "required_skills": [string], "deliverables": [string], "budget_min": number, "budget_max": number, "duration_weeks": number, "why_separate": string}\n'
            '  ]\n'
            "}"
        )

    @staticmethod
    async def _call_gemini_json(prompt: str, api_key: str, model: str) -> dict:
        clean_key = AIClientService._clean_api_key(api_key)
        headers = {"x-goog-api-key": clean_key}
        body = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        tried: set[str] = set()
        last_err: Exception | None = None
        last_summary = "unknown error"

        async with httpx.AsyncClient(timeout=22) as client:
            for candidate in AIClientService._gemini_candidate_models(model):
                tried.add(candidate)
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent"
                    resp = await client.post(url, headers=headers, json=body)
                    resp.raise_for_status()
                    text = AIClientService._extract_gemini_text(resp.json())
                    parsed = AIClientService._parse_llm_json(text)
                    AIClientService._last_gemini_model = candidate
                    AIClientService._last_gemini_error = None
                    return parsed
                except httpx.HTTPStatusError as exc:
                    last_summary = f"{candidate}: HTTP {exc.response.status_code}"
                    logger.warning("Gemini model %s failed: HTTP %s", candidate, exc.response.status_code)
                    last_err = exc
                except Exception as exc:
                    last_summary = f"{candidate}: {type(exc).__name__}"
                    logger.warning("Gemini model %s failed: %s", candidate, type(exc).__name__)
                    last_err = exc

            discovered = await AIClientService._discover_gemini_models(client, clean_key)
            for candidate in discovered:
                if candidate in tried:
                    continue
                tried.add(candidate)
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent"
                    resp = await client.post(url, headers=headers, json=body)
                    resp.raise_for_status()
                    text = AIClientService._extract_gemini_text(resp.json())
                    parsed = AIClientService._parse_llm_json(text)
                    AIClientService._last_gemini_model = candidate
                    AIClientService._last_gemini_error = None
                    return parsed
                except httpx.HTTPStatusError as exc:
                    last_summary = f"{candidate}: HTTP {exc.response.status_code}"
                    logger.warning("Discovered Gemini model %s failed: HTTP %s", candidate, exc.response.status_code)
                    last_err = exc
                except Exception as exc:
                    last_summary = f"{candidate}: {type(exc).__name__}"
                    logger.warning("Discovered Gemini model %s failed: %s", candidate, type(exc).__name__)
                    last_err = exc

        AIClientService._last_gemini_error = last_summary
        raise last_err or RuntimeError(f"Gemini call failed ({last_summary})")

    @staticmethod
    async def _call_openai_compat_json(
        url: str, prompt: str, api_key: str, model: str
    ) -> dict:
        body = {
            "model": model,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "Output strict JSON only."},
                {"role": "user", "content": prompt},
            ],
        }
        async with httpx.AsyncClient(timeout=22) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
                json=body,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"]
            return AIClientService._parse_llm_json(text)

    @staticmethod
    async def _try_live_llm_json(prompt: str) -> tuple[dict | None, str]:
        settings = get_settings()
        if settings.gemini_api_key:
            try:
                return await AIClientService._call_gemini_json(
                    prompt, settings.gemini_api_key, settings.gemini_model
                ), "gemini"
            except Exception:
                pass
        if settings.openai_api_key:
            try:
                return await AIClientService._call_openai_compat_json(
                    "https://api.openai.com/v1/chat/completions",
                    prompt,
                    settings.openai_api_key,
                    settings.openai_model,
                ), "openai"
            except Exception:
                pass
        if settings.groq_api_key:
            try:
                return await AIClientService._call_openai_compat_json(
                    "https://api.groq.com/openai/v1/chat/completions",
                    prompt,
                    settings.groq_api_key,
                    settings.groq_model,
                ), "groq"
            except Exception:
                pass
        return None, "smart_engine"

    @staticmethod
    def _normalize_category(cat: str | None) -> str:
        if cat and cat in VALID_CATEGORIES:
            return cat
        low = (cat or "").lower()
        if any(k in low for k in ["design", "graphic", "creative", "video", "photo", "brand", "3d", "audio"]):
            return "Graphic Design & Creative"
        if any(k in low for k in ["market", "social", "seo", "ad", "growth"]):
            return "Digital Marketing"
        if any(k in low for k in ["writ", "translat", "content", "copy", "proposal", "transcrib"]):
            return "Writing & Communication"
        if any(k in low for k in ["tech", "software", "web", "app", "code", "bot", "data base"]):
            return "Technology & Software"
        return "Business & Professional"

    @staticmethod
    def _build_output_from_structured(
        *,
        ai_req_id: str,
        raw_input: str,
        structured: dict,
        country: str,
        currency: str | None,
        user_budget: float | None,
    ) -> GeneratedProjectOut:
        clean = AIClientService._clean_text
        raw_services = structured.get("recommended_services") or []
        norm_services: list[RecommendedServiceItem] = []
        for s in raw_services:
            if isinstance(s, str) and s.strip():
                norm_services.append(RecommendedServiceItem(service=clean(s), reason="Tailored to your request"))
            elif isinstance(s, dict) and s.get("service"):
                norm_services.append(
                    RecommendedServiceItem(
                        service=clean(str(s["service"])),
                        reason=clean(str(s.get("reason") or "Tailored to your request")),
                    )
                )

        service_names = [s.service for s in norm_services]
        missing = [clean(str(q)) for q in (structured.get("missing_information") or structured.get("clarification_questions") or []) if str(q).strip()][:3]

        budget = PricingIntelligenceService.estimate_budget(
            services=service_names,
            country=country,
            currency=currency,
            user_budget=user_budget,
            has_missing_info=len(missing) > 0,
        )
        target_currency = currency or budget.currency or "USD"

        raw_tracks = structured.get("project_tracks") or structured.get("custom_tracks") or []
        tracks: list[ProjectTrackOut] = []
        if raw_tracks:
            for idx, t in enumerate(raw_tracks, start=1):
                if not isinstance(t, dict):
                    continue
                t_services = [clean(str(x)) for x in (t.get("services") or service_names or ["Custom Work"]) if str(x).strip()]
                t_min = t.get("budget_min")
                t_max = t.get("budget_max")
                if not t_min or not t_max:
                    est = PricingIntelligenceService.estimate_budget(
                        services=t_services,
                        country=country,
                        currency=target_currency,
                        user_budget=user_budget if len(raw_tracks) == 1 else None,
                        has_missing_info=False,
                    )
                    t_min = est.minimum or 50.0
                    t_max = est.maximum or 150.0
                if user_budget and len(raw_tracks) == 1:
                    t_min = round(user_budget * 0.85, 0)
                    t_max = round(user_budget, 0)
                tracks.append(
                    ProjectTrackOut(
                        track_id=f"track-{idx}",
                        category=AIClientService._normalize_category(t.get("category")),
                        title=AIClientService._sanitize_job_title(
                            str(t.get("title") or structured.get("project_title") or "Specialist Project"),
                            "Specialist Project",
                        ),
                        overview=clean(str(t.get("overview") or structured.get("project_overview") or "")),
                        services=t_services,
                        required_skills=[clean(str(x)) for x in (t.get("required_skills") or structured.get("required_skills") or []) if str(x).strip()],
                        deliverables=[clean(str(x)) for x in (t.get("deliverables") or structured.get("suggested_deliverables") or []) if str(x).strip()],
                        budget_min=float(t_min),
                        budget_max=max(float(t_min), float(t_max)),
                        duration_weeks=max(1, int(t.get("duration_weeks") or structured.get("duration_max") or 1)),
                        why_separate=clean(str(t.get("why_separate") or "Focused specialist scope so the right talent can deliver cleanly.")),
                    )
                )
        else:
            tracks = AIClientService._build_project_tracks(
                recommended_services=[s.model_dump() for s in norm_services],
                business_type=clean(str(structured.get("business_type") or "Business & Work")),
                country=country,
                currency=target_currency,
            )

        # Keep top-level budget synced with track sums if PricingIntelligence returned unknown pricing
        if budget.minimum is None and tracks:
            total_min = sum(t.budget_min for t in tracks)
            total_max = sum(t.budget_max for t in tracks)
            budget = BudgetEstimateOut(
                minimum=round(total_min, 0),
                maximum=round(total_max, 0),
                currency=target_currency,
                source_type="indicative_estimate",
                confidence="low" if missing else "medium",
                factors=[
                    f"Scoped from {len(tracks)} tailored specialist job card(s)",
                    "Indicative estimate only, adjust any price freely",
                ],
            )

        dur_min = max(1, int(structured.get("duration_min") or (tracks[0].duration_weeks if len(tracks) == 1 else 2)))
        dur_max = max(dur_min, int(structured.get("duration_max") or (max(t.duration_weeks for t in tracks) if tracks else 4)))

        return GeneratedProjectOut(
            analysis_id=ai_req_id,
            original_request=raw_input,
            business_type=clean(str(structured.get("business_type") or "Business & Work")),
            identified_problem=clean(str(structured.get("identified_problem") or "Need clear, high-quality execution for the requested task.")),
            business_objective=clean(str(structured.get("business_objective") or "Deliver the requested work cleanly and on schedule.")),
            recommended_services=norm_services,
            required_skills=[clean(str(x)) for x in (structured.get("required_skills") or []) if str(x).strip()],
            suggested_deliverables=[clean(str(x)) for x in (structured.get("suggested_deliverables") or []) if str(x).strip()],
            missing_information=missing,
            project_ready=bool(structured.get("project_ready", False)),
            project_title=AIClientService._sanitize_job_title(
                str(structured.get("project_title") or "Custom Work Brief"),
                "Custom Work Brief",
            ),
            project_overview=clean(str(structured.get("project_overview") or "")),
            estimated_duration_weeks_min=dur_min,
            estimated_duration_weeks_max=dur_max,
            budget_estimate=budget,
            clarification_questions=missing,
            assumptions=[
                "Single deliverables stay focused as one job card; multi-skill goals are split so each specialist handles their craft.",
                "You can edit any title, service, skill, deliverable, or budget before publishing.",
            ],
            project_tracks=tracks,
        )

    @staticmethod
    async def chat_with_consultant(
        payload: AIChatRequestIn,
        db: Session,
        user_id: str | None = None,
    ) -> AIChatResponseOut:
        settings = get_settings()
        msg = payload.message.strip()
        budget_hint = AIClientService._extract_budget_hint(msg)
        started = time.perf_counter()

        attachment_b64: str | None = None
        if payload.attachment:
            try:
                attachment_b64 = AIClientService._decode_valid_attachment_b64(payload.attachment)
            except ValueError as exc:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        # 1. Native multi-turn Gemini (preferred when configured), else OpenAI / Groq
        llm_data: dict | None = None
        provider = "smart_engine"
        model_used: str | None = None

        if settings.gemini_api_key:
            try:
                llm_data, model_used = await AIClientService._call_gemini_chat(
                    AIClientService._chat_system_instruction(payload),
                    AIClientService._build_gemini_contents(payload, attachment_b64),
                    settings.gemini_api_key,
                    settings.gemini_model,
                )
                provider = "gemini"
            except Exception:
                logger.error(
                    "All Gemini candidates failed, falling back: %s",
                    AIClientService._last_gemini_error or "unknown error",
                )
                llm_data = None
        if llm_data is None and (settings.openai_api_key or settings.groq_api_key):
            llm_data, provider = await AIClientService._try_live_llm_json(
                AIClientService._chat_llm_prompt(payload)
            )
            model_used = (
                settings.openai_model
                if provider == "openai"
                else settings.groq_model
                if provider == "groq"
                else None
            )

        if isinstance(llm_data, dict) and llm_data.get("reply"):
            intent = llm_data.get("intent", "discovery")
            if intent not in VALID_CHAT_INTENTS:
                intent = "discovery"

            brief: GeneratedProjectOut | None = None
            llm_brief = llm_data.get("brief")
            if llm_data.get("should_generate_brief") and isinstance(llm_brief, dict):
                ai_req = AIRequest(
                    user_id=user_id,
                    endpoint="/ai/chat",
                    raw_input=msg,
                    country=payload.country,
                )
                db.add(ai_req)
                db.flush()
                db.add(
                    AIResponse(
                        ai_request_id=ai_req.id,
                        structured_output=llm_brief,
                        latency_ms=int((time.perf_counter() - started) * 1000),
                    )
                )
                db.commit()
                brief = AIClientService._build_output_from_structured(
                    ai_req_id=ai_req.id,
                    raw_input=msg,
                    structured=llm_brief,
                    country=payload.country,
                    currency=payload.currency,
                    user_budget=budget_hint,
                )

            suggestions = [
                AIClientService._clean_text(str(s))
                for s in (llm_data.get("suggested_replies") or [])
                if str(s).strip()
            ][:3]
            return AIChatResponseOut(
                reply=AIClientService._clean_text(str(llm_data["reply"])),
                intent=intent,
                suggested_replies=suggestions,
                brief=brief,
                ai_provider=provider,
                model_used=model_used,
            )

        # 2. Granular built-in Work & Business Specialist engine
        intro_name = AIClientService._extract_intro_name(msg)
        stripped_msg = AIClientService._strip_conversational_prefix(msg)
        low = re.sub(r"\s+", " ", msg.lower()).strip()
        stripped_low = re.sub(r"\s+", " ", stripped_msg.lower()).strip()
        effective_msg = stripped_msg if stripped_msg else msg
        effective_low = stripped_low if stripped_low else low
        if payload.attachment:
            fname_low = payload.attachment.filename.lower()
            low_with_file = f"{effective_low} {fname_low}"
        else:
            low_with_file = effective_low

        # State-aware refinement: preserve manual edits when tweaking budget or timeline
        week_match = re.search(r"(\d+)\s*week", low)
        day_match = re.search(r"(\d+)\s*day", low)
        new_discipline_requested = any(
            k in low for k in ["add ", "also add", "include ", "new job", "website", "video", "translation", "logo", "marketing", "ads"]
        )
        if payload.current_tracks and (budget_hint or week_match or day_match) and not new_discipline_requested:
            patched_tracks: list[dict] = []
            target_weeks = int(week_match.group(1)) if week_match else (1 if day_match else None)
            for idx, ct in enumerate(payload.current_tracks):
                b_min = ct.budget_min
                b_max = ct.budget_max
                if budget_hint and (len(payload.current_tracks) == 1 or idx == 0):
                    b_min = max(10.0, round(budget_hint * 0.8, 0))
                    b_max = round(budget_hint, 0)
                patched_tracks.append({
                    "category": ct.category,
                    "title": ct.title,
                    "overview": ct.overview,
                    "services": ct.services or [ct.title],
                    "required_skills": ct.required_skills,
                    "deliverables": ct.deliverables,
                    "budget_min": b_min,
                    "budget_max": b_max,
                    "duration_weeks": max(1, target_weeks) if target_weeks else ct.duration_weeks,
                    "why_separate": "Preserved your existing card details with your requested update.",
                })
            ai_req = AIRequest(
                user_id=user_id,
                endpoint="/ai/chat",
                raw_input=msg,
                country=payload.country,
            )
            db.add(ai_req)
            db.flush()
            structured_patch = {
                "business_type": "Business & Work",
                "identified_problem": "Refined budget or timeline while preserving your custom job cards.",
                "business_objective": "Keep your edited scope intact and ready to publish.",
                "project_title": patched_tracks[0]["title"],
                "project_overview": patched_tracks[0]["overview"],
                "recommended_services": [{"service": s, "reason": "Preserved from your brief"} for s in patched_tracks[0]["services"]],
                "required_skills": patched_tracks[0]["required_skills"],
                "suggested_deliverables": patched_tracks[0]["deliverables"],
                "missing_information": [],
                "project_ready": True,
                "duration_min": min(t["duration_weeks"] for t in patched_tracks),
                "duration_max": max(t["duration_weeks"] for t in patched_tracks),
                "custom_tracks": patched_tracks,
            }
            db.add(AIResponse(ai_request_id=ai_req.id, structured_output=structured_patch, latency_ms=int((time.perf_counter() - started) * 1000)))
            db.commit()
            brief = AIClientService._build_output_from_structured(
                ai_req_id=ai_req.id,
                raw_input=msg,
                structured=structured_patch,
                country=payload.country,
                currency=payload.currency,
                user_budget=budget_hint if len(patched_tracks) == 1 else None,
            )
            return AIChatResponseOut(
                reply="Updated your budget/timeline while keeping your existing card titles and edits intact. Ready to publish whenever you are!",
                intent="refinement",
                suggested_replies=["Add another deliverable", "How does Paystack escrow work?", "Adjust timeline"],
                brief=brief,
                ai_provider="smart_engine",
                model_used=None,
            )

        if payload.attachment and not AIClientService._has_work_signal(effective_low):
            effective_low = low_with_file
            low = low_with_file
        prior_user_msgs = [
            m.content.strip()
            for m in payload.history
            if m.role == "user" and m.content.strip()
        ]
        substantive_prior = [
            AIClientService._strip_conversational_prefix(t) or t
            for t in prior_user_msgs
            if not AIClientService._is_greeting_text(t.lower())
            and not AIClientService._is_ack_text(t.lower())
            and not (
                AIClientService._extract_intro_name(t)
                and not AIClientService._has_work_signal(
                    AIClientService._strip_conversational_prefix(t).lower()
                )
            )
        ]

        # Greeting or personal introduction (never create a job card from someone's name!)
        if AIClientService._is_greeting_text(low) or (
            intro_name and not AIClientService._has_work_signal(stripped_low)
        ):
            greeting_lead = f"Nice to meet you, {intro_name}! " if intro_name else "Hi! "
            return AIChatResponseOut(
                reply=(
                    f"{greeting_lead}I am Proof2Pay's Business and Work Consultant. "
                    "Tell me what you want to get done or what your business needs, "
                    "and I will help you turn it into a clear, ready-to-post job."
                ),
                intent="greeting",
                suggested_replies=[
                    "I need a specific task done (flyer, video, writing, fix)",
                    "I want to grow an offline business",
                    "I am launching something new",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        # Platform help
        platform_keywords = [
            "how does", "how do i post", "how it works", "escrow", "paystack",
            "how to pay", "payment safe", "is it safe", "platform fee",
            "how much fee", "what fee", "proof of work", "why split",
            "split job", "how do you split", "is it free", "trust",
        ]
        if any(k in low for k in platform_keywords) and not any(
            k in low for k in ["i run ", "i own ", "we run ", "we sell ", "i want a ", "i need a ", "need someone"]
        ):
            return AIChatResponseOut(
                reply=(
                    "Here is how Proof2Pay works: describe any task or business goal in plain words. "
                    "Small tasks stay focused as a single job card with realistic pricing, while multi-skill goals are split into separate specialist jobs "
                    "(for example, graphic design separate from web development). You fund milestones via Paystack escrow and release payment only after approving the work."
                ),
                intent="platform_help",
                suggested_replies=[
                    "Help me scope a job now",
                    "I need a campaign flyer",
                    "I want to grow my business",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        has_work = AIClientService._has_work_signal(effective_low)

        # Vague business/help request without a specific deliverable yet (consult first!)
        if AIClientService._is_vague_business_help(effective_low) and not payload.attachment:
            lead = f"Nice to meet you, {intro_name}! " if intro_name else ""
            return AIChatResponseOut(
                reply=(
                    f"{lead}I would be glad to help you post the right job. Two quick questions so I scope it accurately:\n"
                    "1. What kind of business or project are you working on?\n"
                    "2. What outcome do you want to post for first: branding/flyers, a website or app, marketing, video/photo, or operations?"
                ),
                intent="discovery",
                suggested_replies=[
                    "Branding, logo, or promotional flyers",
                    "A website, online store, or app",
                    "Social media marketing and more customers",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        # Off-topic with warm, clear boundary
        if AIClientService._is_off_topic_chatter(low) and not has_work:
            return AIChatResponseOut(
                reply=(
                    "Oh, that sounds fun, though I can't go further with that one here. "
                    "Since I'm built as Proof2Pay's work and business assistant, my focus is strictly helping you plan jobs, "
                    "hire the right specialists, or grow a business. Whenever you have a task or business need in mind, come back with it and I will help you structure it!"
                ),
                intent="off_topic",
                suggested_replies=[
                    "Plan a quick task (flyer, video, writing)",
                    "Help me plan a business project",
                    "Ask me questions to figure out what I need",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        # Short acknowledgement
        if AIClientService._is_ack_text(low) and not has_work:
            return AIChatResponseOut(
                reply=(
                    "Got it! Edit the job card(s) on the left anytime, tick the services you want below, or tell me what you would like to add or adjust."
                    if payload.current_analysis_id
                    else "Sounds good! Tell me what job, task, or business goal you are working on whenever you are ready."
                ),
                intent="off_topic",
                suggested_replies=(
                    ["Also add social media promotion", "Lower the budget range", "How does Paystack escrow work?"]
                    if payload.current_analysis_id
                    else ["I need a specific task done", "I want to grow my business", "Ask me questions to figure out what I need"]
                ),
                brief=None,
                ai_provider="smart_engine",
            )

        # Business / work advice questions (do not force a brief!)
        explicit_order_intent = any(
            k in low for k in ["i need ", "i want ", "need someone", "hire ", "build me", "make me", "design me", "create me"]
        )
        if has_work and AIClientService._is_advice_question(low) and not explicit_order_intent:
            return AIChatResponseOut(
                reply=AIClientService._build_business_advice(low),
                intent="business_advice",
                suggested_replies=[
                    "Turn this into a job brief",
                    "I need a campaign flyer",
                    "How does Paystack escrow work?",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        # Discovery / unsure
        discovery_keywords = [
            "not sure", "don't know", "dont know", "unsure", "guide me",
            "ask me", "where do i start", "what can you do", "help me think",
            "give me ideas", "no idea", "what do i need", "confus",
        ]
        if any(k in low for k in discovery_keywords) and not explicit_order_intent:
            return AIChatResponseOut(
                reply=(
                    "Happy to help narrow it down! Two quick questions:\n"
                    "1. Is this a single deliverable (like a flyer, video edit, logo, or translation), or a bigger business goal?\n"
                    "2. What outcome do you want most right now: more awareness, more sales, looking professional, or saving time?"
                ),
                intent="discovery",
                suggested_replies=[
                    "A single quick task (flyer, logo, video, writing)",
                    "We need more customers and visibility",
                    "We want to organize orders, stock, or records",
                ],
                brief=None,
                ai_provider="smart_engine",
            )

        # Refinement of an active brief
        has_active_brief = bool(payload.current_analysis_id)
        refinement_keywords = [
            "add ", "also ", "include", "remove", "skip", "change", "update",
            "budget", "cheaper", "smaller", "lower", "higher", "faster",
            "week", "timeline", "adjust", "more ", "less ", "without",
        ]
        is_refinement = (has_active_brief or len(substantive_prior) >= 1) and (
            any(k in low for k in refinement_keywords) or (has_active_brief and has_work)
        )

        if is_refinement:
            base_text = ""
            if payload.current_analysis_id:
                existing = db.get(AIRequest, payload.current_analysis_id)
                if existing and existing.raw_input:
                    base_text = existing.raw_input
            if not base_text and substantive_prior:
                base_text = " ".join(substantive_prior[-3:])
            combined = f"{base_text}\nFollow-up update: {msg}".strip()
            if len(combined) < 8:
                combined = f"Work request update: {combined}"

            brief = await AIClientService.analyze_and_generate_project(
                payload=BusinessRequestIn(
                    description=combined,
                    country=payload.country,
                    currency=payload.currency,
                    user_budget=budget_hint,
                ),
                db=db,
                user_id=user_id,
            )
            track_count = len(brief.project_tracks)
            track_names = ", ".join(t.title for t in brief.project_tracks[:3])
            budget_note = (
                f" I also factored in your budget target of {brief.budget_estimate.currency} {int(budget_hint)}."
                if budget_hint
                else ""
            )
            return AIChatResponseOut(
                reply=(
                    f"Updated! Your plan now has {track_count} focused job card(s) ({track_names}).{budget_note} "
                    "Edit any title or budget directly on the cards, tick what you want below, or keep chatting to adjust."
                ),
                intent="refinement",
                suggested_replies=[
                    "Also add social media promotion",
                    "Keep this lean for a smaller budget",
                    "How does milestone escrow work?",
                ],
                brief=brief,
                ai_provider="smart_engine",
            )

        # Focused task or multi-discipline business pitch
        if has_work:
            context_parts = [p for p in substantive_prior[-2:] if p != effective_msg and p != msg]
            combined = " ".join(context_parts + [effective_msg]).strip()
            if len(combined) < 8:
                combined = f"Work request: {combined}"

            brief = await AIClientService.analyze_and_generate_project(
                payload=BusinessRequestIn(
                    description=combined,
                    country=payload.country,
                    currency=payload.currency,
                    user_budget=budget_hint,
                ),
                db=db,
                user_id=user_id,
            )
            name_lead = f"Nice to meet you, {intro_name}! " if intro_name else "Got it! "
            track_count = len(brief.project_tracks)
            if track_count == 1:
                t = brief.project_tracks[0]
                reply = (
                    f"{name_lead}I scoped this as one focused job: **{t.title}** "
                    f"({t.category}, estimated {brief.budget_estimate.currency} {int(t.budget_min)} to {int(t.budget_max)}, ~{t.duration_weeks} week{'s' if t.duration_weeks > 1 else ''}). "
                    "You can edit the title or budget on the left card, answer the optional quick questions below to tighten the brief, or tell me here if you want to add anything else (like social media sizes or ads)."
                )
                suggestions = [
                    "Also add social media posts to promote it",
                    "Keep the budget smaller",
                    "How does Paystack escrow work?",
                ]
            else:
                track_names = ", ".join(t.category for t in brief.project_tracks)
                reply = (
                    f"{name_lead}Because this spans multiple skills, I split it into {track_count} separate specialist jobs "
                    f"({track_names}) in the left panel so each specialist focuses on their own craft. "
                    "Review or edit each card's title and budget, or tell me here if you want to add or skip anything."
                )
                suggestions = [
                    "Keep this focused for a smaller budget",
                    "Also add video reels or photography",
                    "Explain how milestone escrow works",
                ]
            return AIChatResponseOut(
                reply=reply,
                intent="project_brief",
                suggested_replies=suggestions,
                brief=brief,
                ai_provider="smart_engine",
            )

        # Unrelated / non-work input fallback (polite boundary!)
        return AIChatResponseOut(
            reply=(
                "Oh, I see what you mean, though I can't go much further on that topic. "
                "Because I am Proof2Pay's work and business assistant, I am built specifically to help you scope jobs, find the right specialists, and grow a business or project. "
                "If you have a work task, creative brief, or business idea in mind, share it and I will help you structure it!"
            ),
            intent="off_topic",
            suggested_replies=[
                "I need a specific task done (flyer, video, writing)",
                "I want to grow a business",
                "Ask me questions to figure out what I need",
            ],
            brief=None,
            ai_provider="smart_engine",
        )

    @staticmethod
    async def analyze_and_generate_project(
        payload: BusinessRequestIn,
        db: Session,
        user_id: str | None = None,
    ) -> GeneratedProjectOut:
        settings = get_settings()
        started = time.perf_counter()

        ai_req = AIRequest(
            user_id=user_id,
            endpoint="/ai/generate-project",
            raw_input=payload.description,
            country=payload.country,
        )
        db.add(ai_req)
        db.flush()

        structured, _provider = await AIClientService._try_live_llm_json(
            AIClientService._one_shot_llm_prompt(payload)
        )

        if structured is None and not settings.ai_use_mock_fallback:
            try:
                async with httpx.AsyncClient(timeout=settings.ai_service_timeout_seconds) as client:
                    resp = await client.post(
                        f"{settings.ai_service_url}/generate-project",
                        json=payload.model_dump(),
                    )
                    resp.raise_for_status()
                    structured = resp.json()
            except Exception:
                structured = None

        if structured is None:
            structured = AIClientService._smart_structured_analysis(payload)

        latency_ms = int((time.perf_counter() - started) * 1000)
        db.add(
            AIResponse(
                ai_request_id=ai_req.id,
                structured_output=structured,
                latency_ms=latency_ms,
            )
        )
        db.commit()

        return AIClientService._build_output_from_structured(
            ai_req_id=ai_req.id,
            raw_input=payload.description,
            structured=structured,
            country=payload.country,
            currency=payload.currency,
            user_budget=payload.user_budget,
        )

    @staticmethod
    def _build_project_tracks(
        *,
        recommended_services: list[dict[str, str]],
        business_type: str,
        country: str,
        currency: str,
    ) -> list[ProjectTrackOut]:
        """Fallback grouper when no custom_tracks are supplied."""
        buckets: dict[str, dict] = {
            "Graphic Design & Creative": {
                "title": f"{business_type} Graphic Design & Visuals",
                "overview": "Create clean, print- and digital-ready visual assets matched to your brief.",
                "skills": ["Graphic Design", "Adobe Illustrator", "Canva", "Typography"],
                "deliverables": ["High-res PNG/JPG exports", "Print-ready PDF", "Editable source files"],
                "weeks": 1,
                "why": "Dedicated to a Graphic Designer so the visuals stay crisp and cohesive.",
                "services": [],
            },
            "Writing & Communication": {
                "title": f"{business_type} Writing & Communication",
                "overview": "Clear, accurate written content, proposals, or translations tailored to your audience.",
                "skills": ["Copywriting", "Editing", "Research"],
                "deliverables": ["Clean final document", "1 round of revisions"],
                "weeks": 1,
                "why": "Dedicated to a Writer or Translator focused on accuracy and clarity.",
                "services": [],
            },
            "Technology & Software": {
                "title": f"{business_type} Website & Software Build",
                "overview": "Build a fast mobile-friendly website, landing page, or digital workflow.",
                "skills": ["React", "Responsive Web Design", "API Integration"],
                "deliverables": ["Live tested build", "Handover notes"],
                "weeks": 3,
                "why": "Dedicated to a Developer without mixing in graphic design tasks.",
                "services": [],
            },
            "Digital Marketing": {
                "title": f"{business_type} Marketing & Customer Growth",
                "overview": "Launch targeted promotion, social content, and paid ads to reach buyers.",
                "skills": ["Digital Marketing", "Social Media Strategy", "Copywriting"],
                "deliverables": ["Content or campaign plan", "Ad creatives & captions"],
                "weeks": 3,
                "why": "Dedicated to a Marketer focused on visibility and conversions.",
                "services": [],
            },
            "Business & Professional": {
                "title": f"{business_type} Operations & Finance Setup",
                "overview": "Organize bookkeeping, spreadsheets, research, or daily admin workflows.",
                "skills": ["Bookkeeping", "Excel", "Operations"],
                "deliverables": ["Clean tracker or report", "Usage guide"],
                "weeks": 2,
                "why": "Dedicated to a Business Operations or Finance specialist.",
                "services": [],
            },
        }

        for item in recommended_services:
            name = item.get("service", "")
            low = name.lower()
            if any(k in low for k in ["flyer", "poster", "banner", "brand", "logo", "design", "photo", "video", "signage", "packaging", "pitch deck", "3d", "audio", "animation"]):
                buckets["Graphic Design & Creative"]["services"].append(name)
            elif any(k in low for k in ["writ", "translat", "transcrib", "proposal", "cv", "copy", "content", "script"]):
                buckets["Writing & Communication"]["services"].append(name)
            elif any(k in low for k in ["website", "web", "software", "app", "inventory", "tracker", "system", "landing page", "bug", "bot", "database"]):
                buckets["Technology & Software"]["services"].append(name)
            elif any(k in low for k in ["marketing", "social", "campaign", "growth", "ad", "seo"]):
                buckets["Digital Marketing"]["services"].append(name)
            else:
                buckets["Business & Professional"]["services"].append(name)

        tracks: list[ProjectTrackOut] = []
        for idx, (category, meta) in enumerate(buckets.items(), start=1):
            if not meta["services"]:
                continue
            est = PricingIntelligenceService.estimate_budget(
                services=meta["services"],
                country=country,
                currency=currency,
                user_budget=None,
                has_missing_info=False,
            )
            tracks.append(
                ProjectTrackOut(
                    track_id=f"track-{idx}",
                    category=category,
                    title=meta["title"],
                    overview=meta["overview"],
                    services=meta["services"],
                    required_skills=meta["skills"],
                    deliverables=meta["deliverables"],
                    budget_min=float(est.minimum or 50),
                    budget_max=float(est.maximum or 150),
                    duration_weeks=meta["weeks"],
                    why_separate=meta["why"],
                )
            )
        return tracks

    @staticmethod
    def _smart_structured_analysis(payload: BusinessRequestIn) -> dict:
        """Granular work-type matcher covering single tasks and multi-discipline business goals."""
        raw = payload.description.strip()
        text = raw.lower()
        industry, subject = AIClientService._detect_industry(text)

        tracks: list[dict] = []
        services: list[dict[str, str]] = []
        skills: list[str] = []
        deliverables: list[str] = []
        questions: list[str] = []

        def add_track(
            *,
            category: str,
            title: str,
            overview: str,
            svc_list: list[tuple[str, str]],
            skill_list: list[str],
            deliv_list: list[str],
            b_min: float,
            b_max: float,
            weeks: int,
            why: str,
            q_list: list[str] | None = None,
        ) -> None:
            for svc_name, reason in svc_list:
                if all(s["service"] != svc_name for s in services):
                    services.append({"service": svc_name, "reason": reason})
            for sk in skill_list:
                if sk not in skills:
                    skills.append(sk)
            for dv in deliv_list:
                if dv not in deliverables:
                    deliverables.append(dv)
            if q_list:
                for q in q_list:
                    if q not in questions:
                        questions.append(q)
            tracks.append({
                "category": category,
                "title": title,
                "overview": overview,
                "services": [s[0] for s in svc_list],
                "required_skills": skill_list,
                "deliverables": deliv_list,
                "budget_min": b_min,
                "budget_max": b_max,
                "duration_weeks": weeks,
                "why_separate": why,
            })

        # Specific task detectors (checked independently so single tasks stay tight & proportional)
        has_flyer = any(k in text for k in ["flyer", "campaign flyer", "poster", "handbill", "banner", "brochure", "leaflet", "invitation", "rollup", "roll-up", "billboard"])
        has_full_brand = any(k in text for k in ["rebrand", "brand identity", "brand refresh", "brand guide", "brand guidelines", "packaging", "signage", "better branding", "branding"])
        has_logo = "logo" in text and not has_full_brand
        has_pitch_deck = any(k in text for k in ["pitch deck", "presentation", "slides", "powerpoint", "company profile"])
        has_ui_ux = any(k in text for k in ["ui/ux", "figma", "wireframe", "prototype", "app design"])
        has_cad_3d = any(k in text for k in ["3d", "cad", "render", "floor plan", "architecture", "interior design", "tech pack"])
        has_video = any(k in text for k in ["video", "reel", "animation", "motion graphic", "explainer", "youtube", "voiceover", "podcast", "jingle", "commercial"])
        has_photo = any(k in text for k in ["photo", "photography", "photoshoot", "lookbook", "model", "modeling"])
        has_translation = any(k in text for k in ["translate", "translation", "transcribe", "transcription", "subtitles"])
        has_writing = any(k in text for k in ["business plan", "grant", "proposal", "copywriting", "article", "blog", "content writing", "script", "proofread", "ebook", "cv", "resume"])
        has_landing = "landing page" in text or "one page site" in text
        has_website = any(k in text for k in ["website", "online store", "ecommerce", "e-commerce", "shop online", "order online", "portal", "web app"]) and not has_landing
        has_bug_fix = any(k in text for k in ["bug", "fix my site", "fix website", "broken", "speed up", "seo", "migrate"])
        has_software = any(k in text for k in ["mobile app", "android", "ios", "pos", "inventory", "booking system", "dashboard", "software", "crm", "whatsapp bot", "chatbot", "tracking system", "automate"])
        has_marketing = any(k in text for k in ["social media", "instagram", "tiktok", "facebook ads", "google ads", "digital marketing", "paid ads", "ad campaign", "more customers", "lead generation", "promote my"])
        has_finance = any(k in text for k in ["bookkeeping", "accounting", "tax", "payroll", "excel", "spreadsheet", "power bi", "data analysis", "financial model"])
        has_admin = any(k in text for k in ["virtual assistant", "data entry", "market research", "customer support"])

        if has_flyer:
            if "political" in text or "election" in text or "rally" in text:
                f_title = "Campaign Flyer & Poster Design"
                f_desc = "Design an eye-catching, high-contrast campaign flyer optimized for WhatsApp sharing, social media, and print distribution."
            elif "event" in text or "concert" in text or "conference" in text or "summit" in text or "festival" in text:
                f_title = "Event Flyer & Poster Design"
                f_desc = "Design a clear, engaging event flyer featuring headline, date/time/venue details, speaker or highlight imagery, and a strong call to action."
            elif "campaign" in text:
                f_title = "Campaign Flyer Design"
                f_desc = "Design a crisp, high-impact campaign flyer tailored to your target audience with print-ready and social-media formats."
            else:
                f_title = "Promotional Flyer & Poster Design"
                f_desc = "Design a professional promotional flyer that communicates your offer clearly and drives immediate customer action."
            add_track(
                category="Graphic Design & Creative",
                title=f_title,
                overview=f_desc,
                svc_list=[
                    ("Campaign Flyer Design", "Create the core flyer artwork with clear hierarchy and strong visual impact"),
                    ("Print & Social Media Size Adaptations", "Export versions sized cleanly for WhatsApp, Instagram, and print"),
                ],
                skill_list=["Graphic Design", "Flyer Design", "Adobe Photoshop", "Canva", "Typography"],
                deliv_list=[
                    "High-resolution flyer (JPG/PNG) ready for WhatsApp & social media",
                    "Print-ready CMYK PDF (300 DPI)",
                    "Editable source file (Canva/PSD/AI) + 2 revision rounds",
                ],
                b_min=25.0,
                b_max=80.0,
                weeks=1,
                why="Focused Graphic Design task so a flyer designer can deliver fast without bundling unnecessary work.",
                q_list=[
                    "What exact text, date, venue, or call-to-action should appear on the flyer?",
                    "Will you share it mostly on WhatsApp/social media, print it, or both?",
                    "Do you already have photos, a logo, or brand colors to include?",
                ],
            )

        if has_logo:
            add_track(
                category="Graphic Design & Creative",
                title="Logo Design & File Kit",
                overview="Design a clean, versatile logo that works clearly on social media profiles, websites, and print.",
                svc_list=[("Logo Design", "Create a memorable primary logo with light and dark variations")],
                skill_list=["Logo Design", "Adobe Illustrator", "Vector Graphics"],
                deliv_list=["2 to 3 initial concepts", "Final SVG, PNG, and PDF logo files", "Light & dark versions"],
                b_min=40.0,
                b_max=120.0,
                weeks=1,
                why="Focused logo task so you get clean vector files quickly.",
                q_list=["What name or tagline should appear in the logo?", "Do you prefer a minimal text style, icon mark, or both?"],
            )

        if has_full_brand:
            b_services = [("Brand Identity Design", f"Create a cohesive, memorable visual identity for {subject}")]
            b_deliv = ["Logo suite, color palette & typography guide", "Brand asset kit for social & print"]
            b_skills = ["Brand Identity", "Logo Design", "Graphic Design", "Typography"]
            b_min, b_max = 120.0, 280.0
            if industry == "Fuel & Energy Retail":
                b_services.append(("Signage & Environmental Graphics", "Refresh forecourt canopy, fuel pump, and roadside signage"))
                b_deliv.append("Canopy, pump & attendant uniform mockups")
                b_skills.append("Signage & Print Design")
                b_min, b_max = 180.0, 420.0
            add_track(
                category="Graphic Design & Creative",
                title="Gas Station Rebrand, Signage & Visual Identity" if industry == "Fuel & Energy Retail" else f"{industry} Brand Identity & Visual Refresh",
                overview=f"End-to-end visual identity refresh for {subject} covering logo, colors, typography, and key customer-facing assets.",
                svc_list=b_services,
                skill_list=b_skills,
                deliv_list=b_deliv,
                b_min=b_min,
                b_max=b_max,
                weeks=2,
                why="Dedicated to a Brand Designer so all visual assets share one consistent standard.",
                q_list=["Do you have existing colors or a logo to keep, or are we starting fresh?"],
            )

        if has_pitch_deck:
            add_track(
                category="Graphic Design & Creative",
                title="Pitch Deck & Presentation Design",
                overview="Design a sharp, investor- or client-ready presentation deck with clear visual storytelling.",
                svc_list=[("Pitch Deck & Presentation Design", "Structure and polish slides so your message lands cleanly")],
                skill_list=["Presentation Design", "PowerPoint", "Figma", "Data Visualization"],
                deliv_list=["Designed 10 to 15 slide deck (PPTX/Canva + PDF)", "Custom icons and clean charts"],
                b_min=60.0,
                b_max=180.0,
                weeks=1,
                why="Dedicated to a Presentation Designer for crisp visual flow.",
                q_list=["Roughly how many slides do you need, and do you have a draft outline?"],
            )

        if has_ui_ux:
            add_track(
                category="Graphic Design & Creative",
                title="UI/UX Design & Interactive Prototype",
                overview="Design clean user screens, navigation flows, and a clickable Figma prototype before coding begins.",
                svc_list=[("UI/UX Design", "Design intuitive mobile or web screens in Figma")],
                skill_list=["UI/UX Design", "Figma", "Wireframing", "Prototyping"],
                deliv_list=["Clickable Figma prototype", "Developer-ready component specs"],
                b_min=100.0,
                b_max=280.0,
                weeks=2,
                why="Separate UI/UX stage ensures developers build exactly what users love.",
                q_list=["How many core screens or user flows need to be designed?"],
            )

        if has_cad_3d:
            add_track(
                category="Graphic Design & Creative",
                title="3D Rendering & CAD Design",
                overview="Produce accurate 3D visuals, technical drawings, or architectural plans matched to your specifications.",
                svc_list=[("3D & Architectural Rendering", "Build realistic models or technical layouts ready for review")],
                skill_list=["3D Modeling", "CAD", "Blender", "Architectural Rendering"],
                deliv_list=["High-resolution rendered views", "Source CAD/3D project file"],
                b_min=100.0,
                b_max=320.0,
                weeks=2,
                why="Dedicated to a 3D/CAD specialist.",
                q_list=["Do you have measurements, sketches, or reference photos to work from?"],
            )

        if has_video:
            add_track(
                category="Graphic Design & Creative",
                title="Video Editing & Motion Content",
                overview="Cut, pace, caption, and polish engaging video content tailored for social media, ads, or presentations.",
                svc_list=[("Video Editing & Reels", "Transform raw clips into polished, high-retention video")],
                skill_list=["Video Editing", "Motion Graphics", "Captions", "Color Grading"],
                deliv_list=["Final edited HD/4K MP4 exports", "Vertical (9:16) & landscape versions as needed"],
                b_min=50.0,
                b_max=180.0,
                weeks=1,
                why="Focused Video Editor task for crisp pacing, sound, and captions.",
                q_list=["How long should the final video be, and do you already have raw footage?"],
            )

        if has_photo:
            add_track(
                category="Graphic Design & Creative",
                title="Photography & Visual Shoot",
                overview="Capture and retouch natural, high-resolution photos for your products, team, or event.",
                svc_list=[("Product Photography", "Shoot and edit crisp visuals ready for web and print")],
                skill_list=["Photography", "Photo Retouching", "Lighting", "Lightroom"],
                deliv_list=["15 to 25 edited high-resolution photos", "Web-optimized versions"],
                b_min=70.0,
                b_max=220.0,
                weeks=1,
                why="Dedicated to a Photographer or Visual Creative.",
                q_list=["Where is the shoot location and how many products or hours are needed?"],
            )

        if has_translation:
            add_track(
                category="Writing & Communication",
                title="Translation & Transcription Project",
                overview="Deliver accurate, natural translation or transcription that preserves tone and industry terminology.",
                svc_list=[("Translation & Transcription", "Accurate language conversion with careful proofreading")],
                skill_list=["Translation", "Proofreading", "Localization", "Transcription"],
                deliv_list=["Fully translated or transcribed editable document", "Proofread quality check"],
                b_min=30.0,
                b_max=110.0,
                weeks=1,
                why="Focused language task dedicated to a fluent specialist.",
                q_list=["Which language pair is needed, and roughly how many pages or minutes?"],
            )

        if has_writing:
            w_title = "Business Plan & Proposal Writing" if any(k in text for k in ["business plan", "grant", "proposal"]) else "CV & Profile Writing" if any(k in text for k in ["cv", "resume"]) else "Copywriting & Content Writing"
            w_svc = w_title
            w_min, w_max = (80.0, 240.0) if "Proposal" in w_title else (25.0, 75.0) if "CV" in w_title else (35.0, 140.0)
            add_track(
                category="Writing & Communication",
                title=w_title,
                overview="Produce clear, persuasive, well-structured writing tailored to your target reader and objective.",
                svc_list=[(w_svc, "Craft polished, audience-ready written documents")],
                skill_list=["Copywriting", "Editing", "Research", "Business Writing"],
                deliv_list=["Editable final draft (DOCX/Google Doc)", "Proofread PDF + 1 revision round"],
                b_min=w_min,
                b_max=w_max,
                weeks=1,
                why="Dedicated to a Writer or Editor so messaging reads sharply.",
                q_list=["Who is the target reader and what length or deadline are you aiming for?"],
            )

        if has_landing:
            add_track(
                category="Technology & Software",
                title="Landing Page Design & Build",
                overview="Build a fast, mobile-first single landing page designed to turn visitors into inquiries or sign-ups.",
                svc_list=[("Landing Page Development", "Responsive single-page build with clear call to action")],
                skill_list=["React", "Tailwind CSS", "Responsive Web Design", "SEO"],
                deliv_list=["Live mobile-friendly landing page", "WhatsApp / form lead capture"],
                b_min=100.0,
                b_max=260.0,
                weeks=1,
                why="Fast, focused web task without paying for a large multi-page site.",
                q_list=["Do you already have a domain name and copy ready?"],
            )

        if has_website:
            add_track(
                category="Technology & Software",
                title=f"{industry} Website & Online Ordering Build" if "order" in text or "store" in text or "ecommerce" in text else f"{industry} Website Development",
                overview=f"Build a fast, mobile-friendly website where customers can discover {subject} and reach or order from you easily.",
                svc_list=[("E-commerce Development" if ("store" in text or "ecommerce" in text or "order" in text) else "Website Development", f"Give {subject} a fast, mobile-first online home")],
                skill_list=["React", "Responsive Web Design", "UI/UX Design", "Paystack"],
                deliv_list=["Mobile-first live website", "WhatsApp or Paystack inquiry/order flow", "Handover guide"],
                b_min=200.0,
                b_max=480.0,
                weeks=3,
                why="Dedicated to a Web Developer without mixing in branding or marketing tasks.",
                q_list=["Do you already own a domain name or hosting?", "Do customers need online payment or just WhatsApp inquiries?"],
            )

        if has_bug_fix:
            add_track(
                category="Technology & Software",
                title="Website Fix, Performance & SEO",
                overview="Diagnose and fix technical bugs, improve mobile load speed, or tighten on-page SEO.",
                svc_list=[("Website Bug Fix & Maintenance", "Resolve live issues cleanly with testing")],
                skill_list=["Debugging", "Web Performance", "SEO", "HTML/CSS/JS"],
                deliv_list=["Resolved bugs verified on mobile & desktop", "Summary of fixes applied"],
                b_min=40.0,
                b_max=140.0,
                weeks=1,
                why="Focused technical fix so you pay only for the repair.",
                q_list=["What is the website URL and the main issue you noticed?"],
            )

        if has_software:
            s_title = "WhatsApp Bot & Workflow Automation" if ("whatsapp bot" in text or "chatbot" in text) else f"{industry} Custom Software & Operations System"
            s_svc = "WhatsApp Bot & Automation" if ("whatsapp bot" in text or "chatbot" in text) else "Web & Software Development"
            s_min, s_max = (90.0, 260.0) if "Bot" in s_title else (220.0, 600.0)
            add_track(
                category="Technology & Software",
                title=s_title,
                overview=f"Build a practical digital system or automation workflow tailored to daily operations for {subject}.",
                svc_list=[(s_svc, "Automate manual steps and keep operational records organized")],
                skill_list=["Full-Stack Development", "Database Design", "API Integration"],
                deliv_list=["Working tested application or bot", "Admin walkthrough & handover"],
                b_min=s_min,
                b_max=s_max,
                weeks=4 if s_min >= 200 else 2,
                why="Dedicated to a Software Engineer focused strictly on build reliability.",
                q_list=["How many staff members or daily requests will this system handle?"],
            )

        if has_marketing:
            add_track(
                category="Digital Marketing",
                title=f"{industry} Social Media & Customer Growth",
                overview=f"Attract steady inquiries and repeat customers for {subject} with focused content and promotions.",
                svc_list=[("Social Media Management" if "social" in text or "instagram" in text or "tiktok" in text else "Digital Marketing", f"Grow visibility and consistent buyer inquiries for {subject}")],
                skill_list=["Digital Marketing", "Social Media Strategy", "Copywriting", "Paid Ads"],
                deliv_list=["30-day promotional plan & content calendar", "Campaign captions & ad setup", "Weekly performance summary"],
                b_min=80.0,
                b_max=260.0,
                weeks=3,
                why="Dedicated to a Digital Marketer focused strictly on reach and sales.",
                q_list=["Which platforms do your customers use most (WhatsApp, Instagram, TikTok, Facebook)?"],
            )

        if has_finance:
            add_track(
                category="Business & Professional",
                title="Bookkeeping, Data & Financial Setup",
                overview="Organize sales, expenses, stock, or analytics into clean, reliable spreadsheets or dashboards.",
                svc_list=[("Data Analysis" if any(k in text for k in ["data", "power bi", "analytics"]) else "Bookkeeping & Accounting Setup", "Bring clear visibility to numbers and daily records")],
                skill_list=["Bookkeeping", "Excel", "Data Analysis", "Financial Reporting"],
                deliv_list=["Clean automated workbook or dashboard", "Short handover guide"],
                b_min=60.0,
                b_max=220.0,
                weeks=2,
                why="Dedicated to a Finance or Data specialist.",
                q_list=["Roughly how many monthly records or spreadsheets need to be organized?"],
            )

        if has_admin:
            add_track(
                category="Business & Professional",
                title="Virtual Assistance & Research Support",
                overview="Handle structured data entry, market research, scheduling, or customer support reliably.",
                svc_list=[("Virtual Assistance & Data Entry", "Save time on recurring admin and research work")],
                skill_list=["Virtual Assistance", "Data Entry", "Market Research", "Communication"],
                deliv_list=["Completed organized sheets or research summary", "Status check-ins"],
                b_min=40.0,
                b_max=140.0,
                weeks=1,
                why="Dedicated to an organized Operations Assistant.",
                q_list=["How many hours or records do you expect this task to take?"],
            )

        # Only trigger broad business modernization bundle when NO specific deliverable matched
        is_broad_modernize = any(k in text for k in [
            "grow", "growing", "locally", "local", "normal way", "offline",
            "modern", "modernize", "digitize", "stuck", "struggling", "more buyers",
            "launching a new venture", "from scratch",
        ])
        if not tracks and is_broad_modernize:
            add_track(
                category="Graphic Design & Creative",
                title=f"{industry} Logo & Promotional Flyers",
                overview=f"Give {subject} a trustworthy visual identity and ready-to-share promotional flyers.",
                svc_list=[("Logo Design", "Create a modern, memorable logo"), ("Campaign Flyer Design", "Design promotional flyers for WhatsApp and print")],
                skill_list=["Brand Identity", "Logo Design", "Flyer Design", "Canva"],
                deliv_list=["Logo kit", "3 to 5 promotional flyers"],
                b_min=70.0,
                b_max=180.0,
                weeks=2,
                why="Dedicated to a Graphic Designer.",
            )
            add_track(
                category="Technology & Software",
                title=f"{industry} Mobile Website & Ordering Flow",
                overview=f"Make it easy for new customers to find {subject} online and message or order quickly.",
                svc_list=[("Landing Page Development", "Fast mobile-first page with WhatsApp ordering")],
                skill_list=["Responsive Web Design", "React", "WhatsApp Integration"],
                deliv_list=["Mobile-friendly live page", "WhatsApp/order flow"],
                b_min=100.0,
                b_max=260.0,
                weeks=2,
                why="Dedicated to a Web Developer.",
            )
            add_track(
                category="Digital Marketing",
                title=f"{industry} Customer Visibility Campaign",
                overview="Plan consistent posts and promotions that turn local awareness into steady inquiries.",
                svc_list=[("Social Media Management", "Consistent content and local audience growth")],
                skill_list=["Digital Marketing", "Social Media Strategy", "Copywriting"],
                deliv_list=["30-day content calendar", "Campaign captions & post plan"],
                b_min=80.0,
                b_max=220.0,
                weeks=3,
                why="Dedicated to a Marketer.",
            )
            questions = [
                "Which of the 3 specialist tracks above do you want to start with?",
                "What budget range feels comfortable for your first step?",
            ]

        # Custom uncommon work fallback: stay strictly tied to what the user asked!
        if not tracks:
            stripped_raw = AIClientService._strip_conversational_prefix(raw)
            clean_snippet = re.sub(r"\s+", " ", stripped_raw or raw).strip()
            custom_title = AIClientService._sanitize_job_title(
                clean_snippet[:56], "Custom Business & Specialist Support"
            )
            add_track(
                category="Business & Professional",
                title=custom_title,
                overview=f"Focused specialist engagement to deliver: {clean_snippet}. Scope, format, and handover milestones can be confirmed before work starts.",
                svc_list=[("Custom Specialist Work", "Tailored directly to your described request")],
                skill_list=["Project Execution", "Communication", "Domain Expertise"],
                deliv_list=["Completed deliverable matching your brief", "1 round of review & handover"],
                b_min=60.0,
                b_max=180.0,
                weeks=1,
                why="Scoped specifically around your unique request without adding unrelated services.",
                q_list=[
                    "What exact final files or outcome do you expect at delivery?",
                    "What is your target deadline and rough budget?",
                ],
            )

        dedup_skills = list(dict.fromkeys(skills))
        dedup_deliverables = list(dict.fromkeys(deliverables))
        dedup_questions = list(dict.fromkeys(questions))[:3] or ["What is your target delivery timeline?"]

        if len(tracks) == 1:
            primary = tracks[0]
            title = primary["title"]
            overview = primary["overview"]
            problem = f"Need a reliable specialist to deliver {primary['title'].lower()} cleanly and on time."
            objective = f"Produce a polished, ready-to-use {primary['title'].lower()} that meets your exact goal."
            dur_min = primary["duration_weeks"]
            dur_max = primary["duration_weeks"]
        else:
            service_list_str = ", ".join(s["service"].lower() for s in services[:3])
            title = f"{industry} Growth & Specialist Brief"
            overview = f"Coordinated {industry.lower()} brief covering {service_list_str}, split into {len(tracks)} separate specialist jobs so each builder focuses on their craft."
            problem = f"Addressing multiple connected needs ({service_list_str}) requires matching each task to the right specialist."
            objective = f"Deliver measurable progress for {subject} through clear, independently priced specialist milestones."
            dur_min = min(t["duration_weeks"] for t in tracks)
            dur_max = max(t["duration_weeks"] for t in tracks)

        return {
            "business_type": industry,
            "identified_problem": problem,
            "business_objective": objective,
            "project_title": title,
            "project_overview": overview,
            "recommended_services": services,
            "required_skills": dedup_skills,
            "suggested_deliverables": dedup_deliverables,
            "missing_information": dedup_questions,
            "project_ready": False,
            "duration_min": dur_min,
            "duration_max": dur_max,
            "custom_tracks": tracks,
        }
