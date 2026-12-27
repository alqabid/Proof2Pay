import json
import re
import time

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.ai import AIRequest, AIResponse
from app.schemas.ai import (
    AIChatRequestIn,
    AIChatResponseOut,
    BusinessRequestIn,
    GeneratedProjectOut,
    ProjectTrackOut,
    RecommendedServiceItem,
)
from app.services.pricing_service import PricingIntelligenceService


class AIClientService:
    """Integrates with LLM APIs (Gemini/OpenAI), custom AI microservice, or smart domain analyzer."""

    @staticmethod
    def _extract_budget_hint(text: str) -> float | None:
        m = re.search(
            r"(?:(?:\$|usd|ghs|ngn|kes|zar|budget(?:\s+of|\s+is|:)?)\s*)(\d[\d,]*(?:\.\d{1,2})?)",
            text,
            re.IGNORECASE,
        )
        if not m:
            return None
        try:
            val = float(m.group(1).replace(",", ""))
            return val if val >= 20 else None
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
    def _chat_llm_prompt(payload: AIChatRequestIn) -> str:
        history_lines = "\n".join(
            f"{m.role.upper()}: {m.content}" for m in payload.history[-12:]
        )
        return (
            "You are Proof2Pay's friendly, sharp Business and Tech Specialist assistant for African founders and SMEs.\n"
            f"Market Country: {payload.country}\n"
            f"Currency: {payload.currency or 'USD'}\n"
            f"Has Active Brief: {bool(payload.current_analysis_id)}\n\n"
            "Conversation rules:\n"
            "- Speak warmly and clearly in plain everyday English (no tech jargon required).\n"
            "- Never use em-dashes in your replies.\n"
            "- If the user says hi, asks how Proof2Pay works, or is unsure where to start, respond conversationally without forcing a brief yet.\n"
            "- If the user goes off-topic (jokes, weather, random chat), respond briefly and politely, then guide them back to their business goals.\n"
            "- Prioritize helping the user turn business goals or problems into clear, scoped specialist jobs.\n"
            "- Set should_generate_brief=true whenever the user describes a real business/project need OR asks to add/change/remove services, budget, or scope on an existing brief.\n"
            "- When should_generate_brief=true, write a complete brief_prompt combining relevant prior business details with the user's new message.\n\n"
            f"History:\n{history_lines or '(none)'}\n\n"
            f"Latest USER message: {payload.message}\n\n"
            "Return ONLY valid JSON with these exact keys:\n"
            "{\n"
            '  "intent": "greeting" | "discovery" | "platform_help" | "off_topic" | "project_brief" | "refinement",\n'
            '  "reply": string,\n'
            '  "should_generate_brief": boolean,\n'
            '  "brief_prompt": string,\n'
            '  "suggested_replies": [string, string, string]\n'
            "}"
        )

    @staticmethod
    async def _call_gemini_json(prompt: str, api_key: str, model: str) -> dict:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        body = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(url, json=body)
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)

    @staticmethod
    async def _call_openai_json(prompt: str, api_key: str, model: str) -> dict:
        body = {
            "model": model,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "Output strict JSON only."},
                {"role": "user", "content": prompt},
            ],
        }
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json=body,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"]
            return json.loads(text)

    @staticmethod
    async def chat_with_consultant(
        payload: AIChatRequestIn,
        db: Session,
        user_id: str | None = None,
    ) -> AIChatResponseOut:
        settings = get_settings()
        msg = payload.message.strip()
        budget_hint = AIClientService._extract_budget_hint(msg)

        # 1. Live LLM turn if configured
        llm_data: dict | None = None
        if settings.gemini_api_key:
            try:
                llm_data = await AIClientService._call_gemini_json(
                    AIClientService._chat_llm_prompt(payload),
                    settings.gemini_api_key,
                    settings.gemini_model,
                )
            except Exception:
                llm_data = None
        elif settings.openai_api_key:
            try:
                llm_data = await AIClientService._call_openai_json(
                    AIClientService._chat_llm_prompt(payload),
                    settings.openai_api_key,
                    settings.openai_model,
                )
            except Exception:
                llm_data = None

        if isinstance(llm_data, dict) and llm_data.get("reply"):
            intent = llm_data.get("intent", "discovery")
            if intent not in {
                "greeting",
                "discovery",
                "platform_help",
                "off_topic",
                "project_brief",
                "refinement",
            }:
                intent = "discovery"
            brief: GeneratedProjectOut | None = None
            if llm_data.get("should_generate_brief"):
                brief_prompt = (llm_data.get("brief_prompt") or msg).strip()
                if len(brief_prompt) < 8:
                    brief_prompt = f"Business project request: {brief_prompt}"
                brief = await AIClientService.analyze_and_generate_project(
                    payload=BusinessRequestIn(
                        description=brief_prompt,
                        country=payload.country,
                        currency=payload.currency,
                        user_budget=budget_hint,
                    ),
                    db=db,
                    user_id=user_id,
                )
            suggestions = [
                str(s).strip()
                for s in (llm_data.get("suggested_replies") or [])
                if str(s).strip()
            ][:3]
            return AIChatResponseOut(
                reply=str(llm_data["reply"]).replace("—", ", "),
                intent=intent,
                suggested_replies=suggestions,
                brief=brief,
            )

        # 2. Smart deterministic conversational consultant (works with zero external keys)
        low = re.sub(r"\s+", " ", msg.lower()).strip()
        prior_user_msgs = [
            m.content.strip()
            for m in payload.history
            if m.role == "user" and m.content.strip()
        ]
        substantive_prior = [
            t
            for t in prior_user_msgs
            if not AIClientService._is_greeting_text(t.lower())
            and not AIClientService._is_ack_text(t.lower())
        ]

        platform_keywords = [
            "how does", "how do i", "how it works", "escrow", "paystack",
            "how to pay", "payment safe", "is it safe", "platform fee",
            "how much fee", "what fee", "proof of work", "why split",
            "split job", "how do you split", "is it free", "trust",
        ]
        business_keywords = [
            "business", "company", "shop", "store", "brand", "logo", "flyer",
            "poster", "website", "web", "app", "software", "inventory", "stock",
            "tracker", "dashboard", "marketing", "social", "instagram", "tiktok",
            "facebook", "ads", "customer", "sales", "booking", "order", "delivery",
            "logistics", "salon", "clinic", "pharmacy", "school", "farm", "hotel",
            "property", "food", "restaurant", "bakery", "fashion", "clothing",
            "video", "photo", "shoot", "rebrand", "design", "bookkeeping",
            "accounting", "payroll", "launch", "grow", "modernize", "automate",
            "offline", "online", "build", "create", "hire", "need a ", "want a ",
            "need help with", "sell", "service", "product", "startup", "venture",
            "signage", "packaging", "system", "portal",
        ]
        refinement_keywords = [
            "add ", "also ", "include", "remove", "skip", "change", "update",
            "budget", "cheaper", "smaller", "lower", "higher", "faster",
            "week", "timeline", "adjust", "more ", "less ", "without",
        ]
        discovery_keywords = [
            "not sure", "don't know", "dont know", "unsure", "guide me",
            "ask me", "where do i start", "what can you do", "help me think",
            "give me ideas", "no idea", "what do i need", "confus",
        ]
        off_topic_keywords = [
            "joke", "weather", "football", "soccer", "movie", "music",
            "song", "recipe", "news", "president", "game", "bored",
            "who are you", "what is your name", "how old",
        ]

        # Greeting
        if AIClientService._is_greeting_text(low):
            return AIChatResponseOut(
                reply=(
                    "Hi! I am Proof2Pay's Business and Tech Specialist. "
                    "You do not need any tech terms here. Tell me what you run, what you want to launch, "
                    "or what problem you are trying to solve, and I will help you shape it into clear specialist jobs you can post."
                ),
                intent="greeting",
                suggested_replies=[
                    "I want to grow an offline business",
                    "I am launching something new",
                    "I'm not sure what I need yet, ask me questions",
                ],
                brief=None,
            )

        # Platform help
        if any(k in low for k in platform_keywords) and not (
            any(k in low for k in ["i run ", "i own ", "we run ", "we sell ", "my business", "need a website", "need a logo"])
        ):
            return AIChatResponseOut(
                reply=(
                    "Here is how Proof2Pay works: tell me your business goal in plain words, and I will recommend the right services "
                    "and split multi-skill work into separate specialist jobs (for example, a designer for branding and a developer for web work). "
                    "You control every title and budget, fund milestones safely with Paystack escrow, and release payment only after approving the delivered work."
                ),
                intent="platform_help",
                suggested_replies=[
                    "Help me structure a job now",
                    "I'm not sure which specialists I need",
                    "I want to modernize my business",
                ],
                brief=None,
            )

        # Off-topic check (before broad length fallback)
        has_business_signal = any(k in low for k in business_keywords)
        if any(k in low for k in off_topic_keywords) and not has_business_signal:
            return AIChatResponseOut(
                reply=(
                    "I wish I could chat all day about that, though my main strength is helping you plan and launch real business work. "
                    "Tell me what you are building, fixing, or trying to grow, and I will break it down into clear, ready-to-post jobs."
                ),
                intent="off_topic",
                suggested_replies=[
                    "Let's plan a project for my business",
                    "I have an idea I want to launch",
                    "Ask me questions to figure out what I need",
                ],
                brief=None,
            )

        # Short acknowledgement without business content
        if AIClientService._is_ack_text(low) and not has_business_signal:
            if payload.current_analysis_id:
                reply = (
                    "Great! Whenever you are ready, you can review and edit the job cards on the left, "
                    "tick the services you want below, or tell me anything you want to add or adjust."
                )
                suggestions = [
                    "Also add marketing and customer growth",
                    "Keep the budget lean",
                    "Explain how milestone escrow works",
                ]
            else:
                reply = (
                    "Sounds good! When you are ready, share a quick sentence about your business or idea "
                    "and we will figure out the right steps together."
                )
                suggestions = [
                    "I want to grow an offline business",
                    "I am launching something new",
                    "Ask me questions to figure out what I need",
                ]
            return AIChatResponseOut(
                reply=reply,
                intent="off_topic",
                suggested_replies=suggestions,
                brief=None,
            )

        # Discovery / unsure
        if any(k in low for k in discovery_keywords) and not (
            any(k in low for k in ["website", "logo", "inventory", "logistics", "bakery", "salon", "clinic", "marketing", "brand"])
        ):
            return AIChatResponseOut(
                reply=(
                    "No problem at all, we can figure it out in two quick steps:\n"
                    "1. What do you currently sell, offer, or plan to launch?\n"
                    "2. What matters most right now: getting more customers, looking more professional, selling online, or organizing daily operations?"
                ),
                intent="discovery",
                suggested_replies=[
                    "We need more customers and visibility",
                    "We need a professional brand and online presence",
                    "We want to organize orders, stock, or records",
                ],
                brief=None,
            )

        # Refinement of an active brief
        has_active_brief = bool(payload.current_analysis_id)
        is_refinement = (has_active_brief or len(substantive_prior) >= 1) and (
            any(k in low for k in refinement_keywords) or (has_active_brief and has_business_signal)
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
                combined = f"Business project update: {combined}"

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
            track_names = ", ".join(t.category for t in brief.project_tracks)
            budget_note = (
                f" I also factored in your budget hint of about {brief.budget_estimate.currency} {int(budget_hint)}."
                if budget_hint
                else ""
            )
            return AIChatResponseOut(
                reply=(
                    f"Updated your plan! I now have {track_count} specialist job card(s) ready in the left panel"
                    f"{f' ({track_names})' if track_names else ''}.{budget_note} "
                    "You can tweak any title or price directly on the cards, tick or untick services below, or keep chatting to refine further."
                ),
                intent="refinement",
                suggested_replies=[
                    "Also add branding and promotional flyers",
                    "Keep this focused for a smaller budget",
                    "How does milestone escrow work?",
                ],
                brief=brief,
            )

        # Business / project pitch
        if has_business_signal or len(msg) >= 20:
            context_parts = [p for p in substantive_prior[-2:] if p != msg]
            combined = " ".join(context_parts + [msg]).strip()
            if len(combined) < 8:
                combined = f"Business project request: {combined}"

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
            track_names = ", ".join(t.category for t in brief.project_tracks)
            split_line = (
                f"Because this spans multiple skills, I split it into {track_count} separate specialist jobs ({track_names}) in the left panel so each person focuses on their own craft."
                if track_count > 1
                else f"I structured this as a focused {track_names or brief.business_type} job brief in the left panel."
            )
            return AIChatResponseOut(
                reply=(
                    f"Got it! For your {brief.business_type.lower()} goal, the main focus is: {brief.business_objective}\n\n"
                    f"{split_line} Tick the services you want below, adjust any title or budget, or tell me here if you want to add or change anything."
                ),
                intent="project_brief",
                suggested_replies=[
                    "Also add branding and promotional flyers",
                    "Keep this lean for a smaller budget",
                    "Explain how milestone escrow works",
                ],
                brief=brief,
            )

        # Short unclear message: steer politely back to business
        return AIChatResponseOut(
            reply=(
                "I am here to help you turn business ideas or problems into clear, postable jobs. "
                "Could you share a bit more about what you run, what you want to launch, or what is slowing down your growth?"
            ),
            intent="discovery",
            suggested_replies=[
                "I want to grow an offline business",
                "I am launching something new",
                "Ask me questions to figure out what I need",
            ],
            brief=None,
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

        structured: dict | None = None

        # 1. Use live Gemini or OpenAI API if configured
        if settings.gemini_api_key:
            try:
                structured = await AIClientService._call_gemini(
                    payload, settings.gemini_api_key, settings.gemini_model
                )
            except Exception:
                structured = None
        elif settings.openai_api_key:
            try:
                structured = await AIClientService._call_openai(
                    payload, settings.openai_api_key, settings.openai_model
                )
            except Exception:
                structured = None

        # 2. Otherwise try external AI inference microservice if enabled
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

        # 3. Smart domain-aware analyzer fallback (always tailored to user's actual prompt)
        if structured is None:
            structured = AIClientService._smart_structured_analysis(payload)

        latency_ms = int((time.perf_counter() - started) * 1000)
        ai_resp = AIResponse(
            ai_request_id=ai_req.id,
            structured_output=structured,
            latency_ms=latency_ms,
        )
        db.add(ai_resp)
        db.commit()

        service_names = [s["service"] for s in structured["recommended_services"]]
        missing = structured.get("missing_information", [])
        budget = PricingIntelligenceService.estimate_budget(
            services=service_names,
            country=payload.country,
            currency=payload.currency,
            user_budget=payload.user_budget,
            has_missing_info=len(missing) > 0,
        )

        tracks = AIClientService._build_project_tracks(
            recommended_services=structured["recommended_services"],
            business_type=structured["business_type"],
            country=payload.country,
            currency=payload.currency or budget.currency,
        )

        return GeneratedProjectOut(
            analysis_id=ai_req.id,
            original_request=payload.description,
            business_type=structured["business_type"],
            identified_problem=structured["identified_problem"],
            business_objective=structured["business_objective"],
            recommended_services=[
                RecommendedServiceItem(**s) for s in structured["recommended_services"]
            ],
            required_skills=structured["required_skills"],
            suggested_deliverables=structured["suggested_deliverables"],
            missing_information=missing,
            project_ready=structured.get("project_ready", False),
            project_title=structured["project_title"],
            project_overview=structured["project_overview"],
            estimated_duration_weeks_min=structured.get("duration_min", 2),
            estimated_duration_weeks_max=structured.get("duration_max", 4),
            budget_estimate=budget,
            clarification_questions=missing,
            assumptions=[
                "Multi-discipline pitches are split into dedicated specialist projects so each builder focuses on their craft.",
                "Client can edit any project track, service, skill, deliverable, or budget before publishing.",
            ],
            project_tracks=tracks,
        )

    @staticmethod
    def _build_project_tracks(
        *,
        recommended_services: list[dict[str, str]],
        business_type: str,
        country: str,
        currency: str,
    ) -> list[ProjectTrackOut]:
        """Group recommended services into separate specialist projects (Design, Web/Tech, Marketing, Operations)."""
        buckets: dict[str, dict] = {
            "Graphic Design & Creative": {
                "title": f"{business_type} Logo, Brand Identity & Flyers",
                "overview": "Create a cohesive brand identity, logo suite, and print/digital promotional flyers.",
                "skills": ["Brand Identity", "Logo Design", "Flyer Design", "Adobe Illustrator", "Canva"],
                "deliverables": ["Primary & secondary logo files", "Color & font guide", "Print & social flyer pack"],
                "weeks": 2,
                "why": "Dedicated to a Graphic Designer so your logo, packaging, and flyers share one visual standard.",
                "services": [],
            },
            "Technology & Software": {
                "title": f"{business_type} Website, Online Orders & Inventory System",
                "overview": "Build a fast mobile-friendly website, online ordering flow, or daily inventory & sales tracker.",
                "skills": ["React", "Responsive Web Design", "Paystack Integration", "Database Design"],
                "deliverables": ["Mobile-friendly live web app", "WhatsApp / Paystack order flow or stock dashboard"],
                "weeks": 4,
                "why": "Dedicated to a Web / Software Developer without mixing in graphic design tasks.",
                "services": [],
            },
            "Digital Marketing": {
                "title": f"{business_type} Social Media Growth & Customer Campaign",
                "overview": "Launch a targeted content calendar, ad creatives, and WhatsApp/Instagram customer acquisition plan.",
                "skills": ["Digital Marketing", "Social Media Strategy", "Copywriting", "Ad Creatives"],
                "deliverables": ["30-day content calendar", "Ad creatives & captions", "Weekly growth report"],
                "weeks": 3,
                "why": "Dedicated to a Digital Marketer focused on bringing consistent buyers.",
                "services": [],
            },
            "Business & Professional": {
                "title": f"{business_type} Operations & Bookkeeping Setup",
                "overview": "Organize daily revenue, expenses, and operational workflows cleanly.",
                "skills": ["Bookkeeping", "Spreadsheet Automation", "Operations"],
                "deliverables": ["Daily sales & expense tracker", "Standard operating checklist"],
                "weeks": 2,
                "why": "Dedicated to an Operations / Finance specialist.",
                "services": [],
            },
        }

        for item in recommended_services:
            name = item.get("service", "")
            low = name.lower()
            if any(k in low for k in ["brand", "logo", "flyer", "design", "photo", "video", "signage", "packaging"]):
                buckets["Graphic Design & Creative"]["services"].append(name)
            elif any(k in low for k in ["website", "web", "software", "app", "inventory", "tracker", "system", "order"]):
                buckets["Technology & Software"]["services"].append(name)
            elif any(k in low for k in ["marketing", "social", "campaign", "growth", "ad", "content"]):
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
                    budget_min=float(est.minimum or 150),
                    budget_max=float(est.maximum or 400),
                    duration_weeks=meta["weeks"],
                    why_separate=meta["why"],
                )
            )
        return tracks

    @staticmethod
    def _llm_prompt(payload: BusinessRequestIn) -> str:
        return (
            "You are Proof2Pay's AI Business Consultant for African SMEs across all 54 countries.\n"
            f"Country: {payload.country}\n"
            f"Business request: {payload.description}\n\n"
            "Rewrite and structure the client's raw request into clear, professional business terminology "
            "(do NOT copy the user's raw wording verbatim) so contributors searching for work immediately "
            "understand the industry, scope, and commercial outcome.\n"
            "Return ONLY valid JSON with these exact keys:\n"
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
            '  "project_ready": false\n'
            "}"
        )

    @staticmethod
    async def _call_gemini(payload: BusinessRequestIn, api_key: str, model: str) -> dict:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        body = {
            "contents": [{"parts": [{"text": AIClientService._llm_prompt(payload)}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(url, json=body)
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)

    @staticmethod
    async def _call_openai(payload: BusinessRequestIn, api_key: str, model: str) -> dict:
        body = {
            "model": model,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "Output strict JSON only."},
                {"role": "user", "content": AIClientService._llm_prompt(payload)},
            ],
        }
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json=body,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"]
            return json.loads(text)

    @staticmethod
    def _smart_structured_analysis(payload: BusinessRequestIn) -> dict:
        """Intent & industry-aware structured brief generator (never leaks unrelated industries)."""
        raw = payload.description.strip()
        text = raw.lower()

        # 1. Detect Industry
        industry = "Growing Business"
        subject = "your business"
        if any(k in text for k in ["gas station", "fuel", "petrol", "filling station", "diesel", "energy"]):
            industry = "Fuel & Energy Retail"
            subject = "your gas station"
        elif any(k in text for k in ["bakery", "pastry", "cake", "bread", "restaurant", "food", "kitchen", "cafe", "coffee"]):
            industry = "Food and Hospitality"
            subject = "your food business"
        elif any(k in text for k in ["fashion", "clothing", "boutique", "tailor", "fabric", "apparel"]):
            industry = "Fashion & Retail"
            subject = "your fashion brand"
        elif any(k in text for k in ["salon", "barber", "hair", "spa", "beauty", "skincare", "cosmetic"]):
            industry = "Beauty & Personal Care"
            subject = "your salon or beauty brand"
        elif any(k in text for k in ["clinic", "pharmacy", "hospital", "health", "medical", "dental"]):
            industry = "Healthcare & Pharmacy"
            subject = "your healthcare practice"
        elif any(k in text for k in ["logistics", "delivery", "courier", "transport", "fleet", "truck"]):
            industry = "Logistics & Transport"
            subject = "your logistics operation"
        elif any(k in text for k in ["farm", "agro", "agric", "poultry", "crop", "livestock"]):
            industry = "Agribusiness"
            subject = "your agribusiness"
        elif any(k in text for k in ["school", "academy", "tutor", "training", "education", "course"]):
            industry = "Education & Training"
            subject = "your school or training program"
        elif any(k in text for k in ["real estate", "property", "apartment", "hotel", "lodge"]):
            industry = "Real Estate & Hospitality"
            subject = "your property business"

        # 2. Detect Primary Intent
        is_rebrand = any(k in text for k in ["rebrand", "brand", "logo", "identity", "signage", "packaging", "flyer", "poster", "design"])
        is_web = any(k in text for k in ["website", "web", "online store", "ecommerce", "e-commerce", "shop online", "landing page", "portal"])
        is_app = any(k in text for k in ["app", "mobile app", "software", "pos", "inventory", "system", "booking", "dashboard", "automate"])
        is_marketing = any(k in text for k in ["marketing", "social media", "instagram", "tiktok", "facebook", "ads", "promote", "customers", "sales"])
        is_photo_video = any(k in text for k in ["photo", "photography", "video", "shoot", "commercial", "reel"])
        is_finance = any(k in text for k in ["bookkeeping", "accounting", "tax", "finance", "excel", "payroll"])
        is_modernize = any(k in text for k in [
            "grow", "growing", "locally", "local", "normal way", "offline",
            "modern", "modernize", "digitize", "stuck", "struggling", "more buyers",
        ])

        services: list[dict[str, str]] = []
        skills: list[str] = []
        deliverables: list[str] = []
        questions: list[str] = []

        if is_rebrand:
            services.append({
                "service": "Brand Identity Design",
                "reason": f"Create a cohesive, memorable look for {subject}",
            })
            skills.extend(["Brand Identity", "Logo Design", "Graphic Design", "Typography"])
            deliverables.extend([
                "Primary logo suite, color palette & typography guidelines",
                "Brand identity kit (social, print & signage-ready vector files)",
            ])
            if industry == "Fuel & Energy Retail":
                services.append({
                    "service": "Signage & Environmental Graphics",
                    "reason": "Refresh forecourt canopy, fuel pump, and roadside signage for high visibility",
                })
                skills.extend(["Signage & Print Design", "Packaging & Uniform Mockups"])
                deliverables.extend([
                    "Forecourt canopy, pump & roadside pylon signage mockups",
                    "Attendant uniform, receipt & station collateral templates",
                ])
            else:
                deliverables.append("Branded flyers, stationery & packaging mockups")
            questions.extend([
                "Do you have an existing logo or colors you want to keep, or are we starting fresh?",
                "Where will the new branding appear (signage, uniforms, packaging, social media)?",
            ])

        if is_web:
            services.append({
                "service": "Website Development",
                "reason": f"Give {subject} a fast, mobile-friendly online home",
            })
            skills.extend(["React", "Responsive Web Design", "UI/UX Design"])
            deliverables.extend([
                "Mobile-first responsive website with clear service/product pages",
                "Direct WhatsApp, inquiry form, or online order integration",
            ])
            questions.append("Do you already own a domain name or hosting?")

        if is_app:
            services.append({
                "service": "Web & Software Development",
                "reason": f"Streamline daily operations and tracking for {subject}",
            })
            skills.extend(["Full-Stack Development", "Database Design", "API Integration"])
            deliverables.extend([
                "Working software / tracking dashboard tailored to your workflow",
                "User guide and handover walkthrough",
            ])
            questions.append("How many staff members or locations will use this system?")

        if is_marketing:
            services.append({
                "service": "Social Media & Digital Marketing",
                "reason": f"Attract new customers and grow repeat visits for {subject}",
            })
            skills.extend(["Digital Marketing", "Social Media Strategy", "Copywriting"])
            deliverables.extend([
                "30-day promotional content calendar & campaign plan",
                "Ready-to-post ad creatives and captions",
            ])

        if is_photo_video:
            services.append({
                "service": "Photography & Video Production",
                "reason": f"Showcase {subject} with crisp, trustworthy visuals",
            })
            skills.extend(["Photography", "Video Editing", "Color Grading"])
            deliverables.append("Edited high-resolution photo & short-form video assets")

        if is_finance:
            services.append({
                "service": "Bookkeeping & Operations Setup",
                "reason": f"Track daily revenue, expenses, and stock cleanly for {subject}",
            })
            skills.extend(["Bookkeeping", "Spreadsheet Automation", "Financial Reporting"])
            deliverables.append("Structured daily sales & expense tracking workbook")

        # Default or broad business-growth / modernization pitch
        if is_modernize or not services:
            modernize_menu = [
                {
                    "service": "Business Website & WhatsApp Ordering",
                    "reason": f"Let new customers find {subject} on Google and place orders from their phones 24/7",
                },
                {
                    "service": "Inventory & Daily Sales Tracker",
                    "reason": f"Replace paper notebooks with a simple stock, sales, and profit tracker for {subject}",
                },
                {
                    "service": "Logo & Brand Identity Kit",
                    "reason": f"Give {subject} a trustworthy, modern logo and brand colors that stand out",
                },
                {
                    "service": "Promotional Flyers & Social Media Graphics",
                    "reason": f"Ready-to-share digital flyers and WhatsApp/Instagram posts to attract local buyers",
                },
            ]
            existing_names = {s["service"] for s in services}
            for item in modernize_menu:
                if item["service"] not in existing_names:
                    services.append(item)
            skills.extend([
                "Responsive Web Design",
                "Inventory Systems",
                "Brand Identity",
                "Graphic Design",
                "Digital Marketing",
            ])
            deliverables.extend([
                f"Mobile-friendly website with WhatsApp & Mobile Money inquiry flow for {subject}",
                "Simple inventory & daily sales tracking sheet or dashboard",
                "Logo files, brand colors, and 5 promotional flyers for WhatsApp/Instagram",
            ])
            if not questions:
                questions = [
                    "Which of the suggested solutions above do you want to include in this project?",
                    "Do you already have a logo or product photos we can build from?",
                    "What monthly or project budget range feels comfortable for you?",
                ]

        # Build concise title & overview directly from user's words
        clean_snippet = re.sub(r"\s+", " ", raw).strip()
        if is_rebrand and industry == "Fuel & Energy Retail":
            title = "Gas Station Rebrand, Signage & Visual Identity"
        elif is_rebrand:
            title = f"{industry} Rebrand & Visual Identity Refresh"
        elif is_web and is_marketing:
            title = f"{industry} Website & Customer Growth Launch"
        elif is_app:
            title = f"{industry} Custom Software & Operations System"
        elif is_web:
            title = f"{industry} Website & Online Presence"
        elif is_marketing:
            title = f"{industry} Marketing & Customer Acquisition"
        else:
            short = clean_snippet[:52].rstrip(".,!?")
            title = f"{short[0].upper()}{short[1:]}" if len(short) > 4 else f"{industry} Project Brief"

        dedup_skills = list(dict.fromkeys(skills))
        dedup_deliverables = list(dict.fromkeys(deliverables))
        dedup_questions = list(dict.fromkeys(questions))[:3] or [
            "What is your target launch timeline?"
        ]

        service_list_str = ", ".join(s["service"].lower() for s in services[:3])
        if is_rebrand and industry == "Fuel & Energy Retail":
            problem = (
                "Outdated station branding and forecourt visuals reduce roadside visibility "
                "and weaken customer trust."
            )
            objective = (
                "Modernize the station's visual identity, forecourt signage, and customer-facing "
                "touchpoints to stand out and drive repeat footfall."
            )
            overview = (
                f"Comprehensive {industry.lower()} rebranding engagement covering {service_list_str}. "
                "The goal is to replace dated visuals with a cohesive, high-visibility brand system "
                "ready for canopy signage, fuel pumps, staff uniforms, and digital channels."
            )
        elif is_rebrand:
            problem = (
                f"Current visual identity for {subject} lacks consistency and strong market differentiation."
            )
            objective = (
                f"Establish a modern, recognizable brand system that builds immediate credibility for {subject}."
            )
            overview = (
                f"End-to-end {industry.lower()} brand refresh focused on {service_list_str}. "
                "Designed to give the business a unified, professional identity across print, "
                "packaging, and digital customer touchpoints."
            )
        elif is_web or is_app:
            problem = (
                f"Manual customer handling and limited digital infrastructure slow down growth for {subject}."
            )
            objective = (
                f"Launch a reliable digital platform that makes it effortless for customers to discover, "
                f"order from, or engage with {subject}."
            )
            overview = (
                f"Structured {industry.lower()} digital build delivering {service_list_str}. "
                "Focused on mobile-first usability, clear conversion flows, and maintainable handover."
            )
        elif is_marketing:
            problem = (
                f"Inconsistent outreach and low online visibility limit new customer acquisition for {subject}."
            )
            objective = (
                f"Build a repeatable promotional engine that drives qualified inquiries and repeat sales for {subject}."
            )
            overview = (
                f"Targeted {industry.lower()} growth campaign combining {service_list_str} to expand "
                "brand reach, engage local audiences, and convert interest into paying customers."
            )
        else:
            problem = (
                f"Operational and customer-facing gaps are holding back growth and market reach for {subject}."
            )
            objective = (
                f"Execute a focused set of deliverables that strengthen positioning and revenue for {subject}."
            )
            overview = (
                f"Structured {industry.lower()} engagement encompassing {service_list_str}. "
                "Scoped around clear commercial milestones so contributors can deliver measurable business impact."
            )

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
            "duration_min": 2,
            "duration_max": 4,
        }
