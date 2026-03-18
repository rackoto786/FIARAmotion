"""
AI Functions for the Fleet Management Assistant.
These functions are called by the AI to fetch real-time data from the database.
"""

from datetime import datetime, date, timedelta
from typing import List, Dict, Any, Optional
from ..models import Vehicle, Maintenance, Mission, Planning, Compliance, FuelEntry, Driver
from .. import db
from sqlalchemy import and_, or_, func
import os


def get_available_vehicles(target_date: str = None) -> Dict[str, Any]:
    """
    Get vehicles available on a specific date.
    
    Args:
        target_date: Date in format YYYY-MM-DD. If None, uses today.
    
    Returns:
        Dictionary with available vehicles and count
    """
    if target_date:
        check_date = datetime.strptime(target_date, '%Y-%m-%d').date()
    else:
        check_date = date.today()
    
    # Get all vehicles
    all_vehicles = Vehicle.query.all()
    
    # Get vehicles in missions on that date
    vehicles_in_mission = db.session.query(Mission.vehicule_id).filter(
        and_(
            Mission.date_debut <= check_date,
            or_(Mission.date_fin >= check_date, Mission.date_fin.is_(None)),
            Mission.state.in_(['planifiee', 'en_cours'])
        )
    ).all()
    mission_vehicle_ids = [v[0] for v in vehicles_in_mission]
    
    # Get vehicles in planning on that date
    vehicles_in_planning = db.session.query(Planning.vehicule_id).filter(
        and_(
            Planning.date_debut <= check_date,
            Planning.date_fin >= check_date,
            Planning.status.in_(['acceptee', 'en_attente'])
        )
    ).all()
    planning_vehicle_ids = [v[0] for v in vehicles_in_planning]
    
    # Get vehicles in maintenance
    vehicles_in_maintenance = db.session.query(Maintenance.vehicule_id).filter(
        Maintenance.statut == 'en_cours'
    ).all()
    maintenance_vehicle_ids = [v[0] for v in vehicles_in_maintenance]
    
    # Combine all unavailable vehicles
    unavailable_ids = set(mission_vehicle_ids + planning_vehicle_ids + maintenance_vehicle_ids)
    
    # Filter available vehicles
    available = [v for v in all_vehicles if v.id not in unavailable_ids and v.statut == 'principale']
    
    return {
        "date": check_date.strftime('%d/%m/%Y'),
        "total_vehicles": len(all_vehicles),
        "available_count": len(available),
        "vehicles": [
            {
                "immatriculation": v.immatriculation,
                "marque": v.marque,
                "modele": v.modele,
                "type": v.type_vehicule,
                "statut": v.statut
            }
            for v in available
        ]
    }


def get_recent_requests(days: int = 7) -> Dict[str, Any]:
    """
    Get recent maintenance and planning requests.
    
    Args:
        days: Number of days to look back (default 7)
    
    Returns:
        Dictionary with recent requests
    """
    cutoff_date = datetime.now() - timedelta(days=days)
    
    # Get recent maintenance requests
    maintenance_requests = Maintenance.query.filter(
        and_(
            Maintenance.date_demande >= cutoff_date.date(),
            Maintenance.statut.in_(['en_attente', 'accepte'])
        )
    ).order_by(Maintenance.date_demande.desc()).all()
    
    # Get recent planning requests
    planning_requests = Planning.query.filter(
        and_(
            Planning.date_debut >= cutoff_date.date(),
            Planning.status.in_(['en_attente', 'acceptee'])
        )
    ).order_by(Planning.date_debut.desc()).all()
    
    return {
        "period_days": days,
        "maintenance_requests": [
            {
                "id": m.id,
                "type": m.type,
                "vehicule": m.vehicle.immatriculation if m.vehicle else "N/A",
                "date": m.date_demande.strftime('%d/%m/%Y'),
                "statut": m.statut,
                "demandeur": m.demandeur.name if m.demandeur else "N/A"
            }
            for m in maintenance_requests
        ],
        "planning_requests": [
            {
                "id": p.id,
                "type": p.type,
                "vehicule": p.vehicle.immatriculation if p.vehicle else "N/A",
                "date_debut": p.date_debut.strftime('%d/%m/%Y'),
                "date_fin": p.date_fin.strftime('%d/%m/%Y'),
                "status": p.status,
                "created_by": p.created_by.name if p.created_by else "N/A"
            }
            for p in planning_requests
        ],
        "total_count": len(maintenance_requests) + len(planning_requests)
    }


