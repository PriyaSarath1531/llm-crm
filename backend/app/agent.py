from typing import TypedDict, List, Dict, Any, Sequence, Annotated, Optional
import operator
import json
import requests
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, SystemMessage
from langchain_core.tools import tool
from langgraph.graph import StateGraph, END
from app.config import settings
from app.tools import search_hcp_tool, get_hcp_history_tool, log_interaction_tool, edit_interaction_tool, schedule_follow_up_tool

# Define agent state
class AgentState(TypedDict):
    messages: Annotated[Sequence[BaseMessage], operator.add]
    hcp_id: Optional[int]
    current_form_data: Dict[str, Any]
    form_updated: bool
    suggestions: List[str]
    last_response: Optional[str]

# Bind tools
tools = [search_hcp_tool, get_hcp_history_tool, log_interaction_tool, edit_interaction_tool, schedule_follow_up_tool]
tool_map = {t.name: t for t in tools}

def run_groq_llm(messages: List[Dict[str, str]], json_format: bool = False) -> str:
    """Helper to query Groq API directly, with graceful fallback to simulated AI responses."""
    if not settings.GROQ_API_KEY:
        raise ValueError("Groq API key not configured")
        
    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": settings.GROQ_MODEL,
        "messages": messages,
        "temperature": 0.2
    }
    if json_format:
        payload["response_format"] = {"type": "json_object"}
        
    response = requests.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=payload, timeout=10)
    if response.status_code == 200:
        return response.json()["choices"][0]["message"]["content"].strip()
    else:
        raise RuntimeError(f"Groq API Error {response.status_code}: {response.text}")

def fallback_extractor(text: str, current_data: Dict[str, Any]) -> Dict[str, Any]:
    """Basic keyword and rule-based parser when Groq is unavailable."""
    data = dict(current_data)
    text_lower = text.lower()
    
    # Extract channel
    if "email" in text_lower:
        data["channel"] = "Email"
    elif "virtual" in text_lower or "zoom" in text_lower or "teams" in text_lower or "online" in text_lower:
        data["channel"] = "Virtual"
    elif "phone" in text_lower or "call" in text_lower:
        data["channel"] = "Phone"
    elif "in person" in text_lower or "met" in text_lower or "visited" in text_lower or "in-person" in text_lower:
        data["channel"] = "In-person"
        
    # Extract topics
    topics = set(data.get("topics", []))
    if "efficacy" in text_lower or "effective" in text_lower or "clinical benefits" in text_lower:
        topics.add("Product Efficacy")
    if "safety" in text_lower or "side effect" in text_lower or "adverse" in text_lower:
        topics.add("Safety & Side Effects")
    if "price" in text_lower or "pricing" in text_lower or "cost" in text_lower or "insurance" in text_lower:
        topics.add("Pricing & Access")
    if "sample" in text_lower:
        topics.add("Sample Request")
    if topics:
        data["topics"] = list(topics)
        
    # Extract follow-ups
    follow_ups = list(data.get("follow_ups", []))
    if "send" in text_lower or "email the slides" in text_lower:
        if not any(f["action_item"] == "Send clinical documents" for f in follow_ups):
            follow_ups.append({"action_item": "Send clinical documents", "due_date": str(datetime.date.today() + datetime.timedelta(days=3)), "status": "Pending"})
    if "sample" in text_lower:
        if not any("sample" in f["action_item"].lower() for f in follow_ups):
            follow_ups.append({"action_item": "Deliver requested drug samples", "due_date": str(datetime.date.today() + datetime.timedelta(days=5)), "status": "Pending"})
    if "follow up" in text_lower or "next week" in text_lower:
        if not any("follow up" in f["action_item"].lower() for f in follow_ups):
            follow_ups.append({"action_item": "Follow up meeting", "due_date": str(datetime.date.today() + datetime.timedelta(days=7)), "status": "Pending"})
            
    if follow_ups:
        data["follow_ups"] = follow_ups
        
    # Update notes
    if "notes" not in data or not data["notes"]:
        data["notes"] = text
    else:
        # Append only if it's a new thought
        if text not in data["notes"]:
            data["notes"] = data["notes"] + "\n" + text
            
    return data

import datetime

