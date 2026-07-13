import datetime
from typing import List, Dict, Any, Optional
from langchain_core.tools import tool
from app.database import SessionLocal
from app.models import HCP, Interaction, DiscussionTopic, FollowUp
from app.config import settings
import requests
import json

def get_llm_analysis(notes: str) -> Dict[str, Any]:
    """
    Calls the Groq API using gemma2-9b-it to perform:
    1. Summary extraction
    2. Sentiment analysis (Positive, Neutral, Negative)
    3. Topic extraction (e.g., efficacy, safety, pricing)
    4. Follow-up action item extraction
    
    If the Groq API is not configured or fails, it falls back to a rule-based parser.
    """
    fallback_result = {
        "summary": f"Discussion about key medical topics. Rep shared clinical benefits and answered queries.",
        "sentiment": "Neutral",
        "topics": ["General Discussion"],
        "follow_ups": []
    }
    
    # 1. Check if Groq key is set
    if not settings.GROQ_API_KEY:
        # Perform simple local keyword analysis as a fallback
        notes_lower = notes.lower()
        topics = []
        if "efficacy" in notes_lower or "effective" in notes_lower or "work" in notes_lower:
            topics.append("Product Efficacy")
        if "side effect" in notes_lower or "safety" in notes_lower or "adverse" in notes_lower or "risk" in notes_lower:
            topics.append("Safety & Side Effects")
        if "cost" in notes_lower or "price" in notes_lower or "insurance" in notes_lower or "copay" in notes_lower:
            topics.append("Pricing & Access")
        if "sample" in notes_lower:
            topics.append("Sample Request")
        if not topics:
            topics.append("Clinical Update")
            
        sentiment = "Neutral"
        if any(w in notes_lower for w in ["great", "happy", "impressed", "positive", "excited", "good", "agree"]):
            sentiment = "Positive"
        elif any(w in notes_lower for w in ["concern", "worried", "disappointed", "negative", "refused", "issue"]):
            sentiment = "Negative"
            
        follow_ups = []
        if "follow up" in notes_lower or "follow-up" in notes_lower or "call back" in notes_lower:
            follow_ups.append({"action_item": "Follow up call/meeting", "days_out": 7})
        if "send" in notes_lower or "email" in notes_lower or "literature" in notes_lower:
            follow_ups.append({"action_item": "Send follow-up literature/materials", "days_out": 3})
        if "sample" in notes_lower:
            follow_ups.append({"action_item": "Deliver requested drug samples", "days_out": 5})

        fallback_result["summary"] = f"Interaction Notes Summary: {notes[:100]}..." if len(notes) > 100 else notes
        fallback_result["sentiment"] = sentiment
        fallback_result["topics"] = topics
        fallback_result["follow_ups"] = follow_ups
        return fallback_result

    # 2. If Groq Key is available, make HTTP call to Groq
    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    
    prompt = f"""
    You are a life sciences data extraction assistant. Analyze these interaction notes between a pharmaceutical sales representative and a healthcare professional (HCP):
    
    Notes:
    "{notes}"
    
    Extract the following information in strict JSON format:
    1. "summary": A concise, executive summary (1-2 sentences) of what was discussed.
    2. "sentiment": One of ["Positive", "Neutral", "Negative"].
    3. "topics": A list of specific topics discussed (e.g. "Product Efficacy", "Safety & Side Effects", "Pricing", "Clinical Trials", "Sample Request").
    4. "follow_ups": A list of action items, each being an object with:
       - "action_item": What needs to be done.
       - "days_out": An integer representing how many days from now the follow-up should be done. Default to 7 if unclear.
       
    Example output format:
    {{
      "summary": "Dr. Smith expressed interest in the new clinical efficacy data for Cardiox but has safety concerns.",
      "sentiment": "Neutral",
      "topics": ["Product Efficacy", "Safety & Side Effects"],
      "follow_ups": [
        {{"action_item": "Send efficacy study PDF", "days_out": 3}}
      ]
    }}
    
    Return ONLY JSON. Do not include markdown wraps (like ```json).
    """
    
    payload = {
        "model": settings.GROQ_MODEL,
        "messages": [
            {"role": "system", "content": "You are a structured data extractor. Return JSON only."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.1,
        "response_format": {"type": "json_object"}
    }
    
    try:
        response = requests.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=payload, timeout=10)
        if response.status_code == 200:
            res_data = response.json()
            content = res_data["choices"][0]["message"]["content"].strip()
            # Clean up potential markdown formatting block if LLM ignored instructions
            if content.startswith("```"):
                content = content.replace("```json", "").replace("```", "").strip()
            analysis = json.loads(content)
            return analysis
        else:
            print(f"Groq API error: {response.status_code} - {response.text}")
            return fallback_result
    except Exception as e:
        print(f"Error calling Groq API: {e}")
        return fallback_result

@tool
def search_hcp_tool(query: str) -> List[Dict[str, Any]]:
    """
    Search for Healthcare Professionals (HCPs) in the database by name, specialty, or clinic name.
    Useful when a representative wants to find or confirm the details of an HCP they are interacting with.
    """
    db = SessionLocal()
    try:
        hcps = db.query(HCP).filter(
            (HCP.name.ilike(f"%{query}%")) | 
            (HCP.specialty.ilike(f"%{query}%")) | 
            (HCP.clinic_name.ilike(f"%{query}%"))
        ).all()
        
        result = []
        for h in hcps:
            result.append({
                "id": h.id,
                "name": h.name,
                "specialty": h.specialty,
                "clinic_name": h.clinic_name,
                "email": h.email,
                "phone": h.phone,
                "address": h.address
            })
        return result
    finally:
        db.close()

@tool
def get_hcp_history_tool(hcp_id: int) -> Dict[str, Any]:
    """
    Retrieve the historical details and past interactions for a specific HCP.
    Useful to provide context to the agent and field representative about previous discussions.
    """
    db = SessionLocal()
    try:
        hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
        if not hcp:
            return {"error": f"HCP with ID {hcp_id} not found."}
            
        interactions = db.query(Interaction).filter(Interaction.hcp_id == hcp_id).order_by(Interaction.date.desc()).all()
        
        history = []
        for item in interactions:
            topics = [t.topic_name for t in item.topics]
            follow_ups = [{"action_item": f.action_item, "due_date": str(f.due_date), "status": f.status} for f in item.follow_ups]
            history.append({
                "id": item.id,
                "date": str(item.date),
                "channel": item.channel,
                "notes": item.notes,
                "summary": item.summary,
                "sentiment": item.sentiment,
                "topics": topics,
                "follow_ups": follow_ups
            })
            
        return {
            "hcp_info": {
                "id": hcp.id,
                "name": hcp.name,
                "specialty": hcp.specialty,
                "clinic_name": hcp.clinic_name
            },
            "recent_interactions": history
        }
    finally:
        db.close()

@tool
def log_interaction_tool(
    hcp_id: int,
    notes: str,
    channel: str = "In-person",
    date_str: Optional[str] = None,
    custom_summary: Optional[str] = None,
    custom_sentiment: Optional[str] = None,
    custom_topics: Optional[List[str]] = None,
    custom_follow_ups: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, Any]:
    """
    Create and save a new interaction log for an HCP in the CRM database.
    This tool performs entity extraction, sentiment analysis, and topic tagging on the raw notes
    (via the Groq LLM or fallback analyzer) to store structured interaction information.
    """
    db = SessionLocal()
    try:
        # Check if HCP exists
        hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
        if not hcp:
            return {"error": f"Cannot log interaction. HCP with ID {hcp_id} does not exist."}
            
        # Parse or default date
        interaction_date = datetime.datetime.utcnow()
        if date_str:
            try:
                interaction_date = datetime.datetime.fromisoformat(date_str)
            except ValueError:
                pass
                
        # Perform LLM analysis on notes for summary, sentiment, topics, and follow ups
        analysis = get_llm_analysis(notes)
        
        summary = custom_summary if custom_summary else analysis.get("summary")
        sentiment = custom_sentiment if custom_sentiment else analysis.get("sentiment")
        
        # Merge topics
        topics_list = custom_topics if custom_topics is not None else analysis.get("topics", [])
        
        # Create interaction model
        interaction = Interaction(
            hcp_id=hcp_id,
            date=interaction_date,
            channel=channel,
            notes=notes,
            summary=summary,
            sentiment=sentiment
        )
        db.add(interaction)
        db.flush() # Populate interaction ID
        
        # Add Topics
        for t_name in topics_list:
            topic = DiscussionTopic(interaction_id=interaction.id, topic_name=t_name)
            db.add(topic)
            
        # Add Follow ups
        follow_ups_saved = []
        follow_ups_list = custom_follow_ups if custom_follow_ups is not None else []
        
        # If follow_ups are not custom defined, use the ones extracted by LLM
        if custom_follow_ups is None:
            extracted_followups = analysis.get("follow_ups", [])
            for ext_f in extracted_followups:
                days = ext_f.get("days_out", 7)
                due = datetime.date.today() + datetime.timedelta(days=days)
                follow_ups_list.append({
                    "action_item": ext_f.get("action_item"),
                    "due_date": str(due)
                })
                
        for fu in follow_ups_list:
            due_date = None
            if fu.get("due_date"):
                try:
                    due_date = datetime.datetime.strptime(fu["due_date"], "%Y-%m-%d").date()
                except ValueError:
                    due_date = datetime.date.today() + datetime.timedelta(days=7)
            else:
                due_date = datetime.date.today() + datetime.timedelta(days=7)
                
            follow_up = FollowUp(
                interaction_id=interaction.id,
                action_item=fu["action_item"],
                due_date=due_date,
                status=fu.get("status", "Pending")
            )
            db.add(follow_up)
            follow_ups_saved.append({
                "action_item": follow_up.action_item,
                "due_date": str(follow_up.due_date),
                "status": follow_up.status
            })
            
        db.commit()
        
        return {
            "success": True,
            "interaction_id": interaction.id,
            "hcp_name": hcp.name,
            "date": str(interaction.date),
            "channel": interaction.channel,
            "summary": interaction.summary,
            "sentiment": interaction.sentiment,
            "topics": topics_list,
            "follow_ups": follow_ups_saved
        }
    except Exception as e:
        db.rollback()
        return {"success": False, "error": str(e)}
    finally:
        db.close()

@tool
def edit_interaction_tool(
    interaction_id: int,
    notes: Optional[str] = None,
    channel: Optional[str] = None,
    date_str: Optional[str] = None,
    summary: Optional[str] = None,
    sentiment: Optional[str] = None,
    topics: Optional[List[str]] = None,
    follow_ups: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, Any]:
    """
    Modify and update an existing interaction entry by its ID.
    Supports updating core fields (notes, channel, date, summary, sentiment) 
    as well as replacing the associated topics and follow-ups.
    """
    db = SessionLocal()
    try:
        interaction = db.query(Interaction).filter(Interaction.id == interaction_id).first()
        if not interaction:
            return {"error": f"Interaction with ID {interaction_id} not found."}
            
        # Update core fields
        if notes is not None:
            interaction.notes = notes
            # Re-generate summary and sentiment if only notes are updated and no custom overrides
            if summary is None or sentiment is None:
                analysis = get_llm_analysis(notes)
                if summary is None:
                    interaction.summary = analysis.get("summary")
                if sentiment is None:
                    interaction.sentiment = analysis.get("sentiment")
                    
        if channel is not None:
            interaction.channel = channel
        if date_str is not None:
            try:
                interaction.date = datetime.datetime.fromisoformat(date_str)
            except ValueError:
                pass
        if summary is not None:
            interaction.summary = summary
        if sentiment is not None:
            interaction.sentiment = sentiment
            
        # Update Topics if supplied
        if topics is not None:
            # Delete old ones
            db.query(DiscussionTopic).filter(DiscussionTopic.interaction_id == interaction_id).delete()
            # Add new ones
            for t_name in topics:
                db.add(DiscussionTopic(interaction_id=interaction_id, topic_name=t_name))
                
        # Update Follow-ups if supplied
        if follow_ups is not None:
            # Delete old ones
            db.query(FollowUp).filter(FollowUp.interaction_id == interaction_id).delete()
            # Add new ones
            for fu in follow_ups:
                due_date = None
                if fu.get("due_date"):
                    try:
                        due_date = datetime.datetime.strptime(fu["due_date"], "%Y-%m-%d").date()
                    except ValueError:
                        due_date = datetime.date.today() + datetime.timedelta(days=7)
                else:
                    due_date = datetime.date.today() + datetime.timedelta(days=7)
                    
                db.add(FollowUp(
                    interaction_id=interaction_id,
                    action_item=fu["action_item"],
                    due_date=due_date,
                    status=fu.get("status", "Pending")
                ))
                
        db.commit()
        
        # Reload to get updated relationships
        db.refresh(interaction)
        
        return {
            "success": True,
            "interaction_id": interaction.id,
            "date": str(interaction.date),
            "channel": interaction.channel,
            "notes": interaction.notes,
            "summary": interaction.summary,
            "sentiment": interaction.sentiment,
            "topics": [t.topic_name for t in interaction.topics],
            "follow_ups": [{"action_item": f.action_item, "due_date": str(f.due_date), "status": f.status} for f in interaction.follow_ups]
        }
    except Exception as e:
        db.rollback()
        return {"success": False, "error": str(e)}
    finally:
        db.close()

@tool
def schedule_follow_up_tool(
    hcp_id: int,
    action_item: str,
    due_date: str
) -> Dict[str, Any]:
    """
    Directly schedule a future action/follow-up event for a specific HCP.
    If there is a recent interaction, it links to it, otherwise it attaches to the most recent one.
    """
    db = SessionLocal()
    try:
        # Check HCP
        hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
        if not hcp:
            return {"error": f"HCP with ID {hcp_id} not found."}
            
        # Get latest interaction to link to
        latest_interaction = db.query(Interaction).filter(Interaction.hcp_id == hcp_id).order_by(Interaction.date.desc()).first()
        
        if not latest_interaction:
            # Create a shell interaction to link the follow up
            latest_interaction = Interaction(
                hcp_id=hcp_id,
                channel="Admin",
                notes="Follow-up scheduled outside of standard meeting.",
                summary="Follow-up scheduled.",
                sentiment="Neutral"
            )
            db.add(latest_interaction)
            db.flush()
            
        # Parse due date
        try:
            parsed_due_date = datetime.datetime.strptime(due_date, "%Y-%m-%d").date()
        except ValueError:
            parsed_due_date = datetime.date.today() + datetime.timedelta(days=7)
            
        follow_up = FollowUp(
            interaction_id=latest_interaction.id,
            action_item=action_item,
            due_date=parsed_due_date,
            status="Pending"
        )
        db.add(follow_up)
        db.commit()
        
        return {
            "success": True,
            "follow_up_id": follow_up.id,
            "hcp_name": hcp.name,
            "action_item": follow_up.action_item,
            "due_date": str(follow_up.due_date),
            "status": follow_up.status
        }
    except Exception as e:
        db.rollback()
        return {"success": False, "error": str(e)}
    finally:
        db.close()