def get_vehicle_info(immatriculation: str) -> Dict[str, Any]:
    """
    Get detailed information about a specific vehicle.
    
    Args:
        immatriculation: Vehicle registration number
    
    Returns:
        Dictionary with vehicle details
    """
    vehicle = Vehicle.query.filter_by(immatriculation=immatriculation.upper()).first()
    
    if not vehicle:
        return {"error": f"Véhicule {immatriculation} non trouvé"}
    
    # Get latest fuel entry
    latest_fuel = FuelEntry.query.filter_by(vehicule_id=vehicle.id).order_by(FuelEntry.date.desc()).first()
    
    # Get maintenance count
    maintenance_count = Maintenance.query.filter_by(vehicule_id=vehicle.id).count()
    
    # Get current mission
    current_mission = Mission.query.filter(
        and_(
            Mission.vehicule_id == vehicle.id,
            Mission.state.in_(['planifiee', 'en_cours'])
        )
    ).order_by(Mission.date_debut.asc()).first()
    
    # Get next mission (after current)
    next_mission = Mission.query.filter(
        and_(
            Mission.vehicule_id == vehicle.id,
            Mission.state == 'planifiee',
            Mission.date_debut > (current_mission.date_fin if current_mission and current_mission.date_fin else date.today())
        )
    ).order_by(Mission.date_debut.asc()).first()

    # Get next maintenance
    next_maintenance = Maintenance.query.filter(
        and_(
            Maintenance.vehicule_id == vehicle.id,
            Maintenance.statut.in_(['en_attente', 'accepte'])
        )
    ).order_by(Maintenance.date_demande.asc()).first()
    
    # Maintenance health calculation
    health_score = 100
    maintenance_reasons = []
    
    # Check intervals
    intervals = [
        ('vidange', vehicle.vidange_interval_km, vehicle.last_vidange_km),
        ('filtre', vehicle.filtre_interval_km, vehicle.last_filtre_km),
        ('filtre_air', vehicle.filtre_air_interval_km, vehicle.last_filtre_air_km),
        ('freins', vehicle.freins_interval_km, vehicle.last_freins_km),
        ('pneus', vehicle.pneus_interval_km, vehicle.last_pneus_km),
    ]
    
    for name, interval, last_km in intervals:
        if interval and last_km:
            elapsed = vehicle.kilometrage_actuel - last_km
            if elapsed > interval:
                health_score -= 20
                maintenance_reasons.append(f"{name} en retard ({elapsed}km parcourus)")
            elif elapsed > interval * 0.8:
                health_score -= 5
                maintenance_reasons.append(f"{name} à prévoir bientôt")
                
    health_status = "Excellent" if health_score >= 90 else "Bon" if health_score >= 70 else "Moyen" if health_score >= 50 else "Critique"

    return {
        "immatriculation": vehicle.immatriculation,
        "marque": vehicle.marque,
        "modele": vehicle.modele,
        "type": vehicle.type_vehicule,
        "statut": vehicle.statut,
        "kilometrage_actuel": vehicle.kilometrage_actuel,
        "date_acquisition": vehicle.date_acquisition.strftime('%d/%m/%Y') if vehicle.date_acquisition else None,
        "carburant": vehicle.carburant,
        "derniere_consommation": latest_fuel.consommation_100 if latest_fuel else None,
        "nombre_maintenances": maintenance_count,
        "etat_sante": {
            "score": max(0, health_score),
            "statut": health_status,
            "observations": maintenance_reasons
        },
        "mission_en_cours": {
            "reference": current_mission.reference,
            "destination": current_mission.lieu_destination,
            "conducteur": current_mission.driver.nom if current_mission.driver else "N/A",
            "state": current_mission.state,
            "dates": f"{current_mission.date_debut} au {current_mission.date_fin}"
        } if current_mission else None,
        "prochaine_mission": {
            "destination": next_mission.lieu_destination,
            "date_debut": next_mission.date_debut.strftime('%d/%m/%Y')
        } if next_mission else None,
        "maintenance_a_venir": {
            "type": next_maintenance.type,
            "date": next_maintenance.date_demande.strftime('%d/%m/%Y'),
            "statut": next_maintenance.statut
        } if next_maintenance else None
    }