def extraction_node(state: AgentState) -> Dict[str, Any]:
    """Node that analyzes the latest user message and updates form fields in the state."""
    messages = state.get("messages", [])
    if not messages:
        return {"form_updated": False}
        
    last_user_message = [m.content for m in messages if isinstance(m, HumanMessage)]
    if not last_user_message:
        return {"form_updated": False}
        
    latest_text = last_user_message[-1]
    current_form = state.get("current_form_data", {})
    
    # Default form values
    updated_form = {
        "hcp_id": state.get("hcp_id") or current_form.get("hcp_id"),
        "date": current_form.get("date", datetime.datetime.now().strftime("%Y-%m-%dT%H:%M")),
        "channel": current_form.get("channel", "In-person"),
        "notes": current_form.get("notes", ""),
        "summary": current_form.get("summary", ""),
        "sentiment": current_form.get("sentiment", "Neutral"),
        "topics": current_form.get("topics", []),
        "follow_ups": current_form.get("follow_ups", [])
    }
    
    form_updated = False
    
    try:
        if settings.GROQ_API_KEY:
            prompt = f"""
            Identify if any HCP interaction details can be extracted from this message. 
            Message: "{latest_text}"
            
            Current Form State:
            {json.dumps(updated_form)}
            
            Extract updates and merge them into a single JSON object. Output ONLY the JSON with the updated state matching these fields:
            - channel: In-person, Virtual, Email, Phone
            - notes: Extract detailed description or append details
            - topics: List of topics discussed (e.g. Product Efficacy, Safety & Side Effects, Pricing & Access, Sample Request)
            - follow_ups: List of objects with action_item, due_date (YYYY-MM-DD), status (Pending)
            - sentiment: Positive, Neutral, Negative
            - summary: Brief summary
            
            Return a complete JSON containing all these fields (even if unchanged, keep the existing values from Current Form State).
            Do not include markdown codeblocks (```json).
            """
            
            payload_msgs = [
                {"role": "system", "content": "You are an entity extractor. Return JSON only."},
                {"role": "user", "content": prompt}
            ]
            response = run_groq_llm(payload_msgs, json_format=True)
            if response.startswith("```"):
                response = response.replace("```json", "").replace("```", "").strip()
            extracted = json.loads(response)
            
            # Verify if anything changed
            for k in ["channel", "notes", "summary", "sentiment", "topics", "follow_ups"]:
                if extracted.get(k) != updated_form.get(k):
                    form_updated = True
                    updated_form[k] = extracted[k]
        else:
            # Local parser
            new_form = fallback_extractor(latest_text, updated_form)
            if new_form != updated_form:
                form_updated = True
                updated_form = new_form
    except Exception as e:
        print(f"Error in extraction node: {e}")
        # Fallback to local rule-based extractor
        new_form = fallback_extractor(latest_text, updated_form)
        if new_form != updated_form:
            form_updated = True
            updated_form = new_form
            
    return {"current_form_data": updated_form, "form_updated": form_updated}

