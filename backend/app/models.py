import datetime
from sqlalchemy import Column, Integer, String, DateTime, Text, ForeignKey, Date
from sqlalchemy.orm import relationship
from app.database import Base

class HCP(Base):
    __tablename__ = "hcps"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    specialty = Column(String(100))
    clinic_name = Column(String(200))
    email = Column(String(100))
    phone = Column(String(50))
    address = Column(String(500))
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    interactions = relationship("Interaction", back_populates="hcp", cascade="all, delete-orphan")

class Interaction(Base):
    __tablename__ = "interactions"

    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id", ondelete="CASCADE"), nullable=False)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    channel = Column(String(50))  # In-person, Virtual, Email, Phone
    notes = Column(Text)          # Raw transcript/notes typed by sales rep
    summary = Column(Text)        # AI Generated interaction summary
    sentiment = Column(String(20)) # Positive, Neutral, Negative
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    hcp = relationship("HCP", back_populates="interactions")
    topics = relationship("DiscussionTopic", back_populates="interaction", cascade="all, delete-orphan")
    follow_ups = relationship("FollowUp", back_populates="interaction", cascade="all, delete-orphan")

class DiscussionTopic(Base):
    __tablename__ = "discussion_topics"

    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("interactions.id", ondelete="CASCADE"), nullable=False)
    topic_name = Column(String(200), nullable=False)  # e.g., Cardiox Efficacy, Clinical Trial safety

    # Relationships
    interaction = relationship("Interaction", back_populates="topics")

class FollowUp(Base):
    __tablename__ = "follow_ups"

    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("interactions.id", ondelete="CASCADE"), nullable=False)
    action_item = Column(String(500), nullable=False)
    due_date = Column(Date)
    status = Column(String(50), default="Pending") # Pending, Completed

    # Relationships
    interaction = relationship("Interaction", back_populates="follow_ups")