def get_maintenance_status() -> Dict[str, Any]:
    """
    Get current maintenance status and pending requests.
    
    Returns:
        Dictionary with maintenance statistics
    """
    pending = Maintenance.query.filter_by(statut='en_attente').all()
    accepted = Maintenance.query.filter_by(statut='accepte').all()
    in_progress = Maintenance.query.filter_by(statut='en_cours').all()
    
    return {
        "pending_count": len(pending),
        "accepted_count": len(accepted),
        "in_progress_count": len(in_progress),
        "pending_requests": [
            {
                "id": m.id,
                "vehicule": m.vehicle.immatriculation if m.vehicle else "N/A",
                "type": m.type,
                "date": m.date_demande.strftime('%d/%m/%Y'),
                "demandeur": m.demandeur.name if m.demandeur else "N/A"
            }
            for m in pending[:5]  # Limit to 5 most recent
        ]
    }


def get_missions_by_date(target_date: str = None) -> Dict[str, Any]:
    """
    Get missions for a specific date.
    
    Args:
        target_date: Date in format YYYY-MM-DD. If None, uses today.
    
    Returns:
        Dictionary with missions
    """
    if target_date:
        check_date = datetime.strptime(target_date, '%Y-%m-%d').date()
    else:
        check_date = date.today()
    
    missions = Mission.query.filter(
        and_(
            Mission.date_debut <= check_date,
            or_(Mission.date_fin >= check_date, Mission.date_fin.is_(None))
        )
    ).all()
    
    return {
        "date": check_date.strftime('%d/%m/%Y'),
        "mission_count": len(missions),
        "missions": [
            {
                "reference": m.reference,
                "vehicule": m.vehicle.immatriculation if m.vehicle else "N/A",
                "conducteur": m.driver.nom if m.driver else "N/A",
                "destination": m.lieu_destination,
                "depart": m.lieu_depart,
                "state": m.state,
                "missionnaire": m.missionnaire
            }
            for m in missions
        ]
    }


def search_vehicles(query: str) -> Dict[str, Any]:
    """
    Search vehicles by various criteria.
    
    Args:
        query: Search term (immatriculation, marque, modele, type)
    
    Returns:
        Dictionary with matching vehicles
    """
    search_term = f"%{query}%"
    
    vehicles = Vehicle.query.filter(
        or_(
            Vehicle.immatriculation.ilike(search_term),
            Vehicle.marque.ilike(search_term),
            Vehicle.modele.ilike(search_term),
            Vehicle.type_vehicule.ilike(search_term)
        )
    ).all()
    
    return {
        "query": query,
        "result_count": len(vehicles),
        "vehicles": [
            {
                "immatriculation": v.immatriculation,
                "marque": v.marque,
                "modele": v.modele,
                "type": v.type_vehicule,
                "statut": v.statut,
                "kilometrage": v.kilometrage_actuel
            }
            for v in vehicles
        ]
    }


def get_compliance_alerts() -> Dict[str, Any]:
    """
    Get upcoming document expirations.
    
    Returns:
        Dictionary with compliance alerts
    """
    today = date.today()
    thirty_days = today + timedelta(days=30)
    
    expiring_soon = Compliance.query.filter(
        and_(
            Compliance.date_expiration >= today,
            Compliance.date_expiration <= thirty_days
        )
    ).order_by(Compliance.date_expiration.asc()).all()
    
    return {
        "alert_count": len(expiring_soon),
        "alerts": [
            {
                "vehicule": c.vehicle.immatriculation if c.vehicle else "N/A",
                "type": c.type,
                "numero_document": c.numero_document,
                "date_expiration": c.date_expiration.strftime('%d/%m/%Y'),
                "jours_restants": (c.date_expiration - today).days,
                "prestataire": c.prestataire
            }
            for c in expiring_soon
        ]
    }


def get_fuel_stats(period_days: int = 30) -> Dict[str, Any]:
    """
    Get fuel consumption statistics.
    
    Args:
        period_days: Number of days to analyze (default 30)
    
    Returns:
        Dictionary with fuel statistics
    """
    cutoff_date = datetime.now() - timedelta(days=period_days)
    
    fuel_entries = FuelEntry.query.filter(
        FuelEntry.date >= cutoff_date.date()
    ).all()
    
    if not fuel_entries:
        return {
            "period_days": period_days,
            "total_entries": 0,
            "message": "Aucune entrée de carburant pour cette période"
        }
    
    total_cost = sum(f.total_achete for f in fuel_entries if f.total_achete)
    total_volume = sum(f.quantite_achetee for f in fuel_entries if f.quantite_achetee)
    avg_consumption = sum(f.consommation_100 for f in fuel_entries if f.consommation_100) / len([f for f in fuel_entries if f.consommation_100]) if any(f.consommation_100 for f in fuel_entries) else 0
    
    return {
        "period_days": period_days,
        "total_entries": len(fuel_entries),
        "total_cost": round(total_cost, 2),
        "total_volume_liters": round(total_volume, 2),
        "average_consumption_per_100km": round(avg_consumption, 2),
        "average_cost_per_entry": round(total_cost / len(fuel_entries), 2)
    }



def get_driver_info(name_query: str) -> Dict[str, Any]:
    """
    Search for a driver and get their details.
    
    Args:
        name_query: Name or part of name to search
    
    Returns:
        Dictionary with driver details
    """
    driver = Driver.query.filter(Driver.nom.ilike(f"%{name_query}%")).first()
    
    if not driver:
        return {"error": f"Conducteur '{name_query}' non trouvé"}
        
    # Get current mission
    current_mission = Mission.query.filter(
        and_(
            Mission.driver_id == driver.id,
            Mission.state.in_(['planifiee', 'en_cours'])
        )
    ).first()
    
    return {
        "id": driver.id,
        "nom": driver.nom,
        "telephone": driver.telephone,
        "permis": driver.numero_permis,
        "statut": "En mission" if current_mission else "Disponible",
        "mission_actuelle": {
            "reference": current_mission.reference,
            "vehicule": current_mission.vehicle.immatriculation if current_mission.vehicle else "N/A",
            "destination": current_mission.lieu_destination
        } if current_mission else None
    }


def get_fleet_summary() -> Dict[str, Any]:
    """
    Get a high-level summary of the entire fleet status.
    """
    try:
        # Debug trace
        with open('/tmp/ai_tools_debug.log', 'a') as f:
            f.write(f"{datetime.now()}: Calling get_fleet_summary\n")
            
        total_vehicles = Vehicle.query.count()
        # Only count missions that are TRULY active right now
        active_missions = Mission.query.filter(Mission.state == 'en_cours').count()
        pending_maintenance = Maintenance.query.filter(Maintenance.statut == 'en_attente').count()
        compliance_alerts = Compliance.query.filter(
            and_(
                Compliance.date_expiration >= date.today(),
                Compliance.date_expiration <= date.today() + timedelta(days=30)
            )
        ).count()
        
        # Real utilization is based on current missions vs total vehicles
        utilization = (active_missions / total_vehicles * 100) if total_vehicles > 0 else 0
        # Cap at 100% for display unless there's double assignment (which is a bug but possible)
        util_display = min(100, round(utilization, 1))
        
        return {
            "total_vehicles": total_vehicles,
            "active_missions": active_missions,
            "utilization_rate": f"{util_display}%",
            "pending_maintenance_requests": pending_maintenance,
            "upcoming_compliance_expirations": compliance_alerts,
            "fleet_health_overview": "Bonne" if pending_maintenance < (total_vehicles * 0.2) else "Attention requise"
        }
    except Exception as e:
        with open('/tmp/ai_tools_debug.log', 'a') as f:
            f.write(f"{datetime.now()}: Error in get_fleet_summary: {str(e)}\n")
        return {"error": str(e)}


def get_all_vehicles() -> Dict[str, Any]:
    """
    Get the list of all vehicles with their status and health.
    """
    try:
        vehicles = Vehicle.query.all()
        return {
            "count": len(vehicles),
            "vehicles": [
                {
                    "immatriculation": v.immatriculation,
                    "marque": v.marque,
                    "modele": v.modele,
                    "etat_sante": v.etat_sante,
                    "statut": v.statut_actuel
                } for v in vehicles
            ]
        }
    except Exception as e:
        return {"error": str(e)}


def read_file(file_path: str) -> Dict[str, Any]:
    """
    Read the content of a file within the project for analysis.
    Only allows reading files in the project directory.
    """
    # Security: restrict to project directory
    project_root = '/home/cerespromes/Bureau/Parc_auto'
    abs_path = os.path.abspath(os.path.join(project_root, file_path.lstrip('/')))
    
    if not abs_path.startswith(project_root):
        return {"error": "Accès refusé. Vous ne pouvez lire que les fichiers du projet."}
    
    if not os.path.exists(abs_path):
        return {"error": f"Fichier non trouvé: {file_path}"}
    
    if os.path.isdir(abs_path):
        return {"error": "Le chemin spécifié est un dossier, pas un fichier."}
    
    try:
        with open(abs_path, 'r', encoding='utf-8') as f:
            content = f.read()
            # Return limited content if very large
            if len(content) > 10000:
                content = content[:10000] + "\n... (Tronqué car trop long)"
            return {
                "file": file_path,
                "content": content
            }
    except Exception as e:
        return {"error": f"Erreur lors de la lecture du fichier: {str(e)}"}


def list_files(directory: str = ".") -> Dict[str, Any]:
    """
    List files and directories in a specific project directory.
    """
    project_root = '/home/cerespromes/Bureau/Parc_auto'
    abs_path = os.path.abspath(os.path.join(project_root, directory.lstrip('/')))
    
    if not abs_path.startswith(project_root) or not os.path.exists(abs_path):
        return {"error": "Dossier invalide ou accès refusé."}
    
    try:
        items = os.listdir(abs_path)
        files = []
        dirs = []
        for item in items:
            if item.startswith('.') or item == '__pycache__' or item == 'node_modules':
                continue
            if os.path.isdir(os.path.join(abs_path, item)):
                dirs.append(item)
            else:
                files.append(item)
        
        return {
            "directory": directory,
            "subdirectories": sorted(dirs),
            "files": sorted(files)
        }
    except Exception as e:
        return {"error": f"Erreur lors du listage: {str(e)}"}


def search_code(query: str, path: str = ".") -> Dict[str, Any]:
    """
    Search for a string pattern in the codebase using grep.
    Useful for finding where a variable or function is used.
    """
    import subprocess
    project_root = '/home/cerespromes/Bureau/Parc_auto'
    abs_path = os.path.abspath(os.path.join(project_root, path.lstrip('/')))
    
    if not abs_path.startswith(project_root):
        return {"error": "Accès refusé."}
    
    try:
        # Simple grep command
        cmd = ["grep", "-rnI", "--max-count=20", query, abs_path]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        
        if result.returncode == 1: # Not found
            return {"message": f"Aucun résultat trouvé pour '{query}'."}
        
        output = result.stdout
        if len(output) > 10000:
            output = output[:10000] + "\n... (Tronqué)"
            
        return {
            "query": query,
            "results": output
        }
    except Exception as e:
        return {"error": f"Erreur lors de la recherche: {str(e)}"}


# Function registry for AI to call
AVAILABLE_FUNCTIONS = {
    "get_available_vehicles": get_available_vehicles,
    "get_recent_requests": get_recent_requests,
    "get_vehicle_info": get_vehicle_info,
    "get_maintenance_status": get_maintenance_status,
    "get_missions_by_date": get_missions_by_date,
    "search_vehicles": search_vehicles,
    "get_compliance_alerts": get_compliance_alerts,
    "get_fuel_stats": get_fuel_stats,
    "get_driver_info": get_driver_info,
    "get_fleet_summary": get_fleet_summary,
    "read_file": read_file,
    "list_files": list_files,
    "search_code": search_code,
    "get_all_vehicles": get_all_vehicles,
}


