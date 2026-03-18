from flask import Blueprint, jsonify, request
from .. import db
from ..models import User
from ..utils.auth_utils import token_required
from werkzeug.security import generate_password_hash
from datetime import datetime, timedelta

bp = Blueprint("users", __name__)

@bp.get("/")
def get_users():
    users = User.query.all()
    now = datetime.now()
    online_threshold = timedelta(minutes=2)
    result = []
    for user in users:
        is_online = (
            user.last_seen is not None
            and (now - user.last_seen) < online_threshold
        )
        result.append({
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "status": user.status,
            "avatar": user.avatar,
            "createdAt": user.created_at.isoformat() if user.created_at else None,
            "lastLogin": user.last_login.isoformat() if user.last_login else None,
            "lastSeen": user.last_seen.isoformat() if user.last_seen else None,
            "profileEmail": user.profile_email,
            "isOnline": is_online,
        })
    return jsonify(result), 200


@bp.post("/heartbeat")
@token_required
def heartbeat():
    from flask import g
    try:
        g.user.last_seen = datetime.now()
        db.session.commit()
        return jsonify({"success": True}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500

@bp.delete("/<user_id>")
@token_required
def delete_user(user_id):
    from flask import g
    
    # Check if current user is admin
    if not g.user or g.user.role != 'admin':
        return jsonify({"success": False, "error": "Accès refusé. Seuls les administrateurs peuvent supprimer des utilisateurs."}), 403
    
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"success": False, "error": "Utilisateur non trouvé"}), 404
    
    if user.email == "admin@fiaramotion.com": # Prevent deleting the main admin
        return jsonify({"success": False, "error": "Impossible de supprimer l'administrateur principal"}), 403

    try:
        # Import models we need for cleanup
        from ..models import ActionLog, Maintenance, Mission, Planning, Notification, NotificationRead, FuelEntry
        
        # Clean up all related records before deleting user
        # 1. Delete action logs created by this user
        ActionLog.query.filter_by(user_id=user_id).delete()
        
        # 2. Update maintenances to set demandeur_id to NULL
        Maintenance.query.filter_by(demandeur_id=user_id).update({"demandeur_id": None})
        
        # 3. Update missions to set created_by_id to NULL
        Mission.query.filter_by(created_by_id=user_id).update({"created_by_id": None})
        
        # 4. Update planning to set created_by_id to NULL
        Planning.query.filter_by(created_by_id=user_id).update({"created_by_id": None})
        
        # 5. Delete notifications targeted to this user
        Notification.query.filter_by(target_user_id=user_id).delete()
        
        # 6. Delete notification read status for this user
        NotificationRead.query.filter_by(user_id=user_id).delete()

        # 7. Update fuel entries to set demandeur_id to NULL
        FuelEntry.query.filter_by(demandeur_id=user_id).update({"demandeur_id": None})
        
        # Now we can safely delete the user
        db.session.delete(user)
        db.session.commit()
        
        from ..utils import log_action
        log_action(action="Suppression", entite="Utilisateur", entite_id=user_id, details=f"Suppression de l'utilisateur {user.email}")
        
        return jsonify({"success": True, "message": "Utilisateur supprimé avec succès"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500

@bp.put("/<user_id>")
@token_required
def update_user(user_id):
    from flask import g
    
    # Check if current user is admin
    if not g.user or g.user.role != 'admin':
        return jsonify({"success": False, "error": "Accès refusé. Seuls les administrateurs peuvent modifier les utilisateurs."}), 403
    
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"success": False, "error": "Utilisateur non trouvé"}), 404
    
    data = request.get_json() or {}
    new_role = data.get("role")
    new_name = data.get("name")
    new_email = data.get("email") # Matricule
    new_profile_email = data.get("profileEmail") # Actual contact email
    
    # Validation
    if new_email:
        # Check if email (matricule) is already taken by another user
        existing = User.query.filter(User.email == new_email, User.id != user_id).first()
        if existing:
            return jsonify({"success": False, "error": "Ce matricule est déjà utilisé."}), 400

    if new_profile_email:
        # You could add email format validation here if desired
        pass

    if new_role:
        valid_roles = ["admin", "technician", "driver", "direction", "collaborator"]
        if new_role not in valid_roles:
            return jsonify({"success": False, "error": "Rôle invalide"}), 400
        
        # Protection for main admin
        if user.email == "admin@fiaramotion.com" and new_role != "admin":
            return jsonify({"success": False, "error": "Impossible de changer le rôle de l'administrateur principal"}), 403

    try:
        details_changes = []
        if new_name and new_name != user.name:
            details_changes.append(f"nom de '{user.name}' à '{new_name}'")
            user.name = new_name
            
        if new_email and new_email != user.email:
            details_changes.append(f"matricule de '{user.email}' à '{new_email}'")
            user.email = new_email
            
        if new_profile_email and new_profile_email != user.profile_email:
            details_changes.append(f"email de '{user.profile_email}' à '{new_profile_email}'")
            user.profile_email = new_profile_email
            
        if new_role and new_role != user.role:
            details_changes.append(f"rôle de '{user.role}' à '{new_role}'")
            user.role = new_role
            # If user was pending, approving them (changing role or data) activates them
            if user.status == 'pending':
                user.status = 'active'

        if not details_changes:
            return jsonify({"success": True, "message": "Aucun changement détecté"}), 200

        db.session.commit()
        
        from ..utils.notification_utils import create_notification
        create_notification(
            title="Mise à jour de votre compte",
            message=f"Vos informations ont été mises à jour par un administrateur. Votre compte est désormais {user.status}.",
            type="info",
            target_user_id=user.id,
            link="/"
        )

        from ..utils import log_action
        log_action(
            action="Modification Profil", 
            entite="Utilisateur", 
            entite_id=user_id, 
            details=f"Modifications pour {user.email}: {', '.join(details_changes)}"
        )

        return jsonify({"success": True, "message": "Utilisateur mis à jour avec succès"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500

@bp.post("/<user_id>/reset-password")
@token_required
def reset_password(user_id):
    from flask import g
    # Check if current user is admin
    if not g.user or g.user.role != 'admin':
        return jsonify({"success": False, "error": "Accès refusé. Seuls les administrateurs peuvent réinitialiser les mots de passe."}), 403
    
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"success": False, "error": "Utilisateur non trouvé"}), 404
    
    data = request.get_json() or {}
    new_password = data.get("password")
    
    if not new_password:
        return jsonify({"success": False, "error": "Le nouveau mot de passe est requis."}), 400

    try:
        user.password = generate_password_hash(new_password)
        db.session.commit()
        
        from ..utils import log_action
        log_action(
            user_id=g.user.id,
            action="Réinitialisation MDP", 
            entite="Utilisateur", 
            entite_id=user_id, 
            details=f"Mot de passe réinitialisé par admin pour {user.email}"
        )
        
        from ..utils.notification_utils import create_notification
        create_notification(
            title="Mot de passe réinitialisé",
            message="Votre mot de passe a été réinitialisé par un administrateur. Veuillez utiliser vos nouveaux identifiants.",
            type="warning",
            target_user_id=user_id,
            link="/"
        )
        
        return jsonify({"success": True, "message": "Mot de passe réinitialisé avec succès"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
