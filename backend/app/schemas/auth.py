from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Literal["client", "contributor"] = "contributor"
    country: str = "Ghana"
    city: str = "Accra"
    avatar_url: str | None = None
    whatsapp_number: str | None = None
    account_type: Literal["individual", "company"] = "individual"
    display_as: Literal["company", "personal"] = "company"
    business_name: str | None = None
    primary_field: str | None = None
    offered_fields: list[str] | None = None
    skills: list[str] | None = None
    social_links: dict[str, str] | None = None


class GoogleAuthRequest(BaseModel):
    email: EmailStr | None = None
    full_name: str | None = None
    role: Literal["client", "contributor"] = "contributor"
    avatar_url: str | None = None
    id_token: str | None = None
    access_token: str | None = None
    create_if_missing: bool = True


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class WhatsAppSendCodeRequest(BaseModel):
    whatsapp_number: str = Field(min_length=7, max_length=32)


class WhatsAppVerifyCodeRequest(BaseModel):
    whatsapp_number: str = Field(min_length=7, max_length=32)
    code: str = Field(min_length=4, max_length=8)


class UserOut(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: str
    country: str
    city: str
    avatar_url: str | None = None
    whatsapp_number: str | None = None
    whatsapp_verified: bool = False
    email_verified: bool
    kyc_status: str = "unverified"
    business_name: str | None = None
    display_as: str = "company"

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut
