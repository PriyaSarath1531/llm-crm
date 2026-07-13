import datetime
from app.database import engine, Base, SessionLocal
from app.models import HCP, Interaction, DiscussionTopic, FollowUp

def seed_db():
    # Create tables
    Base.metadata.create_all(bind=engine)
    print("Database tables created.")

    db = SessionLocal()
    try:
        # Check if already seeded
        if db.query(HCP).count() > 0:
            print("Database already contains data. Seeding skipped.")
            return

        print("Seeding database with sample HCPs and interactions...")

        # Create HCPs
        hcp1 = HCP(
            name="Dr. Sarah Jenkins",
            specialty="Cardiology",
            clinic_name="Metro Heart & Vascular Center",
            email="sjenkins@metroheart.com",
            phone="555-0198",
            address="100 Medical Plaza, Suite 400, Chicago, IL"
        )
        hcp2 = HCP(
            name="Dr. Robert Chen",
            specialty="Oncology",
            clinic_name="City Cancer Institute",
            email="r.chen@citycancer.org",
            phone="555-0244",
            address="250 Oncology Way, Boston, MA"
        )
        hcp3 = HCP(
            name="Dr. Emily Stone",
            specialty="Pediatrics",
            clinic_name="Lakeside Pediatric Partners",
            email="emstone@lakesidepeds.com",
            phone="555-0312",
            address="78 Shoreline Dr, Seattle, WA"
        )

        db.add_all([hcp1, hcp2, hcp3])
        db.flush() # Generate IDs

        # Add mock historical interactions for Dr. Sarah Jenkins
        int1 = Interaction(
            hcp_id=hcp1.id,
            date=datetime.datetime.utcnow() - datetime.timedelta(days=30),
            channel="In-person",
            notes="Met Dr. Jenkins in her clinic. Discussed Cardiox dosing guidelines. She mentioned that some older patients experience minor dizziness, but overall efficacy is strong. Agreed to try samples on 5 new patients.",
            summary="Discussed Cardiox dosing guidelines. Dr. Jenkins reported high efficacy but noted occasional dizziness in geriatric patients.",
            sentiment="Positive"
        )
        db.add(int1)
        db.flush()

        # Add Topics for Interaction 1
        db.add_all([
            DiscussionTopic(interaction_id=int1.id, topic_name="Product Efficacy"),
            DiscussionTopic(interaction_id=int1.id, topic_name="Safety & Side Effects"),
            DiscussionTopic(interaction_id=int1.id, topic_name="Sample Request")
        ])

        # Add Follow ups for Interaction 1
        db.add(FollowUp(
            interaction_id=int1.id,
            action_item="Deliver Cardiox samples (5 units)",
            due_date=datetime.date.today() - datetime.timedelta(days=25),
            status="Completed"
        ))

        # Add a second historical interaction for Dr. Robert Chen
        int2 = Interaction(
            hcp_id=hcp2.id,
            date=datetime.datetime.utcnow() - datetime.timedelta(days=15),
            channel="Virtual",
            notes="Virtual briefing with Dr. Chen on Oncoblast-9 phase III safety endpoints. He asked about long-term cardiac toxicity profiles. Rep promised to follow up with the medical affairs briefing documents.",
            summary="Conducted virtual safety briefing for Oncoblast-9. Dr. Chen requested data regarding cardiac toxicity.",
            sentiment="Neutral"
        )
        db.add(int2)
        db.flush()

        db.add_all([
            DiscussionTopic(interaction_id=int2.id, topic_name="Safety & Side Effects"),
            DiscussionTopic(interaction_id=int2.id, topic_name="Clinical Trials")
        ])

        db.add(FollowUp(
            interaction_id=int2.id,
            action_item="Email Cardiotoxicity Safety Briefing paper to Dr. Chen",
            due_date=datetime.date.today() - datetime.timedelta(days=10),
            status="Completed"
        ))

        db.commit()
        print("Database successfully seeded.")
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_db()
