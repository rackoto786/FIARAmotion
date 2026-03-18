from flask import Blueprint, jsonify, request

from .. import db
from ..models import Planning, Vehicle, Driver, User, Mission
from ..utils.email_utils import send_planning_creation_alert, send_planning_status_notification
from ..utils.auth_utils import token_required
from flask import g

bp = Blueprint("planning", __name__)
 
PRIORITY_MAP = {
    "Critique": 1,
    "Haute": 2,
    "Moyenne": 3,
    "Basse": 4
}


def planning_to_dict(p: Planning) -> dict:
    d = {
        "id": p.id,
        "vehiculeId": p.vehicule_id,
        "conducteurId": p.conducteur_id,
        "dateDebut": p.date_debut.isoformat(),
        "dateFin": p.date_fin.isoformat(),
        "type": p.type,
        "description": p.description,
        "missionnaire": p.missionnaire,
        "nombreMissionnaires": p.nombre_missionnaires,
        "status": p.status,
        "createdById": p.created_by_id,
        "createdByName": p.created_by.name if (p.created_by and p.created_by.name) else "Système",
        "priorite": p.priorite,
        "numeroOm": p.numero_om,
        "zone": p.zone,
        "mission_id": p.mission_id,
        "type_mission": p.type_mission,
        "is_recurrent": p.is_recurrent,
        "recurrence_jours": p.recurrence_jours,
        "recurrence_fin": p.recurrence_fin.isoformat() if p.recurrence_fin else None
    }
    
    # Enrich with mission data if linked
    if p.mission:
        m = p.mission
        d.update({
            "vehiculeId": m.vehicule_id,
            "conducteurId": m.conducteur_id,
            "missionnaire": m.missionnaire or p.missionnaire,
            "nombreMissionnaires": m.nombre_missionnaires or p.nombre_missionnaires,
            "lieuDepart": m.lieu_depart,
            "lieuDestination": m.lieu_destination,
            "kilometrageDepart": m.kilometrage_depart,
            "titre": m.titre,
            "priorite_label": m.priorite,
            "description": m.description or p.description,
            "distancePrevue": m.distance_prevue,
            "trajet": m.trajet,
            "mission_reference": m.reference
        })
    return d


@bp.get("/")
def list_planning():
    items = Planning.query.order_by(Planning.priorite.asc(), Planning.date_debut.asc()).all()
    return jsonify([planning_to_dict(p) for p in items]), 200



# Helper to get current user (DEPRECATED: Use @token_required and g.user)
def get_current_user():
    return g.user if hasattr(g, 'user') else None

