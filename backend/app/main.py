from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime

from app.database import get_db, engine, Base
from app.seed import seed_db
import app.models as models
import app.schemas as schemas
from app.agent import agent_graph
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

app = FastAPI(title="AI-First CRM HCP Module Backend")

# Enable CORS for frontend local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify front-end domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event to auto-create and seed DB
@app.on_event("startup")
def startup_event():
    seed_db()

# --- HCP Endpoints ---

@app.get("/api/hcps", response_model=List[schemas.HCP])
def get_hcps(db: Session = Depends(get_db)):
    return db.query(models.HCP).order_by(models.HCP.name).all()

@app.get("/api/hcps/{hcp_id}", response_model=schemas.HCP)
def get_hcp(hcp_id: int, db: Session = Depends(get_db)):
    hcp = db.query(models.HCP).filter(models.HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    return hcp

@app.get("/api/hcps/{hcp_id}/history", response_model=List[schemas.Interaction])
def get_hcp_history(hcp_id: int, db: Session = Depends(get_db)):
    hcp = db.query(models.HCP).filter(models.HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    return db.query(models.Interaction).filter(
        models.Interaction.hcp_id == hcp_id
    ).order_by(models.Interaction.date.desc()).all()


# --- Interaction Endpoints ---

@app.get("/api/interactions", response_model=List[schemas.Interaction])
def get_interactions(db: Session = Depends(get_db)):
    return db.query(models.Interaction).order_by(models.Interaction.date.desc()).all()

@app.post("/api/interactions", response_model=schemas.Interaction, status_code=status.HTTP_201_CREATED)
def create_interaction(data: schemas.InteractionCreate, db: Session = Depends(get_db)):
    # Check if HCP exists
    hcp = db.query(models.HCP).filter(models.HCP.id == data.hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
        
    db_interaction = models.Interaction(
        hcp_id=data.hcp_id,
        date=data.date,
        channel=data.channel,
        notes=data.notes,
        summary=data.summary,
        sentiment=data.sentiment
    )
    db.add(db_interaction)
    db.flush() # Populate ID
    
    # Add topics
    for topic_name in data.topics:
        db_topic = models.DiscussionTopic(interaction_id=db_interaction.id, topic_name=topic_name)
        db.add(db_topic)
        
    # Add follow-ups
    for fu in data.follow_ups:
        db_fu = models.FollowUp(
            interaction_id=db_interaction.id,
            action_item=fu.action_item,
            due_date=fu.due_date,
            status=fu.status
        )
        db.add(db_fu)
        
    db.commit()
    db.refresh(db_interaction)
    return db_interaction

@app.put("/api/interactions/{interaction_id}", response_model=schemas.Interaction)
def update_interaction(interaction_id: int, data: schemas.InteractionCreate, db: Session = Depends(get_db)):
    db_interaction = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not db_interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
        
    # Update core fields
    db_interaction.date = data.date
    db_interaction.channel = data.channel
    db_interaction.notes = data.notes
    db_interaction.summary = data.summary
    db_interaction.sentiment = data.sentiment
    
    # Refresh topics: delete and recreate
    db.query(models.DiscussionTopic).filter(models.DiscussionTopic.interaction_id == interaction_id).delete()
    for topic_name in data.topics:
        db_topic = models.DiscussionTopic(interaction_id=interaction_id, topic_name=topic_name)
        db.add(db_topic)
        
    # Refresh follow-ups: delete and recreate
    db.query(models.FollowUp).filter(models.FollowUp.interaction_id == interaction_id).delete()
    for fu in data.follow_ups:
        db_fu = models.FollowUp(
            interaction_id=interaction_id,
            action_item=fu.action_item,
            due_date=fu.due_date,
            status=fu.status
        )
        db.add(db_fu)
        
    db.commit()
    db.refresh(db_interaction)
    return db_interaction

@app.delete("/api/interactions/{interaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interaction(interaction_id: int, db: Session = Depends(get_db)):
    db_interaction = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not db_interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    db.delete(db_interaction)
    db.commit()
    return None


# --- LangGraph AI Agent Endpoint ---

@app.post("/api/chat", response_model=schemas.ChatResponse)
def chat_with_agent(req: schemas.ChatRequest):
    """
    Feeds chat messages, history, and active form states to the LangGraph agent.
    Runs extraction and conversational responses, returning the updated form and response string.
    """
    # Build LangGraph message array from request chat history + latest message
    messages = []
    for msg in req.chat_history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            messages.append(AIMessage(content=msg.content))
            
    # Append newest human message
    messages.append(HumanMessage(content=req.message))
    
    # Build initial state
    initial_form_data = {}
    if req.form_data:
        initial_form_data = req.form_data.dict(exclude_unset=True)
        # Format date types to strings for LangGraph serialization
        if initial_form_data.get("follow_ups"):
            for f in initial_form_data["follow_ups"]:
                if isinstance(f.get("due_date"), (datetime.date, datetime.datetime)):
                    f["due_date"] = str(f["due_date"])
                    
    initial_state = {
        "messages": messages,
        "hcp_id": req.current_hcp_id,
        "current_form_data": initial_form_data,
        "form_updated": False,
        "suggestions": [],
        "last_response": ""
    }
    
    try:
        # Invoke LangGraph
        result = agent_graph.invoke(initial_state)
        
        # Parse result back
        updated_form = result.get("current_form_data", {})
        
        # Convert any datetime objects in form back to string formats
        form_out = schemas.AgentSyncState(
            hcp_id=updated_form.get("hcp_id") or req.current_hcp_id,
            date=str(updated_form.get("date")) if updated_form.get("date") else datetime.datetime.now().strftime("%Y-%m-%dT%H:%M"),
            channel=updated_form.get("channel", "In-person"),
            notes=updated_form.get("notes"),
            summary=updated_form.get("summary"),
            sentiment=updated_form.get("sentiment", "Neutral"),
            topics=updated_form.get("topics", []),
            follow_ups=[
                schemas.FollowUpCreate(
                    action_item=fu.get("action_item", ""),
                    due_date=datetime.datetime.strptime(fu["due_date"], "%Y-%m-%d").date() if fu.get("due_date") else None,
                    status=fu.get("status", "Pending")
                ) for fu in updated_form.get("follow_ups", [])
            ]
        )
        
        return schemas.ChatResponse(
            response=result.get("last_response") or "Processed details.",
            form_data=form_out,
            form_updated=result.get("form_updated", False),
            suggestions=result.get("suggestions", [])
        )
    except Exception as e:
        print(f"Agent state graph execution error: {e}")
        # Graceful fallback response
        return schemas.ChatResponse(
            response=f"I processed your comment, but encountered an agent loop warning: {str(e)}",
            form_data=req.form_data or schemas.AgentSyncState(),
            form_updated=False,
            suggestions=["Retry", "Log manually"]
        )
