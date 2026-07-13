from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, date

# Discussion Topic
class DiscussionTopicBase(BaseModel):
    topic_name: str

class DiscussionTopicCreate(DiscussionTopicBase):
    pass

class DiscussionTopic(DiscussionTopicBase):
    id: int
    interaction_id: int

    class Config:
        from_attributes = True

# Follow Up
class FollowUpBase(BaseModel):
    action_item: str
    due_date: Optional[date] = None
    status: str = "Pending"

class FollowUpCreate(FollowUpBase):
    pass

class FollowUp(FollowUpBase):
    id: int
    interaction_id: int

    class Config:
        from_attributes = True

# HCP
class HCPBase(BaseModel):
    name: str
    specialty: Optional[str] = None
    clinic_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class HCPCreate(HCPBase):
    pass

class HCP(HCPBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Interaction
class InteractionBase(BaseModel):
    hcp_id: int
    date: datetime
    channel: str
    notes: Optional[str] = None
    summary: Optional[str] = None
    sentiment: Optional[str] = None

class InteractionCreate(InteractionBase):
    topics: List[str] = []
    follow_ups: List[FollowUpCreate] = []

class Interaction(InteractionBase):
    id: int
    created_at: datetime
    topics: List[DiscussionTopic] = []
    follow_ups: List[FollowUp] = []
    hcp: Optional[HCP] = None

    class Config:
        from_attributes = True

# Agent-based interaction state sync schemas
class AgentSyncState(BaseModel):
    hcp_id: Optional[int] = None
    date: Optional[str] = None
    channel: Optional[str] = None
    notes: Optional[str] = None
    summary: Optional[str] = None
    sentiment: Optional[str] = None
    topics: List[str] = []
    follow_ups: List[FollowUpCreate] = []

class ChatMessage(BaseModel):
    role: str # user, assistant, system
    content: str

class ChatRequest(BaseModel):
    message: str
    chat_history: List[ChatMessage] = []
    current_hcp_id: Optional[int] = None
    form_data: Optional[AgentSyncState] = None

class ChatResponse(BaseModel):
    response: str
    form_data: AgentSyncState
    form_updated: bool
    suggestions: List[str] = []
