from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.proof_of_work import ProofOfWork
from app.models.skill import ContributorSkill, PortfolioItem, Skill
from app.models.user import ContributorProfile, User
from app.schemas.user import ContributorProfileOut


class ContributorMatchingService:
    """
    Transparent rule-based contributor matching (Phase 4).
    Evaluates demonstrated skills, Proof of Work, portfolio relevance, availability,
    and reliability—without penalizing self-taught pros or recent graduates.
    """

    @staticmethod
    def match_for_project(
        db: Session,
        project: Project,
        limit: int = 10,
    ) -> list[ContributorProfileOut]:
        required = {s.strip().lower() for s in (project.required_skills or [])}
        profiles = db.query(ContributorProfile).all()
        scored: list[tuple[float, ContributorProfileOut]] = []

        for profile in profiles:
            user = db.get(User, profile.user_id)
            if not user or not user.is_active:
                continue

            skill_rows = (
                db.query(Skill.name)
                .join(ContributorSkill, ContributorSkill.skill_id == Skill.id)
                .filter(ContributorSkill.contributor_id == profile.id)
                .all()
            )
            skills = [r[0] for r in skill_rows]
            skills_lower = {s.lower() for s in skills}

            overlap = required.intersection(skills_lower)
            skill_score = (len(overlap) / max(len(required), 1)) * 50.0

            pow_count = (
                db.query(ProofOfWork)
                .filter(
                    ProofOfWork.contributor_id == user.id,
                    ProofOfWork.verification_status == "verified",
                )
                .count()
            )
            portfolio_count = (
                db.query(PortfolioItem)
                .filter(PortfolioItem.contributor_id == profile.id)
                .count()
            )

            # Demonstrated ability counts both verified Proof of Work AND portfolio builds
            ability_score = min(pow_count * 12.0 + portfolio_count * 6.0, 25.0)
            availability_score = 15.0 if profile.availability == "available" else 7.0
            reliability_score = min(float(profile.reliability_score or 5.0) * 2.0, 10.0)

            total_score = round(
                skill_score + ability_score + availability_score + reliability_score, 1
            )

            reason_parts = []
            if overlap:
                reason_parts.append(f"Matched skills: {', '.join(sorted(overlap))}")
            if pow_count > 0:
                reason_parts.append(f"{pow_count} verified Proof of Work record(s)")
            elif portfolio_count > 0:
                reason_parts.append(f"{portfolio_count} portfolio build(s)")

            out = ContributorProfileOut(
                id=profile.id,
                user_id=user.id,
                full_name=user.full_name,
                country=user.country,
                city=user.city,
                headline=profile.headline,
                bio=profile.bio,
                background_type=profile.background_type,
                availability=profile.availability,
                hourly_rate_usd=(
                    float(profile.hourly_rate_usd) if profile.hourly_rate_usd is not None else None
                ),
                completed_projects_count=profile.completed_projects_count,
                reliability_score=float(profile.reliability_score),
                skills=skills,
                match_score=total_score,
                match_reason="; ".join(reason_parts) or "Available contributor in marketplace",
            )
            scored.append((total_score, out))

        scored.sort(key=lambda item: item[0], reverse=True)
        return [item[1] for item in scored[:limit]]