@bp.post("/")
@token_required
def create_planning():
    user = get_current_user()
    if not user:
        return jsonify({"error": "Non authentifié"}), 401

    data = request.get_json() or {}

    required_fields = [
        "dateDebut",
        "dateFin",
        "type",
        "description",
    ]
    missing = [f for f in required_fields if f not in data]
    if missing:
        return jsonify({"error": f"Champs manquants: {', '.join(missing)}"}), 400

    # Validation Zone/Numero OM
    if data.get("zone") == "periferie" and not data.get("numeroOm"):
             return jsonify({"error": "Le numéro d'OM est obligatoire pour une réservation en périphérie"}), 400

    v_id = data.get("vehiculeId")
    if v_id == "": v_id = None
    
    c_id = data.get("conducteurId")
    if c_id == "": c_id = None

    vehicle = None
    if v_id:
        vehicle = Vehicle.query.get_or_404(v_id)
    if c_id:
        Driver.query.get_or_404(c_id)

    import uuid
    from datetime import datetime, date

    # Parse dates safely
    try:
        date_debut = datetime.fromisoformat(data["dateDebut"].replace("Z", "+00:00"))
        date_fin = datetime.fromisoformat(data["dateFin"].replace("Z", "+00:00"))
    except ValueError:
        from datetime import date as py_date
        d_debut = py_date.fromisoformat(data["dateDebut"])
        d_fin = py_date.fromisoformat(data["dateFin"])
        date_debut = datetime(d_debut.year, d_debut.month, d_debut.day, 8, 0, 0)
        date_fin = datetime(d_fin.year, d_fin.month, d_fin.day, 18, 0, 0)

    # Auto-assign priority if not provided
    priority = data.get("priorite_val")
    if priority is None:
        p_label = data.get("priorite", "Moyenne")
        priority = PRIORITY_MAP.get(p_label, 3)

    # Parse recurrence end date early (needed when creating Planning object)
    rec_fin = None
    if data.get("is_recurrent") and data.get("recurrence_fin"):
        try:
            rec_fin = datetime.fromisoformat(data["recurrence_fin"].replace("Z", "+00:00")).date()
        except ValueError:
            rec_fin = date.fromisoformat(data["recurrence_fin"])

    # Create Mission first if it's a mission type
    mission_id = None
    if data.get("type") == "mission" or data.get("titre") or data.get("missionnaire"):
        mission_uuid = str(uuid.uuid4())
        today_str = date.today().strftime("%Y%m%d")
        short_id = mission_uuid[:4].upper()
        reference = f"MIS-{today_str}-{short_id}"

        # Combine destinations into trajet
        destinations = data.get("destinations", [])
        trajet = " --> ".join([d for d in destinations if d])
        
        # Calculate hours from dates
        h_depart = date_debut.hour + date_debut.minute / 60.0
        h_retour = date_fin.hour + date_fin.minute / 60.0

        m = Mission(
            id=mission_uuid,
            reference=reference,
            missionnaire=data.get("missionnaire") or user.name,
            nombre_missionnaires=int(data.get("nombreMissionnaires") or 1),
            vehicule_id=v_id,
            conducteur_id=c_id,
            date_debut=date_debut.date(),
            date_fin=date_fin.date(),
            heure_depart=h_depart,
            heure_retour=h_retour,
            lieu_depart=data.get("lieuDepart", "CAMPUS"),
            lieu_destination=data.get("lieuDestination") or (destinations[-1] if destinations else ""),
            kilometrage_depart=int(data.get("kilometrageDepart") or 0),
            state="nouveau",
            created_by_id=user.id,
            titre=data.get("titre"),
            priorite=data.get("priorite", "Moyenne"), # String label
            numero_om=data.get("numeroOm"),
            zone=data.get("zone", "ville"),
            distance_prevue=float(data.get("distancePrevue") or 0),
            trajet=trajet,
            description=data.get("description")
        )
        db.session.add(m)
        mission_id = m.id

    p = Planning(
        id=data.get("id") or str(uuid.uuid4()),
        vehicule_id=v_id,
        conducteur_id=c_id,
        date_debut=date_debut,
        date_fin=date_fin,
        type=data["type"],
        type_mission=data.get("type_mission", "standard"),
        missionnaire=data.get("missionnaire") or user.name,
        nombre_missionnaires=int(data.get("nombreMissionnaires") or 1),
        description=data["description"] or f"Mission: {data.get('titre', '')}",
        status="en_attente",
        created_by_id=user.id,
        priorite=priority,
        numero_om=data.get("numeroOm"),
        zone=data.get("zone", "ville"),
        mission_id=mission_id,
        is_recurrent=data.get("is_recurrent", False),
        recurrence_jours=data.get("recurrence_jours"),
        recurrence_fin=rec_fin if data.get("is_recurrent") else None
    )
    db.session.add(p)
    db.session.commit()

    # Alerting
    try:
        send_planning_creation_alert(p, vehicle)
    except Exception as e:
        print(f"Error triggering alert: {e}")

    from ..utils.notification_utils import create_notification
    create_notification(
        title="Nouvelle demande de réservation",
        message=f"Une nouvelle demande de réservation ({p.type}) a été créée" + (f" pour le véhicule {vehicle.immatriculation}" if vehicle else " (véhicule non assigné)") + ".",
        type="info",
        target_role="admin,technician",
        link="/planning"
    )

    from ..utils import log_action
    log_action(action="Création", entite="Planning", entite_id=p.id, details=f"Demande de réservation {p.type}" + (f" pour {vehicle.immatriculation}" if vehicle else ""))

    # Handle Recurrence — generate additional occurrences
    if data.get("is_recurrent") and data.get("recurrence_jours") and rec_fin:
        from datetime import timedelta
        
        days_to_repeat = [int(d) for d in str(data["recurrence_jours"]).split(",")]
        current_date = date_debut + timedelta(days=1)
        
        while current_date.date() <= rec_fin:
            if current_date.weekday() in days_to_repeat:
                # Create a new planning entry for this day
                occ_start = datetime(current_date.year, current_date.month, current_date.day, date_debut.hour, date_debut.minute)
                occ_end = datetime(current_date.year, current_date.month, current_date.day, date_fin.hour, date_fin.minute)
                
                new_p = Planning(
                    id=str(uuid.uuid4()),
                    vehicule_id=v_id,
                    conducteur_id=c_id,
                    date_debut=occ_start,
                    date_fin=occ_end,
                    type=data["type"],
                    type_mission=data.get("type_mission", "standard"),
                    missionnaire=data.get("missionnaire") or user.name,
                    nombre_missionnaires=int(data.get("nombreMissionnaires") or 1),
                    description=data["description"] or f"Mission (Récurrente): {data.get('titre', '')}",
                    status="en_attente",
                    created_by_id=user.id,
                    priorite=priority,
                    numero_om=data.get("numeroOm"),
                    zone=data.get("zone", "ville"),
                    is_recurrent=False # Occurrences themselves are not "recurrent sources"
                )
                db.session.add(new_p)
            current_date += timedelta(days=1)
        db.session.commit()

    return jsonify(planning_to_dict(p)), 201