# Function definitions for Gemini function calling
FUNCTION_DECLARATIONS = [
    {
        "name": "get_available_vehicles",
        "description": "Obtenir la liste des véhicules disponibles à une date donnée. Un véhicule est disponible s'il n'est pas en mission, en planning ou en maintenance.",
        "parameters": {
            "type": "object",
            "properties": {
                "target_date": {
                    "type": "string",
                    "description": "Date au format YYYY-MM-DD. Si non fourni, utilise aujourd'hui."
                }
            }
        }
    },
    {
        "name": "get_recent_requests",
        "description": "Obtenir les demandes récentes de maintenance et de planning.",
        "parameters": {
            "type": "object",
            "properties": {
                "days": {
                    "type": "integer",
                    "description": "Nombre de jours à regarder en arrière (défaut: 7)"
                }
            }
        }
    },
    {
        "name": "get_vehicle_info",
        "description": "Obtenir les informations détaillées d'un véhicule (km, carburant, maintenance, driver) par son immatriculation.",
        "parameters": {
            "type": "object",
            "properties": {
                "immatriculation": {
                    "type": "string",
                    "description": "Numéro d'immatriculation du véhicule"
                }
            },
            "required": ["immatriculation"]
        }
    },
    {
        "name": "get_maintenance_status",
        "description": "Obtenir le statut actuel des maintenances (en attente, acceptées, en cours).",
        "parameters": {
            "type": "object",
            "properties": {}
        }
    },
    {
        "name": "get_missions_by_date",
        "description": "Obtenir les missions prévues pour une date donnée.",
        "parameters": {
            "type": "object",
            "properties": {
                "target_date": {
                    "type": "string",
                    "description": "Date au format YYYY-MM-DD. Si non fourni, utilise aujourd'hui."
                }
            }
        }
    },
    {
        "name": "search_vehicles",
        "description": "Rechercher des véhicules par immatriculation, marque, modèle ou type.",
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Terme de recherche"
                }
            },
            "required": ["query"]
        }
    },
    {
        "name": "get_compliance_alerts",
        "description": "Obtenir les alertes d'échéances de documents (assurance, vignette, visite technique, etc.) expirant dans les 30 prochains jours.",
        "parameters": {
            "type": "object",
            "properties": {}
        }
    },
    {
        "name": "get_fuel_stats",
        "description": "Obtenir les statistiques de consommation de carburant sur une période donnée.",
        "parameters": {
            "type": "object",
            "properties": {
                "period_days": {
                    "type": "integer",
                    "description": "Nombre de jours à analyser (défaut: 30)"
                }
            }
        }
    },
    {
        "name": "get_driver_info",
        "description": "Rechercher un conducteur par son nom et obtenir ses détails et statut actuel.",
        "parameters": {
            "type": "object",
            "properties": {
                "name_query": {
                    "type": "string",
                    "description": "Nom ou partie du nom du conducteur"
                }
            },
            "required": ["name_query"]
        }
    },
    {
        "name": "get_fleet_summary",
        "description": "Obtenir un résumé global de l'état du parc (nombre total, missions actives, taux d'utilisation, alertes).",
        "parameters": {
            "type": "object",
            "properties": {}
        }
    },
    {
        "name": "read_file",
        "description": "Lire le contenu d'un fichier source du projet pour effectuer une analyse approfondie (code, config, etc.).",
        "parameters": {
            "type": "object",
            "properties": {
                "file_path": {
                    "type": "string",
                    "description": "Chemin relatif du fichier à partir de la racine du projet (ex: 'back/app/models.py')"
                }
            },
            "required": ["file_path"]
        }
    },
    {
        "name": "list_files",
        "description": "Lister les fichiers et dossiers dans un répertoire spécifique du projet pour naviguer dans l'architecture.",
        "parameters": {
            "type": "object",
            "properties": {
                "directory": {
                    "type": "string",
                    "description": "Chemin relatif du dossier (ex: 'back/app')"
                }
            }
        }
    },
    {
        "name": "search_code",
        "description": "Rechercher une chaîne de caractères ou un motif dans le code source du projet (grep).",
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Le texte ou motif à rechercher"
                },
                "path": {
                    "type": "string",
                    "description": "Chemin relatif où chercher (par défaut la racine)"
                }
            },
            "required": ["query"]
        }
    },
    {
        "name": "get_all_vehicles",
        "description": "Obtenir la liste exhaustive de tous les véhicules du parc avec leur état de santé et statut actuel.",
        "parameters": {
            "type": "object",
            "properties": {}
        }
    }
]


# OpenAI Tool Format
OPENAI_TOOLS = [
    {
        "type": "function",
        "function": declaration
    } for declaration in FUNCTION_DECLARATIONS
]