def assistant_node(state: AgentState) -> Dict[str, Any]:
    """Node that handles conversational replies and decides if a tool should be executed."""
    messages = state.get("messages", [])
    current_form = state.get("current_form_data", {})
    hcp_id = state.get("hcp_id")
    
    # Context prompt
    system_prompt = f"""
    You are an AI assistant for a life sciences CRM. You help medical sales representatives log their interactions with Healthcare Professionals (HCPs).
    
    Current selected HCP ID: {hcp_id or "Not Selected"}
    Current log data draft:
    {json.dumps(current_form, indent=2)}
    
    Help the rep log or edit interactions. If they write about a meeting, summarize it, and offer to log it using 'log_interaction_tool'.
    If fields like 'channel' or 'follow_ups' are missing, politely ask them to clarify (e.g. "I've drafted the notes for Dr. Smith, but did you schedule a follow up?").
    
    You have access to these tools:
    - search_hcp_tool: Search for HCPs by name or specialty.
    - get_hcp_history_tool: View past interactions for an HCP.
    - log_interaction_tool: Saves the current interaction in the database.
    - edit_interaction_tool: Modifies an existing logged interaction.
    - schedule_follow_up_tool: Schedule a task for an HCP.
    
    If the user instructs to log the interaction or save, execute the `log_interaction_tool` with the current form data.
    If the user asks to search an HCP, use `search_hcp_tool`.
    
    To call a tool, reply in this JSON format:
    {{
      "tool_call": {{
        "name": "tool_name",
        "arguments": {{ ... }}
      }},
      "reply": "Conversational reply explaining what you are doing"
    }}
    
    Otherwise, if no tool call is needed, return:
    {{
      "reply": "Your message to the user here",
      "suggestions": ["Suggested action 1", "Suggested action 2"]
    }}
    
    Always return a clean JSON. Do not include markdown tags.
    """
    
    formatted_history = []
    formatted_history.append({"role": "system", "content": system_prompt})
    
    for m in messages[-6:]:  # limit context window
        if isinstance(m, HumanMessage):
            formatted_history.append({"role": "user", "content": m.content})
        elif isinstance(m, AIMessage):
            formatted_history.append({"role": "assistant", "content": m.content})
            
    # Suggestions default
    suggestions = ["Log this interaction", "Search HCPs", "Add a follow up task"]
    reply = "I've updated the draft interaction log on the right panel. Let me know if you would like me to save it, or if there's any other details to add."
    tool_call = None
    
    try:
        if settings.GROQ_API_KEY:
            raw_response = run_groq_llm(formatted_history, json_format=True)
            if raw_response.startswith("```"):
                raw_response = raw_response.replace("```json", "").replace("```", "").strip()
            parsed = json.loads(raw_response)
            reply = parsed.get("reply", reply)
            suggestions = parsed.get("suggestions", suggestions)
            tool_call = parsed.get("tool_call")
        else:
            # Fallback local conversational simulator
            last_text = messages[-1].content.lower() if messages else ""
            if "log" in last_text or "save" in last_text or "submit" in last_text:
                if hcp_id:
                    tool_call = {
                        "name": "log_interaction_tool",
                        "arguments": {
                            "hcp_id": hcp_id,
                            "notes": current_form.get("notes", "No notes"),
                            "channel": current_form.get("channel", "In-person"),
                            "custom_summary": current_form.get("summary"),
                            "custom_sentiment": current_form.get("sentiment"),
                            "custom_topics": current_form.get("topics"),
                            "custom_follow_ups": current_form.get("follow_ups")
                        }
                    }
                    reply = "Saving the interaction to the database now..."
                else:
                    reply = "Please select or search for an HCP first before saving the interaction log."
            elif "search" in last_text or "find" in last_text:
                query = "Sarah" # default search
                for word in last_text.split():
                    if word not in ["search", "find", "for", "hcp", "dr", "dr.", "doctor"]:
                        query = word
                        break
                tool_call = {
                    "name": "search_hcp_tool",
                    "arguments": {"query": query}
                }
                reply = f"Searching the directory for HCPs matching '{query}'..."
            else:
                if current_form.get("notes"):
                    reply = f"I've analyzed your notes and updated the draft form on the right. I've tagged topics: {', '.join(current_form.get('topics', [])) or 'None'} and extracted {len(current_form.get('follow_ups', []))} follow-up tasks. Ready to log?"
                    suggestions = ["Yes, log this interaction", "Change channel to Virtual", "Add follow up: Send clinical study"]
                else:
                    reply = "Hello! I am your AI sales assistant. Tell me about your HCP interaction (e.g. 'Met Dr. Sarah today and discussed side effects') and I will draft the log details for you."
                    suggestions = ["Search HCP 'Sarah'", "Show Dr. Smith's history", "Help me log a virtual meeting"]
    except Exception as e:
        print(f"Error in assistant node: {e}")
        
    ai_msg_content = reply
    if tool_call:
        ai_msg_content = f"{reply} [Calling tool {tool_call['name']}]"
        
    state_updates = {
        "messages": [AIMessage(content=ai_msg_content)],
        "last_response": reply,
        "suggestions": suggestions
    }
    
    # If a tool call was determined, execute it directly in the node to simplify LangGraph flow
    if tool_call:
        t_name = tool_call["name"]
        t_args = tool_call["arguments"]
        if t_name in tool_map:
            try:
                print(f"Executing tool {t_name} with args {t_args}")
                tool_res = tool_map[t_name].invoke(t_args)
                # Format result back into assistant reply
                if isinstance(tool_res, dict) and tool_res.get("success"):
                    reply = f"Successfully completed! {t_name.replace('_', ' ').title()}: Saved interaction ID {tool_res.get('interaction_id')} for {tool_res.get('hcp_name')}."
                    if t_name == "log_interaction_tool":
                        state_updates["current_form_data"] = {}
                        state_updates["form_status"] = "saved"
                else:
                    reply = f"Ran {t_name.replace('_', ' ')}. Result: {json.dumps(tool_res)}"
                    
                state_updates["last_response"] = reply
                state_updates["messages"] = [AIMessage(content=reply)]
            except Exception as tool_err:
                print(f"Tool execution failed: {tool_err}")
                state_updates["last_response"] = f"Failed to run tool {t_name}: {tool_err}"
                state_updates["messages"] = [AIMessage(content=f"Error executing {t_name}.")]
                
    return state_updates

# Build the LangGraph
workflow = StateGraph(AgentState)

# Add nodes
workflow.add_node("extractor", extraction_node)
workflow.add_node("assistant", assistant_node)

# Add edges
workflow.set_entry_point("extractor")
workflow.add_edge("extractor", "assistant")
workflow.add_edge("assistant", END)

# Compile
agent_graph = workflow.compile()