@bp.get("/<string:planning_id>")
def get_planning(planning_id: str):
    p = Planning.query.get_or_404(planning_id)
    return jsonify(planning_to_dict(p)), 200


@bp.put("/<string:planning_id>")
@bp.patch("/<string:planning_id>")
@token_required
def update_planning(planning_id: str):
    user = get_current_user()
    if not user:
        return jsonify({"error": "Non authentifié"}), 401

    try:
        p = Planning.query.get_or_404(planning_id)
        
        # Check permissions: Admin or Technician only
        if user.role not in ['admin', 'technician']:
            return jsonify({"error": "Vous n'avez pas la permission de modifier cette réservation"}), 403

        data = request.get_json() or {}
        old_status = p.status

        for field in ["type", "description", "status"]:
            if field in data:
                setattr(p, field, data[field])
        
        if "missionnaire" in data:
            p.missionnaire = data["missionnaire"]
        if "nombreMissionnaires" in data:
            p.nombre_missionnaires = int(data["nombreMissionnaires"] or 1)
        
        if "priorite" in data:
            if isinstance(data["priorite"], int):
                p.priorite = data["priorite"]
            else:
                p.priorite = PRIORITY_MAP.get(data["priorite"], 3)
        
        if "numeroOm" in data:
            p.numero_om = data["numeroOm"]
        if "zone" in data:
            p.zone = data["zone"]


        import uuid
        from datetime import datetime
        
        # Helper for date parsing
        def parse_date(d_str):
            try:
                # Handle empty strings if they slip through
                if not d_str: 
                    raise ValueError("Date string is empty")
                return datetime.fromisoformat(d_str.replace("Z", "+00:00"))
            except ValueError:
                from datetime import date
                d = date.fromisoformat(d_str)
                # If only date string, convert to datetime at midnight or similar
                return datetime(d.year, d.month, d.day, 0, 0, 0)

        if "dateDebut" in data:
            p.date_debut = parse_date(data["dateDebut"])
        if "dateFin" in data:
            p.date_fin = parse_date(data["dateFin"])

        if "vehiculeId" in data:
            Vehicle.query.get_or_404(data["vehiculeId"])
            p.vehicule_id = data["vehiculeId"]

        if "conducteurId" in data:
            # Handle explicit null/empty string to remove driver
            if data["conducteurId"] == "" or data["conducteurId"] is None:
                p.conducteur_id = None
            else:
                Driver.query.get_or_404(data["conducteurId"])
                p.conducteur_id = data["conducteurId"]

        # Sync with linked mission
        if p.type == "mission":
            m = p.mission
            if not m:
                # Create on the fly if missing
                import uuid
                from datetime import date as py_date
                mission_uuid = str(uuid.uuid4())
                today_str = py_date.today().strftime("%Y%m%d")
                short_id = mission_uuid[:4].upper()
                reference = f"MIS-{today_str}-{short_id}"
                
                m = Mission(
                    id=mission_uuid,
                    reference=reference,
                    vehicule_id=p.vehicule_id,
                    conducteur_id=p.conducteur_id,
                    date_debut=p.date_debut.date(),
                    date_fin=p.date_fin.date(),
                    missionnaire=p.missionnaire,
                    nombre_missionnaires=p.nombre_missionnaires,
                    state="nouveau",
                    created_by_id=user.id,
                    type_mission=p.type_mission or "standard",
                    cr_requis=(p.type_mission != "achat")
                )
                db.session.add(m)
                p.mission_id = m.id
                db.session.flush() # Ensure m is available
            
            if "missionnaire" in data: m.missionnaire = data["missionnaire"]
            if "nombreMissionnaires" in data: m.nombre_missionnaires = int(data["nombreMissionnaires"] or 1)
            if "lieuDepart" in data: m.lieu_depart = data["lieuDepart"]
            if "lieuDestination" in data: m.lieu_destination = data["lieuDestination"]
            if "kilometrageDepart" in data: m.kilometrage_depart = int(data["kilometrageDepart"] or 0)
            if "titre" in data: m.titre = data["titre"]
            if "priorite" in data: m.priorite = data["priorite"]
            if "numeroOm" in data: m.numero_om = data["numeroOm"]
            if "zone" in data: m.zone = data["zone"]
            if "distancePrevue" in data: m.distance_prevue = float(data["distancePrevue"] or 0)
            if "destinations" in data:
                m.trajet = " --> ".join([d for d in data["destinations"] if d])
            if "description" in data:
                m.description = data["description"]
            if "type_mission" in data:
                m.type_mission = data["type_mission"]
                m.cr_requis = (data["type_mission"] != "achat")
            
            m.date_debut = p.date_debut.date()
            m.heure_depart = p.date_debut.hour + p.date_debut.minute / 60.0
            m.date_fin = p.date_fin.date()
            m.heure_retour = p.date_fin.hour + p.date_fin.minute / 60.0
            m.vehicule_id = p.vehicule_id
            m.conducteur_id = p.conducteur_id
        db.session.commit()

        vehicle = p.vehicle
        
        # Alerting for status change
        if old_status != p.status:
            # Automate Vehicle Status Update
            if p.status == 'acceptee':
                if p.type in ['mission', 'reserve']:
                    vehicle.statut = 'reserve'
                elif p.type == 'maintenance':
                    vehicle.statut = 'en_maintenance'
            elif p.status in ['cloturee', 'rejetee']:
                vehicle.statut = 'en_service'
            
            db.session.commit()

            try:
                send_planning_status_notification(p, vehicle)
            except Exception as e:
                print(f"Error triggering status alert: {e}")

        from ..utils.notification_utils import create_notification
        status_label = "acceptée" if p.status == 'acceptee' else "rejetée" if p.status == 'rejetee' else p.status
        create_notification(
            title=f"Réservation {status_label}",
            message=f"Votre réservation ({p.type}) pour le véhicule {vehicle.immatriculation} a été {status_label}.",
            type="success" if p.status == 'acceptee' else "error" if p.status == 'rejetee' else "info",
            target_user_id=p.created_by_id,
            link="/planning"
        )

        from ..utils import log_action
        log_action(action="Modification", entite="Planning", entite_id=p.id, details=f"Mise à jour réservation {p.type} (Statut: {p.status})")

        return jsonify(planning_to_dict(p)), 200
    except Exception as e:
        db.session.rollback()
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@bp.delete("/<string:planning_id>")
@token_required
def delete_planning(planning_id: str):
    user = get_current_user()
    if not user:
        return jsonify({"error": "Non authentifié"}), 401

    p = Planning.query.get_or_404(planning_id)
    
    # Check permissions: Admin or Technician only
    if user.role not in ['admin', 'technician']:
        return jsonify({"error": "Vous n'avez pas la permission de supprimer cette réservation"}), 403

    # Extract info before deletion to avoid DetachedInstanceError
    planning_type = p.type
    vehicle_immat = p.vehicle.immatriculation if p.vehicle else "Inconnu"
    planning_id_str = p.id

    try:
        db.session.delete(p)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Erreur lors de la suppression: {str(e)}"}), 500
    
    from ..utils import log_action
    log_action(action="Suppression", entite="Planning", entite_id=planning_id_str, details=f"Suppression réservation {planning_type} pour {vehicle_immat}")
    
    return jsonify({"deleted": True}), 200


