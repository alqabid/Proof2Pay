import io
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Any

# Common skills across software, design, marketing, writing, and SME operations in Africa
KNOWN_SKILLS: list[str] = [
    "React",
    "TypeScript",
    "JavaScript",
    "Python",
    "FastAPI",
    "Django",
    "Node.js",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "SQL",
    "PostgreSQL",
    "MongoDB",
    "Git",
    "REST APIs",
    "Mobile Money Integration",
    "Paystack",
    "Flutter",
    "React Native",
    "UI/UX Design",
    "Figma",
    "Graphic Design",
    "Canva",
    "Adobe Photoshop",
    "Adobe Illustrator",
    "Brand Identity",
    "Logo Design",
    "Packaging Design",
    "Social Media Management",
    "Instagram Marketing",
    "Digital Marketing",
    "Content Strategy",
    "Copywriting",
    "SEO",
    "Product Photography",
    "Video Editing",
    "Data Analysis",
    "Excel",
    "Power BI",
    "Bookkeeping",
    "WhatsApp Business",
]


class ResumeService:
    """Extracts text from uploaded resumes (PDF, DOCX, TXT/MD) and structures it into a contributor profile."""

    @staticmethod
    def extract_text(filename: str, raw_bytes: bytes) -> str:
        lower = filename.lower()
        if lower.endswith(".docx"):
            return ResumeService._extract_docx(raw_bytes)
        if lower.endswith(".pdf"):
            return ResumeService._extract_pdf(raw_bytes)
        # Fallback for .txt, .md, .csv, or plain text
        return raw_bytes.decode("utf-8", errors="ignore").strip()

    @staticmethod
    def _extract_docx(raw_bytes: bytes) -> str:
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                xml_bytes = zf.read("word/document.xml")
            root = ET.fromstring(xml_bytes)
            paragraphs: list[str] = []
            for p in root.iter():
                if p.tag.endswith("}p"):
                    texts = [node.text for node in p.iter() if node.tag.endswith("}t") and node.text]
                    if texts:
                        paragraphs.append("".join(texts))
            return "\n".join(paragraphs).strip()
        except Exception:
            return raw_bytes.decode("utf-8", errors="ignore").strip()

    @staticmethod
    def _extract_pdf(raw_bytes: bytes) -> str:
        # Try pypdf if available, else fall back to readable ASCII/UTF-8 text extraction from PDF streams
        try:
            import pypdf  # type: ignore

            reader = pypdf.PdfReader(io.BytesIO(raw_bytes))
            return "\n".join((page.extract_text() or "") for page in reader.pages).strip()
        except Exception:
            decoded = raw_bytes.decode("latin-1", errors="ignore")
            chunks = re.findall(r"\(([^()]{3,})\)", decoded)
            cleaned = [re.sub(r"\\[nrt]", " ", c) for c in chunks]
            text = " ".join(cleaned).strip()
            if len(text) > 40:
                return text
            return raw_bytes.decode("utf-8", errors="ignore").strip()

    @staticmethod
    def parse_to_profile(text: str, full_name: str = "") -> dict[str, Any]:
        """Convert raw resume text or a self-written story into structured profile fields."""
        normalized = re.sub(r"\r\n?", "\n", text).strip()
        lines = [ln.strip("•-* \t") for ln in normalized.split("\n") if ln.strip()]
        lower_text = normalized.lower()

        # 1. Background type (explicitly honors self-taught & fresh graduates)
        if any(k in lower_text for k in ["self-taught", "self taught", "taught myself", "personal project"]):
            background_type = "self_taught"
        elif any(
            k in lower_text
            for k in ["university", "bsc", "b.sc", "b.a", "hnd", "graduate", "graduated", "student", "knust", "legon", "ucc"]
        ):
            background_type = "recent_graduate"
        else:
            background_type = "freelancer"

        # 2. Skills extraction
        skills: list[str] = []
        for skill in KNOWN_SKILLS:
            pattern = r"(?<!\w)" + re.escape(skill.lower()) + r"(?!\w)"
            if re.search(pattern, lower_text):
                skills.append(skill)
        if not skills:
            # Look for a "Skills:" line if none matched the taxonomy
            for ln in lines:
                if ln.lower().startswith("skills"):
                    parts = re.split(r"[,:|/]+", ln.split(":", 1)[-1])
                    skills = [p.strip() for p in parts if 1 < len(p.strip()) < 35][:8]
                    break

        # 3. Qualifications (education, courses, bootcamps, self-taught)
        qualifications: list[str] = []
        qual_keywords = (
            "university",
            "college",
            "polytechnic",
            "bsc",
            "b.sc",
            "b.a",
            "hnd",
            "diploma",
            "certificate",
            "certification",
            "alx",
            "coursera",
            "freecodecamp",
            "udemy",
            "bootcamp",
            "course",
            "self-taught",
        )
        for ln in lines:
            if any(k in ln.lower() for k in qual_keywords) and 6 < len(ln) < 160:
                if ln not in qualifications:
                    qualifications.append(ln)
            if len(qualifications) >= 5:
                break

        # 4. Personal / unpublished projects extraction
        portfolio_items: list[dict[str, Any]] = []
        in_projects = False
        for i, ln in enumerate(lines):
            low = ln.lower()
            if any(h in low for h in ["personal project", "projects", "portfolio", "builds", "work samples"]) and len(ln) < 40:
                in_projects = True
                continue
            if in_projects and any(h in low for h in ["education", "skills", "experience", "certification", "reference"]) and len(ln) < 35:
                in_projects = False
                continue

            is_project_line = in_projects or any(
                marker in low for marker in ["built ", "created ", "designed ", "developed ", "app ", "website ", "prototype "]
            )
            if is_project_line and 12 < len(ln) < 240:
                title_part, _, desc_part = ln.partition(":")
                if not desc_part:
                    title_part, _, desc_part = ln.partition(" - ")
                title = title_part[:80].strip()
                desc = (desc_part or ln).strip()
                portfolio_items.append(
                    {
                        "id": f"port-ai-{i}",
                        "title": title if len(title) > 3 else f"Personal Project {len(portfolio_items) + 1}",
                        "description": desc,
                        "skills_used": skills[:4],
                        "category": "Personal Build",
                    }
                )
            if len(portfolio_items) >= 4:
                break

        # 5. Headline & Bio
        top_skills = ", ".join(skills[:3]) if skills else "Digital & Creative Services"
        role_label = (
            "Self-Taught Builder"
            if background_type == "self_taught"
            else "Fresh Graduate"
            if background_type == "recent_graduate"
            else "Independent Contributor"
        )
        headline = f"{role_label} · {top_skills}"[:190]

        if lines:
            # Prefer a summary/about line if present, otherwise craft a crisp 2-sentence bio
            summary_lines = [ln for ln in lines[:5] if len(ln) > 35 and "@" not in ln]
            if summary_lines:
                bio = " ".join(summary_lines[:2])[:420]
            else:
                name_prefix = f"{full_name} is a " if full_name else "A "
                bio = (
                    f"{name_prefix}{role_label.lower()} focused on {top_skills}. "
                    f"Ready to deliver structured SME projects and build verified Proof of Work."
                )
        else:
            bio = ""

        # 6. Interests
        interests: list[str] = []
        if any(s in skills for s in ["React", "Python", "FastAPI", "JavaScript", "HTML", "TypeScript"]):
            interests.append("Web & Software for SMEs")
        if any(s in skills for s in ["Graphic Design", "Canva", "Figma", "Brand Identity", "Logo Design"]):
            interests.append("Brand & Visual Storytelling")
        if any(s in skills for s in ["Social Media Management", "Digital Marketing", "Copywriting"]):
            interests.append("Customer Growth & Social Commerce")
        if not interests:
            interests = ["African SME Growth", "Practical Project Delivery"]

        return {
            "headline": headline,
            "bio": bio,
            "background_type": background_type,
            "skills": skills,
            "interests": interests,
            "qualifications": qualifications,
            "portfolio_items": portfolio_items,
            "extracted_text": normalized,
        }

    @staticmethod
    def structure_work_item(
        work_field: str,
        raw_notes: str,
        github_url: str | None = None,
        live_url: str | None = None,
    ) -> dict[str, Any]:
        """Structure a contributor's self-uploaded project based on their field of work."""
        clean_notes = raw_notes.strip()
        lower = f"{work_field} {clean_notes}".lower()

        skills: list[str] = []
        for skill in KNOWN_SKILLS:
            pattern = r"(?<!\w)" + re.escape(skill.lower()) + r"(?!\w)"
            if re.search(pattern, lower):
                skills.append(skill)

        field_lower = work_field.lower()
        if any(k in field_lower for k in ["software", "web", "app", "dev", "engineer", "code", "backend", "frontend"]):
            category = "Technology & Software"
            if not skills:
                skills = ["React", "TypeScript", "Python", "REST APIs"]
            default_title = "Custom Web / Software Build"
            prefix = "Designed and built"
        elif any(k in field_lower for k in ["graphic", "brand", "logo", "ui", "ux", "design", "creative"]):
            category = "Graphic Design & Creative"
            if not skills:
                skills = ["Figma", "Brand Identity", "Graphic Design", "Canva"]
            default_title = "Brand Identity & Visual Design System"
            prefix = "Crafted visual identity and design assets for"
        elif any(k in field_lower for k in ["market", "social", "content", "seo", "growth"]):
            category = "Digital Marketing"
            if not skills:
                skills = ["Digital Marketing", "Social Media Management", "Copywriting"]
            default_title = "Social & Customer Growth Campaign"
            prefix = "Planned and executed growth campaign for"
        elif any(k in field_lower for k in ["data", "excel", "business", "finance", "bookkeep"]):
            category = "Business & Professional"
            if not skills:
                skills = ["Data Analysis", "Excel", "SQL"]
            default_title = "Business Analytics & Operations Tool"
            prefix = "Structured operational data and reporting for"
        else:
            category = "Writing & Communication"
            if not skills:
                skills = ["Copywriting", "Content Strategy"]
            default_title = "Structured Work Showcase"
            prefix = "Delivered"

        first_sentence = re.split(r"[.!?\n]", clean_notes)[0].strip()
        title = first_sentence[:72] if len(first_sentence) >= 8 else default_title

        description = clean_notes
        if len(clean_notes) < 80:
            description = (
                f"{prefix} {clean_notes.rstrip('.')}. "
                + ("Source code available on GitHub for technical review." if github_url else "Prepared for client review on Proof2Pay.")
            )

        return {
            "title": title,
            "description": description,
            "category": category,
            "skills_used": skills[:6],
            "github_url": github_url,
            "link": live_url,
            "ai_structured": True,
        }
