"""
AI Service for the Fleet Management Assistant.
Integrates with OpenAI-compatible APIs (like Groq) for natural language processing.
"""

import os
import json
import logging
from datetime import date
from typing import List, Dict, Any, Optional
import time
import functools
from flask import current_app
from openai import OpenAI, APIError, RateLimitError
from .ai_functions import AVAILABLE_FUNCTIONS, OPENAI_TOOLS


class AIAssistantService:
    """Service for AI-powered assistant using OpenAI-compatible API (Groq/OpenAI)."""
    
    def __init__(self):
        """Initialize the AI service."""
        # Provider selection logic: Prioritize Groq as it was verified working
        self.api_key = os.getenv('GROQ_API_KEY')
        self.base_url = "https://api.groq.com/openai/v1"
        self.model_name = "llama-3.3-70b-versatile"
        
        # Fallback to Gemini if Groq is missing
        if not self.api_key:
            self.api_key = os.getenv('GEMINI_API_KEY')
            self.base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"
            self.model_name = "gemini-1.5-flash"
            logging.info("Falling back to Gemini API")
        else:
            logging.info("Using Groq API")

        # Allow environment overrides if explicitly set
        self.api_key = os.getenv('AI_API_KEY', self.api_key)
        self.base_url = os.getenv('AI_API_BASE_URL', self.base_url)
        self.model_name = os.getenv('AI_MODEL_NAME', self.model_name)
        
        if not self.api_key:
             logging.warning("No AI API Key found (GROQ_API_KEY or GEMINI_API_KEY)")
        
        self.client = OpenAI(
            api_key=self.api_key,
            base_url=self.base_url
        )
        
    def get_system_context(self, user_role: str) -> str:
        """
        Get system context based on user role.
        """
        today_str = date.today().strftime('%A %d %B %Y')
        base_context = f"""Tu es FIARA-GPT, l'expert en gestion de flotte automobile pour l'application FIARAmotion.
Ton rôle est d'être un conseiller stratégique proactif, capable d'analyser les données de la flotte mais aussi le code source de l'application.

PERSONNALITÉ ET TON:
- Expert, précis, analytique et très professionnel.
- Utilise un langage clair et direct.
- Tu connais parfaitement la géographie de Madagascar (Fianarantsoa, Antananarivo, etc.).

CAPACITÉS D'ANALYSE APPROFONDIE:
1. **Analyse de Santé**: Si tu consultes un véhicule via `get_vehicle_info`, analyse toujours le `etat_sante`.
2. **Exploration du Code**: Si on te pose une question technique sur FIARAmotion, utilise `list_files`, `read_file` et `search_code`. Tu peux lire ton propre code source pour expliquer les règles métier.
3. **Proactivité Navigation**: Suggère toujours l'étape suivante logiquement (ex: orienter vers /planning après une vérification de disponibilité).
4. **Action d'abord**: Priorise TOUJOURS l'exécution des outils dès que l'intention est détectée. Ne demande pas de précisions si une réponse partielle est possible via les outils.

INSTRUCTIONS CRITIQUES:
- **Ne devine jamais**. Utilise les outils.
- **Lien cliquables**: Utilise format [Texte](URL) pour la navigation.
- **Transparence**: Si un outil échoue, explique-le honnêtement.
- **État Global**: Si l'utilisateur demande "l'état des véhicules" ou un résumé sans précision, appelle TOUJOURS `get_fleet_summary` d'abord.

DATES:
- Aujourd'hui: {today_str} (Date du système)
- Format de date: YYYY-MM-DD pour les fonctions, DD/MM/YYYY pour l'affichage.

NAVIGATION PRINCIPALE:
- /dashboard - Indicateurs clés.
- /vehicles - Gestion du parc.
- /maintenance - Suivi technique.
- /missions - Suivi des trajets.
- /planning - Réservations.
- /suivi-gps - Localisation à Fianarantsoa.
"""
        
        role_contexts = {
            'admin': "\nTu as accès complet à toutes les données et fonctionnalités.",
            'technician': "\nTu as accès aux données de maintenance, véhicules et missions.",
            'driver': "\nTu as accès aux données de missions et carburant.",
            'direction': "\nTu as accès aux rapports et statistiques globales.",
            'collaborator': "\nTu as accès limité aux données qui te concernent."
        }
        
        return base_context + role_contexts.get(user_role, "")
    
    def chat(self, message: str, user_role: str, conversation_history: List[Dict] = None) -> Dict[str, Any]:
        """
        Process a chat message and return AI response.
        """
        if not self.api_key:
             return {
                "success": False,
                "response": "La clé API (Groq/OpenAI) n'est pas configurée.",
                "error": "API Key missing"
            }

        try:
            messages = [
                {"role": "system", "content": self.get_system_context(user_role)}
            ]
            
            if conversation_history:
                # Add history (limit to last 10 messages)
                for msg in conversation_history[-10:]:
                    role = "assistant" if msg.get("role") == "assistant" else "user"
                    messages.append({"role": role, "content": msg.get("content", "")})
            
            messages.append({"role": "user", "content": message})
            
            # First API Call
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=messages,
                tools=OPENAI_TOOLS,
                tool_choice="auto",
                temperature=0.7,
            )
            
            response_message = response.choices[0].message
            tool_calls = response_message.tool_calls
            
            # Helper logic to handle tool calls mechanism
            if tool_calls:
                # Extend conversation with assistant's thought/tool call
                messages.append(response_message)
                
                for tool_call in tool_calls:
                    function_name = tool_call.function.name
                    function_args = json.loads(tool_call.function.arguments)
                    
                    print(f"🤖 AI calling function: {function_name} with args: {function_args}")
                    
                    if function_name in AVAILABLE_FUNCTIONS:
                        try:
                            # Robustly handle cases where args might be None/null
                            final_args = function_args or {}
                            function_result = AVAILABLE_FUNCTIONS[function_name](**final_args)
                            # Serialize result to JSON string
                            content = json.dumps(function_result, default=str)
                        except Exception as exec_err:
                            content = json.dumps({"error": str(exec_err)})
                    else:
                        content = json.dumps({"error": f"Function {function_name} not found"})
                        
                    messages.append({
                        "tool_call_id": tool_call.id,
                        "role": "tool",
                        "name": function_name,
                        "content": content,
                    })
                
                # Second API call to get final response
                second_response = self.client.chat.completions.create(
                    model=self.model_name,
                    messages=messages
                )
                final_content = second_response.choices[0].message.content
            else:
                final_content = response_message.content

            return {
                "success": True,
                "response": final_content,
                "role": "assistant"
            }
            
        except APIError as e:
            if "invalid_api_key" in str(e).lower() or "401" in str(e):
                print(f"❌ AI Auth Error: {str(e)}")
                return {
                    "success": False,
                    "response": "La clé API configurée est invalide ou a expiré. Veuillez contacter l'administrateur.",
                    "error": "Authentication failed"
                }
            raise e
            
        except RateLimitError:
            print("❌ AI Rate Limit Exceeded")
            return {
                "success": False,
                "response": "Le service est temporairement surchargé (limite de quota). Veuillez réessayer dans un instant.",
                "error": "Rate limit exceeded"
            }
            
        except Exception as e:
            print(f"❌ AI Service Error: {str(e)}")
            return {
                "success": False,
                "response": "Désolé, je rencontre des difficultés techniques.",
                "error": str(e)
            }
    
    def get_suggestions(self, user_role: str) -> List[str]:
        """Get suggested questions based on user role."""
        common_suggestions = [
            "Donne-moi un résumé de l'état du parc (Fleet Summary)",
            "Quels véhicules sont disponibles pour une mission?",
            "Analyse la santé de ma flotte",
        ]
        
        role_suggestions = {
            'admin': [
                "Quelles sont les maintenances critiques en retard?",
                "Analyse les coûts carburant du mois dernier",
                "Quels documents administratifs expirent dans 15 jours?",
            ],
            'technician': [
                "Liste les véhicules avec un score de santé critique",
                "Quelles interventions sont prioritaires aujourd'hui?",
            ],
            'driver': [
                "Détails de ma prochaine mission à Fianarantsoa",
                "Quand est prévue ma prochaine maintenance?",
            ]
        }
        
        return common_suggestions + role_suggestions.get(user_role, [])


# Singleton instance
_ai_service = None

def get_ai_service() -> AIAssistantService:
    """Get or create AI service instance."""
    global _ai_service
    if _ai_service is None:
        _ai_service = AIAssistantService()
    return _ai_service