@bp.post("/bulk-status-update")
@token_required
def bulk_status_update():
    user = get_current_user()
    if not user:
        return jsonify({"error": "Non authentifié"}), 401
    
    if user.role not in ['admin', 'technician']:
        return jsonify({"error": "Vous n'avez pas la permission d'effectuer cette action"}), 403
    
    data = request.get_json() or {}
    ids = data.get("ids", [])
    new_status = data.get("status")
    
    if not ids or not new_status:
        return jsonify({"error": "IDs ou statut manquants"}), 400
    
    from ..utils.notification_utils import create_notification
    from ..utils import log_action

    updated_count = 0
    try:
        plannings = Planning.query.filter(Planning.id.in_(ids)).all()
        
        for p in plannings:
            old_status = p.status
            if old_status == new_status:
                continue
                
            p.status = new_status
            vehicle = p.vehicle
            
            # Sync vehicle status
            if new_status == 'acceptee':
                if p.type in ['mission', 'reserve']:
                    vehicle.statut = 'reserve'
                elif p.type == 'maintenance':
                    vehicle.statut = 'en_maintenance'
            elif new_status in ['cloturee', 'rejetee']:
                # Check if there are other active plannings for this vehicle
                # Simplified: set back to en_service
                vehicle.statut = 'en_service'
            
            # Send notification
            status_label = "acceptée" if new_status == 'acceptee' else "rejetée" if new_status == 'rejetee' else new_status
            create_notification(
                title=f"Réservation {status_label}",
                message=f"Votre réservation ({p.type}) pour le véhicule {vehicle.immatriculation} a été {status_label}.",
                type="success" if new_status == 'acceptee' else "error" if new_status == 'rejetee' else "info",
                target_user_id=p.created_by_id,
                link="/planning"
            )
            
            # Email notification
            try:
                send_planning_status_notification(p, vehicle)
            except Exception as e:
                print(f"Error triggering bulk status alert: {e}")
                
            log_action(action="Modification Groupée", entite="Planning", entite_id=p.id, details=f"Mise à jour groupée réservation {p.type} (Statut: {new_status})")
            updated_count += 1
            
        db.session.commit()
        return jsonify({"updated": updated_count}), 200
        
    except Exception as e:
        db.session.rollback()
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


